"""Celery background tasks for appointment slot maintenance."""
from celery import shared_task
from apps.appointments.repository import SlotReservationRepository


@shared_task(bind=True, max_retries=2)
def cleanup_expired_slot_holds(self) -> dict[str, int]:
    """Safely release any expired temporary slot holds."""
    released = SlotReservationRepository().cleanup_expired_holds()
    return {"released_holds": released}
