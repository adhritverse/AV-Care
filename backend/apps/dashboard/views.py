"""Dashboard, analytics, and reports REST views (SRS 9.11 & 9.12)."""
from rest_framework.views import APIView

from core.permissions import (
    IsAdminOrSuperAdmin,
    IsAuthenticatedUser,
    IsDoctor,
    IsPatient,
    IsSuperAdmin,
)
from core.responses import success_response
from core.validators import serialize_doc
from database.connection import get_collection
from apps.dashboard.services import (
    _build_appointment_trends,
    _department_performance,
    _doctor_activity,
    get_admin_dashboard,
    get_appointments_summary,
    get_doctor_dashboard,
    get_patient_dashboard,
    get_reports_overview,
    get_super_admin_dashboard,
)


class SuperAdminDashboardView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        return success_response(data=get_super_admin_dashboard(), message="Super Admin dashboard loaded")


class AdminDashboardView(APIView):
    permission_classes = [IsAdminOrSuperAdmin]

    def get(self, request):
        return success_response(data=get_admin_dashboard(), message="Admin dashboard loaded")


class DoctorDashboardView(APIView):
    permission_classes = [IsDoctor]

    def get(self, request):
        return success_response(data=get_doctor_dashboard(request.user), message="Doctor dashboard loaded")


class PatientDashboardView(APIView):
    permission_classes = [IsPatient]

    def get(self, request):
        return success_response(data=get_patient_dashboard(request.user), message="Patient dashboard loaded")


class AppointmentsSummaryView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        return success_response(data=get_appointments_summary(request.user), message="Appointments summary loaded")


class DashboardAnalyticsView(APIView):
    permission_classes = [IsAdminOrSuperAdmin]

    def get(self, request):
        return success_response(
            data={
                "appointment_trends": _build_appointment_trends({}, days=30),
                "department_performance": _department_performance(),
                "doctor_activity": _doctor_activity(),
                "status_summary": get_appointments_summary(request.user),
            },
            message="Analytics loaded",
        )


class AppointmentsReportView(APIView):
    permission_classes = [IsAdminOrSuperAdmin]

    def get(self, request):
        query: dict = {}
        if start_date := request.query_params.get("start_date"):
            query.setdefault("date", {})["$gte"] = start_date
        if end_date := request.query_params.get("end_date"):
            query.setdefault("date", {})["$lte"] = end_date
        if status_filter := request.query_params.get("status"):
            query["status"] = status_filter.upper()

        appts = [serialize_doc(d) for d in get_collection("appointments").find(query).sort("date", -1).limit(500)]
        summary = get_appointments_summary(request.user)
        return success_response(
            data={"summary": summary, "rows": appts},
            message="Appointments report generated",
        )


class DoctorsReportView(APIView):
    permission_classes = [IsAdminOrSuperAdmin]

    def get(self, request):
        return success_response(
            data={"rows": _doctor_activity()},
            message="Doctors report generated",
        )


class DepartmentsReportView(APIView):
    permission_classes = [IsAdminOrSuperAdmin]

    def get(self, request):
        return success_response(
            data={"rows": _department_performance()},
            message="Departments report generated",
        )


class ReportsOverviewView(APIView):
    permission_classes = [IsAdminOrSuperAdmin]

    def get(self, request):
        overview = get_reports_overview(
            request.user,
            start_date=(request.query_params.get("start_date") or "").strip(),
            end_date=(request.query_params.get("end_date") or "").strip(),
            status_filter=(request.query_params.get("status") or "").strip(),
        )
        return success_response(
            data=overview,
            message="Reports overview generated",
        )
