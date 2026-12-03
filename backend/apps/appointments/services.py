"""Appointment engine service: atomic booking, approval, cancellation, and safe rescheduling."""
import uuid
from datetime import datetime, timezone
from typing import Any, Optional
from pymongo.errors import DuplicateKeyError

from core.authentication import (
    ClerkUser,
    ROLE_ADMIN,
    ROLE_DOCTOR,
    ROLE_PATIENT,
    ROLE_SUPER_ADMIN,
)
from core.exceptions import (
    ConflictException,
    ForbiddenException,
    NotFoundException,
    ValidationException,
)
from bson import ObjectId
from core.validators import utc_now, validate_date_str, validate_time_str
from database.base_repository import run_parallel_reads
from database.connection import get_collection
from apps.appointments.repository import AppointmentRepository, SlotReservationRepository
from apps.audit_logs.services import record_audit_event
from apps.departments.repository import DepartmentRepository
from apps.doctors.repository import DoctorRepository
from apps.notifications.services import notify_appointment_event
from apps.patients.repository import PatientRepository
from apps.schedules.repository import ScheduleRepository
from apps.schedules.services import compute_schedule_slots

STATUS_PENDING = "PENDING"
STATUS_APPROVED = "APPROVED"
STATUS_REJECTED = "REJECTED"
STATUS_RESCHEDULE_REQUESTED = "RESCHEDULE_REQUESTED"
STATUS_RESCHEDULED = "RESCHEDULED"
STATUS_CANCELLED = "CANCELLED"
STATUS_COMPLETED = "COMPLETED"
STATUS_NO_SHOW = "NO_SHOW"

ACTIVE_STATUSES = {STATUS_PENDING, STATUS_APPROVED, STATUS_RESCHEDULE_REQUESTED, STATUS_RESCHEDULED}
CANCELLABLE_STATUSES = {STATUS_PENDING, STATUS_APPROVED, STATUS_RESCHEDULE_REQUESTED, STATUS_RESCHEDULED}

_appt_repo = AppointmentRepository()
_slot_repo = SlotReservationRepository()
_dept_repo = DepartmentRepository()
_doctor_repo = DoctorRepository()
_patient_repo = PatientRepository()
_schedule_repo = ScheduleRepository()


def _generate_reference(date_str: str) -> str:
    compact = date_str.replace("-", "")
    suffix = uuid.uuid4().hex[:6].upper()
    return f"AVC-{compact}-{suffix}"


def _scope_idempotency_key(actor: ClerkUser, raw_key: str) -> str:
    clean = (raw_key or "").strip()
    if not clean:
        return ""
    return f"{actor.id}:{clean[:128]}"


def _resolve_patient_for_booking(actor: ClerkUser, requested_patient_id: str) -> dict[str, Any]:
    if actor.role == ROLE_PATIENT:
        if actor.patient_id:
            return {
                "id": actor.patient_id,
                "user_id": actor.id,
                "name": actor.name,
                "email": actor.email,
                "phone": actor.phone,
            }
        patient = _patient_repo.find_by_user_id(actor.id)
        if not patient:
            patient = _patient_repo.insert_one(
                {
                    "user_id": actor.id,
                    "date_of_birth": None,
                    "gender": "",
                    "blood_group": "",
                    "address": "",
                    "emergency_contact": "",
                    "profile_image": "",
                }
            )
        return {
            **patient,
            "name": actor.name or patient.get("name", ""),
            "email": actor.email or patient.get("email", ""),
            "phone": actor.phone or patient.get("phone", ""),
        }

    if actor.role in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        if not requested_patient_id:
            raise ValidationException("Validation failed", errors={"patient_id": ["patient_id is required when booking on behalf of a patient."]})
        patient = _patient_repo.find_by_id(requested_patient_id)
        if not patient:
            raise NotFoundException("Target patient not found.")
        return _patient_repo.enrich_with_user(patient) or patient

    raise ForbiddenException("Doctors cannot create patient appointment bookings.")


