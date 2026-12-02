"""Audit log API views (Super Admin only)."""
from rest_framework.views import APIView
from core.exceptions import NotFoundException
from core.pagination import build_pagination_meta, parse_pagination_params
from core.permissions import IsSuperAdmin
from core.responses import success_response
from apps.audit_logs.repository import AuditLogRepository

_repo = AuditLogRepository()


class AuditLogListView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        page, page_size = parse_pagination_params(request.query_params)
        filters: dict = {}
        if action := request.query_params.get("action"):
            filters["action"] = action.strip()
        if resource_type := request.query_params.get("resource_type"):
            filters["resource_type"] = resource_type.strip()
        if actor_id := request.query_params.get("actor_user_id"):
            filters["actor_user_id"] = actor_id.strip()

        items, total = _repo.find_logs(filters, page=page, page_size=page_size)
        return success_response(
            data=items,
            message="Audit logs retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )


class AuditLogDetailView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request, log_id: str):
        item = _repo.find_by_id(log_id)
        if not item:
            raise NotFoundException("Audit log entry not found.")
        return success_response(data=item, message="Audit log retrieved successfully")
