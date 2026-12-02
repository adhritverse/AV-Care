"""Notification dispatch service (in-app + async email without leaking medical details)."""
import logging
from typing import Optional
from apps.notifications.repository import NotificationRepository
from database.connection import get_collection

logger = logging.getLogger("av_care")
_repo = NotificationRepository()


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
    """Enqueue idempotent in-app and email notifications for appointment lifecycle events."""
    from apps.notifications.tasks import dispatch_notification_task

    ref = appointment.get("appointment_reference", "")
    appt_id = appointment.get("id", "")

    if patient_user_id:
        dispatch_notification_task.delay(
            user_id=patient_user_id,
            title=title,
            message=patient_message,
            notif_type="APPOINTMENT",
            related_resource_id=appt_id,
            idempotency_key=f"{event_key}:patient:{appt_id}:{patient_user_id}",
            send_email=True,
            email_subject=f"AV Care Update — {ref}",
        )

    if doctor_user_id and doctor_message:
        dispatch_notification_task.delay(
            user_id=doctor_user_id,
            title=title,
            message=doctor_message,
            notif_type="APPOINTMENT",
            related_resource_id=appt_id,
            idempotency_key=f"{event_key}:doctor:{appt_id}:{doctor_user_id}",
            send_email=True,
            email_subject=f"AV Care Schedule Update — {ref}",
        )

    if admin_message:
        admins = list(
            get_collection("users").find(
                {"role": {"$in": ["ADMIN", "SUPER_ADMIN"]}, "status": "ACTIVE"},
                {"_id": 1},
            ).limit(20)
        )
        for admin in admins:
            admin_id = str(admin["_id"])
            dispatch_notification_task.delay(
                user_id=admin_id,
                title=title,
                message=admin_message,
                notif_type="APPOINTMENT",
                related_resource_id=appt_id,
                idempotency_key=f"{event_key}:admin:{appt_id}:{admin_id}",
                send_email=False,
                email_subject="",
            )
