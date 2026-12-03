"""Clerk JWT verification and DRF Authentication class."""
import logging
import threading
import time
import urllib.error
from dataclasses import dataclass, field
from datetime import timezone
from typing import Any, Optional

import jwt
import requests
from jwt import PyJWKClient
from pymongo.errors import DuplicateKeyError
from django.conf import settings
from django.core.cache import cache
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from database.connection import get_collection
from core.exceptions import ServiceUnavailableException
from core.validators import utc_now

logger = logging.getLogger("av_care")

_AUTH_PROFILE_CACHE_TTL_SECONDS = 15
_JWKS_LOCK = threading.Lock()
_LAST_JWKS_FORCE_REFRESH = 0.0
_JWKS_FORCE_REFRESH_COOLDOWN_S = 60.0


def _auth_cache_key(clerk_user_id: str) -> str:
    return f"avcare_auth_profile:{clerk_user_id}"


def invalidate_cached_auth_profile(clerk_user_id: str) -> None:
    if clerk_user_id:
        cache.delete(_auth_cache_key(clerk_user_id))


ROLE_SUPER_ADMIN = "SUPER_ADMIN"
ROLE_ADMIN = "ADMIN"
ROLE_DOCTOR = "DOCTOR"
ROLE_PATIENT = "PATIENT"
VALID_ROLES = {ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_DOCTOR, ROLE_PATIENT}

_jwks_client_cache: dict[str, PyJWKClient] = {}


@dataclass
class ClerkUser:
    """Authenticated principal resolved from verified Clerk token + MongoDB user record."""

    id: str
    clerk_user_id: str
    email: str
    name: str
    role: str = ROLE_PATIENT
    status: str = "ACTIVE"
    phone: str = ""
    doctor_id: Optional[str] = None
    patient_id: Optional[str] = None
    is_authenticated: bool = True
    is_active: bool = True
    claims: dict[str, Any] = field(default_factory=dict)

    @property
    def pk(self) -> str:
        return self.id


def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    with _JWKS_LOCK:
        if jwks_url not in _jwks_client_cache:
            _jwks_client_cache[jwks_url] = PyJWKClient(
                jwks_url,
                cache_jwk_set=True,
                lifespan=3600,
                timeout=8,
            )
        return _jwks_client_cache[jwks_url]


def _maybe_refresh_jwks_client(jwks_url: str) -> Optional[PyJWKClient]:
    """Allow bounded JWKS refresh once per cooldown window in case Clerk rotated signing keys."""
    global _LAST_JWKS_FORCE_REFRESH
    now = time.monotonic()
    with _JWKS_LOCK:
        if now - _LAST_JWKS_FORCE_REFRESH < _JWKS_FORCE_REFRESH_COOLDOWN_S:
            return None
        _LAST_JWKS_FORCE_REFRESH = now
        _jwks_client_cache[jwks_url] = PyJWKClient(
            jwks_url,
            cache_jwk_set=True,
            lifespan=3600,
            timeout=8,
        )
        return _jwks_client_cache[jwks_url]


def warm_jwks_cache_async() -> None:
    """Pre-fetch Clerk JWKS keys on server startup in a non-blocking daemon thread."""
    jwks_url = (getattr(settings, "CLERK_JWKS_URL", "") or "").strip()
    if not jwks_url or getattr(settings, "TESTING", False):
        return

    def _warm() -> None:
        try:
            client = _get_jwks_client(jwks_url)
            client.get_jwk_set()
        except Exception as exc:
            logger.info("Non-fatal JWKS warmup notice: %s", type(exc).__name__)

    threading.Thread(target=_warm, daemon=True, name="avcare-jwks-warmup").start()


def _is_network_exception(exc: BaseException) -> bool:
    connection_err_cls = getattr(jwt, "PyJWKClientConnectionError", None)
    if connection_err_cls and isinstance(exc, connection_err_cls):
        return True
    return isinstance(exc, (urllib.error.URLError, requests.RequestException, TimeoutError, OSError))


