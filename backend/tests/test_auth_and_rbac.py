"""Authentication, Clerk webhook sync, and RBAC security tests (SRS 19.2)."""
import base64
import json
from svix.webhooks import Webhook
from django.conf import settings
from tests.conftest import make_clerk_jwt


def test_unauthenticated_and_invalid_clerk_tokens_rejected(api_client):
    # No token
    resp = api_client.get("/api/v1/auth/me")
    assert resp.status_code == 401
    assert resp.json()["success"] is False

    # Malformed token
    resp = api_client.get("/api/v1/auth/me", HTTP_AUTHORIZATION="Bearer not.a.jwt")
    assert resp.status_code == 401

    # Expired token
    expired_token = make_clerk_jwt("clerk_expired", expired=True)
    resp = api_client.get("/api/v1/auth/me", HTTP_AUTHORIZATION=f"Bearer {expired_token}")
    assert resp.status_code == 401


def test_self_registered_user_always_receives_patient_role_ignoring_frontend_claims(api_client):
    # Even if token carries a spoofed role claim or client sends role in body, backend forces PATIENT
    token = make_clerk_jwt(
        "clerk_new_patient",
        email="newpatient@avcare.test",
        name="New Patient",
        extra_claims={"role": "SUPER_ADMIN"},
    )
    resp = api_client.post(
        "/api/v1/auth/sync",
        data={"role": "SUPER_ADMIN"},
        format="json",
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["role"] == "PATIENT"

    # Attempt self-elevation via PATCH /auth/me
    patch_resp = api_client.patch(
        "/api/v1/auth/me",
        data={"name": "Updated Name", "role": "SUPER_ADMIN"},
        format="json",
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["data"]["role"] == "PATIENT"


def test_admin_cannot_create_super_admin_or_elevate_role(api_client, auth_factory):
    super_admin = auth_factory("clerk_sa", "SUPER_ADMIN", "Super Admin", "sa@avcare.test")
    admin = auth_factory("clerk_admin", "ADMIN", "Admin Desk", "admin@avcare.test")
    patient = auth_factory("clerk_pat", "PATIENT", "Patient One", "pat@avcare.test")

    # Admin cannot provision another admin or super admin
    resp = api_client.post(
        "/api/v1/users/admins",
        data={"clerk_user_id": "clerk_evil", "name": "Evil", "email": "evil@avcare.test", "role": "SUPER_ADMIN"},
        format="json",
        **admin["headers"],
    )
    assert resp.status_code == 403

    # Admin cannot elevate own role or another user's role
    resp = api_client.patch(
        f"/api/v1/users/{admin['user_id']}/role",
        data={"role": "SUPER_ADMIN"},
        format="json",
        **admin["headers"],
    )
    assert resp.status_code == 403

    # Admin cannot access Super Admin's user record or audit logs or settings
    assert api_client.get(f"/api/v1/users/{super_admin['user_id']}", **admin["headers"]).status_code == 403
    assert api_client.get("/api/v1/audit-logs", **admin["headers"]).status_code == 403
    assert api_client.get("/api/v1/settings", **admin["headers"]).status_code == 403

    # Super Admin CAN access audit logs, settings, and change patient -> admin role
    assert api_client.get("/api/v1/audit-logs", **super_admin["headers"]).status_code == 200
    role_resp = api_client.patch(
        f"/api/v1/users/{patient['user_id']}/role",
        data={"role": "ADMIN"},
        format="json",
        **super_admin["headers"],
    )
    assert role_resp.status_code == 200
    assert role_resp.json()["data"]["role"] == "ADMIN"


def test_clerk_webhook_signature_verification_and_idempotency(api_client, monkeypatch):
    secret_raw = b"whsec_" + base64.b64encode(b"test-webhook-secret-key-32bytes!")
    monkeypatch.setattr(settings, "CLERK_WEBHOOK_SECRET", secret_raw.decode())

    payload = json.dumps(
        {
            "type": "user.created",
            "data": {
                "id": "clerk_wh_user_1",
                "first_name": "Webhook",
                "last_name": "Patient",
                "email_addresses": [{"email_address": "wh@avcare.test"}],
                "phone_numbers": [],
            },
        }
    )
    wh = Webhook(secret_raw.decode())
    from datetime import datetime, timezone

    msg_id = "msg_test_001"
    now_dt = datetime.now(timezone.utc)
    ts = int(now_dt.timestamp())
    sig = wh.sign(msg_id, now_dt, payload)

    # Invalid signature must be rejected
    bad_resp = api_client.post(
        "/api/v1/auth/webhooks/clerk",
        data=payload,
        content_type="application/json",
        HTTP_SVIX_ID=msg_id,
        HTTP_SVIX_TIMESTAMP=str(ts),
        HTTP_SVIX_SIGNATURE="v1,invalid",
    )
    assert bad_resp.status_code == 401

    # Valid signature succeeds
    ok_resp = api_client.post(
        "/api/v1/auth/webhooks/clerk",
        data=payload,
        content_type="application/json",
        HTTP_SVIX_ID=msg_id,
        HTTP_SVIX_TIMESTAMP=str(ts),
        HTTP_SVIX_SIGNATURE=sig,
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["data"]["processed"] is True

    # Replaying same svix-id is processed idempotently as duplicate
    dup_resp = api_client.post(
        "/api/v1/auth/webhooks/clerk",
        data=payload,
        content_type="application/json",
        HTTP_SVIX_ID=msg_id,
        HTTP_SVIX_TIMESTAMP=str(ts),
        HTTP_SVIX_SIGNATURE=sig,
    )
    assert dup_resp.status_code == 200
    assert dup_resp.json()["data"]["duplicate"] is True


def test_bootstrap_first_super_admin_and_login_access(api_client, monkeypatch):
    import pytest
    from django.core.management import call_command
    from django.core.management.base import CommandError
    from apps.accounts.services import bootstrap_first_super_admin
    from core.exceptions import ConflictException
    from database.connection import get_collection

    # Mock Clerk lookup/creation so no external network call occurs in unit tests
    monkeypatch.setattr(
        "apps.accounts.management.commands.bootstrap_super_admin.find_clerk_user_by_email",
        lambda email: {
            "id": "clerk_first_sa",
            "first_name": "First",
            "last_name": "SuperAdmin",
            "email_addresses": [{"email_address": email}],
        },
    )

    call_command(
        "bootstrap_super_admin",
        email="owner@avcare.test",
        name="Owner SuperAdmin",
        allow_mock=True,
    )

    raw_doc = get_collection("users").find_one({"clerk_user_id": "clerk_first_sa"})
    assert raw_doc is not None
    assert raw_doc["email"] == "owner@avcare.test"
    assert raw_doc["role"] == "SUPER_ADMIN"
    assert raw_doc["status"] == "ACTIVE"
    assert "password" not in raw_doc
    assert "password_hash" not in raw_doc

    # Cannot bootstrap a second distinct Super Admin by default
    with pytest.raises(ConflictException):
        bootstrap_first_super_admin(
            clerk_user_id="clerk_second_sa",
            email="attacker@avcare.test",
            name="Attacker",
        )

    # CLI also refuses a second Super Admin unless --allow-additional is explicitly passed
    monkeypatch.setattr(
        "apps.accounts.management.commands.bootstrap_super_admin.find_clerk_user_by_email",
        lambda email: {"id": "clerk_second_sa", "first_name": "Second", "last_name": "User"},
    )
    with pytest.raises(CommandError):
        call_command(
            "bootstrap_super_admin",
            email="second@avcare.test",
            name="Second User",
            allow_mock=True,
        )

    # Unified login (/auth/sync) for the bootstrapped Super Admin preserves SUPER_ADMIN role
    sa_token = make_clerk_jwt("clerk_first_sa", email="owner@avcare.test", name="Owner SuperAdmin")
    sync_resp = api_client.post(
        "/api/v1/auth/sync",
        HTTP_AUTHORIZATION=f"Bearer {sa_token}",
    )
    assert sync_resp.status_code == 200
    assert sync_resp.json()["data"]["role"] == "SUPER_ADMIN"
    assert sync_resp.json()["data"]["status"] == "ACTIVE"

    # Super Admin dashboard endpoint succeeds; a public patient token is rejected (403)
    dash_resp = api_client.get(
        "/api/v1/dashboard/super-admin",
        HTTP_AUTHORIZATION=f"Bearer {sa_token}",
    )
    assert dash_resp.status_code == 200

    pat_token = make_clerk_jwt("clerk_public_user", email="public@avcare.test", name="Public User")
    pat_sync = api_client.post("/api/v1/auth/sync", HTTP_AUTHORIZATION=f"Bearer {pat_token}")
    assert pat_sync.status_code == 200
    assert pat_sync.json()["data"]["role"] == "PATIENT"
    assert (
        api_client.get("/api/v1/dashboard/super-admin", HTTP_AUTHORIZATION=f"Bearer {pat_token}").status_code
        == 403
    )


def test_fresh_empty_database_creates_new_clerk_user_and_super_admin(api_client, monkeypatch):
    import pytest
    from django.core.management import call_command
    from django.core.management.base import CommandError
    from database.connection import get_collection

    # Ensure completely fresh empty database
    assert get_collection("users").count_documents({}) == 0
    assert get_collection("audit_logs").count_documents({}) == 0

    created_calls = []
    monkeypatch.setattr(
        "apps.accounts.management.commands.bootstrap_super_admin.find_clerk_user_by_email",
        lambda email: None,
    )

    def _fake_create_clerk_user(*, email, first_name, last_name, password):
        created_calls.append({"email": email, "first_name": first_name, "last_name": last_name, "has_password": bool(password)})
        return {"id": "clerk_brand_new_sa"}

    monkeypatch.setattr(
        "apps.accounts.management.commands.bootstrap_super_admin.create_clerk_user",
        _fake_create_clerk_user,
    )

    call_command(
        "bootstrap_super_admin",
        email="founder@newclinic.org",
        name="Clinic Founder",
        password="VeryStrongClerkPassword!123",
        allow_mock=True,
    )

    assert len(created_calls) == 1
    assert created_calls[0]["email"] == "founder@newclinic.org"
    assert created_calls[0]["has_password"] is True

    sa_doc = get_collection("users").find_one({"clerk_user_id": "clerk_brand_new_sa"})
    assert sa_doc is not None
    assert sa_doc["role"] == "SUPER_ADMIN"
    assert sa_doc["status"] == "ACTIVE"
    assert sa_doc["email"] == "founder@newclinic.org"
    assert sa_doc["name"] == "Clinic Founder"
    assert "password" not in sa_doc
    assert "password_hash" not in sa_doc

    # Audit log recorded
    audit = get_collection("audit_logs").find_one({"action": "FIRST_SUPER_ADMIN_PROVISIONED"})
    assert audit is not None

    # Unauthorized second user cannot bootstrap another Super Admin (and Clerk user creation is NOT invoked)
    monkeypatch.setattr(
        "apps.accounts.management.commands.bootstrap_super_admin.find_clerk_user_by_email",
        lambda email: None,
    )
    with pytest.raises(CommandError):
        call_command(
            "bootstrap_super_admin",
            email="intruder@other.org",
            name="Intruder",
            password="IntruderPassword!123",
            allow_mock=True,
        )
    assert len(created_calls) == 1


def test_super_admin_invite_and_admin_self_service_onboarding_flow(api_client, auth_factory, monkeypatch):
    """
    Verify end-to-end Admin invitation & self-service Clerk password setup in isolation:
    - Only SUPER_ADMIN can list/invite/resend/revoke admins (ADMIN/DOCTOR/PATIENT receive 403).
    - Super Admin supplies ONLY name + email; Clerk invitation is sent; no password stored in MongoDB.
    - Pending/INVITED user cannot access /dashboard/admin until onboarding completes.
    - Accepting invite (JWT /auth/sync or webhook) binds new clerk_user_id, activates status=ACTIVE & role=ADMIN.
    - Admin can access /api/v1/dashboard/admin (200) but not /api/v1/dashboard/super-admin (403).
    """
    from datetime import timedelta
    from core.validators import utc_now
    from database.connection import get_collection

    super_admin = auth_factory("clerk_sa_inviter", "SUPER_ADMIN", "Main Super Admin", "mainsa@avcare.test")
    existing_admin = auth_factory("clerk_other_admin", "ADMIN", "Other Admin", "otheradmin@avcare.test")
    patient = auth_factory("clerk_pat_inv", "PATIENT", "Patient User", "patinv@avcare.test")

    invite_calls = []
    revoke_calls = []

    def _fake_find_clerk_by_email(email):
        return None

    def _fake_create_clerk_invitation(*, email, redirect_url, public_metadata=None, expires_in_days=7):
        invite_id = f"inv_test_{len(invite_calls) + 1}"
        invite_calls.append(
            {
                "id": invite_id,
                "email": email,
                "redirect_url": redirect_url,
                "public_metadata": public_metadata or {},
                "expires_in_days": expires_in_days,
            }
        )
        return {"id": invite_id, "email_address": email, "status": "pending"}

    def _fake_revoke_clerk_invitation(invitation_id):
        revoke_calls.append(invitation_id)
        return True

    monkeypatch.setattr("apps.accounts.services.find_clerk_user_by_email", _fake_find_clerk_by_email)
    monkeypatch.setattr("apps.accounts.services.create_clerk_invitation", _fake_create_clerk_invitation)
    monkeypatch.setattr("apps.accounts.services.revoke_clerk_invitation", _fake_revoke_clerk_invitation)

    # Non-SUPER_ADMIN callers must be rejected with 403
    for actor in (existing_admin, patient):
        denied = api_client.post(
            "/api/v1/users/admins/invite",
            data={"name": "Unauthorized Admin", "email": "denied.admin@avcare.test"},
            format="json",
            **actor["headers"],
        )
        assert denied.status_code == 403

    # Super Admin invites a new Admin using ONLY name + email
    invite_resp = api_client.post(
        "/api/v1/users/admins/invite",
        data={"name": "Riya Verma", "email": "Riya.Verma@avcare.test"},
        format="json",
        **super_admin["headers"],
    )
    assert invite_resp.status_code == 201
    inv_data = invite_resp.json()["data"]
    assert inv_data["mode"] == "INVITED"
    invited_user = inv_data["user"]
    assert invited_user["email"] == "riya.verma@avcare.test"
    assert invited_user["role"] == "ADMIN"
    assert invited_user["status"] == "INVITED"
    assert invited_user["invitation_status"] == "PENDING"
    assert len(invite_calls) == 1
    assert invite_calls[0]["redirect_url"].endswith("/sign-up")

    # MongoDB record never stores password hashes
    raw_user = get_collection("users").find_one({"email": "riya.verma@avcare.test"})
    assert raw_user is not None
    assert "password" not in raw_user
    assert "password_hash" not in raw_user

    # Duplicate invite for pending admin returns 409 Conflict cleanly
    dup_resp = api_client.post(
        "/api/v1/users/admins/invite",
        data={"name": "Riya Duplicate", "email": "riya.verma@avcare.test"},
        format="json",
        **super_admin["headers"],
    )
    assert dup_resp.status_code == 409

    # Pending INVITED record cannot access protected dashboard before onboarding
    pending_token = make_clerk_jwt(
        raw_user["clerk_user_id"],
        email="riya.verma@avcare.test",
        name="Riya Verma",
    )
    pending_access = api_client.get(
        "/api/v1/dashboard/admin",
        HTTP_AUTHORIZATION=f"Bearer {pending_token}",
    )
    assert pending_access.status_code == 401

    # Resend invitation revokes old invitation and issues a new one
    resend_resp = api_client.post(
        f"/api/v1/users/admins/{invited_user['id']}/resend-invite",
        **super_admin["headers"],
    )
    assert resend_resp.status_code == 200
    assert revoke_calls == ["inv_test_1"]
    assert len(invite_calls) == 2

    # Unverified Clerk email cannot claim an Admin invitation
    monkeypatch.setattr(
        "integrations.clerk.fetch_clerk_user",
        lambda cid: {
            "id": cid,
            "first_name": "Riya",
            "last_name": "Verma",
            "email_addresses": [
                {"email_address": "riya.verma@avcare.test", "verification": {"status": "unverified"}}
            ],
        },
    )
    unverified_token = make_clerk_jwt("clerk_riya_unverified", email="riya.verma@avcare.test", name="Riya Verma")
    unverified_sync = api_client.post(
        "/api/v1/auth/sync",
        HTTP_AUTHORIZATION=f"Bearer {unverified_token}",
    )
    assert unverified_sync.status_code == 401

    # Admin completes password setup via Clerk -> verified Clerk account logs in and syncs
    clerk_directory = {
        "clerk_riya_real": {
            "id": "clerk_riya_real",
            "first_name": "Riya",
            "last_name": "Verma",
            "email_addresses": [
                {"email_address": "riya.verma@avcare.test", "verification": {"status": "verified"}}
            ],
        },
        "clerk_late_user": {
            "id": "clerk_late_user",
            "first_name": "Late",
            "last_name": "Admin",
            "email_addresses": [
                {"email_address": "late.admin@avcare.test", "verification": {"status": "verified"}}
            ],
        },
    }
    monkeypatch.setattr(
        "integrations.clerk.fetch_clerk_user",
        lambda cid: clerk_directory.get(cid),
    )
    onboarded_token = make_clerk_jwt("clerk_riya_real", email="riya.verma@avcare.test", name="Riya Verma")
    sync_resp = api_client.post(
        "/api/v1/auth/sync",
        HTTP_AUTHORIZATION=f"Bearer {onboarded_token}",
    )
    assert sync_resp.status_code == 200
    synced = sync_resp.json()["data"]
    assert synced["role"] == "ADMIN"
    assert synced["status"] == "ACTIVE"
    assert synced["clerk_user_id"] == "clerk_riya_real"

    # Admin can access /admin dashboard (200) and is forbidden from /superadmin (403)
    admin_dash = api_client.get(
        "/api/v1/dashboard/admin",
        HTTP_AUTHORIZATION=f"Bearer {onboarded_token}",
    )
    assert admin_dash.status_code == 200
    sa_dash_denied = api_client.get(
        "/api/v1/dashboard/super-admin",
        HTTP_AUTHORIZATION=f"Bearer {onboarded_token}",
    )
    assert sa_dash_denied.status_code == 403

    # Expired invitation is rejected and marked EXPIRED
    expired_invite = api_client.post(
        "/api/v1/users/admins/invite",
        data={"name": "Late Admin", "email": "late.admin@avcare.test"},
        format="json",
        **super_admin["headers"],
    )
    assert expired_invite.status_code == 201
    late_id = expired_invite.json()["data"]["user"]["id"]
    from bson import ObjectId

    get_collection("users").update_one(
        {"_id": ObjectId(late_id)},
        {"$set": {"expires_at": utc_now() - timedelta(hours=2)}},
    )
    admins_list = api_client.get("/api/v1/users/admins", **super_admin["headers"]).json()["data"]
    late_entry = next(a for a in admins_list if a["id"] == late_id)
    assert late_entry["invitation_status"] == "EXPIRED"

    late_token = make_clerk_jwt("clerk_late_user", email="late.admin@avcare.test", name="Late Admin")
    late_sync = api_client.post("/api/v1/auth/sync", HTTP_AUTHORIZATION=f"Bearer {late_token}")
    assert late_sync.status_code == 401

    # Revoke invitation flow marks stub INACTIVE + REVOKED
    revoke_target = api_client.post(
        "/api/v1/users/admins/invite",
        data={"name": "Revoked Admin", "email": "revoked.admin@avcare.test"},
        format="json",
        **super_admin["headers"],
    )
    assert revoke_target.status_code == 201
    rev_id = revoke_target.json()["data"]["user"]["id"]
    rev_resp = api_client.post(
        f"/api/v1/users/admins/{rev_id}/revoke-invite",
        **super_admin["headers"],
    )
    assert rev_resp.status_code == 200
    assert rev_resp.json()["data"]["status"] == "INACTIVE"
    assert rev_resp.json()["data"]["invitation_status"] == "REVOKED"

    # Existing Clerk account link does NOT issue duplicate invitation
    monkeypatch.setattr(
        "apps.accounts.services.find_clerk_user_by_email",
        lambda email: {"id": "clerk_existing_member", "email_addresses": [{"email_address": email}]}
        if email == "existing.clerk@avcare.test"
        else None,
    )
    invite_count_before = len(invite_calls)
    link_resp = api_client.post(
        "/api/v1/users/admins/invite",
        data={"name": "Existing Clerk User", "email": "existing.clerk@avcare.test"},
        format="json",
        **super_admin["headers"],
    )
    assert link_resp.status_code == 201
    assert link_resp.json()["data"]["mode"] == "LINKED_EXISTING_CLERK"
    assert link_resp.json()["data"]["user"]["clerk_user_id"] == "clerk_existing_member"
    assert link_resp.json()["data"]["user"]["status"] == "ACTIVE"
    assert len(invite_calls) == invite_count_before


def test_critical_indexes_verified_synchronously_before_writes():
    """Verify get_database() verifies critical unique indexes synchronously and ensure_indexes command passes."""
    from django.core.management import call_command
    from database.connection import CRITICAL_UNIQUE_INDEXES, get_database, reset_client_for_tests

    reset_client_for_tests()
    db = get_database()
    for col_name, idx_name in CRITICAL_UNIQUE_INDEXES.items():
        assert idx_name in db[col_name].index_information()
    call_command("ensure_indexes")


