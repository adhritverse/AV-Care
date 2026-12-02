# Appointment Workflow & Concurrency Design

## Status Lifecycle

`PENDING` &rarr; `APPROVED` &rarr; `COMPLETED` / `NO_SHOW`
`PENDING` / `APPROVED` &rarr; `REJECTED` / `CANCELLED` / `RESCHEDULE_REQUESTED` / `RESCHEDULED`

## Atomic Slot Conflict Prevention

1. The `slot_reservations` collection maintains a **unique index** on `slot_key = "{doctor_id}:{date}:{start_time}"`.
2. When booking (`POST /api/v1/appointments`):
   - Schedule working days, hours, and breaks are validated on the server.
   - An insert into `slot_reservations` atomically claims the slot. Concurrent requests racing for the same slot collide on the unique index; the loser immediately receives `409 CONFLICT (SLOT_ALREADY_RESERVED)`.
   - The appointment is created with `PENDING` status and a unique `AVC-YYYYMMDD-XXXXXX` reference. If appointment persistence fails, the slot reservation is rolled back.
3. **Cancellation & Rejection**: Deleting the matching `slot_reservations` record happens only after the appointment transitions to `CANCELLED` or `REJECTED`, immediately freeing the slot.
4. **Safe Rescheduling**:
   - The backend **first** attempts to acquire the NEW slot in `slot_reservations`.
   - If the new slot is already occupied, a `409` error is returned and the original appointment + reservation remain completely untouched.
   - Only after the new slot is locked and the appointment document is updated is the OLD `slot_reservations` document released.