def verify_clerk_token(token: str) -> dict[str, Any]:
    """
    Verify a Clerk session JWT using JWKS (RS256).
    Distinguishes expired tokens, wrong issuer, invalid signatures, and Clerk JWKS outages.
    """
    if not token or not isinstance(token, str) or len(token) > 8192:
        raise AuthenticationFailed("Invalid authorization token.", code="TOKEN_INVALID")

    jwks_url = (getattr(settings, "CLERK_JWKS_URL", "") or "").strip()
    issuer = (getattr(settings, "CLERK_ISSUER", "") or "").strip().rstrip("/")
    if not issuer and not getattr(settings, "TESTING", False) and jwks_url.endswith("/.well-known/jwks.json"):
        issuer = jwks_url[: -len("/.well-known/jwks.json")].rstrip("/")

    if not jwks_url:
        raise ServiceUnavailableException(
            message="Clerk JWKS verification is not configured.",
            code="JWKS_UNAVAILABLE",
        )

    try:
        jwks_client = _get_jwks_client(jwks_url)
        try:
            signing_key = jwks_client.get_signing_key_from_jwt(token)
        except Exception as key_exc:
            if _is_network_exception(key_exc):
                raise
            # Handle potential Clerk key rotation cleanly with rate-limited JWKS cache refresh
            refreshed = _maybe_refresh_jwks_client(jwks_url)
            if refreshed is None:
                raise
            signing_key = refreshed.get_signing_key_from_jwt(token)

        decode_kwargs: dict[str, Any] = {
            "algorithms": ["RS256"],
            "leeway": 10,
            "options": {"verify_exp": True, "verify_nbf": True, "verify_iat": True},
        }
        if issuer:
            decode_kwargs["issuer"] = issuer
        claims = jwt.decode(token, signing_key.key, **decode_kwargs)
        if not claims.get("sub"):
            raise AuthenticationFailed("Token missing subject claim.", code="TOKEN_INVALID")
        return claims
    except jwt.ExpiredSignatureError as exc:
        raise AuthenticationFailed("Session token has expired.", code="TOKEN_EXPIRED") from exc
    except jwt.InvalidIssuerError as exc:
        raise AuthenticationFailed("Session token issuer does not match Clerk configuration.", code="TOKEN_WRONG_ISSUER") from exc
    except jwt.InvalidTokenError as exc:
        raise AuthenticationFailed("Invalid session token.", code="TOKEN_INVALID") from exc
    except (AuthenticationFailed, ServiceUnavailableException):
        raise
    except Exception as exc:
        if _is_network_exception(exc):
            logger.warning("Clerk JWKS endpoint unavailable: %s", type(exc).__name__)
            raise ServiceUnavailableException(
                message="Authentication verification service is temporarily unreachable. Please retry.",
                code="JWKS_UNAVAILABLE",
            ) from exc
        if isinstance(exc, jwt.PyJWKClientError):
            raise AuthenticationFailed("Unrecognized session signing key.", code="TOKEN_INVALID") from exc
        logger.warning("Clerk token verification error: %s", type(exc).__name__)
        raise AuthenticationFailed("Unable to verify session token.", code="TOKEN_INVALID") from exc


def _normalize_utc(dt):
    if dt is None:
        return None
    if getattr(dt, "tzinfo", None) is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _extract_primary_clerk_email(clerk_data: dict[str, Any], fallback_email: str) -> tuple[str, str]:
    emails = clerk_data.get("email_addresses") or []
    if not emails:
        return fallback_email, ""
    primary_id = clerk_data.get("primary_email_address_id")
    selected = next((e for e in emails if primary_id and e.get("id") == primary_id), emails[0])
    resolved_email = str(selected.get("email_address") or fallback_email).strip().lower()
    ver_status = str((selected.get("verification") or {}).get("status") or "").strip().lower()
    return resolved_email, ver_status


