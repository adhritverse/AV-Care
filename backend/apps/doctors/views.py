"""Doctor REST views (SRS 9.5)."""
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from core.authentication import ROLE_ADMIN, ROLE_DOCTOR, ROLE_SUPER_ADMIN
from core.exceptions import ForbiddenException, NotFoundException
from core.pagination import build_pagination_meta, parse_pagination_params
from core.permissions import IsAdminOrSuperAdmin, IsDoctor, IsDoctorOrAdmin, IsSuperAdmin
from core.responses import success_response
from core.validators import validate_date_str
from apps.departments.repository import DepartmentRepository
from apps.doctors.repository import DoctorRepository
from apps.doctors.serializers import (
    DoctorCreateSerializer,
    DoctorSelfProfileSerializer,
    DoctorUpdateSerializer,
)
from apps.doctors.services import (
    archive_doctor,
    create_doctor,
    enrich_doctors_with_onboarding,
    resend_doctor_invitation,
    revoke_doctor_invitation,
    update_doctor,
)
from apps.schedules.services import get_doctor_available_slots

_doctor_repo = DoctorRepository()
_dept_repo = DepartmentRepository()


class DoctorListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdminOrSuperAdmin()]

    def get(self, request):
        page, page_size = parse_pagination_params(request.query_params)
        department_id = request.query_params.get("department_id", "").strip()
        dept_slug = request.query_params.get("department", "").strip()
        if dept_slug and not department_id:
            dept = _dept_repo.find_by_id_or_slug(dept_slug)
            if dept:
                department_id = dept["id"]
            else:
                return success_response(
                    data=[],
                    message="Doctors retrieved successfully",
                    meta=build_pagination_meta(page, page_size, 0),
                )

        items, total = _doctor_repo.find_filtered(
            department_id=department_id,
            specialization=request.query_params.get("specialization", ""),
            search=request.query_params.get("search", ""),
            status_filter=request.query_params.get("status", "ACTIVE"),
            page=page,
            page_size=page_size,
        )
        # Only enrich onboarding/email metadata for authenticated Admin/Super Admin callers.
        actor = getattr(request, "user", None)
        if actor and getattr(actor, "is_authenticated", False) and actor.role in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
            enrich_doctors_with_onboarding(items)
        else:
            for item in items:
                item.pop("email", None)
                item.pop("phone", None)
        return success_response(
            data=items,
            message="Doctors retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )

    def post(self, request):
        serializer = DoctorCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = create_doctor(request.user, serializer.validated_data)
        return success_response(
            data=created,
            message="Doctor created successfully",
            status_code=status.HTTP_201_CREATED,
        )


class DoctorDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        if self.request.method == "DELETE":
            return [IsSuperAdmin()]
        return [IsAdminOrSuperAdmin()]

    def get(self, request, doctor_id: str):
        doctor = _doctor_repo.find_by_id_or_slug(doctor_id)
        if not doctor:
            raise NotFoundException("Doctor not found.")
        actor = getattr(request, "user", None)
        is_priv = bool(
            actor
            and getattr(actor, "is_authenticated", False)
            and (actor.role in (ROLE_ADMIN, ROLE_SUPER_ADMIN) or actor.doctor_id == doctor["id"])
        )
        if is_priv and doctor.get("user_id"):
            enrich_doctors_with_onboarding([doctor])
        elif not is_priv:
            doctor.pop("email", None)
            doctor.pop("phone", None)
        return success_response(data=doctor, message="Doctor profile retrieved successfully")

    def patch(self, request, doctor_id: str):
        serializer = DoctorUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_doctor(request.user, doctor_id, serializer.validated_data)
        return success_response(data=updated, message="Doctor updated successfully")

    def delete(self, request, doctor_id: str):
        archived = archive_doctor(request.user, doctor_id)
        return success_response(data=archived, message="Doctor archived successfully")


class DoctorAvailabilityView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, doctor_id: str):
        doctor = _doctor_repo.find_by_id_or_slug(doctor_id)
        if not doctor or doctor.get("status") != "ACTIVE":
            raise NotFoundException("Active doctor not found.")
        date_str = request.query_params.get("date", "")
        if not date_str:
            from core.validators import utc_now

            date_str = utc_now().strftime("%Y-%m-%d")
        else:
            validate_date_str(date_str, "date")

        slots_info = get_doctor_available_slots(doctor["id"], date_str)
        return success_response(data=slots_info, message="Doctor availability retrieved")


class DoctorAppointmentsView(APIView):
    permission_classes = [IsDoctorOrAdmin]

    def get(self, request, doctor_id: str):
        doctor = _doctor_repo.find_by_id_or_slug(doctor_id)
        if not doctor:
            raise NotFoundException("Doctor not found.")
        if request.user.role == ROLE_DOCTOR and request.user.doctor_id != doctor["id"]:
            raise ForbiddenException("Doctors can only view their own appointments.")

        from apps.appointments.repository import AppointmentRepository

        appt_repo = AppointmentRepository()
        page, page_size = parse_pagination_params(request.query_params)
        items, total = appt_repo.find_filtered(
            doctor_id=doctor["id"],
            status_filter=request.query_params.get("status", ""),
            date_filter=request.query_params.get("date", ""),
            page=page,
            page_size=page_size,
        )
        return success_response(
            data=items,
            message="Doctor appointments retrieved",
            meta=build_pagination_meta(page, page_size, total),
        )


class DoctorSelfProfileView(APIView):
    permission_classes = [IsDoctor]

    def patch(self, request):
        if not request.user.doctor_id:
            raise NotFoundException("Doctor profile not linked to your account.")
        serializer = DoctorSelfProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = _doctor_repo.update_by_id(request.user.doctor_id, serializer.validated_data)
        return success_response(data=updated, message="Doctor profile updated successfully")


class DoctorResendInviteView(APIView):
    permission_classes = [IsAdminOrSuperAdmin]

    def post(self, request, doctor_id: str):
        result = resend_doctor_invitation(request.user, doctor_id)
        return success_response(
            data=result,
            message=result.get("message", "Doctor invitation resent"),
        )


class DoctorRevokeInviteView(APIView):
    permission_classes = [IsAdminOrSuperAdmin]

    def post(self, request, doctor_id: str):
        updated = revoke_doctor_invitation(request.user, doctor_id)
        return success_response(
            data=updated,
            message="Doctor onboarding invitation revoked",
        )