def _validate_slot_against_schedule(
    doctor_id: str,
    date_str: str,
    start_time: str,
    schedule: Optional[dict[str, Any]] = None,
) -> dict[str, str]:
    validate_date_str(date_str, "date")
    validate_time_str(start_time, "start_time")

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if date_str < today_str:
        raise ValidationException("Validation failed", errors={"date": ["Cannot book or reschedule to a past date."]})

    resolved_schedule = schedule if schedule is not None else _schedule_repo.find_active_for_doctor(doctor_id)
    if not resolved_schedule:
        raise ValidationException("Validation failed", errors={"doctor_id": ["Doctor has no active consultation schedule."]})

    slots = compute_schedule_slots(resolved_schedule, date_str)
    matching = next((s for s in slots if s["start_time"] == start_time), None)
    if not matching:
        raise ValidationException(
            "Validation failed",
            errors={"start_time": ["Selected time slot is outside the doctor's available working hours."]},
        )
    return matching


def find_booking_by_idempotency_key(actor: ClerkUser, raw_key: str) -> Optional[dict[str, Any]]:
    scoped_key = _scope_idempotency_key(actor, raw_key)
    if not scoped_key:
        raise ValidationException("Validation failed", errors={"idempotency_key": ["idempotency_key is required."]})
    appt = _appt_repo.find_one({"idempotency_key": scoped_key})
    if not appt:
        return None
    assert_can_view_appointment(actor, appt)
    return appt


def assert_can_view_appointment(actor: ClerkUser, appt: dict[str, Any]) -> None:
    if actor.role in (ROLE_SUPER_ADMIN, ROLE_ADMIN):
        return
    if actor.role == ROLE_PATIENT:
        patient = _patient_repo.find_by_user_id(actor.id)
        if not patient or appt.get("patient_id") != patient["id"]:
            raise ForbiddenException("You may only view your own appointments.")
        return
    if actor.role == ROLE_DOCTOR:
        if not actor.doctor_id or appt.get("doctor_id") != actor.doctor_id:
            raise ForbiddenException("Doctors may only view their own assigned appointments.")
        return
    raise ForbiddenException("Access denied.")


