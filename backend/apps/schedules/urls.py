"""Schedules URL routes."""
from django.urls import path
from apps.schedules.views import (
    DoctorSelfScheduleView,
    ScheduleDetailView,
    ScheduleListCreateView,
    ScheduleSlotsView,
)

urlpatterns = [
    path("schedules", ScheduleListCreateView.as_view(), name="schedule-list-create"),
    path("schedules/doctor/me", DoctorSelfScheduleView.as_view(), name="schedule-doctor-me"),
    path("schedules/slots", ScheduleSlotsView.as_view(), name="schedule-slots"),
    path("schedules/<str:schedule_id>", ScheduleDetailView.as_view(), name="schedule-detail"),
]
