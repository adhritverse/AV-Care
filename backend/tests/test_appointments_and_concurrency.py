"""Appointment workflow, atomic concurrency, cancellation, and safe rescheduling tests."""
from concurrent.futures import ThreadPoolExecutor
from database.connection import get_collection


def _get_seeded_dept_and_doctor(api_client):
    depts = api_client.get("/api/v1/departments").json()["data"]
    cardiology = next(d for d in depts if d["slug"] == "cardiology")
    docs = api_client.get(f"/api/v1/departments/{cardiology['id']}/doctors").json()["data"]
    return cardiology, docs[0]


def test_concurrent_booking_prevents_double_reservation(api_client, auth_factory, next_monday_str):
    dept, doctor = _get_seeded_dept_and_doctor(api_client)
    pat1 = auth_factory("clerk_conc_1", "PATIENT", "Patient One", "p1@avcare.test")
    pat2 = auth_factory("clerk_conc_2", "PATIENT", "Patient Two", "p2@avcare.test")
    pat3 = auth_factory("clerk_conc_3", "PATIENT", "Patient Three", "p3@avcare.test")

    def _book(pat):
        from rest_framework.test import APIClient

        client = APIClient()
        return client.post(
            "/api/v1/appointments",
            data={
                "department_id": dept["id"],
                "doctor_id": doctor["id"],
                "date": next_monday_str,
                "start_time": "09:00",
                "reason": "Cardiology evaluation",
            },
            format="json",
            **pat["headers"],
        )

    with ThreadPoolExecutor(max_workers=3) as pool:
        responses = list(pool.map(_book, [pat1, pat2, pat3]))

    codes = sorted(r.status_code for r in responses)
    assert codes == [201, 409, 409]
    assert get_collection("appointments").count_documents({"doctor_id": doctor["id"], "date": next_monday_str, "start_time": "09:00"}) == 1
    assert get_collection("slot_reservations").count_documents({"doctor_id": doctor["id"], "date": next_monday_str, "start_time": "09:00"}) == 1


def test_booking_approval_cancellation_releases_slot(api_client, auth_factory, next_monday_str):
    dept, doctor = _get_seeded_dept_and_doctor(api_client)
    admin = auth_factory("clerk_admin_bk", "ADMIN", "Admin Desk", "adminbk@avcare.test")
    pat1 = auth_factory("clerk_pat_bk1", "PATIENT", "Patient A", "pata@avcare.test")
    pat2 = auth_factory("clerk_pat_bk2", "PATIENT", "Patient B", "patb@avcare.test")

    # Book 09:30
    book_resp = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept["id"],
            "doctor_id": doctor["id"],
            "date": next_monday_str,
            "start_time": "09:30",
            "reason": "Annual checkup",
        },
        format="json",
        **pat1["headers"],
    )
    assert book_resp.status_code == 201
    appt = book_resp.json()["data"]
    assert appt["appointment_reference"].startswith("AVC-")
    assert appt["status"] == "PENDING"

    # Slot 09:30 is no longer in available_slots
    avail_resp = api_client.get(f"/api/v1/appointments/availability?doctor_id={doctor['id']}&date={next_monday_str}")
    avail_times = {s["start_time"] for s in avail_resp.json()["data"]["available_slots"]}
    assert "09:30" not in avail_times

    # Admin approves
    app_resp = api_client.post(
        f"/api/v1/appointments/{appt['id']}/approve",
        data={"reason": "Confirmed"},
        format="json",
        **admin["headers"],
    )
    assert app_resp.status_code == 200
    assert app_resp.json()["data"]["status"] == "APPROVED"

    # Patient cancels -> slot 09:30 is released!
    cancel_resp = api_client.post(
        f"/api/v1/appointments/{appt['id']}/cancel",
        data={"reason": "Schedule conflict"},
        format="json",
        **pat1["headers"],
    )
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["data"]["status"] == "CANCELLED"

    # Patient 2 can now book 09:30!
    rebook_resp = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept["id"],
            "doctor_id": doctor["id"],
            "date": next_monday_str,
            "start_time": "09:30",
            "reason": "Follow-up consultation",
        },
        format="json",
        **pat2["headers"],
    )
    assert rebook_resp.status_code == 201


