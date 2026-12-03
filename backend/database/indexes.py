"""MongoDB index definitions and idempotent index synchronization (SRS 11.2)."""
from pymongo import ASCENDING, DESCENDING, IndexModel
from pymongo.database import Database


COLLECTION_INDEXES: dict[str, list[IndexModel]] = {
    "users": [
        IndexModel([("clerk_user_id", ASCENDING)], unique=True, name="uniq_users_clerk_user_id"),
        IndexModel([("email", ASCENDING)], name="idx_users_email"),
        IndexModel([("role", ASCENDING), ("status", ASCENDING)], name="idx_users_role_status"),
        IndexModel([("created_at", DESCENDING)], name="idx_users_created_at"),
    ],
    "patients": [
        IndexModel([("user_id", ASCENDING)], unique=True, name="uniq_patients_user_id"),
        IndexModel([("created_at", DESCENDING)], name="idx_patients_created_at"),
    ],
    "doctors": [
        IndexModel([("doctor_code", ASCENDING)], unique=True, name="uniq_doctors_code"),
        IndexModel([("slug", ASCENDING)], unique=True, name="uniq_doctors_slug"),
        IndexModel([("department_id", ASCENDING), ("status", ASCENDING)], name="idx_doctors_dept_status"),
        IndexModel([("status", ASCENDING), ("name", ASCENDING)], name="idx_doctors_status_name"),
        IndexModel([("user_id", ASCENDING)], sparse=True, name="idx_doctors_user_id"),
    ],
    "departments": [
        IndexModel([("slug", ASCENDING)], unique=True, name="uniq_departments_slug"),
        IndexModel([("status", ASCENDING)], name="idx_departments_status"),
    ],
    "appointments": [
        IndexModel([("appointment_reference", ASCENDING)], unique=True, name="uniq_appointments_reference"),
        IndexModel([("idempotency_key", ASCENDING)], unique=True, sparse=True, name="uniq_appointments_idempotency_key"),
        IndexModel([("patient_id", ASCENDING), ("date", DESCENDING)], name="idx_appointments_patient_date"),
        IndexModel([("doctor_id", ASCENDING), ("date", ASCENDING), ("start_time", ASCENDING)], name="idx_appointments_doctor_slot"),
        IndexModel([("department_id", ASCENDING), ("status", ASCENDING)], name="idx_appointments_dept_status"),
        IndexModel([("status", ASCENDING), ("date", ASCENDING)], name="idx_appointments_status_date"),
        IndexModel([("date", DESCENDING)], name="idx_appointments_date_desc"),
        IndexModel([("created_at", DESCENDING)], name="idx_appointments_created_at"),
    ],
    "slot_reservations": [
        # Atomic uniqueness guard: prevents any two active bookings from claiming the same doctor/date/start_time
        IndexModel([("slot_key", ASCENDING)], unique=True, name="uniq_active_slot_key"),
        IndexModel([("appointment_id", ASCENDING)], name="idx_slot_reservations_appt"),
        IndexModel([("expires_at", ASCENDING)], name="idx_slot_reservations_expires"),
    ],
    "doctor_schedules": [
        IndexModel([("doctor_id", ASCENDING), ("status", ASCENDING)], name="idx_schedules_doctor_status"),
    ],
    "medical_records": [
        IndexModel([("patient_id", ASCENDING), ("created_at", DESCENDING)], name="idx_records_patient_created"),
        IndexModel([("doctor_id", ASCENDING), ("created_at", DESCENDING)], name="idx_records_doctor_created"),
        IndexModel([("appointment_id", ASCENDING)], name="idx_records_appointment"),
    ],
    "notifications": [
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_notifications_user_created"),
        IndexModel([("user_id", ASCENDING), ("read", ASCENDING)], name="idx_notifications_user_read"),
    ],
    "audit_logs": [
        IndexModel([("actor_user_id", ASCENDING), ("timestamp", DESCENDING)], name="idx_audit_actor_time"),
        IndexModel([("resource_type", ASCENDING), ("resource_id", ASCENDING)], name="idx_audit_resource"),
        IndexModel([("timestamp", DESCENDING)], name="idx_audit_time"),
    ],
    "system_settings": [
        IndexModel([("setting_key", ASCENDING)], unique=True, name="uniq_settings_key"),
    ],
    "media_assets": [
        IndexModel([("public_id", ASCENDING)], unique=True, name="uniq_media_public_id"),
        IndexModel([("owner_user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_media_owner"),
    ],
    "webhook_events": [
        IndexModel([("event_id", ASCENDING)], unique=True, name="uniq_webhook_event_id"),
    ],
    "admin_invitations": [
        IndexModel([("email", ASCENDING), ("status", ASCENDING)], name="idx_admin_invites_email_status"),
        IndexModel([("clerk_invitation_id", ASCENDING)], unique=True, sparse=True, name="uniq_admin_invite_clerk_id"),
        IndexModel([("invited_at", DESCENDING)], name="idx_admin_invites_time"),
    ],
    "contact_inquiries": [
        IndexModel([("created_at", DESCENDING)], name="idx_contact_created"),
    ],
}


def ensure_indexes(db: Database) -> dict[str, list[str]]:
    """Create all defined indexes idempotently across collections."""
    created: dict[str, list[str]] = {}
    for collection_name, indexes in COLLECTION_INDEXES.items():
        if indexes:
            created[collection_name] = db[collection_name].create_indexes(indexes)
    return created
