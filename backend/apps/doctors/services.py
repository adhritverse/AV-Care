"""Doctor provisioning, onboarding, and management service."""
from datetime import datetime, timezone
import re
import uuid
from typing import Any

from core.authentication import ClerkUser, ROLE_ADMIN, ROLE_DOCTOR, ROLE_SUPER_ADMIN
from core.exceptions import ConflictException, ForbiddenException, NotFoundException, ValidationException
from core.validators import to_object_id, utc_now
from database.connection import get_collection
from apps.accounts.services import (
    invite_or_link_staff_account,
    resend_staff_invitation,
    revoke_staff_invitation,
)
from apps.audit_logs.services import record_audit_event
from apps.departments.repository import DepartmentRepository
from apps.doctors.repository import DoctorRepository

_doctor_repo = DoctorRepository()
_dept_repo = DepartmentRepository()


def _slugify(name: str) -> str:
    clean = re.sub(r"^dr\.?\s+", "", name.strip(), flags=re.IGNORECASE)
    slug = re.sub(r"[^a-z0-9]+", "-", clean.lower()).strip("-")
    return f"dr-{slug}" if slug else f"dr-{uuid.uuid4().hex[:6]}"


def _apply_user_onboarding_fields(doc: dict[str, Any], user_doc: dict[str, Any], now) -> dict[str, Any]:
    doc["email"] = doc.get("email") or user_doc.get("email", "")
    doc["account_status"] = user_doc.get("status", "ACTIVE")
    doc["clerk_user_id"] = user_doc.get("clerk_user_id", "")
    inv_status = user_doc.get("invitation_status", "")
    exp = user_doc.get("expires_at")
    if user_doc.get("status") in ("INVITED", "PENDING") and exp is not None:
        try:
            exp_dt = datetime.fromisoformat(exp.replace("Z", "+00:00")) if isinstance(exp, str) else exp
        except ValueError:
            exp_dt = None
        if exp_dt is not None:
            if getattr(exp_dt, "tzinfo", None) is None:
                exp_dt = exp_dt.replace(tzinfo=timezone.utc)
            if exp_dt <= now:
                inv_status = "EXPIRED"
    doc["invitation_status"] = inv_status or (
        "ACCEPTED" if user_doc.get("status") == "ACTIVE" else "PENDING"
    )
    if user_doc.get("invited_at"):
        inv_at = user_doc["invited_at"]
        doc["invited_at"] = inv_at.isoformat() if hasattr(inv_at, "isoformat") else inv_at
    if exp:
        doc["expires_at"] = exp.isoformat() if hasattr(exp, "isoformat") else exp
    return doc


