"""Appointment and slot-reservation PyMongo repository."""
import re
from datetime import datetime, timezone
from typing import Any, Optional
from pymongo import ASCENDING, DESCENDING
from pymongo.errors import DuplicateKeyError

from core.validators import serialize_doc, to_object_id, utc_now
from database.base_repository import BaseRepository
from database.connection import get_collection


class AppointmentRepository(BaseRepository):
    collection_name = "appointments"

    def find_by_id_or_reference(self, identifier: str) -> Optional[dict[str, Any]]:
        if identifier.upper().startswith("AVC-"):
            return self.find_one({"appointment_reference": identifier.upper()})
        return self.find_by_id(identifier)

    def find_filtered(
        self,
        patient_id: str = "",
        doctor_id: str = "",
        department_id: str = "",
        status_filter: str = "",
        date_filter: str = "",
        search: str = "",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[dict[str, Any]], int]:
        query: dict[str, Any] = {}
        if patient_id:
            query["patient_id"] = patient_id
        if doctor_id:
            query["doctor_id"] = doctor_id
        if department_id:
            query["department_id"] = department_id
        if status_filter and status_filter.upper() != "ALL":
            query["status"] = status_filter.upper()
        if date_filter:
            query["date"] = date_filter
        if search:
            safe_re = re.escape(search.strip())
            query["$or"] = [
                {"appointment_reference": {"$regex": safe_re, "$options": "i"}},
                {"patient_name": {"$regex": safe_re, "$options": "i"}},
                {"doctor_name": {"$regex": safe_re, "$options": "i"}},
                {"reason": {"$regex": safe_re, "$options": "i"}},
            ]
        return self.find_paginated(query, page=page, page_size=page_size, sort_by="date", sort_order=DESCENDING)


class SlotReservationRepository:
    @property
    def collection(self):
        return get_collection("slot_reservations")

    @staticmethod
    def build_slot_key(doctor_id: str, date_str: str, start_time: str) -> str:
        return f"{doctor_id}:{date_str}:{start_time}"

    def acquire_slot(
        self,
        doctor_id: str,
        date_str: str,
        start_time: str,
        end_time: str,
        appointment_id: str,
        expires_at: Optional[datetime] = None,
    ) -> str:
        """
        Atomically claim a doctor/date/start_time slot via MongoDB unique index.
        Raises DuplicateKeyError if already reserved.
        """
        slot_key = self.build_slot_key(doctor_id, date_str, start_time)
        res = self.collection.insert_one(
            {
                "slot_key": slot_key,
                "doctor_id": doctor_id,
                "date": date_str,
                "start_time": start_time,
                "end_time": end_time,
                "appointment_id": appointment_id,
                "expires_at": expires_at,
                "created_at": utc_now(),
            }
        )
        return str(res.inserted_id)

    def attach_appointment_id(self, reservation_id: str, appointment_id: str) -> None:
        self.collection.update_one(
            {"_id": to_object_id(reservation_id, "reservation_id")},
            {"$set": {"appointment_id": appointment_id, "expires_at": None}},
        )

    def release_by_id(self, reservation_id: str) -> None:
        self.collection.delete_one({"_id": to_object_id(reservation_id, "reservation_id")})

    def release_by_slot(self, doctor_id: str, date_str: str, start_time: str, appointment_id: str = "") -> int:
        query: dict[str, Any] = {"slot_key": self.build_slot_key(doctor_id, date_str, start_time)}
        if appointment_id:
            query["appointment_id"] = appointment_id
        res = self.collection.delete_one(query)
        return int(res.deleted_count)

    def release_by_appointment(self, appointment_id: str) -> int:
        res = self.collection.delete_many({"appointment_id": appointment_id})
        return int(res.deleted_count)

    def cleanup_expired_holds(self) -> int:
        now = datetime.now(timezone.utc)
        res = self.collection.delete_many({"expires_at": {"$ne": None, "$lt": now}})
        return int(res.deleted_count)
