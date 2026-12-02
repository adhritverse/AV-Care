"""Doctors URL routes."""
from django.urls import path
from apps.doctors.views import (
    DoctorAppointmentsView,
    DoctorAvailabilityView,
    DoctorDetailView,
    DoctorListCreateView,
    DoctorResendInviteView,
    DoctorRevokeInviteView,
    DoctorSelfProfileView,
)

urlpatterns = [
    path("doctors", DoctorListCreateView.as_view(), name="doctor-list-create"),
    path("doctors/me/profile", DoctorSelfProfileView.as_view(), name="doctor-self-profile"),
    path("doctors/<str:doctor_id>", DoctorDetailView.as_view(), name="doctor-detail"),
    path("doctors/<str:doctor_id>/availability", DoctorAvailabilityView.as_view(), name="doctor-availability"),
    path("doctors/<str:doctor_id>/appointments", DoctorAppointmentsView.as_view(), name="doctor-appointments"),
    path("doctors/<str:doctor_id>/resend-invite", DoctorResendInviteView.as_view(), name="doctor-resend-invite"),
    path("doctors/<str:doctor_id>/revoke-invite", DoctorRevokeInviteView.as_view(), name="doctor-revoke-invite"),
]
