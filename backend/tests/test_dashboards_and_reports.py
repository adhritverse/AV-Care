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
