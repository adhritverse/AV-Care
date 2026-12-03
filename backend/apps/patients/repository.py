"""Patient PyMongo repository."""
import re
from typing import Any, Optional
from pymongo import DESCENDING

from core.exceptions import ValidationException
from core.validators import to_object_id
from database.base_repository import BaseRepository
from database.connection import get_collection


class PatientRepository(BaseRepository):
    collection_name = "patients"

    def find_by_user_id(self, user_id: str) -> Optional[dict[str, Any]]:
        return self.find_one({"user_id": user_id})

    def enrich_with_user(self, patient_doc: Optional[dict[str, Any]]) -> Optional[dict[str, Any]]:
        if not patient_doc:
            return None
        user_id = patient_doc.get("user_id")
        if user_id:
            try:
                user = get_collection("users").find_one(
                    {"_id": to_object_id(user_id, "user_id")},
                    {"name": 1, "email": 1, "phone": 1, "status": 1},
                )
                if user:
                    patient_doc["name"] = user.get("name", "")
                    patient_doc["email"] = user.get("email", "")
                    patient_doc["phone"] = user.get("phone", "")
                    patient_doc["account_status"] = user.get("status", "ACTIVE")
            except ValidationException:
                pass
        return patient_doc

    def find_filtered(
        self,
        search: str = "",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[dict[str, Any]], int]:
        query: dict[str, Any] = {}
        if search:
            safe_re = re.escape(search.strip())
            matching_users = list(
                get_collection("users").find(
                    {
                        "$or": [
                            {"name": {"$regex": safe_re, "$options": "i"}},
                            {"email": {"$regex": safe_re, "$options": "i"}},
                            {"phone": {"$regex": safe_re, "$options": "i"}},
                        ]
                    },
                    {"_id": 1},
                ).limit(200)
            )
            user_ids = [str(u["_id"]) for u in matching_users]
            query["$or"] = [
                {"user_id": {"$in": user_ids}},
                {"emergency_contact": {"$regex": safe_re, "$options": "i"}},
                {"blood_group": {"$regex": safe_re, "$options": "i"}},
            ]
        items, total = self.find_paginated(query, page=page, page_size=page_size, sort_by="created_at", sort_order=DESCENDING)
        user_oids = []
        for item in items:
            uid = item.get("user_id")
            if uid:
                try:
                    user_oids.append(to_object_id(uid, "user_id"))
                except Exception:
                    pass
        if user_oids:
            users_cursor = get_collection("users").find(
                {"_id": {"$in": user_oids}},
                {"name": 1, "email": 1, "phone": 1, "status": 1},
            )
            users_map = {str(u["_id"]): u for u in users_cursor}
            for item in items:
                u = users_map.get(item.get("user_id", ""))
                if u:
                    item["name"] = u.get("name", "")
                    item["email"] = u.get("email", "")
                    item["phone"] = u.get("phone", "")
                    item["account_status"] = u.get("status", "ACTIVE")
        return items, total