def test_failed_reschedule_preserves_original_and_successful_reschedule_releases_old(
    api_client, auth_factory, next_monday_str
):
    dept, doctor = _get_seeded_dept_and_doctor(api_client)
    pat1 = auth_factory("clerk_pat_rs1", "PATIENT", "Patient R1", "r1@avcare.test")
    pat2 = auth_factory("clerk_pat_rs2", "PATIENT", "Patient R2", "r2@avcare.test")

    appt1 = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept["id"],
            "doctor_id": doctor["id"],
            "date": next_monday_str,
            "start_time": "10:00",
            "reason": "Consultation 1",
        },
        format="json",
        **pat1["headers"],
    ).json()["data"]

    # Patient 2 occupies 10:30
    api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept["id"],
            "doctor_id": doctor["id"],
            "date": next_monday_str,
            "start_time": "10:30",
            "reason": "Consultation 2",
        },
        format="json",
        **pat2["headers"],
    )

    # Patient 1 tries to reschedule into occupied 10:30 -> MUST fail and preserve 10:00!
    fail_resched = api_client.post(
        f"/api/v1/appointments/{appt1['id']}/reschedule",
        data={"date": next_monday_str, "start_time": "10:30", "reason": "Try occupied slot"},
        format="json",
        **pat1["headers"],
    )
    assert fail_resched.status_code == 409

    # Verify original appointment and reservation at 10:00 are untouched
    check_appt = api_client.get(f"/api/v1/appointments/{appt1['id']}", **pat1["headers"]).json()["data"]
    assert check_appt["start_time"] == "10:00"
    assert check_appt["status"] == "PENDING"

    # Now Patient 1 reschedules to open slot 11:00 -> succeeds and frees 10:00
    ok_resched = api_client.post(
        f"/api/v1/appointments/{appt1['id']}/reschedule",
        data={"date": next_monday_str, "start_time": "11:00", "reason": "Prefer 11 AM"},
        format="json",
        **pat1["headers"],
    )
    assert ok_resched.status_code == 200
    assert ok_resched.json()["data"]["start_time"] == "11:00"

    avail_resp = api_client.get(f"/api/v1/appointments/availability?doctor_id={doctor['id']}&date={next_monday_str}")
    avail_times = {s["start_time"] for s in avail_resp.json()["data"]["available_slots"]}
    assert "10:00" in avail_times
    assert "11:00" not in avail_times


