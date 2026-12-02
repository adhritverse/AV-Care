"""Audit logs repository."""
from pymongo import DESCENDING
from database.base_repository import BaseRepository


class AuditLogRepository(BaseRepository):
    collection_name = "audit_logs"

    def find_logs(self, filters: dict, page: int, page_size: int):
        return self.find_paginated(filters, page=page, page_size=page_size, sort_by="timestamp", sort_order=DESCENDING)
