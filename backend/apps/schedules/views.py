"""Schedule REST views (SRS 9.8)."""
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from core.authentication import ROLE_DOCTOR
from core.exceptions import ForbiddenException, NotFoundException, ValidationException
from core.pagination import build_pagination_meta, parse_pagination_params
from core.permissions import IsAdminOrSuperAdmin, IsDoctor, IsDoctorOrAdmin
from core.responses import success_response
from core.validators import utc_now, validate_date_str
from apps.doctors.repository import DoctorRepository
from apps.schedules.repository import ScheduleRepository
from apps.schedules.serializers import ScheduleCreateSerializer, ScheduleUpdateSerializer
from apps.schedules.services import (
    create_schedule,
    get_doctor_available_slots,
    update_schedule,
)

_repo = ScheduleRepository()
_doctor_repo = DoctorRepository()


class ScheduleListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsDoctorOrAdmin()]
        return [IsAdminOrSuperAdmin()]

    def get(self, request):
        page, page_size = parse_pagination_params(request.query_params)
        query: dict = {}
        if request.user.role == ROLE_DOCTOR:
            query["doctor_id"] = request.user.doctor_id or "__none__"
        elif doctor_id := request.query_params.get("doctor_id"):
            query["doctor_id"] = doctor_id.strip()
        if status_filter := request.query_params.get("status"):
            query["status"] = status_filter.strip().upper()
        items, total = _repo.find_paginated(query, page=page, page_size=page_size)
        return success_response(
            data=items,
            message="Schedules retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )

    def post(self, request):
        serializer = ScheduleCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = create_schedule(request.user, serializer.validated_data)
        return success_response(
            data=created,
            message="Schedule created successfully",
            status_code=status.HTTP_201_CREATED,
        )


class ScheduleDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsDoctorOrAdmin()]
        return [IsAdminOrSuperAdmin()]

    def get(self, request, schedule_id: str):
        item = _repo.find_by_id(schedule_id)
        if not item:
            raise NotFoundException("Schedule not found.")
        if request.user.role == ROLE_DOCTOR and item.get("doctor_id") != request.user.doctor_id:
            raise ForbiddenException("Doctors may only inspect their own schedule.")
        return success_response(data=item, message="Schedule retrieved successfully")

    def patch(self, request, schedule_id: str):
        serializer = ScheduleUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_schedule(request.user, schedule_id, serializer.validated_data)
        return success_response(data=updated, message="Schedule updated successfully")

    def delete(self, request, schedule_id: str):
        existing = _repo.find_by_id(schedule_id)
        if not existing:
            raise NotFoundException("Schedule not found.")
        updated = _repo.update_by_id(schedule_id, {"status": "INACTIVE"})
        return success_response(data=updated, message="Schedule deactivated successfully")


class DoctorSelfScheduleView(APIView):
    permission_classes = [IsDoctor]

    def get(self, request):
        if not request.user.doctor_id:
            raise NotFoundException("Doctor profile not linked to your account.")
        schedule = _repo.find_active_for_doctor(request.user.doctor_id)
        return success_response(data=schedule or {}, message="Doctor schedule retrieved")

    def patch(self, request):
        if not request.user.doctor_id:
            raise NotFoundException("Doctor profile not linked to your account.")
        schedule = _repo.find_active_for_doctor(request.user.doctor_id)
        if not schedule:
            raise NotFoundException("Active schedule not found for doctor.")
        serializer = ScheduleUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Doctors cannot deactivate their entire schedule arbitrarily; policy-restricted fields only
        updates = {k: v for k, v in serializer.validated_data.items() if k != "status"}
        updated = update_schedule(request.user, schedule["id"], updates)
        return success_response(data=updated, message="Doctor schedule updated successfully")


class ScheduleSlotsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        doctor_param = request.query_params.get("doctor_id", "").strip()
        if not doctor_param:
            raise ValidationException("Validation failed", errors={"doctor_id": ["doctor_id is required."]})
        doctor = _doctor_repo.find_by_id_or_slug(doctor_param)
        if not doctor:
            raise NotFoundException("Doctor not found.")
        date_str = request.query_params.get("date", "").strip() or utc_now().strftime("%Y-%m-%d")
        validate_date_str(date_str, "date")
        data = get_doctor_available_slots(doctor["id"], date_str)
        return success_response(data=data, message="Schedule slots retrieved")
