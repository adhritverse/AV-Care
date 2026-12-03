"""Appointments URL routes (SRS 9.7)."""
from django.urls import path
from apps.appointments.views import (
    AppointmentApproveView,
    AppointmentAvailabilityView,
    AppointmentCancelView,
    AppointmentCompleteView,
    AppointmentDetailView,
    AppointmentHistoryView,
    AppointmentIdempotencyLookupView,
    AppointmentListCreateView,
    AppointmentRejectView,
    AppointmentRescheduleView,
    DoctorMyAppointmentsView,
    PatientMyAppointmentsView,
)

urlpatterns = [
    path("appointments", AppointmentListCreateView.as_view(), name="appointment-list-create"),
    path("appointments/me", PatientMyAppointmentsView.as_view(), name="appointment-patient-me"),
    path("appointments/doctor/me", DoctorMyAppointmentsView.as_view(), name="appointment-doctor-me"),
    path("appointments/availability", AppointmentAvailabilityView.as_view(), name="appointment-availability"),
    path("appointments/lookup", AppointmentIdempotencyLookupView.as_view(), name="appointment-idempotency-lookup"),
    path("appointments/<str:appt_id>", AppointmentDetailView.as_view(), name="appointment-detail"),
    path("appointments/<str:appt_id>/approve", AppointmentApproveView.as_view(), name="appointment-approve"),
    path("appointments/<str:appt_id>/reject", AppointmentRejectView.as_view(), name="appointment-reject"),
    path("appointments/<str:appt_id>/cancel", AppointmentCancelView.as_view(), name="appointment-cancel"),
    path("appointments/<str:appt_id>/reschedule", AppointmentRescheduleView.as_view(), name="appointment-reschedule"),
    path("appointments/<str:appt_id>/complete", AppointmentCompleteView.as_view(), name="appointment-complete"),
    path("appointments/<str:appt_id>/history", AppointmentHistoryView.as_view(), name="appointment-history"),
]
