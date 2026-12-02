"""Standardized API response builders matching SRS Section 9.1."""
from typing import Any, Optional
from rest_framework.response import Response
from rest_framework import status


def success_response(
    data: Any = None,
    message: str = "Request completed successfully",
    meta: Optional[dict[str, Any]] = None,
    status_code: int = status.HTTP_200_OK,
) -> Response:
    """Return a standardized success envelope."""
    return Response(
        {
            "success": True,
            "message": message,
            "data": data if data is not None else {},
            "meta": meta,
        },
        status=status_code,
    )


def error_response(
    message: str = "Request failed",
    errors: Optional[dict[str, Any]] = None,
    code: str = "ERROR",
    status_code: int = status.HTTP_400_BAD_REQUEST,
) -> Response:
    """Return a standardized error envelope."""
    return Response(
        {
            "success": False,
            "message": message,
            "errors": errors if errors is not None else {},
            "code": code,
        },
        status=status_code,
    )
