"""Cloudinary signed upload and private/authenticated delivery adapter."""
import time
from typing import Any
import cloudinary
import cloudinary.api
import cloudinary.uploader
import cloudinary.utils
from django.conf import settings

from core.exceptions import ServiceUnavailableException


def _configure_cloudinary() -> bool:
    cloud_name = getattr(settings, "CLOUDINARY_CLOUD_NAME", "")
    api_key = getattr(settings, "CLOUDINARY_API_KEY", "")
    api_secret = getattr(settings, "CLOUDINARY_API_SECRET", "")
    if not (cloud_name and api_key and api_secret):
        return False
    cloudinary.config(
        cloud_name=cloud_name,
        api_key=api_key,
        api_secret=api_secret,
        secure=True,
    )
    return True


def generate_signed_upload_params(
    folder: str,
    public_id: str,
    resource_type: str = "image",
    delivery_type: str = "upload",
) -> dict[str, Any]:
    """Generate short-lived signed upload parameters without exposing API secret."""
    if not _configure_cloudinary():
        raise ServiceUnavailableException(
            message="Cloudinary credentials are not configured.",
            code="CLOUDINARY_NOT_CONFIGURED",
        )

    timestamp = int(time.time())
    params_to_sign: dict[str, Any] = {
        "folder": folder,
        "public_id": public_id,
        "timestamp": timestamp,
        "type": delivery_type,
    }
    signature = cloudinary.utils.api_sign_request(
        params_to_sign,
        settings.CLOUDINARY_API_SECRET,
    )
    return {
        "cloud_name": settings.CLOUDINARY_CLOUD_NAME,
        "api_key": settings.CLOUDINARY_API_KEY,
        "timestamp": timestamp,
        "signature": signature,
        "folder": folder,
        "public_id": public_id,
        "resource_type": resource_type,
        "type": delivery_type,
        "upload_url": f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/{resource_type}/upload",
    }


def generate_signed_delivery_url(
    public_id: str,
    resource_type: str = "image",
    delivery_type: str = "authenticated",
    expires_in_seconds: int = 300,
) -> str:
    """Return a short-lived signed delivery URL for private medical records/documents."""
    if not _configure_cloudinary():
        raise ServiceUnavailableException(
            message="Cloudinary credentials are not configured.",
            code="CLOUDINARY_NOT_CONFIGURED",
        )
    expires_at = int(time.time()) + expires_in_seconds
    url, _ = cloudinary.utils.cloudinary_url(
        public_id,
        resource_type=resource_type,
        type=delivery_type,
        sign_url=True,
        expires_at=expires_at,
        secure=True,
    )
    return url


def fetch_asset_metadata(public_id: str, resource_type: str = "image", delivery_type: str = "upload") -> dict[str, Any]:
    """Verify asset existence and metadata on Cloudinary."""
    if not _configure_cloudinary():
        raise ServiceUnavailableException(
            message="Cloudinary credentials are not configured.",
            code="CLOUDINARY_NOT_CONFIGURED",
        )
    return cloudinary.api.resource(public_id, resource_type=resource_type, type=delivery_type)


def delete_cloudinary_asset(public_id: str, resource_type: str = "image", delivery_type: str = "upload") -> dict[str, Any]:
    """Delete an asset from Cloudinary."""
    if not _configure_cloudinary():
        return {"result": "skipped_not_configured"}
    return cloudinary.uploader.destroy(public_id, resource_type=resource_type, type=delivery_type)
