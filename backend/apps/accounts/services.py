"""Account management, Clerk webhook sync, and role provisioning business logic."""
from datetime import timedelta, timezone
from typing import Any
from django.conf import settings
from django.core.cache import cache
from core.authentication import (
    ClerkUser,
    ROLE_ADMIN,
    ROLE_DOCTOR,
    ROLE_PATIENT,
    ROLE_SUPER_ADMIN,
)
from core.exceptions import ConflictException, ForbiddenException, NotFoundException, ValidationException
from core.permissions import get_role_capabilities
from core.validators import utc_now
from database.connection import get_collection
from integrations.clerk import (
    create_clerk_invitation,
    fetch_clerk_user,
    find_clerk_user_by_email,
    revoke_clerk_invitation,
)
from apps.accounts.repository import AdminInvitationRepository, UserRepository, WebhookEventRepository
from apps.audit_logs.services import record_audit_event

_user_repo = UserRepository()
_webhook_repo = WebhookEventRepository()
_invite_repo = AdminInvitationRepository()


def build_auth_profile_payload(user: ClerkUser) -> dict[str, Any]:
    return {
        "id": user.id,
        "clerk_user_id": user.clerk_user_id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "status": user.status,
        "doctor_id": user.doctor_id,
        "patient_id": user.patient_id,
        "capabilities": get_role_capabilities(user.role),
    }


def sync_authenticated_user(user: ClerkUser) -> dict[str, Any]:
    """
    Return the authoritative MongoDB profile and only call Clerk Backend API
    synchronously when email or display name is genuinely missing.
    """
    needs_enrichment = not user.email or user.name in ("", "AV Care User")
    if needs_enrichment:
        cache_key = f"clerk_profile_synced:{user.clerk_user_id}"
        if not cache.get(cache_key):
            clerk_data = fetch_clerk_user(user.clerk_user_id)
            if clerk_data:
                emails = clerk_data.get("email_addresses") or []
                primary_email = emails[0].get("email_address") if emails else user.email
                full_name = " ".join(
                    part for part in [clerk_data.get("first_name"), clerk_data.get("last_name")] if part
                ).strip() or user.name
                if primary_email.lower() != (user.email or "").lower() or full_name != user.name:
                    updated = _user_repo.update_by_id(
                        user.id,
                        {"email": primary_email.lower(), "name": full_name},
                    )
                    if updated:
                        user.email = updated.get("email", user.email)
                        user.name = updated.get("name", user.name)
            cache.set(cache_key, True, timeout=300)

    if user.role == ROLE_PATIENT and not user.patient_id:
        patients_col = get_collection("patients")
        existing_patient = patients_col.find_one({"user_id": user.id})
        if not existing_patient:
            now = utc_now()
            res = patients_col.insert_one(
                {
                    "user_id": user.id,
                    "date_of_birth": None,
                    "gender": "",
                    "blood_group": "",
                    "address": "",
                    "emergency_contact": "",
                    "profile_image": "",
                    "created_at": now,
                    "updated_at": now,
                }
            )
            user.patient_id = str(res.inserted_id)
        else:
            user.patient_id = str(existing_patient["_id"])

    return build_auth_profile_payload(user)


