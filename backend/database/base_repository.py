"""Base repository providing standardized, bounded PyMongo CRUD operations."""
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable, Optional, TypeVar
from pymongo import ASCENDING, DESCENDING, ReturnDocument
from pymongo.collection import Collection

from core.validators import serialize_doc, to_object_id, utc_now
from database.connection import get_collection

T = TypeVar("T")

_READ_POOL = ThreadPoolExecutor(max_workers=6, thread_name_prefix="avcare-db")


def run_parallel_reads(tasks: dict[str, Callable[[], Any]]) -> dict[str, Any]:
    """Execute independent read callables concurrently over PyMongo's connection pool."""
    if not tasks:
        return {}
    from django.conf import settings

    if len(tasks) == 1 or getattr(settings, "USE_MONGOMOCK", False):
        return {key: fn() for key, fn in tasks.items()}
    futures = {key: _READ_POOL.submit(fn) for key, fn in tasks.items()}
    return {key: fut.result() for key, fut in futures.items()}


class BaseRepository:
    """Base PyMongo repository encapsulating collection access and ObjectId handling."""

    collection_name: str = ""

    @property
    def collection(self) -> Collection:
        return get_collection(self.collection_name)

    def find_by_id(self, doc_id: str, projection: Optional[dict[str, int]] = None) -> Optional[dict[str, Any]]:
        oid = to_object_id(doc_id, "id")
        doc = self.collection.find_one({"_id": oid}, projection)
        return serialize_doc(doc)

    def find_one(
        self,
        query: dict[str, Any],
        projection: Optional[dict[str, int]] = None,
    ) -> Optional[dict[str, Any]]:
        doc = self.collection.find_one(query, projection)
        return serialize_doc(doc)

    def find_paginated(
        self,
        query: dict[str, Any],
        page: int = 1,
        page_size: int = 20,
        sort_by: str = "created_at",
        sort_order: int = DESCENDING,
        projection: Optional[dict[str, int]] = None,
    ) -> tuple[list[dict[str, Any]], int]:
        safe_page = max(1, page)
        safe_size = max(1, page_size)
        skip = (safe_page - 1) * safe_size
        # Fetch one extra row to determine whether count_documents() is even needed on small/last pages.
        cursor = (
            self.collection.find(query, projection)
            .sort(sort_by, sort_order)
            .skip(skip)
            .limit(safe_size + 1)
        )
        raw_docs = list(cursor)
        has_more = len(raw_docs) > safe_size
        page_docs = raw_docs[:safe_size]

        if not has_more and (safe_page == 1 or len(page_docs) > 0):
            total = skip + len(page_docs)
        else:
            total = self.collection.count_documents(query)

        items = [serialize_doc(doc) for doc in page_docs]
        return [item for item in items if item is not None], total

    def insert_one(self, payload: dict[str, Any]) -> dict[str, Any]:
        now = utc_now()
        doc = {**payload}
        doc.setdefault("created_at", now)
        doc.setdefault("updated_at", now)
        result = self.collection.insert_one(doc)
        return serialize_doc({**doc, "_id": result.inserted_id}) or {**doc, "id": str(result.inserted_id)}

    def update_by_id(self, doc_id: str, updates: dict[str, Any]) -> Optional[dict[str, Any]]:
        oid = to_object_id(doc_id, "id")
        payload = {**updates, "updated_at": utc_now()}
        updated = self.collection.find_one_and_update(
            {"_id": oid},
            {"$set": payload},
            return_document=ReturnDocument.AFTER,
        )
        return serialize_doc(updated)

    def delete_by_id(self, doc_id: str) -> bool:
        oid = to_object_id(doc_id, "id")
        res = self.collection.delete_one({"_id": oid})
        return res.deleted_count > 0

    def count(self, query: Optional[dict[str, Any]] = None) -> int:
        return self.collection.count_documents(query or {})
