"""Notification dispatch service (fast batch in-app persistence + non-blocking email)."""
import logging
import threading
from typing import Any, Optional

from django.conf import settings

from apps.notifications.repository import NotificationRepository
from core.validators import utc_now
from database.connection import get_collection

logger = logging.getLogger("av_care")
_repo = NotificationRepository()


def _is_external_email_configured() -> bool:
    if getattr(settings, "RESEND_API_KEY", ""):
        return True
    backend = getattr(settings, "EMAIL_BACKEND", "")
    if backend and backend != "django.core.mail.backends.smtp.EmailBackend":
        return False
    return bool(getattr(settings, "EMAIL_HOST", ""))


def _dispatch_emails_background(email_jobs: list[tuple[str, str, str]]) -> None:
    if not email_jobs:
        return
    from bson import ObjectId
    from integrations.email_client import send_transactional_email

    def _worker() -> None:
        users_col = get_collection("users")
        for user_id, subject, body in email_jobs:
            try:
                user_doc = users_col.find_one({"_id": ObjectId(user_id)}, {"email": 1})
                if user_doc and user_doc.get("email"):
                    send_transactional_email(
                        to_email=user_doc["email"],
                        subject=subject,
                        text_body=body,
                    )
            except Exception as exc:
                logger.warning("Background email dispatch failed: %s", type(exc).__name__)

    threading.Thread(target=_worker, name="avcare-email", daemon=True).start()


def create_in_app_notification(
    user_id: str,
    title: str,
    message: str,
    notif_type: str = "INFO",
    related_resource_id: str = "",
    idempotency_key: Optional[str] = None,
) -> tuple[dict, bool]:
    """Create an in-app notification idempotently."""
    return _repo.create_idempotent(
        {
            "user_id": str(user_id),
            "title": title,
            "message": message,
            "type": notif_type,
            "related_resource_id": str(related_resource_id),
            **({"idempotency_key": idempotency_key} if idempotency_key else {}),
        }
    )


def notify_appointment_event(
    event_key: str,
    appointment: dict,
    patient_user_id: Optional[str],
    doctor_user_id: Optional[str],
    title: str,
    patient_message: str,
    admin_message: str = "",
    doctor_message: str = "",
) -> None:
    """
    Persist idempotent in-app notifications in a single MongoDB batch write without blocking on Redis,
    and dispatch external emails asynchronously only when configured.
    """
    ref = appointment.get("appointment_reference", "")
    appt_id = appointment.get("id", "")
    now = utc_now()

    pending_docs: list[dict[str, Any]] = []
    email_candidates: list[tuple[str, str, str, str]] = []

    if patient_user_id:
        p_key = f"{event_key}:patient:{appt_id}:{patient_user_id}"
        pending_docs.append(
            {
                "user_id": str(patient_user_id),
                "title": title,
                "message": patient_message,
                "type": "APPOINTMENT",
                "related_resource_id": str(appt_id),
                "idempotency_key": p_key,
                "read": False,
                "created_at": now,
                "updated_at": now,
            }
        )
        email_candidates.append((str(patient_user_id), f"AV Care Update — {ref}", patient_message, p_key))

    if doctor_user_id and doctor_message:
        d_key = f"{event_key}:doctor:{appt_id}:{doctor_user_id}"
        pending_docs.append(
            {
                "user_id": str(doctor_user_id),
                "title": title,
                "message": doctor_message,
                "type": "APPOINTMENT",
                "related_resource_id": str(appt_id),
                "idempotency_key": d_key,
                "read": False,
                "created_at": now,
                "updated_at": now,
            }
        )
        email_candidates.append((str(doctor_user_id), f"AV Care Schedule Update — {ref}", doctor_message, d_key))

    if admin_message:
        admins = list(
            get_collection("users")
            .find({"role": {"$in": ["ADMIN", "SUPER_ADMIN"]}, "status": "ACTIVE"}, {"_id": 1})
            .limit(20)
        )
        for admin in admins:
            admin_id = str(admin["_id"])
            pending_docs.append(
                {
                    "user_id": admin_id,
                    "title": title,
                    "message": admin_message,
                    "type": "APPOINTMENT",
                    "related_resource_id": str(appt_id),
                    "idempotency_key": f"{event_key}:admin:{appt_id}:{admin_id}",
                    "read": False,
                    "created_at": now,
                    "updated_at": now,
                }
            )

    if not pending_docs:
        return

    notif_col = get_collection("notifications")
    keys = [d["idempotency_key"] for d in pending_docs]
    existing_keys = {
        doc.get("idempotency_key")
        for doc in notif_col.find({"idempotency_key": {"$in": keys}}, {"idempotency_key": 1})
    }
    to_insert = [d for d in pending_docs if d["idempotency_key"] not in existing_keys]
    if to_insert:
        notif_col.insert_many(to_insert)

    if email_candidates and _is_external_email_configured():
        inserted_keys = {d["idempotency_key"] for d in to_insert}
        jobs = [
            (uid, subj, body)
            for uid, subj, body, key in email_candidates
            if key in inserted_keys
        ]
        _dispatch_emails_background(jobs)
