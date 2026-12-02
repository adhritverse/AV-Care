"""System settings, health, and contact URLs."""
from django.urls import path
from apps.system_settings.views import HealthCheckView, PublicContactView, SystemSettingsView

urlpatterns = [
    path("health", HealthCheckView.as_view(), name="health-check"),
    path("settings", SystemSettingsView.as_view(), name="system-settings"),
    path("contact", PublicContactView.as_view(), name="public-contact"),
]
