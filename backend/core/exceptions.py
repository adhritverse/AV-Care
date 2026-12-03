"""Lightweight application exception definitions (independent of DRF views)."""
from typing import Any, Optional

from rest_framework import status
from rest_framework.exceptions import APIException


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
