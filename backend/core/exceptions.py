"""Centralized application exceptions and DRF exception handler."""
import logging
from typing import Any, Optional
from rest_framework import status
from rest_framework.exceptions import (
    APIException,
    AuthenticationFailed,
    MethodNotAllowed,
    NotAuthenticated,
    NotFound,
    PermissionDenied,
    Throttled,
    ValidationError,
)
from rest_framework.views import exception_handler as drf_exception_handler

from core.responses import error_response

logger = logging.getLogger("av_care")


class AppException(APIException):
    """Base domain exception mapped to the standardized error envelope."""

    status_code = status.HTTP_400_BAD_REQUEST
    default_code = "APPLICATION_ERROR"
    default_detail = "An application error occurred."

    def __init__(
        self,
        message: Optional[str] = None,
        errors: Optional[dict[str, Any]] = None,
        code: Optional[str] = None,
        status_code: Optional[int] = None,
    ) -> None:
        self.message = message or self.default_detail
        self.errors = errors or {}
        self.error_code = code or self.default_code
        if status_code is not None:
            self.status_code = status_code
        super().__init__(detail=self.message, code=self.error_code)


class ValidationException(AppException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = "VALIDATION_ERROR"
    default_detail = "Validation failed"


class UnauthorizedException(AppException):
    status_code = status.HTTP_401_UNAUTHORIZED
    default_code = "UNAUTHORIZED"
    default_detail = "Authentication credentials were not provided or are invalid."


class ForbiddenException(AppException):
    status_code = status.HTTP_403_FORBIDDEN
    default_code = "FORBIDDEN"
    default_detail = "You do not have permission to perform this action."


class NotFoundException(AppException):
    status_code = status.HTTP_404_NOT_FOUND
    default_code = "NOT_FOUND"
    default_detail = "The requested resource was not found."


class ConflictException(AppException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "CONFLICT"
    default_detail = "Resource conflict occurred."


class ServiceUnavailableException(AppException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_code = "SERVICE_UNAVAILABLE"
    default_detail = "Dependent service is temporarily unavailable."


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
        return error_response(
            message=str(getattr(exc, "detail", "Authentication failed.")),
            errors={},
            code="UNAUTHORIZED",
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