def book_appointment(
    actor: ClerkUser,
    data: dict[str, Any],
    idempotency_key: str = "",
    return_replay_flag: bool = False,
) -> Any:
    """
    Create an appointment with atomic slot reservation and optional idempotency key deduplication.
    Reads pre-flight records in parallel to minimize database round-trips.
    """
    scoped_key = _scope_idempotency_key(actor, idempotency_key)
    doctor_param = str(data["doctor_id"]).strip()

    preflight_tasks: dict[str, Any] = {
        "patient": lambda: _resolve_patient_for_booking(actor, data.get("patient_id", "")),
        "dept": lambda: _dept_repo.find_by_id_or_slug(data["department_id"]),
        "doctor": lambda: _doctor_repo.find_by_id_or_slug(doctor_param),
    }
    if ObjectId.is_valid(doctor_param):
        preflight_tasks["schedule"] = lambda: _schedule_repo.find_active_for_doctor(doctor_param)
    if scoped_key:
        preflight_tasks["existing"] = lambda: _appt_repo.find_one({"idempotency_key": scoped_key})

    preflight = run_parallel_reads(preflight_tasks)

    existing = preflight.get("existing")
    if existing:
        assert_can_view_appointment(actor, existing)
        return (existing, True) if return_replay_flag else existing

    patient = preflight["patient"]
    dept = preflight["dept"]
    if not dept or dept.get("status") != "ACTIVE":
        raise NotFoundException("Active department not found.")

    doctor = preflight["doctor"]
    if not doctor or doctor.get("status") != "ACTIVE":
        raise NotFoundException("Active doctor not found.")

    if doctor.get("department_id") != dept["id"]:
        raise ValidationException(
            "Validation failed",
            errors={"doctor_id": ["Selected doctor does not belong to the chosen department."]},
        )

    schedule = preflight.get("schedule") if ObjectId.is_valid(doctor_param) else None
    slot = _validate_slot_against_schedule(doctor["id"], data["date"], data["start_time"], schedule=schedule)
    temp_appt_ref = _generate_reference(data["date"])

    # Step 1: Atomically acquire slot lock via unique index on slot_key
    try:
        reservation_id = _slot_repo.acquire_slot(
            doctor_id=doctor["id"],
            date_str=data["date"],
            start_time=slot["start_time"],
            end_time=slot["end_time"],
            appointment_id=f"pending:{temp_appt_ref}",
        )
    except DuplicateKeyError as exc:
        if scoped_key:
            replay = _appt_repo.find_one({"idempotency_key": scoped_key})
            if replay:
                assert_can_view_appointment(actor, replay)
                return (replay, True) if return_replay_flag else replay
        raise ConflictException(
            message="This time slot has already been reserved. Please choose another available slot.",
            code="SLOT_ALREADY_RESERVED",
        ) from exc

    # Step 2: Create appointment record; release slot lock if persistence fails
    now_iso = utc_now().isoformat()
    doc_payload: dict[str, Any] = {
        "appointment_reference": temp_appt_ref,
        "patient_id": patient["id"],
        "patient_user_id": patient.get("user_id", ""),
        "patient_name": patient.get("name", ""),
        "doctor_id": doctor["id"],
        "doctor_user_id": doctor.get("user_id", ""),
        "doctor_name": doctor.get("name", ""),
        "department_id": dept["id"],
        "department_name": dept.get("name", ""),
        "date": data["date"],
        "start_time": slot["start_time"],
        "end_time": slot["end_time"],
        "reason": data["reason"],
        "notes": data.get("notes", ""),
        "package_name": data.get("package_name", ""),
        "consultation_notes": "",
        "status": STATUS_PENDING,
        "history": [
            {
                "status": STATUS_PENDING,
                "changed_by": actor.id,
                "changed_by_role": actor.role,
                "reason": "Appointment booking submitted",
                "timestamp": now_iso,
            }
        ],
    }
    if scoped_key:
        doc_payload["idempotency_key"] = scoped_key

    try:
        appointment = _appt_repo.insert_one(doc_payload)
        _slot_repo.attach_appointment_id(reservation_id, appointment["id"])
    except DuplicateKeyError:
        _slot_repo.release_by_id(reservation_id)
        if scoped_key:
            replay = _appt_repo.find_one({"idempotency_key": scoped_key})
            if replay:
                assert_can_view_appointment(actor, replay)
                return (replay, True) if return_replay_flag else replay
        raise
    except Exception:
        _slot_repo.release_by_id(reservation_id)
        raise

    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="APPOINTMENT_BOOKED",
        resource_type="appointments",
        resource_id=appointment["id"],
        metadata={
            "reference": appointment["appointment_reference"],
            "doctor_id": doctor["id"],
            "date": data["date"],
            "start_time": slot["start_time"],
        },
    )

    notify_appointment_event(
        event_key="booked",
        appointment=appointment,
        patient_user_id=patient.get("user_id"),
        doctor_user_id=doctor.get("user_id") or None,
        title="Appointment Request Submitted",
        patient_message=(
            f"Your appointment request {appointment['appointment_reference']} with "
            f"{doctor['name']} on {data['date']} at {slot['start_time']} is pending confirmation."
        ),
        doctor_message=(
            f"New appointment request {appointment['appointment_reference']} from "
            f"{patient.get('name') or 'Patient'} for {data['date']} at {slot['start_time']}."
        ),
        admin_message=(
            f"New appointment request {appointment['appointment_reference']} submitted for "
            f"{doctor['name']} on {data['date']} at {slot['start_time']}."
        ),
    )
    return (appointment, False) if return_replay_flag else appointment


