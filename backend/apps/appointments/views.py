"""Appointment REST views (SRS 9.7)."""
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from core.authentication import ROLE_ADMIN, ROLE_PATIENT, ROLE_SUPER_ADMIN
from core.exceptions import ForbiddenException, NotFoundException, ValidationException
from core.pagination import build_pagination_meta, parse_pagination_params
from core.permissions import (
    IsAdminOrSuperAdmin,
    IsAuthenticatedUser,
    IsDoctor,
    IsDoctorOrAdmin,
    IsPatient,
    IsPatientOrAdmin,
)
from core.responses import success_response
from core.throttling import BookingRateThrottle
from core.validators import utc_now, validate_date_str
from apps.appointments.repository import AppointmentRepository
from apps.appointments.serializers import (
    AppointmentActionReasonSerializer,
    AppointmentCompleteSerializer,
    AppointmentCreateSerializer,
    AppointmentPatchSerializer,
    AppointmentRejectSerializer,
    AppointmentRescheduleSerializer,
)
from apps.appointments.services import (
    approve_appointment,
    assert_can_view_appointment,
    book_appointment,
    cancel_appointment,
    complete_appointment,
    find_booking_by_idempotency_key,
    reject_appointment,
    reschedule_appointment,
)
from apps.doctors.repository import DoctorRepository
from apps.patients.repository import PatientRepository
from apps.schedules.services import get_doctor_available_slots

_appt_repo = AppointmentRepository()
_doctor_repo = DoctorRepository()
_patient_repo = PatientRepository()


class AppointmentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAdminOrSuperAdmin()]
        return [IsPatientOrAdmin()]

    def get_throttles(self):
        if self.request.method == "POST":
            return [BookingRateThrottle()]
        return super().get_throttles()

    def get(self, request):
        page, page_size = parse_pagination_params(request.query_params)
        items, total = _appt_repo.find_filtered(
            doctor_id=request.query_params.get("doctor_id", ""),
            department_id=request.query_params.get("department_id", ""),
            status_filter=request.query_params.get("status", ""),
            date_filter=request.query_params.get("date", ""),
            search=request.query_params.get("search", ""),
            page=page,
            page_size=page_size,
        )
        return success_response(
            data=items,
            message="Appointments retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )

    def post(self, request):
        serializer = AppointmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        idempotency_key = request.headers.get("X-Idempotency-Key") or ""
        created, is_replay = book_appointment(
            request.user,
            serializer.validated_data,
            idempotency_key=idempotency_key,
            return_replay_flag=True,
        )
        return success_response(
            data=created,
            message="Appointment already booked" if is_replay else "Appointment booked successfully",
            status_code=status.HTTP_200_OK if is_replay else status.HTTP_201_CREATED,
        )


class AppointmentIdempotencyLookupView(APIView):
    permission_classes = [IsPatientOrAdmin]

    def get(self, request):
        key = (request.query_params.get("idempotency_key") or "").strip()
        appt = find_booking_by_idempotency_key(request.user, key)
        return success_response(
            data={"found": bool(appt), "appointment": appt},
            message="Appointment booking status verified",
        )


class AppointmentAvailabilityView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        doctor_param = request.query_params.get("doctor_id", "").strip()
        if not doctor_param:
            raise ValidationException("Validation failed", errors={"doctor_id": ["doctor_id query parameter is required."]})
        doctor = _doctor_repo.find_by_id_or_slug(doctor_param)
        if not doctor or doctor.get("status") != "ACTIVE":
            raise NotFoundException("Active doctor not found.")
        date_str = request.query_params.get("date", "").strip() or utc_now().strftime("%Y-%m-%d")
        validate_date_str(date_str, "date")
        slots = get_doctor_available_slots(doctor["id"], date_str)
        return success_response(data=slots, message="Available slots retrieved")


class PatientMyAppointmentsView(APIView):
    permission_classes = [IsPatient]

    def get(self, request):
        patient = _patient_repo.find_by_user_id(request.user.id)
        if not patient:
            return success_response(data=[], message="No appointments found", meta=build_pagination_meta(1, 20, 0))
        page, page_size = parse_pagination_params(request.query_params)
        items, total = _appt_repo.find_filtered(
            patient_id=patient["id"],
            status_filter=request.query_params.get("status", ""),
            date_filter=request.query_params.get("date", ""),
            page=page,
            page_size=page_size,
        )
        return success_response(
            data=items,
            message="Patient appointments retrieved",
            meta=build_pagination_meta(page, page_size, total),
        )


class DoctorMyAppointmentsView(APIView):
    permission_classes = [IsDoctor]

    def get(self, request):
        if not request.user.doctor_id:
            return success_response(data=[], message="No doctor profile linked", meta=build_pagination_meta(1, 20, 0))
        page, page_size = parse_pagination_params(request.query_params)
        items, total = _appt_repo.find_filtered(
            doctor_id=request.user.doctor_id,
            status_filter=request.query_params.get("status", ""),
            date_filter=request.query_params.get("date", ""),
            search=request.query_params.get("search", ""),
            page=page,
            page_size=page_size,
        )
        return success_response(
            data=items,
            message="Doctor appointments retrieved",
            meta=build_pagination_meta(page, page_size, total),
        )


class AppointmentDetailView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request, appt_id: str):
        appt = _appt_repo.find_by_id_or_reference(appt_id)
        if not appt:
            raise NotFoundException("Appointment not found.")
        assert_can_view_appointment(request.user, appt)
        return success_response(data=appt, message="Appointment retrieved successfully")

    def patch(self, request, appt_id: str):
        appt = _appt_repo.find_by_id_or_reference(appt_id)
        if not appt:
            raise NotFoundException("Appointment not found.")
        assert_can_view_appointment(request.user, appt)
        if request.user.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN, ROLE_PATIENT):
            raise ForbiddenException("Doctors should use /complete to update consultation notes.")
        serializer = AppointmentPatchSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = _appt_repo.update_by_id(appt["id"], serializer.validated_data)
        return success_response(data=updated, message="Appointment updated successfully")


