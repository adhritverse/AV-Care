"""Notification REST views (SRS 9.10)."""
from rest_framework import status
from rest_framework.views import APIView

from core.exceptions import NotFoundException
from core.pagination import build_pagination_meta, parse_pagination_params
from core.permissions import IsAuthenticatedUser
from core.responses import success_response
from apps.notifications.repository import NotificationRepository

_repo = NotificationRepository()


class NotificationListView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        page, page_size = parse_pagination_params(request.query_params)
        unread_only = request.query_params.get("unread_only", "").lower() == "true"
        items, total = _repo.list_for_user(
            request.user.id,
            page=page,
            page_size=page_size,
            unread_only=unread_only,
        )
        return success_response(
            data=items,
            message="Notifications retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )


class NotificationUnreadCountView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        count = _repo.unread_count(request.user.id)
        return success_response(
            data={"unread_count": count},
            message="Unread notification count retrieved",
        )


class NotificationReadView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def patch(self, request, notification_id: str):
        updated = _repo.mark_read(notification_id, request.user.id)
        if not updated:
            raise NotFoundException("Notification not found.")
        return success_response(data=updated, message="Notification marked as read")


class NotificationReadAllView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def post(self, request):
        modified = _repo.mark_all_read(request.user.id)
        return success_response(
            data={"marked_read": modified},
            message="All notifications marked as read",
        )


class NotificationDetailView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def delete(self, request, notification_id: str):
        deleted = _repo.delete_owned(notification_id, request.user.id)
        if not deleted:
            raise NotFoundException("Notification not found.")
        return success_response(
            data={"deleted": True},
            message="Notification deleted",
            status_code=status.HTTP_200_OK,
        )
