"""URL routes for authentication and user management (SRS 9.2 & 9.3)."""
from django.urls import path
from apps.accounts.views import (
    AdminInviteView,
    AdminProvisionView,
    AdminResendInviteView,
    AdminRevokeInviteView,
    AuthMeView,
    AuthPermissionsView,
    AuthSyncView,
    ClerkWebhookView,
    UserDetailView,
    UserListView,
    UserRoleView,
    UserStatusView,
)

urlpatterns = [
    path("auth/webhooks/clerk", ClerkWebhookView.as_view(), name="clerk-webhook"),
    path("auth/sync", AuthSyncView.as_view(), name="auth-sync"),
    path("auth/me", AuthMeView.as_view(), name="auth-me"),
    path("auth/permissions", AuthPermissionsView.as_view(), name="auth-permissions"),
    path("users", UserListView.as_view(), name="user-list"),
    path("users/me", AuthMeView.as_view(), name="user-me"),
    path("users/admins", AdminProvisionView.as_view(), name="user-admin-provision"),
    path("users/admins/invite", AdminInviteView.as_view(), name="user-admin-invite"),
    path("users/admins/<str:user_id>/resend-invite", AdminResendInviteView.as_view(), name="user-admin-resend-invite"),
    path("users/admins/<str:user_id>/revoke-invite", AdminRevokeInviteView.as_view(), name="user-admin-revoke-invite"),
    path("users/<str:user_id>", UserDetailView.as_view(), name="user-detail"),
    path("users/<str:user_id>/status", UserStatusView.as_view(), name="user-status"),
    path("users/<str:user_id>/role", UserRoleView.as_view(), name="user-role"),
]
