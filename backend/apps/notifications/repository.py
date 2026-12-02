"""Notifications PyMongo repository."""
from pymongo import DESCENDING
from core.validators import serialize_doc, to_object_id, utc_now
from database.base_repository import BaseRepository


class NotificationRepository(BaseRepository):
    collection_name = "notifications"

    def list_for_user(self, user_id: str, page: int, page_size: int, unread_only: bool = False):
        query: dict = {"user_id": user_id}
        if unread_only:
            query["read"] = False
        return self.find_paginated(query, page=page, page_size=page_size, sort_by="created_at", sort_order=DESCENDING)

    def unread_count(self, user_id: str) -> int:
        return self.collection.count_documents({"user_id": user_id, "read": False})

    def create_idempotent(self, payload: dict) -> tuple[dict, bool]:
        idempotency_key = payload.get("idempotency_key")
        if idempotency_key:
            existing = self.collection.find_one({"idempotency_key": idempotency_key})
            if existing:
                return serialize_doc(existing) or {}, False
        doc = self.insert_one({**payload, "read": False})
        return doc, True

    def mark_read(self, notification_id: str, user_id: str) -> dict | None:
        oid = to_object_id(notification_id, "id")
        res = self.collection.find_one({"_id": oid, "user_id": user_id})
        if not res:
            return None
        self.collection.update_one({"_id": oid}, {"$set": {"read": True, "updated_at": utc_now()}})
        return serialize_doc(self.collection.find_one({"_id": oid}))

    def mark_all_read(self, user_id: str) -> int:
        res = self.collection.update_many(
            {"user_id": user_id, "read": False},
            {"$set": {"read": True, "updated_at": utc_now()}},
        )
        return int(res.modified_count)

    def delete_owned(self, notification_id: str, user_id: str) -> bool:
        oid = to_object_id(notification_id, "id")
        res = self.collection.delete_one({"_id": oid, "user_id": user_id})
        return res.deleted_count > 0
