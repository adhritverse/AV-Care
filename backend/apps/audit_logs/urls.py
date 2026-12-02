"""Audit log URL routes."""
from django.urls import path
from apps.audit_logs.views import AuditLogDetailView, AuditLogListView

urlpatterns = [
    path("audit-logs", AuditLogListView.as_view(), name="audit-log-list"),
    path("audit-logs/<str:log_id>", AuditLogDetailView.as_view(), name="audit-log-detail"),
]
