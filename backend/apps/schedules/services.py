"""Schedule slot computation and safe schedule modification services."""
from datetime import datetime, timezone
from typing import Any

from core.authentication import ClerkUser
from core.exceptions import ConflictException, NotFoundException, ValidationException
from core.validators import validate_date_str
from database.connection import get_collection
from apps.audit_logs.services import record_audit_event
from apps.schedules.repository import ScheduleRepository

_repo = ScheduleRepository()
WEEKDAY_MAP = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]


def _to_minutes(hhmm: str) -> int:
    h, m = map(int, hhmm.split(":"))
    return h * 60 + m


def _to_hhmm(minutes: int) -> str:
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def compute_schedule_slots(schedule: dict[str, Any], date_str: str) -> list[dict[str, str]]:
    """Generate discrete time slots for a date given a doctor schedule."""
    validate_date_str(date_str, "date")
    dt = datetime.strptime(date_str, "%Y-%m-%d")
    day_code = WEEKDAY_MAP[dt.weekday()]
    if day_code not in (schedule.get("working_days") or []):
        return []

    eff_from = schedule.get("effective_from")
    eff_to = schedule.get("effective_to")
    if eff_from and date_str < eff_from:
        return []
    if eff_to and date_str > eff_to:
        return []

    start_min = _to_minutes(schedule.get("start_time", "09:00"))
    end_min = _to_minutes(schedule.get("end_time", "17:00"))
    duration = int(schedule.get("slot_duration", 30))
    if end_min <= start_min or duration <= 0:
        return []

    breaks = [
        (_to_minutes(b["start"]), _to_minutes(b["end"]))
        for b in (schedule.get("breaks") or [])
        if b.get("start") and b.get("end")
    ]

    slots: list[dict[str, str]] = []
    cur = start_min
    while cur + duration <= end_min:
        slot_end = cur + duration
        in_break = any(not (slot_end <= b_start or cur >= b_end) for b_start, b_end in breaks)
        if not in_break:
            slots.append({"start_time": _to_hhmm(cur), "end_time": _to_hhmm(slot_end)})
        cur += duration
    return slots


def get_doctor_available_slots(doctor_id: str, date_str: str) -> dict[str, Any]:
    """Return all slots and available slots for a doctor on a given date."""
    schedule = _repo.find_active_for_doctor(doctor_id)
    if not schedule:
        return {"doctor_id": doctor_id, "date": date_str, "slots": [], "available_slots": []}

    raw_slots = compute_schedule_slots(schedule, date_str)
    reserved_docs = list(
        get_collection("slot_reservations").find(
            {"doctor_id": doctor_id, "date": date_str},
            {"start_time": 1},
        )
    )
    reserved_times = {r["start_time"] for r in reserved_docs}

    annotated = [
        {**slot, "available": slot["start_time"] not in reserved_times}
        for slot in raw_slots
    ]
    available = [slot for slot in annotated if slot["available"]]
    return {
        "doctor_id": doctor_id,
        "date": date_str,
        "slot_duration": schedule.get("slot_duration", 30),
        "slots": annotated,
        "available_slots": available,
    }


def _validate_schedule_does_not_break_appointments(doctor_id: str, candidate_schedule: dict[str, Any]) -> None:
    """Ensure schedule updates do not invalidate existing confirmed/pending future appointments (SRS 8.4)."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    active_appts = list(
        get_collection("appointments").find(
            {
                "doctor_id": doctor_id,
                "date": {"$gte": today},
                "status": {"$in": ["PENDING", "APPROVED", "RESCHEDULE_REQUESTED", "RESCHEDULED"]},
            }
        )
    )
    for appt in active_appts:
        slots = compute_schedule_slots(candidate_schedule, appt["date"])
        valid_starts = {s["start_time"] for s in slots}
        if appt["start_time"] not in valid_starts:
            raise ConflictException(
                message=(
                    f"Schedule change conflicts with existing appointment {appt['appointment_reference']} "
                    f"on {appt['date']} at {appt['start_time']}."
                ),
                code="SCHEDULE_APPOINTMENT_CONFLICT",
            )


def create_schedule(actor: ClerkUser, data: dict[str, Any]) -> dict[str, Any]:
    if _to_minutes(data["end_time"]) <= _to_minutes(data["start_time"]):
        raise ValidationException("Validation failed", errors={"end_time": ["end_time must be after start_time."]})
    created = _repo.insert_one(data)
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="SCHEDULE_CREATED",
        resource_type="doctor_schedules",
        resource_id=created["id"],
        metadata={"doctor_id": data["doctor_id"]},
    )
    return created


def update_schedule(actor: ClerkUser, schedule_id: str, updates: dict[str, Any]) -> dict[str, Any]:
    existing = _repo.find_by_id(schedule_id)
    if not existing:
        raise NotFoundException("Schedule not found.")
    candidate = {**existing, **updates}
    if _to_minutes(candidate["end_time"]) <= _to_minutes(candidate["start_time"]):
        raise ValidationException("Validation failed", errors={"end_time": ["end_time must be after start_time."]})
    _validate_schedule_does_not_break_appointments(existing["doctor_id"], candidate)
    updated = _repo.update_by_id(schedule_id, updates)
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="SCHEDULE_UPDATED",
        resource_type="doctor_schedules",
        resource_id=schedule_id,
    )
    return updated or existing
