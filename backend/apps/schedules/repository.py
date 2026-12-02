"""Doctor schedule PyMongo repository."""
from pymongo import ASCENDING
from database.base_repository import BaseRepository


class ScheduleRepository(BaseRepository):
    collection_name = "doctor_schedules"

    def find_active_for_doctor(self, doctor_id: str) -> dict | None:
        return self.find_one({"doctor_id": doctor_id, "status": "ACTIVE"})