def process_clerk_webhook(event_id: str, event_payload: dict[str, Any]) -> dict[str, Any]:
    """Idempotently process Clerk webhook events (user.created, user.updated, user.deleted)."""
    event_type = event_payload.get("type", "")
    if not _webhook_repo.mark_if_new(event_id, event_type):
        return {"processed": False, "duplicate": True, "event_type": event_type}

    data = event_payload.get("data") or {}
    clerk_user_id = str(data.get("id") or "")
    if not clerk_user_id:
        return {"processed": False, "reason": "missing_user_id"}

    if event_type in ("user.created", "user.updated"):
        emails = data.get("email_addresses") or []
        email = str(emails[0].get("email_address") if emails else "").strip().lower()
        phones = data.get("phone_numbers") or []
        phone = str(phones[0].get("phone_number") if phones else "").strip()
        first = str(data.get("first_name") or "").strip()
        last = str(data.get("last_name") or "").strip()
        name = f"{first} {last}".strip() or (email.split("@")[0] if email else "AV Care User")

        now = utc_now()
        users_col = get_collection("users")
        pending_invite = users_col.find_one({"email": email, "status": {"$in": ["INVITED", "PENDING"]}}) if email else None
        if pending_invite:
            expires_at = pending_invite.get("expires_at")
            if expires_at is not None and getattr(expires_at, "tzinfo", None) is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at and expires_at <= now:
                users_col.update_one(
                    {"_id": pending_invite["_id"]},
                    {"$set": {"status": "INACTIVE", "invitation_status": "EXPIRED", "updated_at": now}},
                )
                get_collection("admin_invitations").update_many(
                    {"email": email, "status": "PENDING"},
                    {"$set": {"status": "EXPIRED", "updated_at": now}},
                )
                return {"processed": False, "reason": "invitation_expired", "event_type": event_type}

            users_col.update_one(
                {"_id": pending_invite["_id"]},
                {
                    "$set": {
                        "clerk_user_id": clerk_user_id,
                        "name": f"{first} {last}".strip() or pending_invite.get("name", ""),
                        "phone": phone or pending_invite.get("phone", ""),
                        "status": "ACTIVE",
                        "invitation_status": "ACCEPTED",
                        "accepted_at": now,
                        "updated_at": now,
                    }
                },
            )
            get_collection("admin_invitations").update_many(
                {"email": email, "status": "PENDING"},
                {
                    "$set": {
                        "status": "ACCEPTED",
                        "clerk_user_id": clerk_user_id,
                        "accepted_at": now,
                        "updated_at": now,
                    }
                },
            )
            user_doc = _user_repo.find_by_clerk_id(clerk_user_id) or {}
        else:
            user_doc = _user_repo.upsert_from_clerk(
                clerk_user_id=clerk_user_id,
                name=name,
                email=email,
                phone=phone,
            )
        if user_doc.get("role") == ROLE_PATIENT:
            patients_col = get_collection("patients")
            if not patients_col.find_one({"user_id": user_doc["id"]}):
                now = utc_now()
                patients_col.insert_one(
                    {
                        "user_id": user_doc["id"],
                        "date_of_birth": None,
                        "gender": "",
                        "blood_group": "",
                        "address": "",
                        "emergency_contact": "",
                        "profile_image": "",
                        "created_at": now,
                        "updated_at": now,
                    }
                )
        record_audit_event(
            actor_user_id=user_doc["id"],
            actor_role=user_doc.get("role", ROLE_PATIENT),
            action=f"CLERK_WEBHOOK_{event_type.upper()}",
            resource_type="users",
            resource_id=user_doc["id"],
            metadata={"clerk_user_id": clerk_user_id},
        )
        return {"processed": True, "event_type": event_type, "user_id": user_doc["id"]}

    if event_type == "user.deleted":
        deactivated = _user_repo.soft_deactivate_by_clerk_id(clerk_user_id)
        if deactivated:
            record_audit_event(
                actor_user_id="clerk_webhook",
                actor_role="SYSTEM",
                action="CLERK_WEBHOOK_USER_DELETED",
                resource_type="users",
                resource_id=deactivated["id"],
                metadata={"clerk_user_id": clerk_user_id},
            )
        return {"processed": True, "event_type": event_type}

    return {"processed": False, "event_type": event_type, "reason": "unhandled_event"}


def update_user_role(actor: ClerkUser, target_user_id: str, new_role: str) -> dict[str, Any]:
    if actor.role != ROLE_SUPER_ADMIN:
        raise ForbiddenException("Only Super Admin may modify user roles.")

    target = _user_repo.find_by_id(target_user_id)
    if not target:
        raise NotFoundException("User not found.")

    old_role = target.get("role")
    if old_role == ROLE_SUPER_ADMIN and new_role != ROLE_SUPER_ADMIN:
        active_super_admins = _user_repo.count({"role": ROLE_SUPER_ADMIN, "status": "ACTIVE"})
        if active_super_admins <= 1:
            raise ConflictException("Cannot demote the last active Super Admin account.")

    updated = _user_repo.update_by_id(target_user_id, {"role": new_role})
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="USER_ROLE_CHANGED",
        resource_type="users",
        resource_id=target_user_id,
        metadata={"old_role": old_role, "new_role": new_role},
    )
    return updated or target