def _assert_can_decide_appointment(actor: ClerkUser, appt: dict[str, Any], action: str) -> None:
    if actor.role in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        return
    if actor.role == ROLE_DOCTOR:
        if not actor.doctor_id or appt.get("doctor_id") != actor.doctor_id:
            raise ForbiddenException(
                f"Doctors may only {action} appointments assigned to their own profile."
            )
        return
    raise ForbiddenException(f"Only the assigned doctor or administrative staff may {action} appointments.")


def approve_appointment(actor: ClerkUser, appt_id: str, reason: str = "") -> dict[str, Any]:
    appt = _appt_repo.find_by_id_or_reference(appt_id)
    if not appt:
        raise NotFoundException("Appointment not found.")
    _assert_can_decide_appointment(actor, appt, "confirm")
    if appt["status"] not in (STATUS_PENDING, STATUS_RESCHEDULE_REQUESTED):
        raise ConflictException(f"Cannot confirm appointment in status {appt['status']}.")

    default_reason = (
        "Confirmed by assigned doctor"
        if actor.role == ROLE_DOCTOR
        else "Approved by administrative desk"
    )
    history = list(appt.get("history") or [])
    history.append(
        {
            "status": STATUS_APPROVED,
            "changed_by": actor.id,
            "changed_by_role": actor.role,
            "reason": reason or default_reason,
            "timestamp": utc_now().isoformat(),
        }
    )
    updated = _appt_repo.update_by_id(appt["id"], {"status": STATUS_APPROVED, "history": history}) or appt
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="APPOINTMENT_APPROVED",
        resource_type="appointments",
        resource_id=appt["id"],
        metadata={"confirmed_by_role": actor.role},
    )
    notify_appointment_event(
        event_key="approved",
        appointment=updated,
        patient_user_id=appt.get("patient_user_id"),
        doctor_user_id=appt.get("doctor_user_id") if actor.role != ROLE_DOCTOR else None,
        title="Appointment Confirmed",
        patient_message=(
            f"Your appointment {appt['appointment_reference']} with {appt['doctor_name']} "
            f"on {appt['date']} at {appt['start_time']} has been confirmed."
        ),
        doctor_message=(
            f"Confirmed appointment {appt['appointment_reference']} scheduled on "
            f"{appt['date']} at {appt['start_time']}."
        ),
    )
    return updated


def reject_appointment(actor: ClerkUser, appt_id: str, reason: str) -> dict[str, Any]:
    appt = _appt_repo.find_by_id_or_reference(appt_id)
    if not appt:
        raise NotFoundException("Appointment not found.")
    _assert_can_decide_appointment(actor, appt, "reject")
    if appt["status"] not in (STATUS_PENDING, STATUS_RESCHEDULE_REQUESTED):
        raise ConflictException(f"Cannot reject appointment in status {appt['status']}.")

    history = list(appt.get("history") or [])
    history.append(
        {
            "status": STATUS_REJECTED,
            "changed_by": actor.id,
            "changed_by_role": actor.role,
            "reason": reason,
            "timestamp": utc_now().isoformat(),
        }
    )
    updated = _appt_repo.update_by_id(
        appt["id"],
        {"status": STATUS_REJECTED, "rejection_reason": reason, "history": history},
    ) or appt
    _slot_repo.release_by_appointment(appt["id"])

    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="APPOINTMENT_REJECTED",
        resource_type="appointments",
        resource_id=appt["id"],
        metadata={"reason": reason, "rejected_by_role": actor.role},
    )
    notify_appointment_event(
        event_key="rejected",
        appointment=updated,
        patient_user_id=appt.get("patient_user_id"),
        doctor_user_id=None,
        title="Appointment Request Declined",
        patient_message=(
            f"Your appointment request {appt['appointment_reference']} could not be confirmed: {reason}"
        ),
    )
    return updated


