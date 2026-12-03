"""Role-Based Access Control (RBAC) permissions matching SRS Section 4.5 & 4.6."""
from rest_framework.permissions import BasePermission
from core.authentication import (
    ROLE_ADMIN,
    ROLE_DOCTOR,
    ROLE_PATIENT,
    ROLE_SUPER_ADMIN,
)


def _has_role(request, *roles: str) -> bool:
    user = getattr(request, "user", None)
    return bool(
        user
        and getattr(user, "is_authenticated", False)
        and getattr(user, "status", "ACTIVE") == "ACTIVE"
        and getattr(user, "role", None) in roles
    )


class IsAuthenticatedUser(BasePermission):
    """Allow any active authenticated user."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request, ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_DOCTOR, ROLE_PATIENT)


class IsSuperAdmin(BasePermission):
    """Allow only SUPER_ADMIN users."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request, ROLE_SUPER_ADMIN)


class IsAdminOrSuperAdmin(BasePermission):
    """Allow ADMIN or SUPER_ADMIN users."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request, ROLE_SUPER_ADMIN, ROLE_ADMIN)


class IsDoctor(BasePermission):
    """Allow DOCTOR users."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request, ROLE_DOCTOR)


class IsPatient(BasePermission):
    """Allow PATIENT users."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request, ROLE_PATIENT)


class IsDoctorOrAdmin(BasePermission):
    """Allow DOCTOR, ADMIN, or SUPER_ADMIN users."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request, ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_DOCTOR)


class IsPatientOrAdmin(BasePermission):
    """Allow PATIENT, ADMIN, or SUPER_ADMIN users."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request, ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_PATIENT)


def get_role_capabilities(role: str) -> dict[str, bool]:
    """Return frontend-usable capability flags (authoritative enforcement remains on Django)."""
    return {
        "system_dashboard": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN),
        "manage_administrators": role == ROLE_SUPER_ADMIN,
        "manage_doctors_departments": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN),
        "view_all_patients": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN),
        "view_assigned_patients": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_DOCTOR),
        "manage_own_profile": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_DOCTOR, ROLE_PATIENT),
        "book_appointment": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_PATIENT),
        "view_all_appointments": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN),
        "view_assigned_appointments": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_DOCTOR),
        "approve_reject_appointments": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_DOCTOR),
        "manage_schedules": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_DOCTOR),
        "manage_medical_records": role in (ROLE_SUPER_ADMIN, ROLE_DOCTOR),
        "view_own_records": role == ROLE_PATIENT,
        "analytics": role in (ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_DOCTOR),
        "audit_logs": role == ROLE_SUPER_ADMIN,
        "system_settings": role == ROLE_SUPER_ADMIN,
    }