def update_user_status(actor: ClerkUser, target_user_id: str, new_status: str) -> dict[str, Any]:
    if actor.role != ROLE_SUPER_ADMIN:
        raise ForbiddenException("Only Super Admin may change account status.")

    target = _user_repo.find_by_id(target_user_id)
    if not target:
        raise NotFoundException("User not found.")

    if target["id"] == actor.id and new_status != "ACTIVE":
        raise ConflictException("You cannot suspend or deactivate your own Super Admin account.")

    updated = _user_repo.update_by_id(target_user_id, {"status": new_status})
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="USER_STATUS_CHANGED",
        resource_type="users",
        resource_id=target_user_id,
        metadata={"old_status": target.get("status"), "new_status": new_status},
    )
    return updated or target


def provision_admin_account(actor: ClerkUser, payload: dict[str, Any]) -> dict[str, Any]:
    if actor.role != ROLE_SUPER_ADMIN:
        raise ForbiddenException("Only Super Admin may provision administrator accounts.")

    existing = _user_repo.find_by_clerk_id(payload["clerk_user_id"])
    if existing:
        updated = _user_repo.update_by_id(
            existing["id"],
            {
                "name": payload["name"],
                "email": payload["email"].lower(),
                "phone": payload.get("phone", ""),
                "role": payload["role"],
                "status": "ACTIVE",
            },
        )
        record_audit_event(
            actor_user_id=actor.id,
            actor_role=actor.role,
            action="ADMIN_PROVISIONED_UPDATED",
            resource_type="users",
            resource_id=existing["id"],
            metadata={"role": payload["role"]},
        )
        return updated or existing

    created = _user_repo.insert_one(
        {
            "clerk_user_id": payload["clerk_user_id"],
            "name": payload["name"],
            "email": payload["email"].lower(),
            "phone": payload.get("phone", ""),
            "role": payload["role"],
            "status": "ACTIVE",
        }
    )
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="ADMIN_PROVISIONED",
        resource_type="users",
        resource_id=created["id"],
        metadata={"role": payload["role"]},
    )
    return created