def test_end_to_end_doctor_onboarding_booking_assignment_and_isolation(
    api_client, auth_factory, monkeypatch, next_monday_str
):
    """
    End-to-end test covering Parts 1-7:
    - Admin creates Doctor -> Clerk invitation generated, role=DOCTOR, status=INVITED, zero passwords stored.
    - Pending Doctor cannot access /doctor/dashboard (401).
    - Doctor accepts Clerk invite -> /auth/sync binds clerk_user_id, activates role=DOCTOR + resolves doctor_id.
    - Doctor accesses /doctor/dashboard (200) and cannot access /admin or /super-admin dashboards (403).
    - Duplicate doctor email rejected cleanly (409); expired/resend/revoke invite flows enforced cleanly.
    - Patient books appointment -> linked to exact doctor_id, Doctor notified in-app & sees in dashboard.
    - Another Doctor gets 403 on appointment, history, /complete, and patient detail.
    - Doctor completes appointment -> Patient sees COMPLETED; cancellation/reschedule release slots cleanly.
    """
    from datetime import timedelta
    from bson import ObjectId
    from core.validators import utc_now
    from tests.conftest import make_clerk_jwt

    dept, _ = _get_seeded_dept_and_doctor(api_client)
    admin = auth_factory("clerk_adm_doc_flow", "ADMIN", "Clinic Admin", "admin.docflow@avcare.test")
    doctor_two = auth_factory(
        "clerk_doc_two",
        "DOCTOR",
        "Dr. Second Clinician",
        "doc2@avcare.test",
        link_doctor_slug="dr-arjun-mehta",
    )

    invite_calls = []
    revoke_calls = []

    def _fake_find_clerk(email):
        if email == "existing.doctor@avcare.test":
            return {"id": "clerk_existing_doc_99", "email_addresses": [{"email_address": email}]}
        return None

    def _fake_create_invite(*, email, redirect_url, public_metadata=None, expires_in_days=7):
        inv_id = f"inv_doc_{len(invite_calls) + 1}"
        invite_calls.append({"id": inv_id, "email": email, "redirect_url": redirect_url, "meta": public_metadata or {}})
        return {"id": inv_id, "email_address": email, "status": "pending"}

    def _fake_revoke_invite(inv_id):
        revoke_calls.append(inv_id)
        return True

    monkeypatch.setattr("apps.accounts.services.find_clerk_user_by_email", _fake_find_clerk)
    monkeypatch.setattr("apps.accounts.services.create_clerk_invitation", _fake_create_invite)
    monkeypatch.setattr("apps.accounts.services.revoke_clerk_invitation", _fake_revoke_invite)

    # 1. Admin creates Doctor via POST /api/v1/doctors
    create_resp = api_client.post(
        "/api/v1/doctors",
        data={
            "name": "Dr. Kavita Rao",
            "email": "Kavita.Rao@avcare.test",
            "phone": "+919900112233",
            "qualification": "DM Cardiology",
            "specialization": "Interventional Cardiology",
            "department_id": dept["id"],
            "experience": "11 years",
            "biography": "Senior cardiologist.",
        },
        format="json",
        **admin["headers"],
    )
    assert create_resp.status_code == 201
    doc_data = create_resp.json()["data"]
    doc1_id = doc_data["id"]
    assert doc_data["email"] == "kavita.rao@avcare.test"
    assert doc_data["account_status"] == "INVITED"
    assert doc_data["invitation_status"] == "PENDING"
    assert doc_data["invitation_mode"] == "INVITED"
    assert len(invite_calls) == 1
    assert invite_calls[0]["meta"]["av_care_invited_role"] == "DOCTOR"

    # Public GET /api/v1/doctors must NOT leak private email
    pub_list = api_client.get("/api/v1/doctors").json()["data"]
    pub_doc = next(d for d in pub_list if d["id"] == doc1_id)
    assert "email" not in pub_doc

    # Authenticated Admin GET /api/v1/doctors DOES include onboarding state
    adm_list = api_client.get("/api/v1/doctors", **admin["headers"]).json()["data"]
    adm_doc = next(d for d in adm_list if d["id"] == doc1_id)
    assert adm_doc["account_status"] == "INVITED"
    assert adm_doc["email"] == "kavita.rao@avcare.test"

    # Zero password fields saved in MongoDB users or doctors
    raw_user = get_collection("users").find_one({"email": "kavita.rao@avcare.test"})
    assert raw_user is not None
    assert raw_user["role"] == "DOCTOR"
    assert raw_user["status"] == "INVITED"
    assert str(raw_user["_id"]) == doc_data["user_id"]
    assert "password" not in raw_user and "password_hash" not in raw_user

    # 2. Duplicate Doctor email returns 409 without duplicate Clerk call
    dup_resp = api_client.post(
        "/api/v1/doctors",
        data={
            "name": "Duplicate Doctor",
            "email": "kavita.rao@avcare.test",
            "qualification": "MD",
            "specialization": "Cardiology",
            "department_id": dept["id"],
            "experience": "5 years",
        },
        format="json",
        **admin["headers"],
    )
    assert dup_resp.status_code == 409
    assert len(invite_calls) == 1

    # 3. Pending Doctor cannot access /doctor/dashboard before accepting invite
    pending_token = make_clerk_jwt(raw_user["clerk_user_id"], email="kavita.rao@avcare.test", name="Dr. Kavita Rao")
    assert (
        api_client.get("/api/v1/dashboard/doctor", HTTP_AUTHORIZATION=f"Bearer {pending_token}").status_code
        == 401
    )

    # 4. Doctor completes Clerk password setup & logs in -> /auth/sync links clerk_user_id + doctor_id
    clerk_directory = {
        "clerk_doc_kavita_live": {
            "id": "clerk_doc_kavita_live",
            "first_name": "Kavita",
            "last_name": "Rao",
            "email_addresses": [
                {"email_address": "kavita.rao@avcare.test", "verification": {"status": "verified"}}
            ],
        },
        "clerk_doc_expired": {
            "id": "clerk_doc_expired",
            "first_name": "Expired",
            "last_name": "Doctor",
            "email_addresses": [
                {"email_address": "expired.doc@avcare.test", "verification": {"status": "verified"}}
            ],
        },
    }
    monkeypatch.setattr("integrations.clerk.fetch_clerk_user", lambda cid: clerk_directory.get(cid))

    doc1_token = make_clerk_jwt("clerk_doc_kavita_live", email="kavita.rao@avcare.test", name="Dr. Kavita Rao")
    sync_resp = api_client.post("/api/v1/auth/sync", HTTP_AUTHORIZATION=f"Bearer {doc1_token}")
    assert sync_resp.status_code == 200
    synced = sync_resp.json()["data"]
    assert synced["role"] == "DOCTOR"
    assert synced["status"] == "ACTIVE"
    assert synced["doctor_id"] == doc1_id
    assert synced["clerk_user_id"] == "clerk_doc_kavita_live"

    # Doctor cannot access Admin or Super Admin dashboards (403)
    doc1_headers = {"HTTP_AUTHORIZATION": f"Bearer {doc1_token}"}
    assert api_client.get("/api/v1/dashboard/doctor", **doc1_headers).status_code == 200
    assert api_client.get("/api/v1/dashboard/admin", **doc1_headers).status_code == 403
    assert api_client.get("/api/v1/dashboard/super-admin", **doc1_headers).status_code == 403

    # 5. Patient books an appointment with Dr. Kavita Rao
    patient = auth_factory("clerk_pat_docflow", "PATIENT", "Meera Kapoor", "meera@avcare.test")
    # Invalid / outside-hours slot rejected
    bad_slot = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept["id"],
            "doctor_id": doc1_id,
            "date": next_monday_str,
            "start_time": "13:00",  # Break window in default schedule
            "reason": "Lunch slot test",
        },
        format="json",
        **patient["headers"],
    )
    assert bad_slot.status_code == 400

    book_resp = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept["id"],
            "doctor_id": doc1_id,
            "date": next_monday_str,
            "start_time": "10:30",
            "reason": "Annual cardiac checkup",
        },
        format="json",
        **patient["headers"],
    )
    assert book_resp.status_code == 201
    appt = book_resp.json()["data"]
    appt_id = appt["id"]
    assert appt["doctor_id"] == doc1_id
    assert appt["doctor_user_id"] == synced["id"]
    assert appt["status"] == "PENDING"

    # Concurrent / duplicate slot attempt blocked cleanly (409)
    other_pat = auth_factory("clerk_pat_dup_slot", "PATIENT", "Other Patient", "otherpat@avcare.test")
    assert (
        api_client.post(
            "/api/v1/appointments",
            data={
                "department_id": dept["id"],
                "doctor_id": doc1_id,
                "date": next_monday_str,
                "start_time": "10:30",
                "reason": "Duplicate slot attempt",
            },
            format="json",
            **other_pat["headers"],
        ).status_code
        == 409
    )

    # 6. Doctor receives in-app notification & sees appointment in Dashboard + Queue
    notif_resp = api_client.get("/api/v1/notifications", **doc1_headers)
    assert notif_resp.status_code == 200
    assert any(n["related_resource_id"] == appt_id for n in notif_resp.json()["data"])

    doc_dash = api_client.get("/api/v1/dashboard/doctor", **doc1_headers).json()["data"]
    assert doc_dash["metrics"]["pending_appointments"] == 1
    assert any(a["id"] == appt_id for a in doc_dash["pending_requests"])
    assert doc_dash["doctor_profile"]["id"] == doc1_id

    # Doctor views appointment detail, history, and authorized patient chart
    assert api_client.get(f"/api/v1/appointments/{appt_id}", **doc1_headers).status_code == 200
    assert api_client.get(f"/api/v1/appointments/{appt_id}/history", **doc1_headers).status_code == 200
    assert api_client.get(f"/api/v1/patients/{appt['patient_id']}", **doc1_headers).status_code == 200

    # 7. Second Doctor is strictly forbidden (403) from viewing/completing/inspecting this patient/appt
    assert api_client.get(f"/api/v1/appointments/{appt_id}", **doctor_two["headers"]).status_code == 403
    assert api_client.get(f"/api/v1/appointments/{appt_id}/history", **doctor_two["headers"]).status_code == 403
    assert api_client.get(f"/api/v1/doctors/{doc1_id}/appointments", **doctor_two["headers"]).status_code == 403
    assert api_client.get(f"/api/v1/patients/{appt['patient_id']}", **doctor_two["headers"]).status_code == 403

    # 8. Admin approves -> Doctor completes -> Patient sees COMPLETED & Doctor sees completed_list
    assert (
        api_client.post(f"/api/v1/appointments/{appt_id}/approve", data={}, format="json", **admin["headers"]).status_code
        == 200
    )
    doc_dash_approved = api_client.get("/api/v1/dashboard/doctor", **doc1_headers).json()["data"]
    assert doc_dash_approved["metrics"]["upcoming_appointments"] == 1
    assert any(a["id"] == appt_id for a in doc_dash_approved["upcoming_list"])

    # Another doctor cannot complete Doc1's appointment
    assert (
        api_client.post(
            f"/api/v1/appointments/{appt_id}/complete",
            data={"status": "COMPLETED"},
            format="json",
            **doctor_two["headers"],
        ).status_code
        == 403
    )

    comp_resp = api_client.post(
        f"/api/v1/appointments/{appt_id}/complete",
        data={"status": "COMPLETED", "diagnosis": "Normal sinus rhythm", "consultation_notes": "Follow-up 6m"},
        format="json",
        **doc1_headers,
    )
    assert comp_resp.status_code == 200
    assert comp_resp.json()["data"]["status"] == "COMPLETED"

    pat_appts = api_client.get("/api/v1/appointments/me", **patient["headers"]).json()["data"]
    assert any(a["id"] == appt_id and a["status"] == "COMPLETED" for a in pat_appts)

    doc_dash_done = api_client.get("/api/v1/dashboard/doctor", **doc1_headers).json()["data"]
    assert doc_dash_done["metrics"]["completed_appointments"] == 1
    assert any(a["id"] == appt_id for a in doc_dash_done["completed_list"])

    # 9. Reschedule & Cancel workflow updates Doctor dashboard cancelled_list
    second_book = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept["id"],
            "doctor_id": doc1_id,
            "date": next_monday_str,
            "start_time": "11:00",
            "reason": "Second visit",
        },
        format="json",
        **patient["headers"],
    ).json()["data"]
    resched_resp = api_client.post(
        f"/api/v1/appointments/{second_book['id']}/reschedule",
        data={"date": next_monday_str, "start_time": "11:30", "reason": "Morning conflict"},
        format="json",
        **patient["headers"],
    )
    assert resched_resp.status_code == 200
    assert resched_resp.json()["data"]["status"] == "RESCHEDULE_REQUESTED"
    cancel_resp = api_client.post(
        f"/api/v1/appointments/{second_book['id']}/cancel",
        data={"reason": "Unable to attend"},
        format="json",
        **patient["headers"],
    )
    assert cancel_resp.status_code == 200
    doc_dash_cancel = api_client.get("/api/v1/dashboard/doctor", **doc1_headers).json()["data"]
    assert doc_dash_cancel["metrics"]["cancelled_appointments"] == 1
    assert any(a["id"] == second_book["id"] for a in doc_dash_cancel["cancelled_list"])

    # 10. Expired, Resend, Revoke, and Existing-Clerk Doctor Onboarding checks
    exp_doc = api_client.post(
        "/api/v1/doctors",
        data={
            "name": "Dr. Expired Invite",
            "email": "expired.doc@avcare.test",
            "qualification": "MBBS",
            "specialization": "General",
            "department_id": dept["id"],
            "experience": "4 years",
        },
        format="json",
        **admin["headers"],
    ).json()["data"]
    get_collection("users").update_one(
        {"_id": ObjectId(exp_doc["user_id"])},
        {"$set": {"expires_at": utc_now() - timedelta(hours=1)}},
    )
    exp_token = make_clerk_jwt("clerk_doc_expired", email="expired.doc@avcare.test", name="Dr. Expired Invite")
    assert api_client.post("/api/v1/auth/sync", HTTP_AUTHORIZATION=f"Bearer {exp_token}").status_code == 401

    # Resend re-activates pending invite & revokes prior
    resend_doc_resp = api_client.post(f"/api/v1/doctors/{exp_doc['id']}/resend-invite", **admin["headers"])
    assert resend_doc_resp.status_code == 200
    assert len(revoke_calls) == 1

    # Revoke invite disables doctor account & prevents new bookings
    revoke_doc_resp = api_client.post(f"/api/v1/doctors/{exp_doc['id']}/revoke-invite", **admin["headers"])
    assert revoke_doc_resp.status_code == 200
    assert revoke_doc_resp.json()["data"]["status"] == "INACTIVE"
    assert revoke_doc_resp.json()["data"]["invitation_status"] == "REVOKED"
    assert (
        api_client.post(
            "/api/v1/appointments",
            data={
                "department_id": dept["id"],
                "doctor_id": exp_doc["id"],
                "date": next_monday_str,
                "start_time": "09:30",
                "reason": "Revoked doctor check",
            },
            format="json",
            **patient["headers"],
        ).status_code
        == 404
    )

    # Existing Clerk account links without duplicate Clerk invitation
    inv_before = len(invite_calls)
    existing_doc_resp = api_client.post(
        "/api/v1/doctors",
        data={
            "name": "Dr. Existing Clerk",
            "email": "existing.doctor@avcare.test",
            "qualification": "MD",
            "specialization": "Cardiology",
            "department_id": dept["id"],
            "experience": "8 years",
        },
        format="json",
        **admin["headers"],
    )
    assert existing_doc_resp.status_code == 201
    assert existing_doc_resp.json()["data"]["invitation_mode"] == "LINKED_EXISTING_CLERK"
    assert existing_doc_resp.json()["data"]["account_status"] == "ACTIVE"
    assert len(invite_calls) == inv_before


