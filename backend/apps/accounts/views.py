"""Authentication, profile, and user management REST views (SRS 9.2 & 9.3)."""
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from core.authentication import (
    AuthoritativeClerkJWTAuthentication,
    ROLE_ADMIN,
    ROLE_SUPER_ADMIN,
    invalidate_cached_auth_profile,
)
from core.exceptions import ForbiddenException, NotFoundException
from core.pagination import build_pagination_meta, parse_pagination_params
from core.permissions import (
    IsAdminOrSuperAdmin,
    IsAuthenticatedUser,
    IsSuperAdmin,
    get_role_capabilities,
)
from core.responses import success_response
from core.throttling import AuthSyncRateThrottle
from integrations.clerk import verify_clerk_webhook_signature
from apps.accounts.repository import UserRepository
from apps.accounts.serializers import (
    AdminUserUpdateSerializer,
    InviteAdminSerializer,
    ProvisionAdminSerializer,
    SelfProfileUpdateSerializer,
    UserRoleUpdateSerializer,
    UserStatusUpdateSerializer,
)
from apps.accounts.services import (
    build_auth_profile_payload,
    invite_admin_account,
    list_admin_accounts,
    process_clerk_webhook,
    provision_admin_account,
    resend_admin_invitation,
    revoke_admin_invitation,
    sync_authenticated_user,
    update_user_role,
    update_user_status,
)

_user_repo = UserRepository()


class ClerkWebhookView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        verified_payload = verify_clerk_webhook_signature(request.body, dict(request.headers))
        svix_id = request.headers.get("svix-id") or request.headers.get("Svix-Id") or ""
        result = process_clerk_webhook(svix_id, verified_payload)
        return success_response(data=result, message="Webhook processed successfully")


class AuthSyncView(APIView):
    authentication_classes = [AuthoritativeClerkJWTAuthentication]
    permission_classes = [IsAuthenticatedUser]
    throttle_classes = [AuthSyncRateThrottle]

    def post(self, request):
        data = sync_authenticated_user(request.user)
        return success_response(data=data, message="Authenticated user synchronized")


class AuthMeView(APIView):
    authentication_classes = [AuthoritativeClerkJWTAuthentication]
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        return success_response(
            data=build_auth_profile_payload(request.user),
            message="Authenticated profile retrieved",
        )

    def patch(self, request):
        serializer = SelfProfileUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Explicitly ignore any role/status fields even if injected
        updates = {
            k: v
            for k, v in serializer.validated_data.items()
            if k in ("name", "phone")
        }
        updated = _user_repo.update_by_id(request.user.id, updates)
        if updated:
            request.user.name = updated.get("name", request.user.name)
            request.user.phone = updated.get("phone", request.user.phone)
            invalidate_cached_auth_profile(request.user.clerk_user_id)
        return success_response(
            data=build_auth_profile_payload(request.user),
            message="Profile updated successfully",
        )


class AuthPermissionsView(APIView):
    authentication_classes = [AuthoritativeClerkJWTAuthentication]
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        return success_response(
            data={
                "role": request.user.role,
                "capabilities": get_role_capabilities(request.user.role),
            },
            message="Permissions retrieved",
        )


class UserListView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        page, page_size = parse_pagination_params(request.query_params)
        items, total = _user_repo.find_filtered(
            role=request.query_params.get("role", ""),
            status_filter=request.query_params.get("status", ""),
            search=request.query_params.get("search", ""),
            page=page,
            page_size=page_size,
        )
        return success_response(
            data=items,
            message="Users retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )


class UserDetailView(APIView):
    permission_classes = [IsAdminOrSuperAdmin]

    def _get_accessible_user(self, actor, user_id: str) -> dict:
        target = _user_repo.find_by_id(user_id)
        if not target:
            raise NotFoundException("User not found.")
        if actor.role == ROLE_ADMIN and target.get("role") in (ROLE_SUPER_ADMIN, ROLE_ADMIN):
            if target["id"] != actor.id:
                raise ForbiddenException("Admin cannot access or modify administrator accounts.")
        return target

    def get(self, request, user_id: str):
        target = self._get_accessible_user(request.user, user_id)
        return success_response(data=target, message="User retrieved successfully")

    def patch(self, request, user_id: str):
        target = self._get_accessible_user(request.user, user_id)
        serializer = AdminUserUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = _user_repo.update_by_id(user_id, serializer.validated_data)
        invalidate_cached_auth_profile(target.get("clerk_user_id", ""))
        return success_response(data=updated, message="User updated successfully")


class UserStatusView(APIView):
    permission_classes = [IsSuperAdmin]

    def patch(self, request, user_id: str):
        serializer = UserStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_user_status(request.user, user_id, serializer.validated_data["status"])
        return success_response(data=updated, message="User status updated successfully")


class UserRoleView(APIView):
    permission_classes = [IsSuperAdmin]

    def patch(self, request, user_id: str):
        serializer = UserRoleUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_user_role(request.user, user_id, serializer.validated_data["role"])
        return success_response(data=updated, message="User role updated successfully")


class AdminProvisionView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        admins = list_admin_accounts()
        return success_response(data=admins, message="Administrators retrieved successfully")

    def post(self, request):
        if request.data.get("clerk_user_id"):
            serializer = ProvisionAdminSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            created = provision_admin_account(request.user, serializer.validated_data)
            return success_response(
                data=created,
                message="Administrator account provisioned successfully",
                status_code=status.HTTP_201_CREATED,
            )

        serializer = InviteAdminSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = invite_admin_account(request.user, serializer.validated_data)
        return success_response(
            data=result,
            message=result.get("message", "Administrator invited successfully"),
            status_code=status.HTTP_201_CREATED,
        )


class AdminInviteView(APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request):
        serializer = InviteAdminSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = invite_admin_account(request.user, serializer.validated_data)
        return success_response(
            data=result,
            message=result.get("message", "Administrator invited successfully"),
            status_code=status.HTTP_201_CREATED,
        )


class AdminResendInviteView(APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request, user_id: str):
        result = resend_admin_invitation(request.user, user_id)
        return success_response(
            data=result,
            message=result.get("message", "Administrator invitation resent"),
        )


class AdminRevokeInviteView(APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request, user_id: str):
        updated = revoke_admin_invitation(request.user, user_id)
        return success_response(
            data=updated,
            message="Administrator invitation revoked",
        )