def bootstrap_first_super_admin(
    *,
    clerk_user_id: str,
    email: str,
    name: str,
    phone: str = "",
    allow_additional: bool = False,
) -> dict[str, Any]:
    """
    CLI-only provisioning helper to bind a real Clerk account to the first SUPER_ADMIN
    in MongoDB `users`. Never stores passwords and rejects unapproved additional super admins.
    """
    clean_clerk_id = (clerk_user_id or "").strip()
    clean_email = (email or "").strip().lower()
    clean_name = (name or "").strip()
    clean_phone = (phone or "").strip()

    if not clean_clerk_id or not clean_email or not clean_name:
        raise ValidationException("clerk_user_id, email, and name are required to bootstrap Super Admin.")

    users_col = get_collection("users")
    existing_supers = list(users_col.find({"role": ROLE_SUPER_ADMIN, "status": "ACTIVE"}))
    if existing_supers and not allow_additional:
        same_user = any(u.get("clerk_user_id") == clean_clerk_id for u in existing_supers)
        if not same_user:
            raise ConflictException(
                "An active SUPER_ADMIN already exists. Refusing to create another without allow_additional=True."
            )

    email_conflict = users_col.find_one({"email": clean_email})
    if email_conflict and email_conflict.get("clerk_user_id") != clean_clerk_id:
        raise ConflictException(
            f"Email {clean_email} is already linked to a different clerk_user_id in MongoDB."
        )

    now = utc_now()
    existing_by_clerk = _user_repo.find_by_clerk_id(clean_clerk_id)
    if existing_by_clerk:
        from bson import ObjectId

        users_col.update_one(
            {"_id": ObjectId(existing_by_clerk["id"])},
            {
                "$set": {
                    "email": clean_email,
                    "name": clean_name,
                    "phone": clean_phone if clean_phone else existing_by_clerk.get("phone", ""),
                    "role": ROLE_SUPER_ADMIN,
                    "status": "ACTIVE",
                    "updated_at": now,
                },
                "$unset": {"password": "", "password_hash": ""},
            },
        )
        result = _user_repo.find_by_id(existing_by_clerk["id"]) or existing_by_clerk

        # Clean up any unused empty patient stub created prior to Super Admin bootstrap
        patients_col = get_collection("patients")
        patient_stub = patients_col.find_one({"user_id": existing_by_clerk["id"]})
        if patient_stub:
            pid = str(patient_stub["_id"])
            has_appts = get_collection("appointments").count_documents({"patient_id": pid}) > 0
            has_records = get_collection("medical_records").count_documents({"patient_id": pid}) > 0
            if not has_appts and not has_records:
                patients_col.delete_one({"_id": patient_stub["_id"]})
    else:
        result = _user_repo.insert_one(
            {
                "clerk_user_id": clean_clerk_id,
                "email": clean_email,
                "name": clean_name,
                "phone": clean_phone,
                "role": ROLE_SUPER_ADMIN,
                "status": "ACTIVE",
            }
        )

    record_audit_event(
        actor_user_id=result["id"],
        actor_role=ROLE_SUPER_ADMIN,
        action="FIRST_SUPER_ADMIN_PROVISIONED",
        resource_type="users",
        resource_id=result["id"],
        metadata={"clerk_user_id": clean_clerk_id, "email": clean_email},
    )
    return result


def list_admin_accounts() -> list[dict[str, Any]]:
    """Return all SUPER_ADMIN and ADMIN accounts (including INVITED/PENDING) enriched with invite metadata."""
    from pymongo import DESCENDING
    from core.validators import serialize_doc

    cursor = (
        get_collection("users")
        .find({"role": {"$in": [ROLE_SUPER_ADMIN, ROLE_ADMIN]}})
        .sort("created_at", DESCENDING)
        .limit(200)
    )
    admins = [serialize_doc(doc) for doc in cursor if doc]
    from datetime import datetime, timezone

    now = utc_now()
    for admin in admins:
        exp = admin.get("expires_at")
        if admin.get("status") in ("INVITED", "PENDING") and exp is not None:
            try:
                exp_dt = datetime.fromisoformat(exp.replace("Z", "+00:00")) if isinstance(exp, str) else exp
            except ValueError:
                exp_dt = None
            if exp_dt is not None:
                if getattr(exp_dt, "tzinfo", None) is None:
                    exp_dt = exp_dt.replace(tzinfo=timezone.utc)
                if exp_dt <= now:
                    admin["invitation_status"] = "EXPIRED"
    return admins


def _cleanup_unused_patient_stub(user_id: str) -> None:
    patients_col = get_collection("patients")
    patient_stub = patients_col.find_one({"user_id": user_id})
    if not patient_stub:
        return
    pid = str(patient_stub["_id"])
    has_appts = get_collection("appointments").count_documents({"patient_id": pid}) > 0
    has_records = get_collection("medical_records").count_documents({"patient_id": pid}) > 0
    if not has_appts and not has_records:
        patients_col.delete_one({"_id": patient_stub["_id"]})


def _compute_expiry_flag(admin: dict[str, Any], now) -> dict[str, Any]:
    from datetime import datetime, timezone

    exp = admin.get("expires_at")
    if admin.get("status") in ("INVITED", "PENDING") and exp is not None:
        try:
            exp_dt = datetime.fromisoformat(exp.replace("Z", "+00:00")) if isinstance(exp, str) else exp
        except ValueError:
            exp_dt = None
        if exp_dt is not None:
            if getattr(exp_dt, "tzinfo", None) is None:
                exp_dt = exp_dt.replace(tzinfo=timezone.utc)
            if exp_dt <= now:
                admin["invitation_status"] = "EXPIRED"
    return admin


