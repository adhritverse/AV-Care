"""Celery background tasks for idempotent notifications and reminders."""
import logging
from celery import shared_task
from core.validators import to_object_id
from database.connection import get_collection
from integrations.email_client import send_transactional_email
from apps.notifications.services import create_in_app_notification

logger = logging.getLogger("av_care")


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def dispatch_notification_task(
    self,
    user_id: str,
    title: str,
    message: str,
    notif_type: str = "INFO",
    related_resource_id: str = "",
    idempotency_key: str = "",
    send_email: bool = False,
    email_subject: str = "",
) -> dict:
    """Idempotent task that creates an in-app notification and optionally sends an email."""
    try:
        doc, created = create_in_app_notification(
            user_id=user_id,
            title=title,
            message=message,
            notif_type=notif_type,
            related_resource_id=related_resource_id,
            idempotency_key=idempotency_key or None,
        )
        email_result = {"status": "skipped"}
        if created and send_email:
            user_doc = get_collection("users").find_one({"_id": to_object_id(user_id, "user_id")})
            if user_doc and user_doc.get("email"):
                email_result = send_transactional_email(
                    to_email=user_doc["email"],
                    subject=email_subject or title,
                    text_body=message,
                )
        return {"notification_id": doc.get("id"), "created": created, "email": email_result}
    except Exception as exc:
        logger.warning("Notification task failure user_id=%s err=%s", user_id, type(exc).__name__)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=2)
def send_upcoming_appointment_reminders(self) -> dict:
    """Periodic task to send reminders for approved appointments without disclosing medical details."""
    from datetime import datetime, timedelta, timezone

    tomorrow = (datetime.now(timezone.utc) + timedelta(days=1)).strftime("%Y-%m-%d")
    appointments = list(
        get_collection("appointments")
        .find({"date": tomorrow, "status": "APPROVED"})
        .limit(200)
    )
    sent_count = 0
    for appt in appointments:
        patient_doc = get_collection("patients").find_one({"_id": to_object_id(appt["patient_id"], "patient_id")})
        if not patient_doc:
            continue
        user_id = patient_doc.get("user_id")
        if not user_id:
            continue
        _, created = create_in_app_notification(
            user_id=user_id,
            title="Appointment Reminder",
            message=f"Reminder: Appointment {appt['appointment_reference']} is scheduled for {appt['date']} at {appt['start_time']}.",
            notif_type="REMINDER",
            related_resource_id=str(appt["_id"]),
            idempotency_key=f"reminder:{appt['_id']}:{tomorrow}",
        )
        if created:
            sent_count += 1
    return {"checked": len(appointments), "reminders_created": sent_count}