def test_assigned_doctor_can_confirm_and_reject_with_ownership_enforcement(
    api_client, auth_factory, next_monday_str
):
    dept, doctor1 = _get_seeded_dept_and_doctor(api_client)
    doc1_auth = auth_factory(
        "clerk_doc_decide_1",
        "DOCTOR",
        doctor1["name"],
        "doc.decide1@avcare.test",
        link_doctor_slug=doctor1["slug"],
    )
    doc2_auth = auth_factory(
        "clerk_doc_decide_2",
        "DOCTOR",
        "Dr. Arjun Mehta",
        "doc.decide2@avcare.test",
        link_doctor_slug="dr-arjun-mehta",
    )
    patient = auth_factory("clerk_pat_decide", "PATIENT", "Patient Decide", "pat.decide@avcare.test")
    admin = auth_factory("clerk_adm_decide", "ADMIN", "Admin Decide", "adm.decide@avcare.test")

    # 1. Patient books slot 10:00 with Doctor 1 -> starts PENDING
    book_a = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept["id"],
            "doctor_id": doctor1["id"],
            "date": next_monday_str,
            "start_time": "10:00",
            "reason": "Chest evaluation",
        },
        format="json",
        **patient["headers"],
    )
    assert book_a.status_code == 201
    appt_a_id = book_a.json()["data"]["id"]
    assert book_a.json()["data"]["status"] == "PENDING"

    # 2. Unassigned doctor cannot confirm or reject (even passing spoofed doctor_id)
    assert (
        api_client.post(
            f"/api/v1/appointments/{appt_a_id}/approve",
            data={"doctor_id": doctor1["id"], "reason": "Spoof attempt"},
            format="json",
            **doc2_auth["headers"],
        ).status_code
        == 403
    )
    assert (
        api_client.post(
            f"/api/v1/appointments/{appt_a_id}/reject",
            data={"doctor_id": doctor1["id"], "reason": "Unauthorized reject"},
            format="json",
            **doc2_auth["headers"],
        ).status_code
        == 403
    )
    # Patient cannot confirm/reject own appointment
    assert (
        api_client.post(
            f"/api/v1/appointments/{appt_a_id}/approve",
            data={},
            format="json",
            **patient["headers"],
        ).status_code
        == 403
    )

    # 3. Assigned Doctor 1 confirms Appointment A -> status APPROVED + Patient notified
    confirm_resp = api_client.post(
        f"/api/v1/appointments/{appt_a_id}/approve",
        data={"reason": "Confirmed by assigned cardiologist"},
        format="json",
        **doc1_auth["headers"],
    )
    assert confirm_resp.status_code == 200
    assert confirm_resp.json()["data"]["status"] == "APPROVED"
    assert confirm_resp.json()["data"]["history"][-1]["changed_by_role"] == "DOCTOR"

    pat_appts = api_client.get("/api/v1/appointments/me", **patient["headers"]).json()["data"]
    assert any(a["id"] == appt_a_id and a["status"] == "APPROVED" for a in pat_appts)

    pat_notifs = api_client.get("/api/v1/notifications", **patient["headers"]).json()["data"]
    assert any(
        n["related_resource_id"] == appt_a_id and "Appointment Confirmed" in n["title"]
        for n in pat_notifs
    )

    # Assigned Doctor can still complete confirmed appointment cleanly
    assert (
        api_client.post(
            f"/api/v1/appointments/{appt_a_id}/complete",
            data={"status": "COMPLETED"},
            format="json",
            **doc1_auth["headers"],
        ).status_code
        == 200
    )

    # 4. Patient books slot 10:30 -> Assigned Doctor rejects with reason -> slot freed + Patient sees explanation
    book_b = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept["id"],
            "doctor_id": doctor1["id"],
            "date": next_monday_str,
            "start_time": "10:30",
            "reason": "Follow-up visit",
        },
        format="json",
        **patient["headers"],
    )
    assert book_b.status_code == 201
    appt_b_id = book_b.json()["data"]["id"]

    reject_resp = api_client.post(
        f"/api/v1/appointments/{appt_b_id}/reject",
        data={"reason": "Emergency surgical duty during this slot"},
        format="json",
        **doc1_auth["headers"],
    )
    assert reject_resp.status_code == 200
    assert reject_resp.json()["data"]["status"] == "REJECTED"
    assert reject_resp.json()["data"]["rejection_reason"] == "Emergency surgical duty during this slot"

    pat_detail_b = api_client.get(f"/api/v1/appointments/{appt_b_id}", **patient["headers"]).json()["data"]
    assert pat_detail_b["status"] == "REJECTED"
    assert "Emergency surgical duty" in pat_detail_b["rejection_reason"]

    pat_notifs_after = api_client.get("/api/v1/notifications", **patient["headers"]).json()["data"]
    assert any(
        n["related_resource_id"] == appt_b_id and "Emergency surgical duty" in n["message"]
        for n in pat_notifs_after
    )

    # Released slot 10:30 is available for booking again & Admin override still works
    book_c = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept["id"],
            "doctor_id": doctor1["id"],
            "date": next_monday_str,
            "start_time": "10:30",
            "reason": "Rebooked slot",
        },
        format="json",
        **patient["headers"],
    )
    assert book_c.status_code == 201
    assert (
        api_client.post(
            f"/api/v1/appointments/{book_c.json()['data']['id']}/approve",
            data={"reason": "Admin override"},
            format="json",
            **admin["headers"],
        ).status_code
        == 200
    )


