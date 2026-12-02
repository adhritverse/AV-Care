# Testing Strategy & Verification

## Backend Test Suite (`backend/tests/`)

Run with:
```bash
cd backend
python -m pytest -v
```

Covered critical scenarios:
- `test_auth_and_rbac.py`: Rejection of missing/expired/invalid Clerk JWTs (`401`), forced default `PATIENT` role on sync regardless of spoofed claims, Admin restriction against creating Super Admin or self-elevating, Svix Clerk webhook signature validation and duplicate replay idempotency.
- `test_appointments_and_concurrency.py`: Multi-threaded concurrent booking collision prevention (`201` vs `409`), approval, cancellation slot release, failed reschedule preserving original reservation, successful reschedule releasing old slot.
- `test_medical_privacy_and_media.py`: Patient-to-patient IDOR block (`403`), unrelated doctor block (`403`), assigned doctor creation/read, Admin clinical redaction policy, private media restriction, and Celery notification task idempotency.
- `test_dashboards_and_reports.py`: Role-scoped dashboard endpoints, reports authorization, `/health`, and `/contact`.

## Frontend Checks (`frontend/`)

```bash
cd frontend
npx tsc --noEmit
npm run lint
node --test tests/frontend.test.mjs
npm run build
```
