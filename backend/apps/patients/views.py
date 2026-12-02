"""Patient REST views (SRS 9.4)."""
from rest_framework import status
from rest_framework.views import APIView

from core.authentication import ROLE_DOCTOR, ROLE_PATIENT
from core.exceptions import NotFoundException
from core.pagination import build_pagination_meta, parse_pagination_params
from core.permissions import IsAdminOrSuperAdmin, IsAuthenticatedUser, IsPatient
from core.responses import success_response
from apps.patients.repository import PatientRepository
from apps.patients.serializers import PatientCreateSerializer, PatientUpdateSerializer
from apps.patients.services import (
    assert_can_access_patient,
    create_patient_record,
    update_patient_record,
)

_repo = PatientRepository()


class PatientListCreateView(APIView):
    permission_classes = [IsAdminOrSuperAdmin]

    def get(self, request):
        page, page_size = parse_pagination_params(request.query_params)
        items, total = _repo.find_filtered(
            search=request.query_params.get("search", ""),
            page=page,
            page_size=page_size,
        )
        return success_response(
            data=items,
            message="Patients retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )

    def post(self, request):
        serializer = PatientCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = create_patient_record(request.user, serializer.validated_data)
        return success_response(
            data=created,
            message="Patient record created successfully",
            status_code=status.HTTP_201_CREATED,
        )


class PatientMeView(APIView):
    permission_classes = [IsPatient]

    def _get_or_create_me(self, request) -> dict:
        patient = _repo.find_by_user_id(request.user.id)
        if not patient:
            patient = _repo.insert_one(
                {
                    "user_id": request.user.id,
                    "date_of_birth": None,
                    "gender": "",
                    "blood_group": "",
                    "address": "",
                    "emergency_contact": "",
                    "profile_image": "",
                }
            )
        return _repo.enrich_with_user(patient) or patient

    def get(self, request):
        data = self._get_or_create_me(request)
        return success_response(data=data, message="Patient profile retrieved")

    def patch(self, request):
        patient = self._get_or_create_me(request)
        serializer = PatientUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_patient_record(request.user, patient["id"], serializer.validated_data)
        return success_response(data=updated, message="Patient profile updated successfully")


class PatientDetailView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request, patient_id: str):
        patient = _repo.find_by_id(patient_id)
        if not patient:
            raise NotFoundException("Patient record not found.")
        assert_can_access_patient(request.user, patient)
        return success_response(
            data=_repo.enrich_with_user(patient),
            message="Patient profile retrieved successfully",
        )

    def patch(self, request, patient_id: str):
        serializer = PatientUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_patient_record(request.user, patient_id, serializer.validated_data)
        return success_response(data=updated, message="Patient profile updated successfully")


class PatientAppointmentsView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request, patient_id: str):
        patient = _repo.find_by_id(patient_id)
        if not patient:
            raise NotFoundException("Patient record not found.")
        assert_can_access_patient(request.user, patient)

        from apps.appointments.repository import AppointmentRepository

        appt_repo = AppointmentRepository()
        page, page_size = parse_pagination_params(request.query_params)
        doctor_scope = request.user.doctor_id if request.user.role == ROLE_DOCTOR else ""
        items, total = appt_repo.find_filtered(
            patient_id=patient["id"],
            doctor_id=doctor_scope,
            status_filter=request.query_params.get("status", ""),
            page=page,
            page_size=page_size,
        )
        return success_response(
            data=items,
            message="Patient appointments retrieved",
            meta=build_pagination_meta(page, page_size, total),
        )
