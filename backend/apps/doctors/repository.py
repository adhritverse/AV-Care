"""Doctor PyMongo repository."""
import re
from typing import Any, Optional
from pymongo import ASCENDING

from core.validators import is_valid_object_id
from database.base_repository import BaseRepository


class DoctorRepository(BaseRepository):
    collection_name = "doctors"

    def find_by_id_or_slug(self, identifier: str) -> Optional[dict[str, Any]]:
        if is_valid_object_id(identifier):
            doc = self.find_by_id(identifier)
            if doc:
                return doc
        return self.find_one({"slug": identifier.strip().lower()})

    def find_filtered(
        self,
        department_id: str = "",
        specialization: str = "",
        search: str = "",
        status_filter: str = "ACTIVE",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[dict[str, Any]], int]:
        query: dict[str, Any] = {}
        if status_filter and status_filter.upper() != "ALL":
            query["status"] = status_filter.upper()
        if department_id:
            query["department_id"] = department_id
        if specialization:
            query["specialization"] = {"$regex": re.escape(specialization.strip()), "$options": "i"}
        if search:
            safe_re = re.escape(search.strip())
            query["$or"] = [
                {"name": {"$regex": safe_re, "$options": "i"}},
                {"specialization": {"$regex": safe_re, "$options": "i"}},
                {"qualification": {"$regex": safe_re, "$options": "i"}},
                {"doctor_code": {"$regex": safe_re, "$options": "i"}},
            ]
        return self.find_paginated(query, page=page, page_size=page_size, sort_by="name", sort_order=ASCENDING)