def invite_or_link_staff_account(
    actor: ClerkUser,
    *,
    email: str,
    name: str,
    phone: str = "",
    role: str,
) -> dict[str, Any]:
    """
    Shared passwordless staff onboarding engine for ADMIN, SUPER_ADMIN, and DOCTOR:
    - Enforces role authorization (SUPER_ADMIN for admins; ADMIN/SUPER_ADMIN for doctors).
    - Prevents duplicate accounts or role collisions on existing privileged accounts.
    - Links existing verified Clerk accounts cleanly without issuing duplicates.
    - Otherwise sends a single-use time-limited Clerk invitation (user sets own password in Clerk).
    """
    if role in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        if actor.role != ROLE_SUPER_ADMIN:
            raise ForbiddenException("Only Super Admin may invite administrator accounts.")
    elif role == ROLE_DOCTOR:
        if actor.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
            raise ForbiddenException("Only Admin or Super Admin may invite doctor accounts.")
    else:
        raise ValidationException("Staff invitation role must be ADMIN, SUPER_ADMIN, or DOCTOR.")

    clean_email = email.strip().lower()
    clean_name = name.strip()
    clean_phone = phone.strip()

    existing_mongo = _user_repo.find_one({"email": clean_email})
    if existing_mongo:
        existing_role = existing_mongo.get("role")
        if existing_role in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
            if existing_mongo.get("status") in ("INVITED", "PENDING"):
                raise ConflictException(
                    "An invitation is already pending for this email. Use Resend Invitation instead."
                )
            raise ConflictException("An administrator account with this email already exists.")
        if role == ROLE_DOCTOR and existing_role == ROLE_DOCTOR:
            if existing_mongo.get("status") in ("INVITED", "PENDING"):
                raise ConflictException(
                    "A doctor onboarding invitation is already pending for this email. Use Resend Invitation instead."
                )
            raise ConflictException("A doctor account with this email already exists.")

    existing_clerk = find_clerk_user_by_email(clean_email)
    if existing_clerk:
        clerk_user_id = existing_clerk["id"]
        by_clerk = _user_repo.find_by_clerk_id(clerk_user_id)
        target = by_clerk or existing_mongo
        if target:
            if target.get("role") in (ROLE_ADMIN, ROLE_SUPER_ADMIN) and role == ROLE_DOCTOR:
                raise ConflictException("This Clerk user is already registered as an administrator.")
            updated = _user_repo.update_by_id(
                target["id"],
                {
                    "clerk_user_id": clerk_user_id,
                    "name": clean_name or target.get("name", ""),
                    "phone": clean_phone or target.get("phone", ""),
                    "role": role,
                    "status": "ACTIVE",
                    "invitation_status": "LINKED_EXISTING",
                },
            )
            _cleanup_unused_patient_stub(target["id"])
            user_doc = updated or target
        else:
            user_doc = _user_repo.insert_one(
                {
                    "clerk_user_id": clerk_user_id,
                    "name": clean_name,
                    "email": clean_email,
                    "phone": clean_phone,
                    "role": role,
                    "status": "ACTIVE",
                    "invitation_status": "LINKED_EXISTING",
                }
            )
        audit_action = "DOCTOR_EXISTING_CLERK_LINKED" if role == ROLE_DOCTOR else "ADMIN_EXISTING_CLERK_LINKED"
        record_audit_event(
            actor_user_id=actor.id,
            actor_role=actor.role,
            action=audit_action,
            resource_type="users",
            resource_id=user_doc["id"],
            metadata={"email": clean_email, "role": role},
        )
        return {
            "mode": "LINKED_EXISTING_CLERK",
            "user": user_doc,
            "message": f"Existing Clerk account linked with {role} access. User can sign in at /sign-in.",
        }

    redirect_url = f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:3000').rstrip('/')}/sign-up"
    clerk_invite = create_clerk_invitation(
        email=clean_email,
        redirect_url=redirect_url,
        public_metadata={"av_care_invited_role": role, "av_care_invited_name": clean_name},
        expires_in_days=7,
    )
    invite_id = str(clerk_invite["id"])
    now = utc_now()
    expires_at = now + timedelta(days=7)

    user_fields = {
        "clerk_user_id": f"pending_invite:{invite_id}",
        "name": clean_name,
        "phone": clean_phone,
        "role": role,
        "status": "INVITED",
        "invitation_status": "PENDING",
        "clerk_invitation_id": invite_id,
        "invited_at": now,
        "expires_at": expires_at,
    }
    if existing_mongo:
        user_doc = _user_repo.update_by_id(existing_mongo["id"], user_fields) or existing_mongo
        _cleanup_unused_patient_stub(existing_mongo["id"])
    else:
        user_doc = _user_repo.insert_one({"email": clean_email, **user_fields})

    _invite_repo.insert_one(
        {
            "user_id": user_doc["id"],
            "clerk_invitation_id": invite_id,
            "email": clean_email,
            "name": clean_name,
            "phone": clean_phone,
            "role": role,
            "status": "PENDING",
            "invited_by_user_id": actor.id,
            "invited_at": now,
            "expires_at": expires_at,
            "accepted_at": None,
            "clerk_user_id": None,
        }
    )

    audit_action = "DOCTOR_INVITED" if role == ROLE_DOCTOR else "ADMIN_INVITED"
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action=audit_action,
        resource_type="users",
        resource_id=user_doc["id"],
        metadata={"email": clean_email, "role": role, "clerk_invitation_id": invite_id},
    )
    return {
        "mode": "INVITED",
        "user": user_doc,
        "invitation_id": invite_id,
        "expires_at": expires_at.isoformat(),
        "message": f"Invitation email sent to {clean_email}. They will set their own password via Clerk.",
    }


