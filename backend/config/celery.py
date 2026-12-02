"""Celery configuration for AV Care."""
import os
from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("av_care")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks(
    [
        "apps.appointments",
        "apps.notifications",
        "apps.media",
        "apps.dashboard",
    ]
)

app.conf.beat_schedule = {
    "cleanup-expired-slot-holds": {
        "task": "apps.appointments.tasks.cleanup_expired_slot_holds",
        "schedule": crontab(minute="*/10"),
    },
    "send-upcoming-appointment-reminders": {
        "task": "apps.notifications.tasks.send_upcoming_appointment_reminders",
        "schedule": crontab(minute=0, hour="*/1"),
    },
}