def cancel_appointment(actor: ClerkUser, appt_id: str, reason: str = "") -> dict[str, Any]:
    appt = _appt_repo.find_by_id_or_reference(appt_id)
    if not appt:
        raise NotFoundException("Appointment not found.")

    if actor.role == ROLE_PATIENT:
        patient = _patient_repo.find_by_user_id(actor.id)
        if not patient or appt.get("patient_id") != patient["id"]:
            raise ForbiddenException("You may only cancel your own appointments.")
    elif actor.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        raise ForbiddenException("Only the appointment owner or administrative staff may cancel appointments.")

    if appt["status"] not in CANCELLABLE_STATUSES:
        raise ConflictException(f"Cannot cancel appointment in status {appt['status']}.")

    history = list(appt.get("history") or [])
    history.append(
        {
            "status": STATUS_CANCELLED,
            "changed_by": actor.id,
            "changed_by_role": actor.role,
            "reason": reason or "Cancelled by user",
            "timestamp": utc_now().isoformat(),
        }
    )
    updated = _appt_repo.update_by_id(
        appt["id"],
        {"status": STATUS_CANCELLED, "cancellation_reason": reason, "history": history},
    ) or appt

    # Release the slot reservation only after cancellation persists
    _slot_repo.release_by_appointment(appt["id"])

    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="APPOINTMENT_CANCELLED",
        resource_type="appointments",
        resource_id=appt["id"],
        metadata={"reason": reason},
    )
    notify_appointment_event(
        event_key="cancelled",
        appointment=updated,
        patient_user_id=appt.get("patient_user_id"),
        doctor_user_id=appt.get("doctor_user_id") if appt.get("doctor_user_id") else None,
        title="Appointment Cancelled",
        patient_message=f"Appointment {appt['appointment_reference']} on {appt['date']} has been cancelled.",
        doctor_message=f"Appointment {appt['appointment_reference']} on {appt['date']} at {appt['start_time']} was cancelled.",
        admin_message=f"Appointment {appt['appointment_reference']} was cancelled.",
    )
    return updated


def reschedule_appointment(
    actor: ClerkUser,
    appt_id: str,
    new_date: str,
    new_start_time: str,
    reason: str = "",
) -> dict[str, Any]:
    """
    Reschedule safely: ALWAYS reserve the new slot BEFORE releasing the old slot.
    If reserving the new slot fails, preserve the original appointment and its reservation intact.
    """
    appt = _appt_repo.find_by_id_or_reference(appt_id)
    if not appt:
        raise NotFoundException("Appointment not found.")

    if actor.role == ROLE_PATIENT:
        patient = _patient_repo.find_by_user_id(actor.id)
        if not patient or appt.get("patient_id") != patient["id"]:
            raise ForbiddenException("You may only reschedule your own appointments.")
    elif actor.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        raise ForbiddenException("Only the appointment owner or administrative staff may reschedule appointments.")

    if appt["status"] not in CANCELLABLE_STATUSES:
        raise ConflictException(f"Cannot reschedule appointment in status {appt['status']}.")

    if appt["date"] == new_date and appt["start_time"] == new_start_time:
        raise ValidationException("Validation failed", errors={"start_time": ["New slot must differ from current slot."]})

    new_slot = _validate_slot_against_schedule(appt["doctor_id"], new_date, new_start_time)

    # Step 1: Reserve NEW slot BEFORE releasing OLD slot
    try:
        new_reservation_id = _slot_repo.acquire_slot(
            doctor_id=appt["doctor_id"],
            date_str=new_date,
            start_time=new_slot["start_time"],
            end_time=new_slot["end_time"],
            appointment_id=appt["id"],
        )
    except DuplicateKeyError as exc:
        raise ConflictException(
            message="Requested reschedule slot is already reserved. Your original appointment remains unchanged.",
            code="SLOT_ALREADY_RESERVED",
        ) from exc

    old_date = appt["date"]
    old_start = appt["start_time"]
    next_status = STATUS_RESCHEDULED if actor.role in (ROLE_ADMIN, ROLE_SUPER_ADMIN) else STATUS_RESCHEDULE_REQUESTED

    history = list(appt.get("history") or [])
    history.append(
        {
            "status": next_status,
            "changed_by": actor.id,
            "changed_by_role": actor.role,
            "reason": reason or f"Rescheduled from {old_date} {old_start} to {new_date} {new_slot['start_time']}",
            "timestamp": utc_now().isoformat(),
        }
    )

    # Step 2: Update appointment; if update fails, release ONLY the NEW slot so original remains intact
    try:
        updated = _appt_repo.update_by_id(
            appt["id"],
            {
                "date": new_date,
                "start_time": new_slot["start_time"],
                "end_time": new_slot["end_time"],
                "status": next_status,
                "history": history,
            },
        )
    except Exception:
        _slot_repo.release_by_id(new_reservation_id)
        raise

    # Step 3: Release OLD slot reservation only after new slot & appointment update succeed
    _slot_repo.release_by_slot(appt["doctor_id"], old_date, old_start, appt["id"])

    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="APPOINTMENT_RESCHEDULED",
        resource_type="appointments",
        resource_id=appt["id"],
        metadata={
            "old_slot": f"{old_date} {old_start}",
            "new_slot": f"{new_date} {new_slot['start_time']}",
            "status": next_status,
        },
    )
    notify_appointment_event(
        event_key=f"reschedule:{new_date}:{new_slot['start_time']}",
        appointment=updated or appt,
        patient_user_id=appt.get("patient_user_id"),
        doctor_user_id=appt.get("doctor_user_id"),
        title="Appointment Rescheduled",
        patient_message=(
            f"Appointment {appt['appointment_reference']} has been moved to {new_date} at {new_slot['start_time']}."
        ),
        doctor_message=(
            f"Appointment {appt['appointment_reference']} moved to {new_date} at {new_slot['start_time']}."
        ),
        admin_message=(
            f"Appointment {appt['appointment_reference']} rescheduled to {new_date} at {new_slot['start_time']}."
        ),
    )
    return updated or appt


