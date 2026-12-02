"""Audit logging service ensuring sensitive medical fields are never logged."""
from typing import Any, Optional
from core.logging import get_request_id
from core.validators import utc_now
from apps.audit_logs.repository import AuditLogRepository

REDACTED_KEYS = {"password", "token", "secret", "diagnosis", "clinical_notes", "notes", "attachments"}
_repo = AuditLogRepository()


def _sanitize_metadata(meta: Optional[dict[str, Any]]) -> dict[str, Any]:
    if not meta:
        return {}
    return {
        k: ("[REDACTED]" if str(k).lower() in REDACTED_KEYS else v)
        for k, v in meta.items()
    }


def record_audit_event(
    actor_user_id: str,
    action: str,
    resource_type: str,
    resource_id: str,
    metadata: Optional[dict[str, Any]] = None,
    actor_role: str = "",
) -> dict[str, Any]:
    """Persist an immutable audit log entry."""
    doc = {
        "actor_user_id": str(actor_user_id),
        "actor_role": actor_role,
        "action": action,
        "resource_type": resource_type,
        "resource_id": str(resource_id),
        "timestamp": utc_now(),
        "request_id": get_request_id(),
        "safe_metadata": _sanitize_metadata(metadata),
    }
    return _repo.insert_one(doc)
