"""Shared pytest fixtures for AV Care backend test suite."""
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
os.environ["USE_MONGOMOCK"] = "True"
os.environ["CELERY_TASK_ALWAYS_EAGER"] = "True"

import django

django.setup()

from django.conf import settings
from rest_framework.test import APIClient
from core.validators import utc_now
from database.connection import get_collection, reset_client_for_tests
from scripts.seed_demo_data import seed_all

# Generate an ephemeral RSA keypair for real RS256 Clerk JWT verification tests
_PRIVATE_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
_PUBLIC_KEY = _PRIVATE_KEY.public_key()
_PRIVATE_PEM = _PRIVATE_KEY.private_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PrivateFormat.PKCS8,
    encryption_algorithm=serialization.NoEncryption(),
)


class _FakeSigningKey:
    def __init__(self, key):
        self.key = key


class _FakeJWKClient:
    def get_signing_key_from_jwt(self, token):
        return _FakeSigningKey(_PUBLIC_KEY)


def make_clerk_jwt(
    clerk_user_id: str,
    email: str = "user@example.com",
    name: str = "Test User",
    expired: bool = False,
    extra_claims: dict | None = None,
) -> str:
    now = datetime.now(timezone.utc)
    exp = now - timedelta(minutes=5) if expired else now + timedelta(minutes=30)
    payload = {
        "sub": clerk_user_id,
        "email": email,
        "name": name,
        "iat": int(now.timestamp()),
        "nbf": int(now.timestamp()) - 10,
        "exp": int(exp.timestamp()),
        **(extra_claims or {}),
    }
    return jwt.encode(payload, _PRIVATE_PEM, algorithm="RS256", headers={"kid": "test-kid"})


@pytest.fixture(autouse=True)
def isolated_db(monkeypatch):
    """Reset in-memory MongoDB and mock JWKS client for every test."""
    reset_client_for_tests()
    monkeypatch.setattr(settings, "CLERK_JWKS_URL", "https://clerk.test/.well-known/jwks.json")
    monkeypatch.setattr(settings, "CLERK_ISSUER", "")
    with patch("core.authentication._get_jwks_client", return_value=_FakeJWKClient()):
        seed_all()
        yield
    reset_client_for_tests()


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def auth_factory():
    """Create users in MongoDB with specified roles and return Bearer header helpers."""

    def _create_user(
        clerk_id: str,
        role: str,
        name: str,
        email: str,
        link_doctor_slug: str = "",
    ) -> dict:
        now = utc_now()
        users_col = get_collection("users")
        res = users_col.insert_one(
            {
                "clerk_user_id": clerk_id,
                "name": name,
                "email": email,
                "phone": "+91 9000000000",
                "role": role,
                "status": "ACTIVE",
                "created_at": now,
                "updated_at": now,
            }
        )
        user_id = str(res.inserted_id)
        patient_id = None
        doctor_id = None

        if role == "PATIENT":
            pat_res = get_collection("patients").insert_one(
                {
                    "user_id": user_id,
                    "date_of_birth": "1995-05-10",
                    "gender": "OTHER",
                    "blood_group": "O+",
                    "address": "Test Address",
                    "emergency_contact": "+91 9111111111",
                    "profile_image": "",
                    "created_at": now,
                    "updated_at": now,
                }
            )
            patient_id = str(pat_res.inserted_id)
        elif role == "DOCTOR":
            doctors_col = get_collection("doctors")
            if link_doctor_slug:
                doc = doctors_col.find_one({"slug": link_doctor_slug})
                if doc:
                    doctors_col.update_one({"_id": doc["_id"]}, {"$set": {"user_id": user_id}})
                    doctor_id = str(doc["_id"])
            if not doctor_id:
                dept = get_collection("departments").find_one({"status": "ACTIVE"})
                doc_res = doctors_col.insert_one(
                    {
                        "user_id": user_id,
                        "doctor_code": f"DOC-{clerk_id[-4:].upper()}",
                        "slug": f"dr-{clerk_id}",
                        "name": name,
                        "qualification": "MD",
                        "specialization": "General Medicine",
                        "department_id": str(dept["_id"]) if dept else "",
                        "department_name": dept["name"] if dept else "",
                        "experience": "8 Years",
                        "biography": "Test specialist",
                        "image": "",
                        "status": "ACTIVE",
                        "created_at": now,
                        "updated_at": now,
                    }
                )
                doctor_id = str(doc_res.inserted_id)
                get_collection("doctor_schedules").insert_one(
                    {
                        "doctor_id": doctor_id,
                        "working_days": ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
                        "start_time": "09:00",
                        "end_time": "17:00",
                        "breaks": [],
                        "slot_duration": 30,
                        "status": "ACTIVE",
                        "created_at": now,
                        "updated_at": now,
                    }
                )

        token = make_clerk_jwt(clerk_id, email=email, name=name)
        return {
            "user_id": user_id,
            "clerk_id": clerk_id,
            "patient_id": patient_id,
            "doctor_id": doctor_id,
            "token": token,
            "headers": {"HTTP_AUTHORIZATION": f"Bearer {token}"},
        }

    return _create_user


@pytest.fixture
def next_monday_str() -> str:
    """Return a future weekday YYYY-MM-DD guaranteed to be active in seeded doctor schedules."""
    today = datetime.now(timezone.utc).date()
    days_ahead = (7 - today.weekday()) % 7 or 7
    return (today + timedelta(days=days_ahead)).strftime("%Y-%m-%d")
