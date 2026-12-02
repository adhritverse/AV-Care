"""System settings and contact inquiry repositories."""
from core.validators import serialize_doc, utc_now
from database.base_repository import BaseRepository


class SystemSettingsRepository(BaseRepository):
    collection_name = "system_settings"

    def get_all_settings(self) -> list[dict]:
        docs = list(self.collection.find({}))
        return [serialize_doc(d) for d in docs if d]

    def upsert_setting(self, key: str, value, category: str, updated_by: str) -> dict:
        now = utc_now()
        self.collection.update_one(
            {"setting_key": key},
            {
                "$set": {
                    "setting_key": key,
                    "setting_value": value,
                    "category": category,
                    "updated_by": updated_by,
                    "updated_at": now,
                },
                "$setOnInsert": {"created_at": now},
            },
            upsert=True,
        )
        return serialize_doc(self.collection.find_one({"setting_key": key})) or {}


class ContactInquiryRepository(BaseRepository):
    collection_name = "contact_inquiries"
