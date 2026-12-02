# MongoDB Database Schema & Indexes

AV Care uses **PyMongo** directly (`backend/database/`) rather than Django ORM migrations. Collections, JSON Schema validation rules (`database/schemas.py`), and idempotent indexes (`database/indexes.py`) are version-controlled and applied via `python scripts/init_db.py`.

## Collections

1. **`users`**: `_id`, `clerk_user_id` (unique), `name`, `email`, `phone`, `role` (`SUPER_ADMIN` | `ADMIN` | `DOCTOR` | `PATIENT`), `status` (`ACTIVE` | `SUSPENDED` | `INACTIVE`), `created_at`, `updated_at`.
2. **`patients`**: `_id`, `user_id` (unique), `date_of_birth`, `gender`, `blood_group`, `address`, `emergency_contact`, `profile_image`, `created_at`, `updated_at`.
3. **`doctors`**: `_id`, `user_id`, `doctor_code` (unique), `slug` (unique), `name`, `qualification`, `specialization`, `department_id`, `department_name`, `experience`, `biography`, `image`, `is_demo`, `status`, `created_at`, `updated_at`.
4. **`departments`**: `_id`, `name`, `slug` (unique), `description`, `long_description`, `image`, `highlights`, `equipment`, `status`, `created_at`, `updated_at`.
5. **`appointments`**: `_id`, `appointment_reference` (unique `AVC-YYYYMMDD-XXXXXX`), `patient_id`, `patient_user_id`, `doctor_id`, `doctor_user_id`, `department_id`, `date`, `start_time`, `end_time`, `reason`, `notes`, `consultation_notes`, `status`, `history[]`, `created_at`, `updated_at`.
6. **`slot_reservations`**: `_id`, `slot_key` (`{doctor_id}:{date}:{start_time}`, **unique index**), `doctor_id`, `date`, `start_time`, `end_time`, `appointment_id`, `expires_at`, `created_at`.
7. **`doctor_schedules`**: `_id`, `doctor_id`, `working_days[]`, `start_time`, `end_time`, `breaks[]`, `slot_duration`, `effective_from`, `effective_to`, `status`, `created_at`, `updated_at`.
8. **`medical_records`**: `_id`, `patient_id`, `doctor_id`, `appointment_id`, `diagnosis`, `notes`, `prescription`, `vitals`, `attachments[]`, `created_at`, `updated_at`.
9. **`notifications`**: `_id`, `user_id`, `title`, `message`, `type`, `read`, `related_resource_id`, `idempotency_key`, `created_at`.
10. **`audit_logs`**: `_id`, `actor_user_id`, `actor_role`, `action`, `resource_type`, `resource_id`, `timestamp`, `request_id`, `safe_metadata`.
11. **`system_settings`**: `_id`, `setting_key` (unique), `setting_value`, `category`, `updated_by`, `updated_at`.
12. **`media_assets`**: `_id`, `owner_user_id`, `public_id` (unique), `purpose`, `is_private`, `resource_type`, `delivery_type`, `secure_url`, `status`, `created_at`.
13. **`webhook_events`**: `_id`, `event_id` (unique), `event_type`, `processed_at`.
14. **`contact_inquiries`**: `_id`, `name`, `email`, `phone`, `subject`, `message`, `status`, `created_at`.
