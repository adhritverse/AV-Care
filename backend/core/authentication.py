"""Clerk JWT verification and DRF Authentication class."""
import logging
from dataclasses import dataclass, field
from datetime import timezone
from typing import Any, Optional

import jwt
from jwt import PyJWKClient
from django.conf import settings
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from database.connection import get_collection
from core.validators import utc_now

logger = logging.getLogger("av_care")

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
    if jwks_url not in _jwks_client_cache:
        _jwks_client_cache[jwks_url] = PyJWKClient(
            jwks_url,
            cache_jwk_set=True,
            lifespan=3600,
            timeout=5,
        )
    return _jwks_client_cache[jwks_url]


def verify_clerk_token(token: str) -> dict[str, Any]:
    """
    Verify a Clerk session JWT using JWKS (RS256).
    Never trusts unverified tokens or unsigned algorithms.
    """
    if not token or not isinstance(token, str) or len(token) > 8192:
        raise AuthenticationFailed("Invalid authorization token.")

    jwks_url = getattr(settings, "CLERK_JWKS_URL", "")
    issuer = getattr(settings, "CLERK_ISSUER", "")

    if not jwks_url:
        raise AuthenticationFailed("Clerk JWKS verification is not configured.")

    try:
        jwks_client = _get_jwks_client(jwks_url)
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        decode_kwargs: dict[str, Any] = {
            "algorithms": ["RS256"],
            "options": {"verify_exp": True, "verify_nbf": True, "verify_iat": True},
        }
        if issuer:
            decode_kwargs["issuer"] = issuer
        claims = jwt.decode(token, signing_key.key, **decode_kwargs)
        if not claims.get("sub"):
            raise AuthenticationFailed("Token missing subject claim.")
        return claims
    except jwt.ExpiredSignatureError as exc:
        raise AuthenticationFailed("Session token has expired.") from exc
    except jwt.InvalidTokenError as exc:
        raise AuthenticationFailed("Invalid session token.") from exc
    except AuthenticationFailed:
        raise
    except Exception as exc:
        logger.warning("Clerk token verification error: %s", type(exc).__name__)
        raise AuthenticationFailed("Unable to verify session token.") from exc


def _normalize_utc(dt):
    if dt is None:
        return None
    if getattr(dt, "tzinfo", None) is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def resolve_or_provision_user(claims: dict[str, Any]) -> ClerkUser:
    """
    Resolve an application user from MongoDB by clerk_user_id.
    If an invited ADMIN accepts a valid pending invitation, link their new Clerk ID and activate.
    New self-registered public users ALWAYS default to PATIENT; frontend role claims are ignored.
    """
    clerk_user_id = str(claims["sub"])
    users_col = get_collection("users")
    _USER_AUTH_PROJECTION = {
        "clerk_user_id": 1,
        "email": 1,
        "name": 1,
        "role": 1,
        "status": 1,
        "phone": 1,
    }
    doc = users_col.find_one({"clerk_user_id": clerk_user_id}, _USER_AUTH_PROJECTION)

    if not doc:
        email = str(claims.get("email") or claims.get("email_address") or "").strip().lower()
        name = str(claims.get("name") or claims.get("full_name") or "").strip()
        phone = str(claims.get("phone_number") or "").strip()

        # Enrich from Clerk Backend API when email/verification is missing or an invite check applies
        from integrations.clerk import fetch_clerk_user

        clerk_data = fetch_clerk_user(clerk_user_id)
        if clerk_data:
            emails = clerk_data.get("email_addresses") or []
            if emails:
                email = str(emails[0].get("email_address") or email).strip().lower()
            full_name = " ".join(
                part for part in [clerk_data.get("first_name"), clerk_data.get("last_name")] if part
            ).strip()
            if full_name:
                name = full_name

        now = utc_now()
        pending_invite_user = users_col.find_one({"email": email, "status": {"$in": ["INVITED", "PENDING"]}}) if email else None
        if pending_invite_user:
            expires_at = _normalize_utc(pending_invite_user.get("expires_at"))
            if expires_at and expires_at <= now:
                users_col.update_one(
                    {"_id": pending_invite_user["_id"]},
                    {"$set": {"status": "INACTIVE", "invitation_status": "EXPIRED", "updated_at": now}},
                )
                get_collection("admin_invitations").update_many(
                    {"email": email, "status": "PENDING"},
                    {"$set": {"status": "EXPIRED", "updated_at": now}},
                )
                raise AuthenticationFailed("Administrator invitation has expired. Ask a Super Admin to resend it.")

            # Verify Clerk email verification status when Clerk data is available
            if clerk_data:
                emails = clerk_data.get("email_addresses") or []
                ver_status = ((emails[0].get("verification") or {}).get("status") if emails else "") or ""
                if ver_status and ver_status != "verified":
                    raise AuthenticationFailed("Email verification is required to accept an administrator invitation.")

            users_col.update_one(
                {"_id": pending_invite_user["_id"]},
                {
                    "$set": {
                        "clerk_user_id": clerk_user_id,
                        "name": name or pending_invite_user.get("name", ""),
                        "phone": phone or pending_invite_user.get("phone", ""),
                        "status": "ACTIVE",
                        "invitation_status": "ACCEPTED",
                        "accepted_at": now,
                        "updated_at": now,
                    }
                },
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
            doc = users_col.find_one({"_id": pending_invite_user["_id"]})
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
            res = users_col.insert_one(new_user)
            doc = users_col.find_one({"_id": res.inserted_id}) or {**new_user, "_id": res.inserted_id}
            # Auto-create baseline patient profile for newly synced PATIENT
            patients_col = get_collection("patients")
            if not patients_col.find_one({"user_id": str(doc["_id"])}):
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

    if doc.get("status") != "ACTIVE":
        raise AuthenticationFailed("User account is suspended or inactive.")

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

    def authenticate(self, request):
        auth_header = request.headers.get("Authorization")
        if not auth_header:
            return None

        parts = auth_header.split(" ", 1)
        if len(parts) != 2 or parts[0] != self.keyword:
            raise AuthenticationFailed("Invalid Authorization header format. Expected 'Bearer <token>'.")

        token = parts[1].strip()
        if not token:
            raise AuthenticationFailed("Empty Bearer token.")

        claims = verify_clerk_token(token)
        user = resolve_or_provision_user(claims)
        return (user, token)

    def authenticate_header(self, request) -> str:
        return self.keyword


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
