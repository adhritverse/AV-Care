"""User and webhook idempotency repositories."""
import re
from typing import Any, Optional
from pymongo import DESCENDING

from core.validators import serialize_doc, to_object_id, utc_now
from database.base_repository import BaseRepository
from database.connection import get_collection


class UserRepository(BaseRepository):
    collection_name = "users"

    def find_by_clerk_id(self, clerk_user_id: str) -> Optional[dict[str, Any]]:
        return self.find_one({"clerk_user_id": clerk_user_id})

    def find_filtered(
        self,
        role: str = "",
        status_filter: str = "",
        search: str = "",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[dict[str, Any]], int]:
        query: dict[str, Any] = {}
        if role:
            query["role"] = role.upper()
        if status_filter:
            query["status"] = status_filter.upper()
        if search:
            safe_re = re.escape(search.strip())
            query["$or"] = [
                {"name": {"$regex": safe_re, "$options": "i"}},
                {"email": {"$regex": safe_re, "$options": "i"}},
                {"phone": {"$regex": safe_re, "$options": "i"}},
            ]
        return self.find_paginated(query, page=page, page_size=page_size, sort_by="created_at", sort_order=DESCENDING)

    def upsert_from_clerk(self, clerk_user_id: str, name: str, email: str, phone: str = "") -> dict[str, Any]:
        now = utc_now()
        existing = self.collection.find_one({"clerk_user_id": clerk_user_id})
        if existing:
            self.collection.update_one(
                {"_id": existing["_id"]},
                {
                    "$set": {
                        "name": name or existing.get("name", ""),
                        "email": email or existing.get("email", ""),
                        "phone": phone if phone else existing.get("phone", ""),
                        "updated_at": now,
                    }
                },
            )
            return serialize_doc(self.collection.find_one({"_id": existing["_id"]})) or {}

        inserted = self.insert_one(
            {
                "clerk_user_id": clerk_user_id,
                "name": name,
                "email": email,
                "phone": phone,
                "role": "PATIENT",
                "status": "ACTIVE",
            }
        )
        return inserted

    def soft_deactivate_by_clerk_id(self, clerk_user_id: str) -> Optional[dict[str, Any]]:
        doc = self.collection.find_one({"clerk_user_id": clerk_user_id})
        if not doc:
            return None
        return self.update_by_id(str(doc["_id"]), {"status": "INACTIVE"})


class AdminInvitationRepository(BaseRepository):
    collection_name = "admin_invitations"

    def find_pending_by_email(self, email: str) -> Optional[dict[str, Any]]:
        return self.find_one({"email": email.strip().lower(), "status": "PENDING"})

    def find_latest_by_email(self, email: str) -> Optional[dict[str, Any]]:
        doc = self.collection.find({"email": email.strip().lower()}).sort("invited_at", DESCENDING).limit(1)
        items = list(doc)
        return serialize_doc(items[0]) if items else None

    def find_by_user_id(self, user_id: str) -> Optional[dict[str, Any]]:
        doc = self.collection.find({"user_id": user_id}).sort("invited_at", DESCENDING).limit(1)
        items = list(doc)
        return serialize_doc(items[0]) if items else None


class WebhookEventRepository:
    @property
    def collection(self):
        return get_collection("webhook_events")

    def mark_if_new(self, event_id: str, event_type: str) -> bool:
        if not event_id:
            return True
        if self.collection.find_one({"event_id": event_id}):
            return False
        self.collection.insert_one(
            {
                "event_id": event_id,
                "event_type": event_type,
                "processed_at": utc_now(),
            }
        )
        return True
