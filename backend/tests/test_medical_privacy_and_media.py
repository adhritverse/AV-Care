"""Medical privacy, IDOR prevention, private media delivery, and notification idempotency tests."""
from apps.notifications.tasks import dispatch_notification_task
from database.connection import get_collection


def test_patient_and_doctor_medical_privacy_enforced(api_client, auth_factory, next_monday_str):
    pat_a = auth_factory("clerk_priv_a", "PATIENT", "Patient A", "priva@avcare.test")
    pat_b = auth_factory("clerk_priv_b", "PATIENT", "Patient B", "privb@avcare.test")
    doc_assigned = auth_factory("clerk_doc_1", "DOCTOR", "Dr. Sarah Jenkins (Demo)", "doc1@avcare.test", link_doctor_slug="dr-sarah-jenkins")
    doc_unrelated = auth_factory("clerk_doc_2", "DOCTOR", "Dr. Michael Chen (Demo)", "doc2@avcare.test", link_doctor_slug="dr-michael-chen")
    admin = auth_factory("clerk_priv_adm", "ADMIN", "Admin Desk", "privadm@avcare.test")

    depts = api_client.get("/api/v1/departments").json()["data"]
    cardio = next(d for d in depts if d["slug"] == "cardiology")

    # Patient A books with doc_assigned
    appt_resp = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": cardio["id"],
            "doctor_id": doc_assigned["doctor_id"],
            "date": next_monday_str,
            "start_time": "11:30",
            "reason": "Chest tightness",
        },
        format="json",
        **pat_a["headers"],
    )
    assert appt_resp.status_code == 201
    appt_id = appt_resp.json()["data"]["id"]

    # Assigned doctor creates a medical record for Patient A
    rec_resp = api_client.post(
        "/api/v1/medical-records",
        data={
            "patient_id": pat_a["patient_id"],
            "appointment_id": appt_id,
            "diagnosis": "Mild hypertension",
            "notes": "Monitor blood pressure daily",
        },
        format="json",
        **doc_assigned["headers"],
    )
    assert rec_resp.status_code == 201
    rec_id = rec_resp.json()["data"]["id"]

    # Patient B CANNOT read Patient A's profile, appointments, or medical record
    assert api_client.get(f"/api/v1/patients/{pat_a['patient_id']}", **pat_b["headers"]).status_code == 403
    assert api_client.get(f"/api/v1/appointments/{appt_id}", **pat_b["headers"]).status_code == 403
    assert api_client.get(f"/api/v1/medical-records/{rec_id}", **pat_b["headers"]).status_code == 403

    # Unrelated doctor CANNOT read or create medical records for Patient A
    assert api_client.get(f"/api/v1/medical-records/{rec_id}", **doc_unrelated["headers"]).status_code == 403
    assert (
        api_client.post(
            "/api/v1/medical-records",
            data={"patient_id": pat_a["patient_id"], "diagnosis": "Unauthorized attempt"},
            format="json",
            **doc_unrelated["headers"],
        ).status_code
        == 403
    )

    # Admin view is policy-limited (clinical diagnosis/notes redacted)
    admin_rec = api_client.get(f"/api/v1/medical-records/{rec_id}", **admin["headers"]).json()["data"]
    assert "diagnosis" not in admin_rec
    assert "notes" not in admin_rec

    # Patient A CAN view own medical record
    pat_a_rec = api_client.get(f"/api/v1/medical-records/{rec_id}", **pat_a["headers"])
    assert pat_a_rec.status_code == 200
    assert pat_a_rec.json()["data"]["diagnosis"] == "Mild hypertension"


def test_private_media_not_publicly_accessible(api_client, auth_factory):
    pat_a = auth_factory("clerk_med_a", "PATIENT", "Patient Med A", "meda@avcare.test")
    pat_b = auth_factory("clerk_med_b", "PATIENT", "Patient Med B", "medb@avcare.test")

    confirm_resp = api_client.post(
        "/api/v1/media/confirm",
        data={
            "public_id": "av-care/private/patient_document/doc_123",
            "purpose": "patient_document",
            "resource_type": "raw",
            "delivery_type": "upload",  # Attempt to pass public delivery_type
            "secure_url": "https://res.cloudinary.com/demo/raw/upload/should-be-stripped.pdf",
            "filename": "lab-report.pdf",
        },
        format="json",
        **pat_a["headers"],
    )
    assert confirm_resp.status_code == 201
    asset = confirm_resp.json()["data"]
    assert asset["is_private"] is True
    assert asset["delivery_type"] == "authenticated"
    assert asset["secure_url"] == ""

    # Unauthenticated request rejected
    assert api_client.get(f"/api/v1/media/{asset['id']}").status_code == 401
    # Another patient rejected
    assert api_client.get(f"/api/v1/media/{asset['id']}", **pat_b["headers"]).status_code == 403


def test_notification_task_retry_does_not_duplicate(auth_factory):
    pat = auth_factory("clerk_notif_1", "PATIENT", "Patient Notif", "notif@avcare.test")
    key = "test-retry-event:patient:123"

    first = dispatch_notification_task(
        user_id=pat["user_id"],
        title="Appointment Update",
        message="Your appointment is confirmed.",
        idempotency_key=key,
        send_email=False,
    )
    second = dispatch_notification_task(
        user_id=pat["user_id"],
        title="Appointment Update",
        message="Your appointment is confirmed.",
        idempotency_key=key,
        send_email=False,
    )
    assert first["created"] is True
    assert second["created"] is False
    assert get_collection("notifications").count_documents({"user_id": pat["user_id"]}) == 1
