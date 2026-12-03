"""Patient service and object-level access authorization."""
import uuid
from typing import Any

from core.authentication import (
    ClerkUser,
    ROLE_ADMIN,
    ROLE_DOCTOR,
    ROLE_PATIENT,
    ROLE_SUPER_ADMIN,
    invalidate_cached_auth_profile,
)
from core.exceptions import ForbiddenException, NotFoundException
from core.validators import to_object_id, utc_now
from database.connection import get_collection
from apps.audit_logs.services import record_audit_event
from apps.patients.repository import PatientRepository

_repo = PatientRepository()


def assert_can_access_patient(actor: ClerkUser, patient_doc: dict[str, Any]) -> None:
    """Enforce SRS 4.5 & 12.3 patient access rules (prevents IDOR)."""
    if actor.role in (ROLE_SUPER_ADMIN, ROLE_ADMIN):
        return
    if actor.role == ROLE_PATIENT:
        if patient_doc.get("user_id") != actor.id:
            raise ForbiddenException("You may only access your own patient profile.")
        return
    if actor.role == ROLE_DOCTOR:
        if not actor.doctor_id:
            raise ForbiddenException("Doctor profile not configured.")
        assigned = get_collection("appointments").find_one(
            {"patient_id": patient_doc["id"], "doctor_id": actor.doctor_id}
        )
        if not assigned:
            raise ForbiddenException("Doctors may only access assigned patients.")
        return
    raise ForbiddenException("Access denied.")


def create_patient_record(actor: ClerkUser, data: dict[str, Any]) -> dict[str, Any]:
    users_col = get_collection("users")
    now = utc_now()
    clerk_id = data.get("clerk_user_id", "").strip() or f"manual_{uuid.uuid4().hex[:12]}"
    email = data["email"].strip().lower()

    existing_user = users_col.find_one({"$or": [{"clerk_user_id": clerk_id}, {"email": email}]})
    if existing_user:
        user_id = str(existing_user["_id"])
    else:
        res = users_col.insert_one(
            {
                "clerk_user_id": clerk_id,
                "name": data["name"].strip(),
                "email": email,
                "phone": data.get("phone", "").strip(),
                "role": ROLE_PATIENT,
                "status": "ACTIVE",
                "created_at": now,
                "updated_at": now,
            }
        )
        user_id = str(res.inserted_id)

    existing_patient = _repo.find_by_user_id(user_id)
    if existing_patient:
        return _repo.enrich_with_user(existing_patient) or existing_patient

    created = _repo.insert_one(
        {
            "user_id": user_id,
            "date_of_birth": data.get("date_of_birth"),
            "gender": data.get("gender", ""),
            "blood_group": data.get("blood_group", ""),
            "address": data.get("address", ""),
            "emergency_contact": data.get("emergency_contact", ""),
            "profile_image": "",
        }
    )
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="PATIENT_CREATED",
        resource_type="patients",
        resource_id=created["id"],
    )
    return _repo.enrich_with_user(created) or created


def update_patient_record(actor: ClerkUser, patient_id: str, updates: dict[str, Any]) -> dict[str, Any]:
    patient = _repo.find_by_id(patient_id)
    if not patient:
        raise NotFoundException("Patient record not found.")

    if actor.role not in (ROLE_SUPER_ADMIN, ROLE_ADMIN):
        if actor.role != ROLE_PATIENT or patient.get("user_id") != actor.id:
            raise ForbiddenException("You do not have permission to update this patient record.")

    user_updates: dict[str, Any] = {}
    patient_updates: dict[str, Any] = {}
    for k, v in updates.items():
        if k in ("name", "phone"):
            user_updates[k] = v
        else:
            patient_updates[k] = v

    if user_updates and patient.get("user_id"):
        user_doc = get_collection("users").find_one(
            {"_id": to_object_id(patient["user_id"], "user_id")},
            {"clerk_user_id": 1},
        )
        get_collection("users").update_one(
            {"_id": to_object_id(patient["user_id"], "user_id")},
            {"$set": {**user_updates, "updated_at": utc_now()}},
        )
        if user_doc and user_doc.get("clerk_user_id"):
            invalidate_cached_auth_profile(str(user_doc["clerk_user_id"]))
    if patient_updates:
        _repo.update_by_id(patient_id, patient_updates)

    refreshed = _repo.enrich_with_user(_repo.find_by_id(patient_id))
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="PATIENT_UPDATED",
        resource_type="patients",
        resource_id=patient_id,
    )
    return refreshed or patient
