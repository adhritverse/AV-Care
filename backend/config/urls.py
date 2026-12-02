"""Root URL configuration for AV Care backend."""
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

api_v1_patterns = [
    path("", include("apps.accounts.urls")),
    path("", include("apps.patients.urls")),
    path("", include("apps.doctors.urls")),
    path("", include("apps.departments.urls")),
    path("", include("apps.appointments.urls")),
    path("", include("apps.schedules.urls")),
    path("", include("apps.medical_records.urls")),
    path("", include("apps.notifications.urls")),
    path("", include("apps.dashboard.urls")),
    path("", include("apps.media.urls")),
    path("", include("apps.audit_logs.urls")),
    path("", include("apps.system_settings.urls")),
    path("schema/", SpectacularAPIView.as_view(), name="openapi-schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="openapi-schema"), name="swagger-ui"),
    path("redoc/", SpectacularRedocView.as_view(url_name="openapi-schema"), name="redoc"),
]

urlpatterns = [
    path("api/v1/", include(api_v1_patterns)),
]
