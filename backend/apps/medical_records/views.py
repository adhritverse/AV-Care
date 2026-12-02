"""Medical records REST views (SRS 9.9)."""
from rest_framework import status
from rest_framework.views import APIView

from core.authentication import (
    ROLE_ADMIN,
    ROLE_DOCTOR,
    ROLE_PATIENT,
    ROLE_SUPER_ADMIN,
)
from core.exceptions import ForbiddenException, NotFoundException
from core.pagination import build_pagination_meta, parse_pagination_params
from core.permissions import IsAuthenticatedUser, IsDoctorOrAdmin, IsPatient
from core.responses import success_response
from database.connection import get_collection
from apps.audit_logs.services import record_audit_event
from apps.medical_records.repository import MedicalRecordRepository
from apps.medical_records.serializers import (
    MedicalRecordCreateSerializer,
    MedicalRecordUpdateSerializer,
)
from apps.medical_records.services import (
    _doctor_has_care_relationship,
    assert_can_view_record,
    create_medical_record,
    redact_for_admin_policy,
    update_medical_record,
)
from apps.patients.repository import PatientRepository

_repo = MedicalRecordRepository()
_patient_repo = PatientRepository()


class MedicalRecordListCreateView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        page, page_size = parse_pagination_params(request.query_params)
        user = request.user
        query: dict = {}

        if user.role == ROLE_PATIENT:
            patient = _patient_repo.find_by_user_id(user.id)
            if not patient:
                return success_response(data=[], message="No medical records found", meta=build_pagination_meta(1, 20, 0))
            query["patient_id"] = patient["id"]
        elif user.role == ROLE_DOCTOR:
            if not user.doctor_id:
                return success_response(data=[], message="No doctor profile linked", meta=build_pagination_meta(1, 20, 0))
            assigned_patients = list(
                get_collection("appointments")
                .find({"doctor_id": user.doctor_id}, {"patient_id": 1})
            )
            patient_ids = list({a["patient_id"] for a in assigned_patients if a.get("patient_id")})
            query["$or"] = [
                {"doctor_id": user.doctor_id},
                {"patient_id": {"$in": patient_ids}},
            ]
        elif user.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
            raise ForbiddenException("Access denied.")

        if patient_filter := request.query_params.get("patient_id"):
            if user.role == ROLE_PATIENT and patient_filter != query.get("patient_id"):
                raise ForbiddenException("Patients may only filter their own medical records.")
            if user.role == ROLE_DOCTOR and not _doctor_has_care_relationship(user.doctor_id or "", patient_filter):
                raise ForbiddenException("Doctors may only view records of assigned patients.")
            query = {"patient_id": patient_filter}

        items, total = _repo.find_filtered(query, page=page, page_size=page_size)
        if user.role == ROLE_ADMIN:
            items = [redact_for_admin_policy(item) for item in items]

        return success_response(
            data=items,
            message="Medical records retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )

    def post(self, request):
        serializer = MedicalRecordCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = create_medical_record(request.user, serializer.validated_data)
        return success_response(
            data=created,
            message="Medical record created successfully",
            status_code=status.HTTP_201_CREATED,
        )


class MedicalRecordDetailView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request, record_id: str):
        record = _repo.find_by_id(record_id)
        if not record:
            raise NotFoundException("Medical record not found.")
        payload = assert_can_view_record(request.user, record)
        record_audit_event(
            actor_user_id=request.user.id,
            actor_role=request.user.role,
            action="MEDICAL_RECORD_VIEWED",
            resource_type="medical_records",
            resource_id=record_id,
        )
        return success_response(data=payload, message="Medical record retrieved successfully")

    def patch(self, request, record_id: str):
        serializer = MedicalRecordUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_medical_record(request.user, record_id, serializer.validated_data)
        return success_response(data=updated, message="Medical record updated successfully")


class PatientMyMedicalRecordsView(APIView):
    permission_classes = [IsPatient]

    def get(self, request):
        patient = _patient_repo.find_by_user_id(request.user.id)
        if not patient:
            return success_response(data=[], message="No medical records found", meta=build_pagination_meta(1, 20, 0))
        page, page_size = parse_pagination_params(request.query_params)
        items, total = _repo.find_filtered({"patient_id": patient["id"]}, page=page, page_size=page_size)
        return success_response(
            data=items,
            message="Medical records retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )


class PatientMedicalRecordsByIdView(APIView):
    permission_classes = [IsDoctorOrAdmin]

    def get(self, request, patient_id: str):
        patient = _patient_repo.find_by_id(patient_id)
        if not patient:
            raise NotFoundException("Patient not found.")

        if request.user.role == ROLE_DOCTOR and not _doctor_has_care_relationship(
            request.user.doctor_id or "", patient["id"]
        ):
            raise ForbiddenException("Doctors may only access records of assigned patients.")

        page, page_size = parse_pagination_params(request.query_params)
        items, total = _repo.find_filtered({"patient_id": patient["id"]}, page=page, page_size=page_size)
        if request.user.role == ROLE_ADMIN:
            items = [redact_for_admin_policy(item) for item in items]

        return success_response(
            data=items,
            message="Patient medical records retrieved",
            meta=build_pagination_meta(page, page_size, total),
        )
