"""Shared validation and serialization helpers."""
import re
from datetime import datetime, timezone
from typing import Any, Optional
from bson import ObjectId
from bson.errors import InvalidId
from core.exceptions import ValidationException

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def utc_now_iso() -> str:
    return utc_now().isoformat()


def parse_utc_datetime(value: Any) -> Optional[datetime]:
    """Parse an ISO timestamp string or datetime safely as UTC, returning None if malformed."""
    if value is None:
        return None
    dt: Optional[datetime] = None
    if isinstance(value, datetime):
        dt = value
    elif isinstance(value, str):
        try:
            dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
        except ValueError:
            return None
    else:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def to_object_id(value: str, field_name: str = "id") -> ObjectId:
    try:
        return ObjectId(str(value))
    except (InvalidId, TypeError) as exc:
        raise ValidationException(
            message="Validation failed",
            errors={field_name: [f"Invalid identifier format for {field_name}."]},
        ) from exc


def is_valid_object_id(value: str) -> bool:
    try:
        ObjectId(str(value))
        return True
    except (InvalidId, TypeError):
        return False


def validate_date_str(value: str, field_name: str = "date") -> str:
    if not isinstance(value, str) or not DATE_RE.match(value):
        raise ValidationException(
            message="Validation failed",
            errors={field_name: ["Date must be in YYYY-MM-DD format."]},
        )
    try:
        datetime.strptime(value, "%Y-%m-%d")
    except ValueError as exc:
        raise ValidationException(
            message="Validation failed",
            errors={field_name: ["Invalid calendar date."]},
        ) from exc
    return value


def validate_time_str(value: str, field_name: str = "time") -> str:
    if not isinstance(value, str) or not TIME_RE.match(value):
        raise ValidationException(
            message="Validation failed",
            errors={field_name: ["Time must be in HH:MM 24-hour format."]},
        )
    return value


def serialize_doc(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    """Convert MongoDB document `_id` and datetimes into JSON-safe dict."""
    if doc is None:
        return None
    out: dict[str, Any] = {}
    for k, v in doc.items():
        if k == "_id":
            out["id"] = str(v)
        elif isinstance(v, ObjectId):
            out[k] = str(v)
        elif isinstance(v, datetime):
            if v.tzinfo is None:
                v = v.replace(tzinfo=timezone.utc)
            out[k] = v.isoformat()
        elif isinstance(v, list):
            out[k] = [serialize_doc(item) if isinstance(item, dict) else (str(item) if isinstance(item, ObjectId) else item) for item in v]
        elif isinstance(v, dict):
            out[k] = serialize_doc(v)
        else:
            out[k] = v
    return out
