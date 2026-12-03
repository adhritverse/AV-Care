"""Comprehensive session lifecycle, JWT hardening, account linking, and 4-role RBAC matrix tests."""
import threading
from datetime import datetime, timedelta, timezone

import jwt
from bson import ObjectId
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from django.core.cache import cache

from database.connection import get_collection
from tests.conftest import _FakeSigningKey, _PRIVATE_PEM, make_clerk_jwt


def test_jwt_error_discrimination_skew_leeway_and_jwks_resilience(api_client, monkeypatch):
    """
    Verify distinct handling for expired, wrong issuer, bad signature, clock skew (leeway=10s),
    Clerk JWKS key rotation, and JWKS network unavailability (503).
    """
    now = datetime.now(timezone.utc)

    # 1. Token 5s past exp passes under bounded leeway=10 (handles laptop sleep/clock skew safely)
    skew_payload = {
        "sub": "clerk_skew_ok",
        "email": "skew@avcare.test",
        "name": "Skew User",
        "iat": int(now.timestamp()) - 60,
        "nbf": int(now.timestamp()) - 60,
        "exp": int((now - timedelta(seconds=5)).timestamp()),
    }
    skew_token = jwt.encode(skew_payload, _PRIVATE_PEM, algorithm="RS256", headers={"kid": "test-kid"})
    ok_resp = api_client.post("/api/v1/auth/sync", HTTP_AUTHORIZATION=f"Bearer {skew_token}")
    assert ok_resp.status_code == 200
    assert ok_resp.json()["data"]["role"] == "PATIENT"

    # 2. Token expired beyond leeway returns 401 with distinct TOKEN_EXPIRED code
    expired_payload = {
        "sub": "clerk_expired_old",
        "iat": int(now.timestamp()) - 600,
        "nbf": int(now.timestamp()) - 600,
        "exp": int((now - timedelta(seconds=120)).timestamp()),
    }
    expired_token = jwt.encode(expired_payload, _PRIVATE_PEM, algorithm="RS256", headers={"kid": "test-kid"})
    exp_resp = api_client.get("/api/v1/auth/me", HTTP_AUTHORIZATION=f"Bearer {expired_token}")
    assert exp_resp.status_code == 401
    assert exp_resp.json()["code"] == "TOKEN_EXPIRED"

    # 3. Wrong issuer rejected cleanly with 401 TOKEN_WRONG_ISSUER
    from django.conf import settings

    monkeypatch.setattr(settings, "CLERK_ISSUER", "https://expected-clerk.accounts.dev")
    wrong_iss = make_clerk_jwt(
        "clerk_wrong_iss",
        extra_claims={"iss": "https://attacker-clerk.example"},
    )
    iss_resp = api_client.get("/api/v1/auth/me", HTTP_AUTHORIZATION=f"Bearer {wrong_iss}")
    assert iss_resp.status_code == 401
    assert iss_resp.json()["code"] == "TOKEN_WRONG_ISSUER"
    monkeypatch.setattr(settings, "CLERK_ISSUER", "")

    # 4. Bad RSA signature rejected with 401 TOKEN_INVALID
    other_priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    other_pem = other_priv.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    forged = jwt.encode(
        {
            "sub": "clerk_forged",
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=10)).timestamp()),
        },
        other_pem,
        algorithm="RS256",
        headers={"kid": "test-kid"},
    )
    forged_resp = api_client.get("/api/v1/auth/me", HTTP_AUTHORIZATION=f"Bearer {forged}")
    assert forged_resp.status_code == 401
    assert forged_resp.json()["code"] == "TOKEN_INVALID"

    # 5. Clerk JWKS network outage returns HTTP 503 JWKS_UNAVAILABLE (distinct from 401 invalid token)
    class _FailingJWKSClient:
        def get_signing_key_from_jwt(self, token):
            raise TimeoutError("Timed out connecting to Clerk JWKS endpoint")

    monkeypatch.setattr("core.authentication._get_jwks_client", lambda url: _FailingJWKSClient())
    net_resp = api_client.get("/api/v1/auth/me", HTTP_AUTHORIZATION=f"Bearer {skew_token}")
    assert net_resp.status_code == 503
    assert net_resp.json()["code"] == "JWKS_UNAVAILABLE"

    # 6. Clerk key rotation: initial stale JWKS client lacks new kid, refreshed client succeeds
    rotated_priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    rotated_pub = rotated_priv.public_key()
    rotated_pem = rotated_priv.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    rotated_token = jwt.encode(
        {
            "sub": "clerk_skew_ok",
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=10)).timestamp()),
        },
        rotated_pem,
        algorithm="RS256",
        headers={"kid": "rotated-kid-2"},
    )

    class _StaleJWKS:
        def get_signing_key_from_jwt(self, token):
            raise jwt.PyJWKClientError("Unable to find signing key in cached JWKS")

    class _FreshJWKS:
        def get_signing_key_from_jwt(self, token):
            return _FakeSigningKey(rotated_pub)

    monkeypatch.setattr("core.authentication._LAST_JWKS_FORCE_REFRESH", 0.0)
    monkeypatch.setattr("core.authentication._get_jwks_client", lambda url: _StaleJWKS())
    monkeypatch.setattr("core.authentication._maybe_refresh_jwks_client", lambda url: _FreshJWKS())
    rot_resp = api_client.get("/api/v1/auth/me", HTTP_AUTHORIZATION=f"Bearer {rotated_token}")
    assert rot_resp.status_code == 200
    assert rot_resp.json()["data"]["clerk_user_id"] == "clerk_skew_ok"