def complete_appointment(
    actor: ClerkUser,
    appt_id: str,
    target_status: str = STATUS_COMPLETED,
    consultation_notes: str = "",
    diagnosis: str = "",
) -> dict[str, Any]:
    appt = _appt_repo.find_by_id_or_reference(appt_id)
    if not appt:
        raise NotFoundException("Appointment not found.")

    if actor.role == ROLE_DOCTOR:
        if not actor.doctor_id or appt.get("doctor_id") != actor.doctor_id:
            raise ForbiddenException("Doctors may only complete their own assigned appointments.")
    elif actor.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        raise ForbiddenException("Only the assigned doctor or administrative staff may complete appointments.")

    if appt["status"] not in (STATUS_APPROVED, STATUS_RESCHEDULED):
        raise ConflictException(f"Only approved or rescheduled appointments can be marked {target_status}.")

    history = list(appt.get("history") or [])
    history.append(
        {
            "status": target_status,
            "changed_by": actor.id,
            "changed_by_role": actor.role,
            "reason": f"Marked as {target_status}",
            "timestamp": utc_now().isoformat(),
        }
    )
    updates: dict[str, Any] = {"status": target_status, "history": history}
    if consultation_notes:
        updates["consultation_notes"] = consultation_notes

    updated = _appt_repo.update_by_id(appt["id"], updates) or appt

    # Optionally create an authorized medical record when doctor supplies diagnosis during completion
    if target_status == STATUS_COMPLETED and diagnosis and actor.role == ROLE_DOCTOR:
        get_collection("medical_records").insert_one(
            {
                "patient_id": appt["patient_id"],
                "doctor_id": appt["doctor_id"],
                "appointment_id": appt["id"],
                "diagnosis": diagnosis,
                "notes": consultation_notes,
                "attachments": [],
                "created_at": utc_now(),
                "updated_at": utc_now(),
            }
        )

    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action=f"APPOINTMENT_{target_status}",
        resource_type="appointments",
        resource_id=appt["id"],
    )
    return updated
