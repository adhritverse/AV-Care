"""MongoDB JSON schema validation rules for core collections (SRS 11.1)."""
from typing import Any
from pymongo.database import Database


COLLECTION_VALIDATORS: dict[str, dict[str, Any]] = {
    "users": {
        "$jsonSchema": {
            "bsonType": "object",
            "required": ["clerk_user_id", "name", "email", "role", "status"],
            "properties": {
                "clerk_user_id": {"bsonType": "string"},
                "name": {"bsonType": "string"},
                "email": {"bsonType": "string"},
                "role": {"enum": ["SUPER_ADMIN", "ADMIN", "DOCTOR", "PATIENT"]},
                "status": {"enum": ["ACTIVE", "INVITED", "PENDING", "SUSPENDED", "INACTIVE"]},
            },
        }
    },
    "departments": {
        "$jsonSchema": {
            "bsonType": "object",
            "required": ["name", "slug", "status"],
            "properties": {
                "name": {"bsonType": "string"},
                "slug": {"bsonType": "string"},
                "status": {"enum": ["ACTIVE", "ARCHIVED"]},
            },
        }
    },
    "doctors": {
        "$jsonSchema": {
            "bsonType": "object",
            "required": ["doctor_code", "name", "specialization", "department_id", "status"],
            "properties": {
                "doctor_code": {"bsonType": "string"},
                "name": {"bsonType": "string"},
                "specialization": {"bsonType": "string"},
                "department_id": {"bsonType": "string"},
                "status": {"enum": ["ACTIVE", "INACTIVE", "ARCHIVED"]},
            },
        }
    },
    "appointments": {
        "$jsonSchema": {
            "bsonType": "object",
            "required": ["appointment_reference", "patient_id", "doctor_id", "department_id", "date", "start_time", "status"],
            "properties": {
                "appointment_reference": {"bsonType": "string"},
                "status": {
                    "enum": [
                        "PENDING",
                        "APPROVED",
                        "REJECTED",
                        "RESCHEDULE_REQUESTED",
                        "RESCHEDULED",
                        "CANCELLED",
                        "COMPLETED",
                        "NO_SHOW",
                    ]
                },
            },
        }
    },
    "medical_records": {
        "$jsonSchema": {
            "bsonType": "object",
            "required": ["patient_id", "doctor_id", "diagnosis"],
            "properties": {
                "patient_id": {"bsonType": "string"},
                "doctor_id": {"bsonType": "string"},
                "diagnosis": {"bsonType": "string"},
            },
        }
    },
}


def apply_schema_validators(db: Database) -> dict[str, str]:
    """Apply collection schema validators on real MongoDB servers."""
    results: dict[str, str] = {}
    existing = set(db.list_collection_names())
    for coll_name, validator in COLLECTION_VALIDATORS.items():
        if coll_name not in existing:
            db.create_collection(coll_name)
        try:
            db.command({"collMod": coll_name, "validator": validator, "validationLevel": "moderate"})
            results[coll_name] = "applied"
        except Exception as exc:
            results[coll_name] = f"skipped ({type(exc).__name__})"
    return results
