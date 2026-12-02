"""System settings, health check, and public contact views."""
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from core.permissions import IsSuperAdmin
from core.responses import success_response
from core.throttling import PublicContactRateThrottle
from database.connection import check_database_health
from apps.audit_logs.services import record_audit_event
from apps.system_settings.repository import ContactInquiryRepository, SystemSettingsRepository
from apps.system_settings.serializers import ContactInquirySerializer, SettingsBulkUpdateSerializer

_settings_repo = SystemSettingsRepository()
_contact_repo = ContactInquiryRepository()


class HealthCheckView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        db_ok, db_msg = check_database_health()
        payload = {
            "status": "healthy" if db_ok else "degraded",
            "service": "av-care-api",
            "version": "1.0.0",
            "database": db_msg,
        }
        code = status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE
        return success_response(data=payload, message="Health check completed", status_code=code)


class SystemSettingsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        items = _settings_repo.get_all_settings()
        return success_response(data=items, message="System settings retrieved successfully")

    def patch(self, request):
        serializer = SettingsBulkUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = []
        for item in serializer.validated_data["settings"]:
            doc = _settings_repo.upsert_setting(
                key=item["setting_key"],
                value=item["setting_value"],
                category=item.get("category", "general"),
                updated_by=request.user.id,
            )
            updated.append(doc)
        record_audit_event(
            actor_user_id=request.user.id,
            actor_role=request.user.role,
            action="SYSTEM_SETTINGS_UPDATED",
            resource_type="system_settings",
            resource_id="bulk",
            metadata={"keys": [i["setting_key"] for i in serializer.validated_data["settings"]]},
        )
        return success_response(data=updated, message="System settings updated successfully")


class PublicContactView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [PublicContactRateThrottle]

    def post(self, request):
        serializer = ContactInquirySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = _contact_repo.insert_one(
            {
                **serializer.validated_data,
                "status": "RECEIVED",
            }
        )
        return success_response(
            data={"id": created["id"], "status": "RECEIVED"},
            message="Your inquiry has been submitted. Our desk will follow up shortly.",
            status_code=status.HTTP_201_CREATED,
        )