def resolve_or_provision_user(claims: dict[str, Any], *, bypass_cache: bool = False) -> ClerkUser:
    """
    Resolve an application user from MongoDB strictly by immutable clerk_user_id.
    - Never reads frontend/JWT role claims for role resolution.
    - Handles invited staff activation atomically with expiry, revocation, and verification checks.
    - Links clinic-precreated manual_ patient stubs only when verified email matches cleanly.
    - Uses safe DuplicateKeyError recovery for concurrent first-time /auth/sync bursts.
    """
    clerk_user_id = str(claims["sub"]).strip()
    use_cache = (not bypass_cache) and (not getattr(settings, "TESTING", False))
    if use_cache:
        cached = cache.get(_auth_cache_key(clerk_user_id))
        if isinstance(cached, dict) and cached.get("status") == "ACTIVE":
            return ClerkUser(
                id=cached["id"],
                clerk_user_id=clerk_user_id,
                email=cached["email"],
                name=cached["name"],
                role=cached["role"],
                status="ACTIVE",
                phone=cached.get("phone", ""),
                doctor_id=cached.get("doctor_id"),
                patient_id=cached.get("patient_id"),
                claims=claims,
            )

    users_col = get_collection("users")
    _USER_AUTH_PROJECTION = {
        "clerk_user_id": 1,
        "email": 1,
        "name": 1,
        "role": 1,
        "status": 1,
        "phone": 1,
        "invitation_status": 1,
        "expires_at": 1,
    }
    doc = users_col.find_one({"clerk_user_id": clerk_user_id}, _USER_AUTH_PROJECTION)

    if not doc:
        email = str(claims.get("email") or claims.get("email_address") or "").strip().lower()
        name = str(claims.get("name") or claims.get("full_name") or "").strip()
        phone = str(claims.get("phone_number") or "").strip()

        from integrations.clerk import fetch_clerk_user

        clerk_data = fetch_clerk_user(clerk_user_id)
        ver_status = ""
        if clerk_data:
            email, ver_status = _extract_primary_clerk_email(clerk_data, email)
            full_name = " ".join(
                part for part in [clerk_data.get("first_name"), clerk_data.get("last_name")] if part
            ).strip()
            if full_name:
                name = full_name

        now = utc_now()
        existing_by_email = (
            users_col.find_one({"email": email}, _USER_AUTH_PROJECTION) if email else None
        )
        if existing_by_email:
            ex_status = existing_by_email.get("status", "")
            ex_inv_status = existing_by_email.get("invitation_status", "")
            ex_clerk_id = str(existing_by_email.get("clerk_user_id") or "")

            if ex_inv_status == "REVOKED" or (
                existing_by_email.get("role") in (ROLE_ADMIN, ROLE_SUPER_ADMIN, ROLE_DOCTOR)
                and ex_status == "INACTIVE"
                and ex_clerk_id.startswith("pending_invite:")
            ):
                raise AuthenticationFailed(
                    "Your onboarding invitation has been revoked. Contact an administrator.",
                    code="INVITATION_REVOKED",
                )

            if ex_status == "SUSPENDED" or (ex_status == "INACTIVE" and not ex_clerk_id.startswith("manual_")):
                raise AuthenticationFailed(
                    "User account is suspended or inactive.",
                    code="ACCOUNT_INACTIVE",
                )

            if ex_status in ("INVITED", "PENDING"):
                latest_invite = (
                    get_collection("admin_invitations").find_one(
                        {"user_id": str(existing_by_email["_id"])},
                        sort=[("invited_at", -1)],
                    )
                    if email
                    else None
                )
                if latest_invite and latest_invite.get("status") == "REVOKED":
                    raise AuthenticationFailed(
                        "Your onboarding invitation has been revoked. Contact an administrator.",
                        code="INVITATION_REVOKED",
                    )

                expires_at = _normalize_utc(existing_by_email.get("expires_at"))
                if (expires_at and expires_at <= now) or (latest_invite and latest_invite.get("status") == "EXPIRED"):
                    users_col.update_one(
                        {"_id": existing_by_email["_id"]},
                        {"$set": {"status": "INACTIVE", "invitation_status": "EXPIRED", "updated_at": now}},
                    )
                    get_collection("admin_invitations").update_many(
                        {"email": email, "status": "PENDING"},
                        {"$set": {"status": "EXPIRED", "updated_at": now}},
                    )
                    raise AuthenticationFailed(
                        "Invitation has expired. Ask an administrator to resend it.",
                        code="INVITATION_EXPIRED",
                    )

                if clerk_data and ver_status and ver_status != "verified":
                    raise AuthenticationFailed(
                        "Email verification is required to accept an invitation.",
                        code="EMAIL_VERIFICATION_REQUIRED",
                    )

                activated = users_col.find_one_and_update(
                    {"_id": existing_by_email["_id"], "status": {"$in": ["INVITED", "PENDING"]}},
                    {
                        "$set": {
                            "clerk_user_id": clerk_user_id,
                            "name": name or existing_by_email.get("name", ""),
                            "phone": phone or existing_by_email.get("phone", ""),
                            "status": "ACTIVE",
                            "invitation_status": "ACCEPTED",
                            "accepted_at": now,
                            "updated_at": now,
                        }
                    },
                    return_document=True,
                )
                get_collection("admin_invitations").update_many(
                    {"email": email, "status": "PENDING"},
                    {
                        "$set": {
                            "status": "ACCEPTED",
                            "clerk_user_id": clerk_user_id,
                            "accepted_at": now,
                            "updated_at": now,
                        }
                    },
                )
                doc = activated or users_col.find_one({"clerk_user_id": clerk_user_id}, _USER_AUTH_PROJECTION)
            elif existing_by_email.get("role") == ROLE_PATIENT and ex_clerk_id.startswith("manual_"):
                if clerk_data and ver_status and ver_status != "verified":
                    raise AuthenticationFailed(
                        "Verify your email address to link your existing patient record.",
                        code="EMAIL_VERIFICATION_REQUIRED",
                    )
                doc = users_col.find_one_and_update(
                    {"_id": existing_by_email["_id"], "clerk_user_id": ex_clerk_id},
                    {
                        "$set": {
                            "clerk_user_id": clerk_user_id,
                            "name": name or existing_by_email.get("name", ""),
                            "phone": phone or existing_by_email.get("phone", ""),
                            "updated_at": now,
                        }
                    },
                    return_document=True,
                ) or existing_by_email
            else:
                raise AuthenticationFailed(
                    "An AV Care account with this email already exists under another sign-in identity.",
                    code="EMAIL_ACCOUNT_CONFLICT",
                )
        else:
            resolved_name = name or (email.split("@")[0] if email else "AV Care User")
            new_user = {
                "clerk_user_id": clerk_user_id,
                "name": resolved_name,
                "email": email,
                "phone": phone,
                "role": ROLE_PATIENT,  # Never trust role claims from self-registration tokens
                "status": "ACTIVE",
                "created_at": now,
                "updated_at": now,
            }
            try:
                res = users_col.insert_one(new_user)
                doc = users_col.find_one({"_id": res.inserted_id}, _USER_AUTH_PROJECTION) or {
                    **new_user,
                    "_id": res.inserted_id,
                }
            except DuplicateKeyError:
                doc = users_col.find_one({"clerk_user_id": clerk_user_id}, _USER_AUTH_PROJECTION)
                if not doc:
                    raise AuthenticationFailed("Unable to resolve user identity.", code="TOKEN_INVALID")

            if doc.get("role") == ROLE_PATIENT:
                patients_col = get_collection("patients")
                if not patients_col.find_one({"user_id": str(doc["_id"])}, {"_id": 1}):
                    try:
                        patients_col.insert_one(
                            {
                                "user_id": str(doc["_id"]),
                                "date_of_birth": None,
                                "gender": "",
                                "blood_group": "",
                                "address": "",
                                "emergency_contact": "",
                                "profile_image": "",
                                "created_at": now,
                                "updated_at": now,
                            }
                        )
                    except DuplicateKeyError:
                        pass

    if not doc or doc.get("status") != "ACTIVE":
        inv_state = (doc or {}).get("invitation_status", "")
        if inv_state == "EXPIRED":
            raise AuthenticationFailed("Invitation has expired.", code="INVITATION_EXPIRED")
        if inv_state == "REVOKED":
            raise AuthenticationFailed("Invitation has been revoked.", code="INVITATION_REVOKED")
        raise AuthenticationFailed("User account is suspended or inactive.", code="ACCOUNT_INACTIVE")

    user_id = str(doc["_id"])
    role = doc.get("role", ROLE_PATIENT)
    if role not in VALID_ROLES:
        role = ROLE_PATIENT

    doctor_id = None
    patient_id = None
    if role == ROLE_DOCTOR:
        doc_rec = get_collection("doctors").find_one({"user_id": user_id}, {"_id": 1})
        if doc_rec:
            doctor_id = str(doc_rec["_id"])
    elif role == ROLE_PATIENT:
        pat_rec = get_collection("patients").find_one({"user_id": user_id}, {"_id": 1})
        if pat_rec:
            patient_id = str(pat_rec["_id"])

    if use_cache:
        cache.set(
            _auth_cache_key(clerk_user_id),
            {
                "id": user_id,
                "email": doc.get("email", ""),
                "name": doc.get("name", ""),
                "role": role,
                "status": "ACTIVE",
                "phone": doc.get("phone", ""),
                "doctor_id": doctor_id,
                "patient_id": patient_id,
            },
            timeout=_AUTH_PROFILE_CACHE_TTL_SECONDS,
        )

    return ClerkUser(
        id=user_id,
        clerk_user_id=clerk_user_id,
        email=doc.get("email", ""),
        name=doc.get("name", ""),
        role=role,
        status=doc.get("status", "ACTIVE"),
        phone=doc.get("phone", ""),
        doctor_id=doctor_id,
        patient_id=patient_id,
        claims=claims,
    )


