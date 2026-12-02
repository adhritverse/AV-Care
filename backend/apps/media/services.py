"""Media authorization, signed upload config, and private delivery service."""
import uuid
from typing import Any

from core.authentication import (
    ClerkUser,
    ROLE_ADMIN,
    ROLE_DOCTOR,
    ROLE_PATIENT,
    ROLE_SUPER_ADMIN,
)
from core.exceptions import ForbiddenException, NotFoundException, ValidationException
from integrations.cloudinary_client import (
    delete_cloudinary_asset,
    generate_signed_delivery_url,
    generate_signed_upload_params,
)
from apps.audit_logs.services import record_audit_event
from apps.media.repository import MediaAssetRepository

_repo = MediaAssetRepository()

ADMIN_ONLY_PURPOSES = {"doctor_profile", "department_image", "hospital_gallery", "package_illustration"}
PRIVATE_PURPOSES = {"patient_document", "medical_attachment"}


def _assert_purpose_permission(actor: ClerkUser, purpose: str) -> None:
    if purpose in ADMIN_ONLY_PURPOSES:
        if purpose == "doctor_profile" and actor.role == ROLE_DOCTOR:
            return
        if actor.role not in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
            raise ForbiddenException(f"You do not have permission to upload '{purpose}' media.")
    if purpose == "medical_attachment" and actor.role not in (ROLE_DOCTOR, ROLE_ADMIN, ROLE_SUPER_ADMIN):
        raise ForbiddenException("Only doctors or authorized staff may upload medical attachments.")


def create_signed_upload_config(actor: ClerkUser, data: dict[str, Any]) -> dict[str, Any]:
    purpose = data["purpose"]
    _assert_purpose_permission(actor, purpose)

    is_private = purpose in PRIVATE_PURPOSES
    if is_private and data["content_type"] not in ("image/jpeg", "image/png", "image/webp", "application/pdf"):
        raise ValidationException("Validation failed", errors={"content_type": ["Unsupported document format."]})
    if not is_private and data["content_type"] == "application/pdf":
        raise ValidationException("Validation failed", errors={"content_type": ["Public imagery must be JPEG, PNG, or WebP."]})

    resource_type = "raw" if data["content_type"] == "application/pdf" else "image"
    delivery_type = "authenticated" if is_private else "upload"
    folder = f"av-care/{'private' if is_private else 'public'}/{purpose}"
    public_id = f"{actor.id}_{uuid.uuid4().hex[:12]}"

    signed = generate_signed_upload_params(
        folder=folder,
        public_id=public_id,
        resource_type=resource_type,
        delivery_type=delivery_type,
    )
    return {
        **signed,
        "purpose": purpose,
        "is_private": is_private,
    }


def confirm_uploaded_asset(actor: ClerkUser, data: dict[str, Any]) -> dict[str, Any]:
    purpose = data["purpose"]
    _assert_purpose_permission(actor, purpose)
    is_private = purpose in PRIVATE_PURPOSES

    # Enforce authenticated delivery for confidential medical/patient documents
    delivery_type = "authenticated" if is_private else "upload"
    # Never expose public URLs for private medical assets
    stored_public_url = "" if is_private else data.get("secure_url", "")

    asset = _repo.insert_one(
        {
            "owner_user_id": actor.id,
            "owner_role": actor.role,
            "public_id": data["public_id"],
            "purpose": purpose,
            "is_private": is_private,
            "resource_type": data.get("resource_type", "image"),
            "delivery_type": delivery_type,
            "secure_url": stored_public_url,
            "bytes": data.get("bytes", 0),
            "format": data.get("format", ""),
            "width": data.get("width", 0),
            "height": data.get("height", 0),
            "filename": data.get("filename", ""),
            "status": "ACTIVE",
        }
    )
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="MEDIA_ASSET_CONFIRMED",
        resource_type="media_assets",
        resource_id=asset["id"],
        metadata={"purpose": purpose, "is_private": is_private},
    )
    return asset


def get_permitted_media(actor: ClerkUser, media_id: str) -> dict[str, Any]:
    asset = _repo.find_by_id(media_id)
    if not asset or asset.get("status") == "DELETED":
        raise NotFoundException("Media asset not found.")

    if asset.get("is_private"):
        if actor.role not in (ROLE_SUPER_ADMIN, ROLE_DOCTOR) and asset.get("owner_user_id") != actor.id:
            raise ForbiddenException("You do not have permission to access this private medical document.")
        signed_url = generate_signed_delivery_url(
            public_id=asset["public_id"],
            resource_type=asset.get("resource_type", "image"),
            delivery_type="authenticated",
            expires_in_seconds=300,
        )
        return {**asset, "signed_delivery_url": signed_url}

    return asset


def delete_permitted_media(actor: ClerkUser, media_id: str) -> dict[str, Any]:
    asset = _repo.find_by_id(media_id)
    if not asset:
        raise NotFoundException("Media asset not found.")

    if actor.role not in (ROLE_SUPER_ADMIN, ROLE_ADMIN) and asset.get("owner_user_id") != actor.id:
        raise ForbiddenException("You do not have permission to delete this media asset.")

    delete_cloudinary_asset(
        public_id=asset["public_id"],
        resource_type=asset.get("resource_type", "image"),
        delivery_type=asset.get("delivery_type", "upload"),
    )
    updated = _repo.update_by_id(media_id, {"status": "DELETED"})
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="MEDIA_ASSET_DELETED",
        resource_type="media_assets",
        resource_id=media_id,
    )
    return updated or {"id": media_id, "status": "DELETED"}