def resend_staff_invitation(actor: ClerkUser, user_id: str, *, allow_admin_actor: bool = False) -> dict[str, Any]:
    """Revoke prior pending/expired Clerk invitation and issue a fresh single-use link."""
    target = _user_repo.find_by_id(user_id)
    if not target:
        raise NotFoundException("Account not found.")
    target_role = target.get("role", ROLE_ADMIN)

    if target_role in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        if actor.role != ROLE_SUPER_ADMIN:
            raise ForbiddenException("Only Super Admin may resend administrator invitations.")
    elif target_role == ROLE_DOCTOR and allow_admin_actor:
        if actor.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
            raise ForbiddenException("Only Admin or Super Admin may resend doctor invitations.")
    elif actor.role != ROLE_SUPER_ADMIN:
        raise ForbiddenException("Insufficient permissions to resend this invitation.")

    if target.get("status") == "ACTIVE" and not str(target.get("clerk_user_id", "")).startswith("pending_invite:"):
        raise ConflictException("This user has already completed onboarding.")

    old_invite_id = target.get("clerk_invitation_id", "")
    if old_invite_id:
        revoke_clerk_invitation(old_invite_id)

    now = utc_now()
    get_collection("admin_invitations").update_many(
        {"user_id": target["id"], "status": "PENDING"},
        {"$set": {"status": "REVOKED", "updated_at": now}},
    )

    redirect_url = f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:3000').rstrip('/')}/sign-up"
    clerk_invite = create_clerk_invitation(
        email=target["email"],
        redirect_url=redirect_url,
        public_metadata={"av_care_invited_role": target_role, "av_care_invited_name": target.get("name", "")},
        expires_in_days=7,
    )
    new_invite_id = str(clerk_invite["id"])
    expires_at = now + timedelta(days=7)

    updated = _user_repo.update_by_id(
        target["id"],
        {
            "clerk_user_id": f"pending_invite:{new_invite_id}",
            "status": "INVITED",
            "invitation_status": "PENDING",
            "clerk_invitation_id": new_invite_id,
            "invited_at": now,
            "expires_at": expires_at,
        },
    ) or target

    _invite_repo.insert_one(
        {
            "user_id": target["id"],
            "clerk_invitation_id": new_invite_id,
            "email": target["email"],
            "name": target.get("name", ""),
            "phone": target.get("phone", ""),
            "role": target_role,
            "status": "PENDING",
            "invited_by_user_id": actor.id,
            "invited_at": now,
            "expires_at": expires_at,
            "accepted_at": None,
            "clerk_user_id": None,
        }
    )

    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="DOCTOR_INVITATION_RESENT" if target_role == ROLE_DOCTOR else "ADMIN_INVITATION_RESENT",
        resource_type="users",
        resource_id=target["id"],
        metadata={"email": target["email"], "clerk_invitation_id": new_invite_id},
    )
    return {
        "mode": "INVITED",
        "user": updated,
        "invitation_id": new_invite_id,
        "expires_at": expires_at.isoformat(),
        "message": f"Fresh invitation sent to {target['email']}. Prior link revoked.",
    }


