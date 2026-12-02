# AV Care Architecture

AV Care by VyorAI is implemented as a **modular monolith** separating a Next.js 15 App Router frontend from a Django REST Framework backend backed by MongoDB Atlas (via PyMongo), Clerk authentication, Cloudinary media management, and Celery + Redis background workers.

## System Topology

```
Browser (Next.js 15 App Router + TanStack Query + Clerk SDK)
   │
   │ HTTPS / REST JSON (/api/v1/*) + Clerk Bearer JWT
   ▼
Django REST Framework (backend/config + backend/apps/*)
   ├── Clerk JWT Verification (JWKS RS256) & Svix Webhook Sync
   ├── RBAC & Object-Level Authorization (core/permissions.py)
   ├── PyMongo Repository Layer (database/base_repository.py)
   │       └── MongoDB Atlas (users, patients, doctors, departments,
   │                          appointments, slot_reservations, doctor_schedules,
   │                          medical_records, notifications, audit_logs,
   │                          system_settings, media_assets, webhook_events)
   ├── Cloudinary Signed Upload & Authenticated Private Delivery
   └── Celery + Redis (async email, in-app notifications, reminders, hold cleanup)
```

## Module Boundaries

| Django App | Responsibility |
|---|---|
| `apps.accounts` | Clerk webhook sync, `/auth/sync`, `/auth/me`, `/users` governance, Admin provisioning |
| `apps.departments` | Hospital clinical divisions CRUD & doctor lookups |
| `apps.doctors` | Doctor directory, profiles, admin provisioning, availability queries |
| `apps.patients` | Patient profile management and care-relationship authorization |
| `apps.schedules` | Working days/hours, breaks, slot calculation, non-breaking schedule validation |
| `apps.appointments` | Atomic slot reservation, booking, approval, rejection, safe rescheduling, cancellation, completion |
| `apps.medical_records` | Care-relationship-restricted clinical diagnoses, notes, prescriptions |
| `apps.notifications` | In-app notifications and idempotent Celery email dispatch |
| `apps.dashboard` | Role-scoped dashboards (`super-admin`, `admin`, `doctor`, `patient`) & operational reports |
| `apps.media` | Cloudinary signed upload signatures, confirmation, private delivery |
| `apps.audit_logs` | Immutable security and clinical audit trail |
| `apps.system_settings` | Platform configuration, health check (`/health`), public contact form (`/contact`) |