def test_account_linking_revocation_suspension_and_authoritative_sync(api_client, auth_factory, monkeypatch):
    """
    Verify:
    - Revoked staff invite cannot self-register as another role.
    - Suspended account immediately blocked even on /auth/sync & /auth/me (authoritative bypass cache).
    - Pre-created manual_ patient record safely links verified Clerk user without duplicates.
    - Existing real Clerk account email collision is rejected cleanly (EMAIL_ACCOUNT_CONFLICT).
    - Concurrent first-time /auth/sync requests never fail with DuplicateKeyError.
    """
    sa = auth_factory("clerk_sa_link", "SUPER_ADMIN", "Super Admin", "sa.link@avcare.test")
    pat_user = auth_factory("clerk_pat_live", "PATIENT", "Live Patient", "live.pat@avcare.test")

    # 1. Pre-created manual_ patient links safely on verified email match
    users_col = get_collection("users")
    patients_col = get_collection("patients")
    manual_uid = str(
        users_col.insert_one(
            {
                "clerk_user_id": "manual_clinic_001",
                "name": "Clinic Walkin",
                "email": "walkin@avcare.test",
                "phone": "+91 9111111111",
                "role": "PATIENT",
                "status": "ACTIVE",
            }
        ).inserted_id
    )
    patients_col.insert_one({"user_id": manual_uid, "gender": "F"})

    monkeypatch.setattr(
        "integrations.clerk.fetch_clerk_user",
        lambda cid: {
            "id": cid,
            "first_name": "Clinic",
            "last_name": "Walkin",
            "email_addresses": [
                {"email_address": "walkin@avcare.test", "verification": {"status": "verified"}}
            ],
        },
    )
    walkin_token = make_clerk_jwt("clerk_walkin_real", email="walkin@avcare.test", name="Clinic Walkin")
    walkin_sync = api_client.post("/api/v1/auth/sync", HTTP_AUTHORIZATION=f"Bearer {walkin_token}")
    assert walkin_sync.status_code == 200
    assert walkin_sync.json()["data"]["id"] == manual_uid
    assert walkin_sync.json()["data"]["clerk_user_id"] == "clerk_walkin_real"
    assert users_col.count_documents({"email": "walkin@avcare.test"}) == 1

    # 2. Different real Clerk ID claiming same verified email of another active Clerk user is blocked
    conflict_token = make_clerk_jwt("clerk_impersonator", email="live.pat@avcare.test", name="Other")
    monkeypatch.setattr("integrations.clerk.fetch_clerk_user", lambda cid: None)
    conflict_resp = api_client.post("/api/v1/auth/sync", HTTP_AUTHORIZATION=f"Bearer {conflict_token}")
    assert conflict_resp.status_code == 401
    assert conflict_resp.json()["code"] == "EMAIL_ACCOUNT_CONFLICT"

    # 3. Revoked admin invitation blocks self-signup with same email
    monkeypatch.setattr("apps.accounts.services.find_clerk_user_by_email", lambda email: None)
    monkeypatch.setattr(
        "apps.accounts.services.create_clerk_invitation",
        lambda **kwargs: {"id": "inv_revoked_01", "email_address": kwargs["email"], "status": "pending"},
    )
    monkeypatch.setattr("apps.accounts.services.revoke_clerk_invitation", lambda iid: True)

    inv = api_client.post(
        "/api/v1/users/admins/invite",
        data={"name": "Revoked User", "email": "revoked.staff@avcare.test"},
        format="json",
        **sa["headers"],
    )
    assert inv.status_code == 201
    rev_id = inv.json()["data"]["user"]["id"]
    assert api_client.post(f"/api/v1/users/admins/{rev_id}/revoke-invite", **sa["headers"]).status_code == 200

    revoked_attempt = make_clerk_jwt("clerk_revoked_try", email="revoked.staff@avcare.test", name="Revoked User")
    rev_sync = api_client.post("/api/v1/auth/sync", HTTP_AUTHORIZATION=f"Bearer {revoked_attempt}")
    assert rev_sync.status_code == 401
    assert rev_sync.json()["code"] == "INVITATION_REVOKED"

    # 4. Suspended account blocked immediately on /auth/sync & /auth/me (even when cache populated)
    cache.set("avcare_auth_profile:clerk_pat_live", {"id": pat_user["user_id"], "role": "PATIENT", "status": "ACTIVE"}, timeout=60)
    assert (
        api_client.patch(
            f"/api/v1/users/{pat_user['user_id']}/status",
            data={"status": "SUSPENDED"},
            format="json",
            **sa["headers"],
        ).status_code
        == 200
    )
    susp_sync = api_client.post("/api/v1/auth/sync", **pat_user["headers"])
    assert susp_sync.status_code == 401
    assert susp_sync.json()["code"] == "ACCOUNT_INACTIVE"
    assert api_client.get("/api/v1/auth/me", **pat_user["headers"]).status_code == 401

    # 5. Concurrent simultaneous /auth/sync calls for brand-new user are idempotent & raise zero 500s
    brand_new_tok = make_clerk_jwt("clerk_parallel_new", email="parallel.new@avcare.test", name="Parallel User")
    results = []

    def _sync_worker():
        from rest_framework.test import APIClient

        c = APIClient()
        results.append(c.post("/api/v1/auth/sync", HTTP_AUTHORIZATION=f"Bearer {brand_new_tok}"))

    threads = [threading.Thread(target=_sync_worker) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=10)

    assert len(results) == 4
    assert all(r.status_code == 200 for r in results)
    assert len({r.json()["data"]["id"] for r in results}) == 1


