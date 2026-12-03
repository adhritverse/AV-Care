"""Role-scoped dashboards, reports, health check, and contact inquiry tests."""


def test_dashboards_are_role_scoped(api_client, auth_factory):
    sa = auth_factory("clerk_dash_sa", "SUPER_ADMIN", "SA", "sa@avcare.test")
    admin = auth_factory("clerk_dash_adm", "ADMIN", "Admin", "adm@avcare.test")
    doc = auth_factory("clerk_dash_doc", "DOCTOR", "Dr. Sarah Jenkins (Demo)", "doc@avcare.test", link_doctor_slug="dr-sarah-jenkins")
    pat = auth_factory("clerk_dash_pat", "PATIENT", "Pat", "pat@avcare.test")

    # Role access matrix enforcement
    assert api_client.get("/api/v1/dashboard/super-admin", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/dashboard/super-admin", **admin["headers"]).status_code == 403
    assert api_client.get("/api/v1/dashboard/admin", **admin["headers"]).status_code == 200
    assert api_client.get("/api/v1/dashboard/admin", **doc["headers"]).status_code == 403
    assert api_client.get("/api/v1/dashboard/doctor", **doc["headers"]).status_code == 200
    assert api_client.get("/api/v1/dashboard/doctor", **pat["headers"]).status_code == 403
    assert api_client.get("/api/v1/dashboard/patient", **pat["headers"]).status_code == 200

    # Reports access
    assert api_client.get("/api/v1/reports/appointments", **admin["headers"]).status_code == 200
    assert api_client.get("/api/v1/reports/doctors", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/reports/departments", **pat["headers"]).status_code == 403


def test_health_and_public_contact(api_client):
    health = api_client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["data"]["status"] == "healthy"

    contact = api_client.post(
        "/api/v1/contact",
        data={
            "name": "Jane Visitor",
            "email": "jane@example.com",
            "phone": "+91 9876543210",
            "subject": "Health package inquiry",
            "message": "Could you share eligibility details for the executive checkup?",
        },
        format="json",
    )
    assert contact.status_code == 201
    assert contact.json()["data"]["status"] == "RECEIVED"


def test_reports_overview_and_transient_mongo_error_handling(api_client, auth_factory, monkeypatch):
    from pymongo.errors import ServerSelectionTimeoutError

    sa = auth_factory("clerk_rpt_sa", "SUPER_ADMIN", "SA Report", "sa.rpt@avcare.test")
    pat = auth_factory("clerk_rpt_pat", "PATIENT", "Pat Report", "pat.rpt@avcare.test")

    assert api_client.get("/api/v1/reports/overview", **pat["headers"]).status_code == 403

    ok_resp = api_client.get("/api/v1/reports/overview", **sa["headers"])
    assert ok_resp.status_code == 200
    payload = ok_resp.json()["data"]
    assert "summary" in payload and "rows" in payload and "doctors" in payload and "departments" in payload

    # Transient PyMongo connection/TLS timeout maps cleanly to 503 retryable rather than 500
    def _boom(*_a, **_kw):
        raise ServerSelectionTimeoutError("Simulated Atlas TLS timeout")

    monkeypatch.setattr("apps.dashboard.views.get_reports_overview", _boom)
    err_resp = api_client.get("/api/v1/reports/overview", **sa["headers"])
    assert err_resp.status_code == 503
    assert err_resp.json()["code"] == "DATABASE_UNAVAILABLE"


def test_reports_and_admins_tolerate_malformed_dates(api_client, auth_factory):
    from database.connection import get_collection

    sa = auth_factory("clerk_edge_sa", "SUPER_ADMIN", "SA Edge", "sa.edge@avcare.test")
    get_collection("appointments").insert_one(
        {
            "appointment_reference": "AVC-EDGE-NULL-DATE",
            "patient_id": "p_edge",
            "doctor_id": None,
            "department_id": None,
            "date": None,
            "status": None,
        }
    )
    get_collection("users").insert_one(
        {
            "clerk_user_id": "clerk_edge_adm",
            "name": "Pending Bad Exp",
            "email": "badexp@avcare.test",
            "role": "ADMIN",
            "status": "INVITED",
            "expires_at": 123456,
        }
    )

    assert api_client.get("/api/v1/reports/overview", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/reports/departments", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/reports/doctors", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/reports/appointments", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/users/admins", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/users?page=1", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/notifications/unread-count", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/patients?page=1&page_size=20", **sa["headers"]).status_code == 200


def test_exception_handler_import_separation_and_status_codes():
    import subprocess
    import sys
    from pymongo.errors import ServerSelectionTimeoutError
    from rest_framework.exceptions import AuthenticationFailed, NotFound, PermissionDenied, ValidationError
    from rest_framework.settings import api_settings

    from core.exception_handlers import custom_exception_handler
    from core.exceptions import ServiceUnavailableException, ValidationException

    assert api_settings.EXCEPTION_HANDLER is custom_exception_handler

    # Verify cold import orderings in clean subprocesses never trigger circular ImportError
    for import_stmt in (
        "import rest_framework.views, core.authentication, core.exceptions, core.exception_handlers",
        "import core.authentication, rest_framework.views, core.exception_handlers",
        "import core.exceptions; import sys; assert 'rest_framework.views' not in sys.modules",
    ):
        proc = subprocess.run(
            [
                sys.executable,
                "-c",
                f"import os, django; os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings'); django.setup(); {import_stmt}",
            ],
            capture_output=True,
            text=True,
            timeout=20,
        )
        assert proc.returncode == 0, proc.stderr or proc.stdout

    assert custom_exception_handler(ServiceUnavailableException("JWKS down", code="JWKS_UNAVAILABLE"), {}).status_code == 503
    assert custom_exception_handler(ServerSelectionTimeoutError("timeout"), {}).status_code == 503
    assert custom_exception_handler(ValidationException("bad input"), {}).status_code == 400
    assert custom_exception_handler(ValidationError({"field": ["required"]}), {}).status_code == 400
    assert custom_exception_handler(AuthenticationFailed("expired", code="TOKEN_EXPIRED"), {}).status_code == 401
    assert custom_exception_handler(PermissionDenied("denied"), {}).status_code == 403
    assert custom_exception_handler(NotFound("missing"), {}).status_code == 404
    assert custom_exception_handler(RuntimeError("boom"), {}).status_code == 500
