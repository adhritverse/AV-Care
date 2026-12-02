"""Medical records authorization and care-relationship enforcement."""
from typing import Any

from core.authentication import (
    ClerkUser,
    ROLE_ADMIN,
    ROLE_DOCTOR,
    ROLE_PATIENT,
    ROLE_SUPER_ADMIN,
)
from core.exceptions import ForbiddenException, NotFoundException
from database.connection import get_collection
from apps.audit_logs.services import record_audit_event
from apps.medical_records.repository import MedicalRecordRepository
from apps.patients.repository import PatientRepository

_repo = MedicalRecordRepository()
_patient_repo = PatientRepository()


def _doctor_has_care_relationship(doctor_id: str, patient_id: str) -> bool:
    if not doctor_id:
        return False
    return (
        get_collection("appointments").find_one(
            {"doctor_id": doctor_id, "patient_id": patient_id}
        )
        is not None
    )


def redact_for_admin_policy(record: dict[str, Any]) -> dict[str, Any]:
    """Policy-limited administrative view: omit sensitive clinical text while retaining audit metadata."""
    return {
        "id": record["id"],
        "patient_id": record.get("patient_id"),
        "doctor_id": record.get("doctor_id"),
        "appointment_id": record.get("appointment_id"),
        "attachment_count": len(record.get("attachments") or []),
        "created_at": record.get("created_at"),
        "updated_at": record.get("updated_at"),
        "policy_notice": "Clinical diagnosis and notes are restricted to the assigned care team and patient.",
    }


def assert_can_view_record(actor: ClerkUser, record: dict[str, Any]) -> dict[str, Any]:
    if actor.role == ROLE_SUPER_ADMIN:
        return record
    if actor.role == ROLE_ADMIN:
        return redact_for_admin_policy(record)
    if actor.role == ROLE_PATIENT:
        patient = _patient_repo.find_by_user_id(actor.id)
        if not patient or record.get("patient_id") != patient["id"]:
            raise ForbiddenException("Patients may only access their own medical records.")
        return record
    if actor.role == ROLE_DOCTOR:
        if not actor.doctor_id:
            raise ForbiddenException("Doctor profile not linked.")
        if record.get("doctor_id") == actor.doctor_id or _doctor_has_care_relationship(
            actor.doctor_id, record.get("patient_id", "")
        ):
            return record
        raise ForbiddenException("Doctors may only access records of assigned patients.")
    raise ForbiddenException("Access denied.")


def create_medical_record(actor: ClerkUser, data: dict[str, Any]) -> dict[str, Any]:
    if actor.role not in (ROLE_DOCTOR, ROLE_SUPER_ADMIN):
        raise ForbiddenException("Only authorized doctors may create clinical medical records.")

    patient = _patient_repo.find_by_id(data["patient_id"])
    if not patient:
        raise NotFoundException("Patient not found.")

    doctor_id = actor.doctor_id or ""
    if actor.role == ROLE_DOCTOR:
        if not _doctor_has_care_relationship(doctor_id, patient["id"]):
            raise ForbiddenException(
                "You do not have an assigned care relationship with this patient."
            )

    created = _repo.insert_one(
        {
            "patient_id": patient["id"],
            "doctor_id": doctor_id,
            "doctor_name": actor.name,
            "appointment_id": data.get("appointment_id", ""),
            "diagnosis": data["diagnosis"],
            "notes": data.get("notes", ""),
            "prescription": data.get("prescription", ""),
            "vitals": data.get("vitals", {}),
            "attachments": data.get("attachments", []),
        }
    )
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="MEDICAL_RECORD_CREATED",
        resource_type="medical_records",
        resource_id=created["id"],
        metadata={"patient_id": patient["id"], "appointment_id": data.get("appointment_id", "")},
    )
    return created


def update_medical_record(actor: ClerkUser, record_id: str, updates: dict[str, Any]) -> dict[str, Any]:
    record = _repo.find_by_id(record_id)
    if not record:
        raise NotFoundException("Medical record not found.")

    if actor.role == ROLE_DOCTOR:
        if not actor.doctor_id or record.get("doctor_id") != actor.doctor_id:
            raise ForbiddenException("Doctors may only update medical records they authored.")
    elif actor.role != ROLE_SUPER_ADMIN:
        raise ForbiddenException("You do not have permission to modify medical records.")

    updated = _repo.update_by_id(record_id, updates) or record
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="MEDICAL_RECORD_UPDATED",
        resource_type="medical_records",
        resource_id=record_id,
        metadata={"fields": list(updates.keys())},
    )
    return updated