def test_complete_four_role_rbac_endpoint_matrix(api_client, auth_factory, next_monday_str):
    """
    Complete end-to-end 4-role RBAC & IDOR endpoint matrix verifying allowed (2xx)
    and forbidden (401/403/404) boundaries for SUPER_ADMIN, ADMIN, DOCTOR, PATIENT,
    and unauthenticated callers.
    """
    from core.validators import utc_now

    sa = auth_factory("clerk_m_sa", "SUPER_ADMIN", "SA Matrix", "m.sa@avcare.test")
    admin = auth_factory("clerk_m_adm", "ADMIN", "Admin Matrix", "m.adm@avcare.test")
    doc1 = auth_factory("clerk_m_doc1", "DOCTOR", "Dr. Matrix One", "m.doc1@avcare.test", link_doctor_slug="dr-kavya-iyer")
    doc2 = auth_factory("clerk_m_doc2", "DOCTOR", "Dr. Matrix Two", "m.doc2@avcare.test", link_doctor_slug="dr-arjun-mehta")
    pat1 = auth_factory("clerk_m_pat1", "PATIENT", "Patient One", "m.pat1@avcare.test")
    pat2 = auth_factory("clerk_m_pat2", "PATIENT", "Patient Two", "m.pat2@avcare.test")

    doc1_rec = get_collection("doctors").find_one({"_id": ObjectId(doc1["doctor_id"])})
    dept_id = doc1_rec["department_id"]
    visit_date = next_monday_str

    # Seed one appointment belonging to pat1 + doc1 and one notification owned by pat1
    appt_resp = api_client.post(
        "/api/v1/appointments",
        data={
            "department_id": dept_id,
            "doctor_id": doc1["doctor_id"],
            "date": visit_date,
            "start_time": "10:00",
            "reason": "Annual cardiac checkup",
        },
        format="json",
        **pat1["headers"],
    )
    assert appt_resp.status_code == 201
    appt_id = appt_resp.json()["data"]["id"]

    rec_resp = api_client.post(
        "/api/v1/medical-records",
        data={
            "patient_id": pat1["patient_id"],
            "appointment_id": appt_id,
            "diagnosis": "Normal sinus rhythm",
            "notes": "Private clinical assessment note",
            "prescription": "Continue daily walk",
        },
        format="json",
        **doc1["headers"],
    )
    assert rec_resp.status_code == 201
    rec_id = rec_resp.json()["data"]["id"]

    notif_id = str(
        get_collection("notifications").insert_one(
            {
                "user_id": pat1["user_id"],
                "title": "Private Alert",
                "message": "Your appointment update",
                "read": False,
                "created_at": utc_now(),
            }
        ).inserted_id
    )

    # Unauthenticated access rejected on protected routes
    for path in (
        "/api/v1/auth/me",
        "/api/v1/users",
        "/api/v1/dashboard/super-admin",
        "/api/v1/dashboard/admin",
        "/api/v1/dashboard/doctor",
        "/api/v1/dashboard/patient",
        "/api/v1/patients",
        "/api/v1/schedules",
        "/api/v1/notifications/unread-count",
    ):
        assert api_client.get(path).status_code == 401

    # Super Admin-only governance routes
    assert api_client.get("/api/v1/users", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/users/admins", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/audit-logs", **sa["headers"]).status_code == 200
    assert api_client.get("/api/v1/settings", **sa["headers"]).status_code == 200
    for denied in (admin, doc1, pat1):
        assert api_client.get("/api/v1/users", **denied["headers"]).status_code == 403
        assert api_client.get("/api/v1/users/admins", **denied["headers"]).status_code == 403
        assert api_client.get("/api/v1/audit-logs", **denied["headers"]).status_code == 403
        assert api_client.get("/api/v1/settings", **denied["headers"]).status_code == 403
        assert (
            api_client.patch(f"/api/v1/users/{pat1['user_id']}/role", data={"role": "ADMIN"}, format="json", **denied["headers"]).status_code
            == 403
        )
        assert (
            api_client.patch(f"/api/v1/users/{pat1['user_id']}/status", data={"status": "SUSPENDED"}, format="json", **denied["headers"]).status_code
            == 403
        )

    # Admin + Super Admin operational routes
    for allowed in (sa, admin):
        assert api_client.get("/api/v1/dashboard/admin", **allowed["headers"]).status_code == 200
        assert api_client.get("/api/v1/patients", **allowed["headers"]).status_code == 200
        assert api_client.get("/api/v1/appointments", **allowed["headers"]).status_code == 200
        assert api_client.get("/api/v1/schedules", **allowed["headers"]).status_code == 200
        assert api_client.get("/api/v1/reports/overview", **allowed["headers"]).status_code == 200
    for denied in (doc1, pat1):
        assert api_client.get("/api/v1/dashboard/admin", **denied["headers"]).status_code == 403
        assert api_client.get("/api/v1/patients", **denied["headers"]).status_code == 403
        assert api_client.get("/api/v1/appointments", **denied["headers"]).status_code == 403
        assert api_client.get("/api/v1/reports/overview", **denied["headers"]).status_code == 403
        assert api_client.post("/api/v1/doctors", data={}, format="json", **denied["headers"]).status_code == 403

    # Schedules tightened: DOCTOR sees only own schedule; PATIENT receives 403 on internal /schedules
    doc_scheds = api_client.get("/api/v1/schedules", **doc1["headers"])
    assert doc_scheds.status_code == 200
    assert all(s["doctor_id"] == doc1["doctor_id"] for s in doc_scheds.json()["data"])
    assert api_client.get("/api/v1/schedules", **pat1["headers"]).status_code == 403

    # Doctor isolation & cross-doctor denial
    assert api_client.get("/api/v1/dashboard/doctor", **doc1["headers"]).status_code == 200
    assert api_client.get("/api/v1/appointments/doctor/me", **doc1["headers"]).status_code == 200
    assert api_client.get(f"/api/v1/patients/{pat1['patient_id']}", **doc1["headers"]).status_code == 200
    assert api_client.get(f"/api/v1/appointments/{appt_id}", **doc2["headers"]).status_code == 403
    assert api_client.post(f"/api/v1/appointments/{appt_id}/approve", data={}, format="json", **doc2["headers"]).status_code == 403
    assert api_client.get(f"/api/v1/patients/{pat1['patient_id']}", **doc2["headers"]).status_code == 403
    assert api_client.get(f"/api/v1/medical-records/{rec_id}", **doc2["headers"]).status_code == 403
    assert api_client.get(f"/api/v1/doctors/{doc1['doctor_id']}/appointments", **doc2["headers"]).status_code == 403

    # Patient isolation & cross-patient IDOR protection
    assert api_client.get("/api/v1/dashboard/patient", **pat1["headers"]).status_code == 200
    assert api_client.get("/api/v1/appointments/me", **pat1["headers"]).status_code == 200
    assert api_client.get("/api/v1/medical-records/patient/me", **pat1["headers"]).status_code == 200
    assert api_client.get(f"/api/v1/medical-records/{rec_id}", **pat1["headers"]).status_code == 200
    assert api_client.get(f"/api/v1/patients/{pat1['patient_id']}", **pat2["headers"]).status_code == 403
    assert api_client.get(f"/api/v1/appointments/{appt_id}", **pat2["headers"]).status_code == 403
    assert api_client.get(f"/api/v1/medical-records/{rec_id}", **pat2["headers"]).status_code == 403
    assert api_client.post(f"/api/v1/appointments/{appt_id}/approve", data={}, format="json", **pat1["headers"]).status_code == 403
    assert api_client.post(f"/api/v1/appointments/{appt_id}/cancel", data={}, format="json", **pat2["headers"]).status_code == 403

    # Admin medical-record policy redaction vs Doctor/Patient clinical visibility
    adm_rec = api_client.get(f"/api/v1/medical-records/{rec_id}", **admin["headers"])
    assert adm_rec.status_code == 200
    assert "diagnosis" not in adm_rec.json()["data"]
    assert "policy_notice" in adm_rec.json()["data"]

    # Cross-user notification IDOR protection
    assert api_client.patch(f"/api/v1/notifications/{notif_id}/read", **pat2["headers"]).status_code == 404
    assert api_client.delete(f"/api/v1/notifications/{notif_id}", **pat2["headers"]).status_code == 404
    assert api_client.patch(f"/api/v1/notifications/{notif_id}/read", **pat1["headers"]).status_code == 200

    # Media signing RBAC: PATIENT cannot request staff/clinical asset upload signatures
    assert (
        api_client.post(
            "/api/v1/media/upload-signature",
            data={"purpose": "department_image", "content_type": "image/png", "filename": "dept.png", "file_size": 2048},
            format="json",
            **pat1["headers"],
        ).status_code
        == 403
    )
    assert (
        api_client.post(
            "/api/v1/media/upload-signature",
            data={"purpose": "medical_attachment", "content_type": "application/pdf", "filename": "rx.pdf", "file_size": 4096},
            format="json",
            **pat1["headers"],
        ).status_code
        == 403
    )
