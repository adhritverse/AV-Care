"""Bounded pagination helpers for MongoDB-backed collection endpoints."""
import math
from typing import Any


def parse_pagination_params(
    query_params: Any,
    default_page_size: int = 20,
    max_page_size: int = 100,
) -> tuple[int, int]:
    """Parse and bound page and page_size query parameters."""
    try:
        page = int(query_params.get("page", 1))
    except (TypeError, ValueError):
        page = 1
    page = max(1, page)

    try:
        page_size = int(query_params.get("page_size", default_page_size))
    except (TypeError, ValueError):
        page_size = default_page_size
    page_size = max(1, min(page_size, max_page_size))

    return page, page_size


def build_pagination_meta(page: int, page_size: int, total: int) -> dict[str, Any]:
    total_pages = math.ceil(total / page_size) if page_size > 0 and total > 0 else 1
    return {
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "has_prev": page > 1,
    }