def enrich_doctors_with_onboarding(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Batch-enrich Doctor rows with linked User account/Clerk invitation state for Admin views."""
    user_oids = []
    for item in items:
        uid = item.get("user_id")
        if uid:
            try:
                user_oids.append(to_object_id(uid, "user_id"))
            except Exception:
                pass
    if not user_oids:
        for item in items:
            item.setdefault("account_status", "UNLINKED")
            item.setdefault("invitation_status", "UNLINKED")
        return items

    users_cursor = get_collection("users").find(
        {"_id": {"$in": user_oids}},
        {"email": 1, "status": 1, "clerk_user_id": 1, "invitation_status": 1, "invited_at": 1, "expires_at": 1},
    )
    users_map = {str(u["_id"]): u for u in users_cursor}
    now = utc_now()
    for item in items:
        u = users_map.get(item.get("user_id", ""))
        if u:
            _apply_user_onboarding_fields(item, u, now)
        else:
            item.setdefault("account_status", "UNLINKED")
            item.setdefault("invitation_status", "UNLINKED")
    return items


def create_doctor(actor: ClerkUser, data: dict[str, Any]) -> dict[str, Any]:
    dept = _dept_repo.find_by_id_or_slug(data["department_id"])
    if not dept:
        raise NotFoundException("Target department not found.")

    email = data.get("email", "").strip().lower()
    if email and _doctor_repo.find_one({"email": email}):
        raise ConflictException("A doctor profile with this email already exists.", code="DUPLICATE_DOCTOR_EMAIL")

    slug = (data.get("slug") or _slugify(data["name"])).lower()
    if _doctor_repo.find_one({"slug": slug}):
        slug = f"{slug}-{uuid.uuid4().hex[:4]}"

    doctor_code = data.get("doctor_code") or f"DOC-{uuid.uuid4().hex[:6].upper()}"
    if _doctor_repo.find_one({"doctor_code": doctor_code}):
        raise ConflictException("Doctor code already exists.", code="DUPLICATE_DOCTOR_CODE")

    linked_user_id = data.get("user_id", "").strip()
    clerk_user_id = data.get("clerk_user_id", "").strip()
    phone = data.get("phone", "").strip()
    invite_result: dict[str, Any] | None = None

    if clerk_user_id and not linked_user_id:
        users_col = get_collection("users")
        existing_user = users_col.find_one({"clerk_user_id": clerk_user_id})
        now = utc_now()
        if existing_user:
            users_col.update_one(
                {"_id": existing_user["_id"]},
                {"$set": {"role": ROLE_DOCTOR, "status": "ACTIVE", "updated_at": now}},
            )
            linked_user_id = str(existing_user["_id"])
        else:
            res = users_col.insert_one(
                {
                    "clerk_user_id": clerk_user_id,
                    "name": data["name"],
                    "email": email,
                    "phone": phone,
                    "role": ROLE_DOCTOR,
                    "status": "ACTIVE",
                    "created_at": now,
                    "updated_at": now,
                }
            )
            linked_user_id = str(res.inserted_id)
    elif email and not linked_user_id:
        invite_result = invite_or_link_staff_account(
            actor,
            email=email,
            name=data["name"],
            phone=phone,
            role=ROLE_DOCTOR,
        )
        linked_user_id = invite_result["user"]["id"]

    payload = {
        "user_id": linked_user_id,
        "email": email,
        "phone": phone,
        "doctor_code": doctor_code,
        "slug": slug,
        "name": data["name"],
        "qualification": data["qualification"],
        "specialization": data["specialization"],
        "department_id": dept["id"],
        "department_name": dept["name"],
        "department_slug": dept["slug"],
        "experience": data["experience"],
        "biography": data.get("biography", ""),
        "image": data.get("image", ""),
        "is_demo": bool(data.get("is_demo", False)),
        "status": data.get("status", "ACTIVE"),
    }
    created = _doctor_repo.insert_one(payload)

    # Create default weekday schedule for newly provisioned doctor so slots work immediately
    get_collection("doctor_schedules").insert_one(
        {
            "doctor_id": created["id"],
            "working_days": ["MON", "TUE", "WED", "THU", "FRI"],
            "start_time": "09:00",
            "end_time": "17:00",
            "breaks": [{"start": "13:00", "end": "14:00"}],
            "slot_duration": 30,
            "effective_from": None,
            "effective_to": None,
            "status": "ACTIVE",
            "created_at": utc_now(),
            "updated_at": utc_now(),
        }
    )

    if invite_result and invite_result.get("user"):
        _apply_user_onboarding_fields(created, invite_result["user"], utc_now())
        created["invitation_mode"] = invite_result.get("mode", "")
        created["onboarding_message"] = invite_result.get("message", "")

    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="DOCTOR_CREATED",
        resource_type="doctors",
        resource_id=created["id"],
        metadata={"doctor_code": doctor_code, "department_id": dept["id"], "email": email},
    )
    return created


def resend_doctor_invitation(actor: ClerkUser, identifier: str) -> dict[str, Any]:
    if actor.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        raise ForbiddenException("Only Admin or Super Admin may resend doctor invitations.")
    doctor = _doctor_repo.find_by_id_or_slug(identifier)
    if not doctor:
        raise NotFoundException("Doctor not found.")
    user_id = doctor.get("user_id", "")
    if not user_id:
        email = (doctor.get("email") or "").strip().lower()
        if not email:
            raise ValidationException("Doctor profile has no email address to invite.")
        res = invite_or_link_staff_account(
            actor,
            email=email,
            name=doctor.get("name", ""),
            phone=doctor.get("phone", ""),
            role=ROLE_DOCTOR,
        )
        _doctor_repo.update_by_id(doctor["id"], {"user_id": res["user"]["id"]})
        return res
    return resend_staff_invitation(actor, user_id, allow_admin_actor=True)


def revoke_doctor_invitation(actor: ClerkUser, identifier: str) -> dict[str, Any]:
    if actor.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        raise ForbiddenException("Only Admin or Super Admin may revoke doctor invitations.")
    doctor = _doctor_repo.find_by_id_or_slug(identifier)
    if not doctor:
        raise NotFoundException("Doctor not found.")
    user_id = doctor.get("user_id", "")
    if not user_id:
        raise NotFoundException("No linked onboarding account found for this doctor.")
    updated_user = revoke_staff_invitation(actor, user_id, allow_admin_actor=True)
    updated_doc = _doctor_repo.update_by_id(doctor["id"], {"status": "INACTIVE"}) or doctor
    _apply_user_onboarding_fields(updated_doc, updated_user, utc_now())
    return updated_doc


def update_doctor(actor: ClerkUser, identifier: str, updates: dict[str, Any]) -> dict[str, Any]:
    existing = _doctor_repo.find_by_id_or_slug(identifier)
    if not existing:
        raise NotFoundException("Doctor not found.")

    payload = {**updates}
    if "department_id" in payload:
        dept = _dept_repo.find_by_id_or_slug(payload["department_id"])
        if not dept:
            raise NotFoundException("Target department not found.")
        payload["department_id"] = dept["id"]
        payload["department_name"] = dept["name"]
        payload["department_slug"] = dept["slug"]

    updated = _doctor_repo.update_by_id(existing["id"], payload)
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="DOCTOR_UPDATED",
        resource_type="doctors",
        resource_id=existing["id"],
        metadata={"fields": list(payload.keys())},
    )
    return updated or existing


def archive_doctor(actor: ClerkUser, identifier: str) -> dict[str, Any]:
    existing = _doctor_repo.find_by_id_or_slug(identifier)
    if not existing:
        raise NotFoundException("Doctor not found.")
    updated = _doctor_repo.update_by_id(existing["id"], {"status": "ARCHIVED"})
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="DOCTOR_ARCHIVED",
        resource_type="doctors",
        resource_id=existing["id"],
    )
    return updated or existing