def test_booking_idempotency_key_deduplicates_and_supports_lookup(
    api_client, auth_factory, next_monday_str
):
    from rest_framework.test import APIClient

    dept, doctor1 = _get_seeded_dept_and_doctor(api_client)
    pat1 = auth_factory("clerk_idem_1", "PATIENT", "Idem Patient 1", "idem1@avcare.test")
    pat2 = auth_factory("clerk_idem_2", "PATIENT", "Idem Patient 2", "idem2@avcare.test")

    key = "req-idem-patient1-1100"
    payload = {
        "department_id": dept["id"],
        "doctor_id": doctor1["id"],
        "date": next_monday_str,
        "start_time": "11:00",
        "reason": "Idempotent checkup",
    }

    # Unpersisted lookup returns found=False cleanly
    pre_lookup = api_client.get(
        f"/api/v1/appointments/lookup?idempotency_key={key}",
        **pat1["headers"],
    )
    assert pre_lookup.status_code == 200
    assert pre_lookup.json()["data"]["found"] is False

    # First booking creates record cleanly
    first = api_client.post(
        "/api/v1/appointments",
        data=payload,
        format="json",
        HTTP_X_IDEMPOTENCY_KEY=key,
        **pat1["headers"],
    )
    assert first.status_code == 201
    created = first.json()["data"]

    # Lookup as owner recovers persisted booking; another patient cannot see it
    post_lookup = api_client.get(
        f"/api/v1/appointments/lookup?idempotency_key={key}",
        **pat1["headers"],
    )
    assert post_lookup.status_code == 200
    assert post_lookup.json()["data"]["found"] is True
    assert post_lookup.json()["data"]["appointment"]["id"] == created["id"]

    other_lookup = api_client.get(
        f"/api/v1/appointments/lookup?idempotency_key={key}",
        **pat2["headers"],
    )
    assert other_lookup.status_code == 200
    assert other_lookup.json()["data"]["found"] is False

    # Retrying identical request returns existing appointment without creating duplicates
    retry = api_client.post(
        "/api/v1/appointments",
        data=payload,
        format="json",
        HTTP_X_IDEMPOTENCY_KEY=key,
        **pat1["headers"],
    )
    assert retry.status_code == 200
    assert retry.json()["data"]["id"] == created["id"]
    assert retry.json()["data"]["appointment_reference"] == created["appointment_reference"]
    assert (
        get_collection("appointments").count_documents(
            {"doctor_id": doctor1["id"], "date": next_monday_str, "start_time": "11:00"}
        )
        == 1
    )

    # Concurrent race with identical idempotency key returns same appointment cleanly
    race_key = "req-idem-race-1130"
    race_payload = {**payload, "start_time": "11:30"}

    def _submit_same(_i):
        c = APIClient()
        return c.post(
            "/api/v1/appointments",
            data=race_payload,
            format="json",
            HTTP_X_IDEMPOTENCY_KEY=race_key,
            **pat1["headers"],
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        race_resps = list(pool.map(_submit_same, [1, 2]))

    assert all(r.status_code in (200, 201) for r in race_resps)
    ids = {r.json()["data"]["id"] for r in race_resps}
    assert len(ids) == 1
    assert (
        get_collection("appointments").count_documents(
            {"doctor_id": doctor1["id"], "date": next_monday_str, "start_time": "11:30"}
        )
        == 1
    )