class ClerkJWTAuthentication(BaseAuthentication):
    """DRF Authentication backend that validates Clerk Bearer JWT tokens."""

    keyword = "Bearer"
    bypass_profile_cache = False

    def authenticate(self, request):
        auth_header = request.headers.get("Authorization")
        if not auth_header:
            return None

        parts = auth_header.split(" ", 1)
        if len(parts) != 2 or parts[0] != self.keyword:
            raise AuthenticationFailed(
                "Invalid Authorization header format. Expected 'Bearer <token>'.",
                code="TOKEN_MISSING",
            )

        token = parts[1].strip()
        if not token:
            raise AuthenticationFailed("Empty Bearer token.", code="TOKEN_MISSING")

        claims = verify_clerk_token(token)
        user = resolve_or_provision_user(claims, bypass_cache=self.bypass_profile_cache)
        return (user, token)

    def authenticate_header(self, request) -> str:
        return self.keyword


class AuthoritativeClerkJWTAuthentication(ClerkJWTAuthentication):
    """Uncached Clerk authentication for login/sync/me/permissions truth checks."""

    bypass_profile_cache = True


try:
    from drf_spectacular.extensions import OpenApiAuthenticationExtension

    class ClerkJWTAuthenticationScheme(OpenApiAuthenticationExtension):
        target_class = "core.authentication.ClerkJWTAuthentication"
        name = "BearerAuth"

        def get_security_definition(self, auto_schema):
            return {
                "type": "http",
                "scheme": "bearer",
                "bearerFormat": "JWT",
            }
except ImportError:
    pass
