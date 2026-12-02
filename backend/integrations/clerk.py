"""Clerk Backend API and Svix webhook verification adapter."""
import logging
from typing import Any, Optional

import requests
from django.conf import settings
from svix.webhooks import Webhook, WebhookVerificationError

from core.exceptions import UnauthorizedException, ValidationException

logger = logging.getLogger("av_care")


def verify_clerk_webhook_signature(payload_bytes: bytes, headers: dict[str, str]) -> dict[str, Any]:
    """Verify Clerk/Svix webhook signature using CLERK_WEBHOOK_SECRET."""
    secret = getattr(settings, "CLERK_WEBHOOK_SECRET", "")
    if not secret:
        raise UnauthorizedException(
            message="Clerk webhook secret is not configured.",
            code="WEBHOOK_NOT_CONFIGURED",
        )

    svix_headers = {
        "svix-id": headers.get("svix-id") or headers.get("Svix-Id", ""),
        "svix-timestamp": headers.get("svix-timestamp") or headers.get("Svix-Timestamp", ""),
        "svix-signature": headers.get("svix-signature") or headers.get("Svix-Signature", ""),
    }
    try:
        import json

        raw_str = payload_bytes.decode("utf-8")
        wh = Webhook(secret)
        wh.verify(raw_str, svix_headers)
        parsed = json.loads(raw_str)
        return parsed if isinstance(parsed, dict) else {}
    except WebhookVerificationError as exc:
        logger.warning("Invalid Clerk webhook signature.")
        raise UnauthorizedException(
            message="Invalid webhook signature.",
            code="INVALID_WEBHOOK_SIGNATURE",
        ) from exc


def fetch_clerk_user(clerk_user_id: str) -> Optional[dict[str, Any]]:
    """Fetch authoritative user details from Clerk Backend API when configured."""
    secret = getattr(settings, "CLERK_SECRET_KEY", "")
    if not secret:
        return None
    try:
        resp = requests.get(
            f"https://api.clerk.com/v1/users/{clerk_user_id}",
            headers={"Authorization": f"Bearer {secret}"},
            timeout=5,
        )
        if resp.status_code == 200:
            return resp.json()
        return None
    except requests.RequestException as exc:
        logger.warning("Clerk user lookup failed: %s", type(exc).__name__)
        return None


def find_clerk_user_by_email(email: str) -> Optional[dict[str, Any]]:
    """Look up an existing Clerk user by verified/primary email address via Clerk Backend API."""
    secret = getattr(settings, "CLERK_SECRET_KEY", "")
    if not secret:
        raise ValidationException("CLERK_SECRET_KEY must be configured in backend/.env.")

    normalized = email.strip().lower()
    if not normalized:
        return None

    try:
        resp = requests.get(
            "https://api.clerk.com/v1/users",
            params={"email_address": [normalized]},
            headers={"Authorization": f"Bearer {secret}"},
            timeout=10,
        )
    except requests.RequestException as exc:
        raise ValidationException(f"Failed to contact Clerk API: {type(exc).__name__}") from exc

    if resp.status_code != 200:
        raise ValidationException(f"Clerk user lookup failed with status {resp.status_code}.")

    users = resp.json()
    if isinstance(users, list) and users:
        return users[0]
    return None


def create_clerk_user(
    email: str,
    first_name: str,
    last_name: str,
    password: str,
) -> dict[str, Any]:
    """Create a real Clerk user whose password is managed strictly by Clerk."""
    secret = getattr(settings, "CLERK_SECRET_KEY", "")
    if not secret:
        raise ValidationException("CLERK_SECRET_KEY must be configured in backend/.env.")

    if not password or len(password) < 8:
        raise ValidationException("Clerk password must be at least 8 characters long.")

    payload: dict[str, Any] = {
        "email_address": [email.strip().lower()],
        "first_name": first_name.strip(),
        "password": password,
    }
    if last_name.strip():
        payload["last_name"] = last_name.strip()

    try:
        resp = requests.post(
            "https://api.clerk.com/v1/users",
            json=payload,
            headers={"Authorization": f"Bearer {secret}"},
            timeout=10,
        )
    except requests.RequestException as exc:
        raise ValidationException(f"Failed to create Clerk user: {type(exc).__name__}") from exc

    if resp.status_code not in (200, 201):
        detail = ""
        try:
            body = resp.json()
            errors = body.get("errors") or []
            if errors and isinstance(errors, list):
                detail = errors[0].get("long_message") or errors[0].get("message") or ""
        except Exception:
            detail = ""
        raise ValidationException(detail or f"Clerk user creation rejected (HTTP {resp.status_code}).")

    return resp.json()


def update_clerk_user_name(
    clerk_user_id: str,
    first_name: str,
    last_name: str = "",
) -> Optional[dict[str, Any]]:
    """Sync display name back to Clerk profile if missing."""
    secret = getattr(settings, "CLERK_SECRET_KEY", "")
    if not secret or not clerk_user_id:
        return None
    payload: dict[str, Any] = {"first_name": first_name.strip()}
    if last_name.strip():
        payload["last_name"] = last_name.strip()
    try:
        resp = requests.patch(
            f"https://api.clerk.com/v1/users/{clerk_user_id}",
            json=payload,
            headers={"Authorization": f"Bearer {secret}"},
            timeout=10,
        )
        return resp.json() if resp.status_code == 200 else None
    except requests.RequestException:
        return None


def create_clerk_invitation(
    *,
    email: str,
    redirect_url: str,
    public_metadata: Optional[dict[str, Any]] = None,
    expires_in_days: int = 7,
) -> dict[str, Any]:
    """Create a real Clerk invitation email with a secure, single-use onboarding link."""
    secret = getattr(settings, "CLERK_SECRET_KEY", "")
    if not secret:
        raise ValidationException("CLERK_SECRET_KEY must be configured in backend/.env.")

    payload: dict[str, Any] = {
        "email_address": email.strip().lower(),
        "redirect_url": redirect_url.strip(),
        "notify": True,
        "ignore_existing": False,
        "expires_in_days": expires_in_days,
    }
    if public_metadata:
        payload["public_metadata"] = public_metadata

    try:
        resp = requests.post(
            "https://api.clerk.com/v1/invitations",
            json=payload,
            headers={"Authorization": f"Bearer {secret}"},
            timeout=10,
        )
    except requests.RequestException as exc:
        raise ValidationException(f"Failed to send Clerk invitation: {type(exc).__name__}") from exc

    if resp.status_code not in (200, 201):
        detail = ""
        try:
            body = resp.json()
            errors = body.get("errors") or []
            if errors and isinstance(errors, list):
                detail = errors[0].get("long_message") or errors[0].get("message") or ""
        except Exception:
            detail = ""
        raise ValidationException(
            detail or f"Clerk invitation request failed (HTTP {resp.status_code})."
        )

    return resp.json()


def revoke_clerk_invitation(clerk_invitation_id: str) -> bool:
    """Revoke an existing pending Clerk invitation so its link cannot be reused."""
    secret = getattr(settings, "CLERK_SECRET_KEY", "")
    if not secret or not clerk_invitation_id:
        return False
    try:
        resp = requests.post(
            f"https://api.clerk.com/v1/invitations/{clerk_invitation_id}/revoke",
            headers={"Authorization": f"Bearer {secret}"},
            timeout=10,
        )
        return resp.status_code in (200, 201)
    except requests.RequestException:
        return False