class AppointmentApproveView(APIView):
    permission_classes = [IsDoctorOrAdmin]

    def post(self, request, appt_id: str):
        serializer = AppointmentActionReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = approve_appointment(request.user, appt_id, serializer.validated_data.get("reason", ""))
        return success_response(data=updated, message="Appointment confirmed successfully")


class AppointmentRejectView(APIView):
    permission_classes = [IsDoctorOrAdmin]

    def post(self, request, appt_id: str):
        serializer = AppointmentRejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = reject_appointment(request.user, appt_id, serializer.validated_data["reason"])
        return success_response(data=updated, message="Appointment rejected successfully")


class AppointmentCancelView(APIView):
    permission_classes = [IsPatientOrAdmin]

    def post(self, request, appt_id: str):
        serializer = AppointmentActionReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = cancel_appointment(request.user, appt_id, serializer.validated_data.get("reason", ""))
        return success_response(data=updated, message="Appointment cancelled successfully")


class AppointmentRescheduleView(APIView):
    permission_classes = [IsPatientOrAdmin]

    def post(self, request, appt_id: str):
        serializer = AppointmentRescheduleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = reschedule_appointment(
            request.user,
            appt_id,
            new_date=serializer.validated_data["date"],
            new_start_time=serializer.validated_data["start_time"],
            reason=serializer.validated_data.get("reason", ""),
        )
        return success_response(data=updated, message="Appointment rescheduled successfully")


class AppointmentCompleteView(APIView):
    permission_classes = [IsDoctorOrAdmin]

    def post(self, request, appt_id: str):
        serializer = AppointmentCompleteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = complete_appointment(
            request.user,
            appt_id,
            target_status=serializer.validated_data["status"],
            consultation_notes=serializer.validated_data.get("consultation_notes", ""),
            diagnosis=serializer.validated_data.get("diagnosis", ""),
        )
        return success_response(data=updated, message="Appointment status updated successfully")


class AppointmentHistoryView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request, appt_id: str):
        appt = _appt_repo.find_by_id_or_reference(appt_id)
        if not appt:
            raise NotFoundException("Appointment not found.")
        assert_can_view_appointment(request.user, appt)
        return success_response(
            data={
                "appointment_id": appt["id"],
                "appointment_reference": appt["appointment_reference"],
                "status": appt["status"],
                "history": appt.get("history", []),
            },
            message="Appointment history retrieved",
        )
