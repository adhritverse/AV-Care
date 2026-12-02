"""Patients URL routes."""
from django.urls import path
from apps.patients.views import (
    PatientAppointmentsView,
    PatientDetailView,
    PatientListCreateView,
    PatientMeView,
)

urlpatterns = [
    path("patients", PatientListCreateView.as_view(), name="patient-list-create"),
    path("patients/me", PatientMeView.as_view(), name="patient-me"),
    path("patients/<str:patient_id>", PatientDetailView.as_view(), name="patient-detail"),
    path("patients/<str:patient_id>/appointments", PatientAppointmentsView.as_view(), name="patient-appointments"),
]
