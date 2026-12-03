"""DRF global exception handler mapping domain and framework errors cleanly."""
import logging
from typing import Any

from pymongo.errors import PyMongoError
from rest_framework import status
from rest_framework.exceptions import (
    AuthenticationFailed,
    MethodNotAllowed,
    NotAuthenticated,
    NotFound,
    PermissionDenied,
    Throttled,
    ValidationError,
)

from core.exceptions import AppException
from core.responses import error_response

logger = logging.getLogger("av_care")


def _normalize_drf_errors(detail: Any) -> dict[str, Any]:
    if isinstance(detail, dict):
        return {
            str(k): v if isinstance(v, list) else [str(v)]
            for k, v in detail.items()
        }
    if isinstance(detail, list):
        return {"non_field_errors": [str(item) for item in detail]}
    return {"detail": [str(detail)]}


def custom_exception_handler(exc: Exception, context: dict[str, Any]):
    """Map all DRF and domain exceptions into the SRS standard error envelope."""
    if isinstance(exc, AppException):
        return error_response(
            message=exc.message,
            errors=exc.errors,
            code=exc.error_code,
            status_code=exc.status_code,
        )

    if isinstance(exc, ValidationError):
        return error_response(
            message="Validation failed",
            errors=_normalize_drf_errors(exc.detail),
            code="VALIDATION_ERROR",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    if isinstance(exc, (NotAuthenticated, AuthenticationFailed)):
        raw_code = exc.get_codes() if hasattr(exc, "get_codes") else "UNAUTHORIZED"
        err_code = (
            str(raw_code).upper()
            if isinstance(raw_code, str)
            and raw_code not in ("authentication_failed", "not_authenticated", "")
            else "UNAUTHORIZED"
        )
        return error_response(
            message=str(getattr(exc, "detail", "Authentication failed.")),
            errors={},
            code=err_code,
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    if isinstance(exc, PermissionDenied):
        return error_response(
            message=str(getattr(exc, "detail", "Permission denied.")),
            errors={},
            code="FORBIDDEN",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    if isinstance(exc, NotFound):
        return error_response(
            message=str(getattr(exc, "detail", "Resource not found.")),
            errors={},
            code="NOT_FOUND",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    if isinstance(exc, MethodNotAllowed):
        return error_response(
            message=str(getattr(exc, "detail", "Method not allowed.")),
            errors={},
            code="METHOD_NOT_ALLOWED",
            status_code=status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    if isinstance(exc, Throttled):
        return error_response(
            message="Rate limit exceeded. Please try again later.",
            errors={"retry_after": [str(exc.wait)]} if exc.wait else {},
            code="RATE_LIMITED",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    if isinstance(exc, PyMongoError):
        request = context.get("request")
        path = getattr(request, "path", "unknown")
        logger.warning("Transient database error on path=%s err=%s", path, type(exc).__name__)
        return error_response(
            message="Database service is temporarily busy. Please retry.",
            errors={},
            code="DATABASE_UNAVAILABLE",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    # Imported lazily so DRF views module initialization never cycles back through exception settings.
    from rest_framework.views import exception_handler as drf_exception_handler

    response = drf_exception_handler(exc, context)
    if response is not None:
        return error_response(
            message="Request failed",
            errors=_normalize_drf_errors(response.data),
            code="API_ERROR",
            status_code=response.status_code,
        )

    # Unhandled server error: log safely without leaking stack traces or sensitive data to clients.
    request = context.get("request")
    path = getattr(request, "path", "unknown")
    logger.exception("Unhandled server exception on path=%s", path)
    return error_response(
        message="An internal server error occurred.",
        errors={},
        code="INTERNAL_SERVER_ERROR",
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
