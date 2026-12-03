"""Dashboard and report URL routes (SRS 9.11 & 9.12)."""
from django.urls import path
from apps.dashboard.views import (
    AdminDashboardView,
    AppointmentsReportView,
    AppointmentsSummaryView,
    DashboardAnalyticsView,
    DepartmentsReportView,
    DoctorDashboardView,
    DoctorsReportView,
    PatientDashboardView,
    ReportsOverviewView,
    SuperAdminDashboardView,
)

urlpatterns = [
    path("dashboard/super-admin", SuperAdminDashboardView.as_view(), name="dashboard-super-admin"),
    path("dashboard/admin", AdminDashboardView.as_view(), name="dashboard-admin"),
    path("dashboard/doctor", DoctorDashboardView.as_view(), name="dashboard-doctor"),
    path("dashboard/patient", PatientDashboardView.as_view(), name="dashboard-patient"),
    path("dashboard/appointments-summary", AppointmentsSummaryView.as_view(), name="dashboard-appointments-summary"),
    path("dashboard/analytics", DashboardAnalyticsView.as_view(), name="dashboard-analytics"),
    path("reports/overview", ReportsOverviewView.as_view(), name="report-overview"),
    path("reports/appointments", AppointmentsReportView.as_view(), name="report-appointments"),
    path("reports/doctors", DoctorsReportView.as_view(), name="report-doctors"),
    path("reports/departments", DepartmentsReportView.as_view(), name="report-departments"),
]