def revoke_staff_invitation(actor: ClerkUser, user_id: str, *, allow_admin_actor: bool = False) -> dict[str, Any]:
    """Revoke a pending invitation and mark the user stub INACTIVE so it cannot be accepted."""
    target = _user_repo.find_by_id(user_id)
    if not target:
        raise NotFoundException("Account not found.")
    target_role = target.get("role", ROLE_ADMIN)

    if target_role in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        if actor.role != ROLE_SUPER_ADMIN:
            raise ForbiddenException("Only Super Admin may revoke administrator invitations.")
    elif target_role == ROLE_DOCTOR and allow_admin_actor:
        if actor.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
            raise ForbiddenException("Only Admin or Super Admin may revoke doctor invitations.")
    elif actor.role != ROLE_SUPER_ADMIN:
        raise ForbiddenException("Insufficient permissions to revoke this invitation.")

    if target.get("status") == "ACTIVE" and not str(target.get("clerk_user_id", "")).startswith("pending_invite:"):
        raise ConflictException("Active accounts cannot be revoked via invitation endpoint; use status suspension instead.")

    invite_id = target.get("clerk_invitation_id", "")
    if invite_id:
        revoke_clerk_invitation(invite_id)

    now = utc_now()
    get_collection("admin_invitations").update_many(
        {"user_id": target["id"], "status": "PENDING"},
        {"$set": {"status": "REVOKED", "updated_at": now}},
    )
    updated = _user_repo.update_by_id(
        target["id"],
        {"status": "INACTIVE", "invitation_status": "REVOKED"},
    ) or target

    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="DOCTOR_INVITATION_REVOKED" if target_role == ROLE_DOCTOR else "ADMIN_INVITATION_REVOKED",
        resource_type="users",
        resource_id=target["id"],
        metadata={"email": target.get("email", "")},
    )
    return updated


def invite_admin_account(actor: ClerkUser, payload: dict[str, Any]) -> dict[str, Any]:
    """Invite or link an ADMIN/SUPER_ADMIN without the Super Admin ever setting a password."""
    role = payload.get("role", ROLE_ADMIN)
    if role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        raise ValidationException("Role must be ADMIN or SUPER_ADMIN.")
    return invite_or_link_staff_account(
        actor,
        email=payload["email"],
        name=payload["name"],
        phone=payload.get("phone", ""),
        role=role,
    )


def resend_admin_invitation(actor: ClerkUser, user_id: str) -> dict[str, Any]:
    if actor.role != ROLE_SUPER_ADMIN:
        raise ForbiddenException("Only Super Admin may resend administrator invitations.")
    return resend_staff_invitation(actor, user_id, allow_admin_actor=False)


def revoke_admin_invitation(actor: ClerkUser, user_id: str) -> dict[str, Any]:
    if actor.role != ROLE_SUPER_ADMIN:
        raise ForbiddenException("Only Super Admin may revoke administrator invitations.")
    return revoke_staff_invitation(actor, user_id, allow_admin_actor=False)
