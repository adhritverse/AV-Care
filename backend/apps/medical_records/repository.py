"""Medical records PyMongo repository."""
from pymongo import DESCENDING
from database.base_repository import BaseRepository


class MedicalRecordRepository(BaseRepository):
    collection_name = "medical_records"

    def find_filtered(self, query: dict, page: int = 1, page_size: int = 20):
        return self.find_paginated(query, page=page, page_size=page_size, sort_by="created_at", sort_order=DESCENDING)
