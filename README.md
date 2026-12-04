# AV Care — Healthcare Management Platform 

AV Care is a full-stack healthcare operations and patient care platform combining a public clinical portal with four role-isolated dashboards (`SUPER_ADMIN`, `ADMIN`, `DOCTOR`, and `PATIENT`).

> **Scope Notice**: Online payments, checkout flows, and billing gateways are excluded by design (SRS Section 1.3).

---

## Table of Contents

1. [Project Overview](#a-project-overview)
2. [User Roles and Permissions](#b-user-roles-and-permissions)
3. [Main Features](#c-main-features)
4. [Technology Stack](#d-technology-stack)
5. [System Requirements and Prerequisites](#e-system-requirements-and-prerequisites)
6. [Windows Localhost Setup Guide](#windows-localhost-setup-guide)
7. [Environment Variable Reference](#environment-variable-reference)

---

## A. Project Overview

AV Care separates presentation and clinical coordination across two independently run applications:

- **Frontend (`frontend/`)**: Next.js 15 App Router web application written in TypeScript, styled with Tailwind CSS 4, using Clerk for authentication UI and TanStack Query for client caching and server-state synchronization.
- **Backend (`backend/`)**: Django 5.2 + Django REST Framework modular monolith using PyMongo to persist clinical, scheduling, notification, and audit data in **MongoDB Atlas** (Django ORM SQL databases are unused; `DATABASES = {}`).
- **Authentication & Identity**: **Clerk** handles user credentials, passwords, email invitations (`?__clerk_ticket=`), and session JWTs. The Django backend verifies every API request using RS256 JWKS tokens (`ClerkJWTAuthentication`) and synchronizes account roles and profiles in MongoDB.
- **Database Integrity**: PyMongo manages connection pooling, schema definitions, and uniqueness guarantees (such as atomic appointment slot locks via `slot_reservations.slot_key`) verified by `python manage.py ensure_indexes`.
- **Authorization Model**: Role-based access control (RBAC) is strictly enforced on the Django backend via DRF permission classes (`IsSuperAdmin`, `IsAdminOrSuperAdmin`, `IsDoctor`, `IsPatient`, `IsAuthenticatedUser`) and object-level ownership/assignment checks—never solely through frontend route visibility.

### Repository Layout

```text
AV-Care/
├── frontend/                  # Next.js 15 App Router frontend
│   ├── public/                # Static clinical images & SVG assets
│   ├── screenshots/           # UI baseline captures
│   ├── scripts/
│   │   └── prepare-next.mjs   # Preflight check preventing stale .next / Clerk vendor-chunk & port locks
│   ├── src/
│   │   ├── app/               # Public pages, Clerk auth routes, and 4 role portal routes
│   │   ├── components/        # Providers (Clerk + TanStack + AuthSession), layouts, UI primitives
│   │   ├── constants/         # Role paths, hospital copy, and clinical directory defaults
│   │   ├── features/          # 7-step booking flow & management consoles
│   │   ├── hooks/             # Reusable React Query & debounce hooks
│   │   ├── lib/               # Auth config checks, role mapping, Zod validators
│   │   ├── services/          # Typed REST API client (`apiClient.ts` & `healthcareApi.ts`)
│   │   └── types/             # TypeScript API models
│   ├── tests/                 # Node test runner suites
│   ├── .env.example
│   ├── bun.lock
│   ├── package-lock.json
│   └── package.json
├── backend/                   # Django REST Framework API (`/api/v1/`)
│   ├── config/                # Settings, URL routing (`config/urls.py`), Celery, WSGI/ASGI
│   ├── core/                  # Clerk RS256 auth, RBAC permissions, throttling, structured JSON logging
│   ├── database/              # PyMongo connection pool, critical index guards, schema validators
│   ├── integrations/          # Clerk Backend API / Svix webhook, Cloudinary, Resend / SMTP adapters
│   ├── apps/                  # 12 domain modules (`accounts`, `patients`, `doctors`, `departments`,
│   │                          # `appointments`, `schedules`, `medical_records`, `notifications`,
│   │                          # `dashboard`, `media`, `audit_logs`, `system_settings`)
│   ├── scripts/               # `init_db.py`, `seed_demo_data.py`, `run_local_demo.py`
│   ├── docs/                  # Architecture, OpenAPI schema, RBAC matrix, database schema docs
│   ├── tests/                 # Pytest suite (isolated via mongomock + mocked external APIs)
│   ├── .env.example
│   ├── pytest.ini
│   ├── requirements.txt
│   └── manage.py
├── .gitignore
└── README.md
```

---

## B. User Roles and Permissions

All authenticated users sign in through a single unified portal (`/sign-in`). After Clerk authenticates the session, the frontend routes to `/dashboard`, queries `POST /api/v1/auth/sync` with the Bearer JWT, receives the authoritative role from MongoDB, and redirects the user:

| Role | Dashboard Route | How Provisioned | Access Scope |
|---|---|---|---|
| `SUPER_ADMIN` | `/superadmin/dashboard` | CLI command (`python manage.py bootstrap_super_admin`) | Platform governance, Admin invitations/revocations, user role/status changes, audit logs, system settings, and full clinic oversight |
| `ADMIN` | `/admin/dashboard` | Invited by `SUPER_ADMIN` via Clerk invitation (`INVITED` -> `ACTIVE`) | Department management, Doctor creation & onboarding invitations, appointment approvals/rejections, schedules, patients, reports |
| `DOCTOR` | `/doctor/dashboard` | Created & invited by `ADMIN` / `SUPER_ADMIN` via Clerk invitation | Assigned appointments, Today/Upcoming/Pending/Completed/Cancelled queues, assigned patient charts, clinical notes/medical records, weekly availability |
| `PATIENT` | `/patient/dashboard` | Public `/sign-up` registration or first authenticated `/api/v1/auth/sync` | 7-step appointment booking, own appointments (view/cancel/reschedule), own medical records & profile |

**Important Security Guarantees**:
- Public self-registration (`/sign-up`) and `/api/v1/auth/sync` **always** assign `PATIENT`, ignoring any client-injected role claims.
- Staff accounts (`ADMIN`, `DOCTOR`) never expose passwords to admins or store passwords in MongoDB; invited staff set their own passwords directly in Clerk.
- Every protected API route validates Clerk JWT signatures and backend RBAC permissions before touching data.

---

## C. Main Features

| Feature Area | Implemented Capabilities & Notes |
|---|---|
| **Authentication & Sync** | Unified Clerk `/sign-in` and `/sign-up`, RS256 JWKS verification, `/api/v1/auth/sync`, `/api/v1/auth/me`, `/api/v1/auth/permissions`, and optional Svix-verified Clerk webhook sync (`/api/v1/auth/webhooks/clerk`). |
| **Super Admin Governance** | First-time CLI bootstrap (`bootstrap_super_admin`), `/superadmin/admins`, `/superadmin/users`, `/superadmin/audit-logs`, `/superadmin/settings`, and clinic-wide directory/appointment views. |
| **Admin Invitations** | `SUPER_ADMIN` invites admins by full name & email (`INVITED` / `PENDING` state with 7-day expiry tracking, resend & revoke support). |
| **Doctor Onboarding** | `ADMIN`/`SUPER_ADMIN` creates a doctor profile, links a MongoDB `users` record (`DOCTOR`), creates a default Mon–Fri `09:00–17:00` weekly schedule, and dispatches a passwordless Clerk onboarding invite with resend/revoke controls. |
| **Departments & Directory** | Public read-only directory (`/departments`, `/departments/[slug]`, `/doctors`, `/doctors/[id]`) with private `email`/`phone` stripped from anonymous responses; Admin CRUD operations. |
| **Appointment Engine** | Multi-step booking wizard (`/appointments/book`) requiring department & doctor selection, live available slot calculation, atomic concurrency protection (`slot_reservations.uniq_active_slot_key`), status transitions, safe rescheduling, and audit history. |
| **Patient Charts & Privacy** | Baseline `patients` document created automatically on patient sync; `DOCTOR` access strictly scoped to patients with an assigned appointment; medical record visibility respects role & assignment rules. |
| **Media Uploads** | Signed Cloudinary upload & authenticated delivery URLs (`/api/v1/media/upload-signature`, `/api/v1/media/confirm`). *Requires valid `CLOUDINARY_*` credentials in `backend/.env` for live uploads.* |
| **Notifications** | Persistent MongoDB in-app notifications (`notifications`) for bookings, approvals, cancellations, and reschedules. *Async background queue requires Redis + Celery worker; otherwise tasks execute eagerly in-process. External email delivery requires Resend or SMTP configuration.* |
| **Analytics & OpenAPI Docs** | Role-specific metrics across `/superadmin/dashboard`, `/admin/dashboard`, `/doctor/dashboard`, and `/patient/dashboard`, plus live OpenAPI 3.x docs at `/api/v1/docs/` and `/api/v1/redoc/`. |

---

## D. Technology Stack

Verified directly against `frontend/package.json`, `frontend/bun.lock`, `frontend/package-lock.json`, and `backend/requirements.txt`:

| Layer | Technology | Version |
|---|---|---|
| **Frontend Framework** | Next.js (App Router, Webpack/Preflight checked) | `15.5.22` |
| **UI Library** | React / React DOM | `19.1.0` |
| **Language & Tooling** | TypeScript, ESLint, `eslint-config-next` | `^5`, `^9`, `15.5.22` |
| **Styling** | Tailwind CSS + `@tailwindcss/postcss` | `^4` |
| **Auth Client** | `@clerk/nextjs` | `^7.10.11` (`7.10.11`) |
| **Server State / Forms** | `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`, `zod` | `5.108.4`, `7.92.0`, `7.0.10`, `4.6.7` |
| **Icons & Motion** | `lucide-react`, `framer-motion` | `0.460.0`, `12.42.2` |
| **Backend Framework** | Python, Django, Django REST Framework | `3.13`, `Django 5.2.5`, `DRF 3.16.1` |
| **API Schema & CORS** | `drf-spectacular`, `django-cors-headers`, `whitenoise`, `gunicorn` | `0.30.0`, `4.9.0`, `6.12.0`, `27.0.1` |
| **Database & Driver** | MongoDB Atlas + `pymongo` + `dnspython` | `pymongo 4.20.2`, `dnspython 2.9.2` |
| **Auth & Webhooks (API)** | `PyJWT`, `cryptography`, `svix`, `requests` | `2.15.1`, `50.0.0`, `2.11.2`, `2.34.2` |
| **Background / Email / Media** | `celery`, `redis`, `cloudinary`, `Pillow`, `python-dotenv` | `5.7.0`, `8.2.0`, `1.47.0`, `11.3.0`, `1.2.2` |
| **Testing** | `pytest`, `mongomock`, Node built-in test runner (`node --test`) | `pytest 9.1.1`, `mongomock 4.3.0` |

---

## E. System Requirements and Prerequisites

- **Operating System**: Windows 10 or Windows 11 (verified on Windows 11 with PowerShell).
- **Python**: **Python 3.13** (verified `3.13.5`) with `pip` and `venv`.
- **Node.js**: **Node.js 20 LTS or newer** (verified `v24.6.0`; `@types/node` targets `^20`).
- **Frontend Package Manager**:
  - **Recommended**: **Bun (`1.3.x`+)** — matches `frontend/bun.lock`.
  - **Alternative**: **npm (`10+` / `11.5+`)** — matches `frontend/package-lock.json`; requires `--legacy-peer-deps` on install (`npm ci --legacy-peer-deps`) because `@clerk/nextjs@7.10.11` specifies `react ~19.1.4` in peerDependencies while `frontend/package.json` pins `react@19.1.0`.
- **Git**: Git for Windows.
- **External Cloud Services (Internet Connectivity Required During Local Development)**:
  - **MongoDB Atlas** account (free M0 cluster is sufficient).
  - **Clerk** application (development instance for localhost).
  - *Optional*: **Cloudinary** (medical record attachments), **Redis** (async Celery broker), **Resend** or SMTP server (external email delivery), **ngrok** or **Clerk CLI** (only if forwarding Clerk webhooks to localhost).

---

## Windows Localhost Setup Guide

All commands below use **Windows PowerShell**.

### Step 1: Clone the Repository

```powershell
git clone https://github.com/adhritverse/AV-Care.git
cd AV-Care
```

---

### Step 2: Backend Installation

1. Enter `backend` and create/activate a Python virtual environment:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
```

*(If PowerShell blocks script activation, allow local scripts for the current user once: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`, then run `.\venv\Scripts\Activate.ps1` again.)*

2. Install all backend dependencies from `requirements.txt`:

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

3. Create `backend\.env` from the sanitized template:

```powershell
Copy-Item .env.example .env
```

4. Generate a `DJANGO_SECRET_KEY` and configure the required keys in `backend\.env`:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

Paste the generated value into `DJANGO_SECRET_KEY=...` along with your `MONGODB_URI`, `MONGODB_DATABASE=av_care`, `CLERK_SECRET_KEY`, `CLERK_JWKS_URL`, and `CLERK_ISSUER` (detailed in Steps 3 and 4).

> **Note on Django Migrations**: AV Care uses PyMongo directly (`DATABASES = {}` in `backend/config/settings.py`) rather than Django SQL models. **Do not run `python manage.py migrate`**. Use `python manage.py ensure_indexes` instead.

5. Verify Django configuration, MongoDB Atlas connectivity, and initialize mandatory MongoDB indexes:

```powershell
python manage.py check
python -c "import os, django; os.environ.setdefault('DJANGO_SETTINGS_MODULE','config.settings'); django.setup(); from database.connection import check_database_health; print(check_database_health())"
python manage.py ensure_indexes
```

**Why `python manage.py ensure_indexes` is mandatory**:
- It idempotently creates all collection indexes in `backend/database/indexes.py`—including critical unique indexes (`uniq_users_clerk_user_id`, `uniq_patients_user_id`, `uniq_doctors_code`, `uniq_appointments_reference`, `uniq_active_slot_key`, `uniq_webhook_event_id`) and query sort indexes—and aborts startup verification if any critical index is missing.
- Run it after initial clone/setup, whenever switching to a new MongoDB Atlas database, or after pulling index changes.

*(Optional)* To initialize JSON Schema collection validators as well: `python scripts/init_db.py`.

---

### Step 3: MongoDB Atlas Configuration

1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com/), create a Project, and deploy a cluster (e.g., an M0 Free cluster).
2. Under **Security → Database Access**, add a database user with password authentication and **least-privilege permissions**: grant **Read and write to any database** or scope the built-in/custom role to **`readWrite` on database `av_care`** (avoid granting broad Organization/Cluster Admin privileges to runtime application credentials).
3. Under **Security → Network Access**, add your current development machine's IP address (or temporary dev IP rule) so `localhost` can reach Atlas on port `27017`.
4. Under **Database → Connect → Drivers (Python)**, copy your `mongodb+srv://...` connection string, replace `<db_password>` with your database user's password (URL-encode special characters if needed), and set it in `backend\.env`:

```dotenv
MONGODB_URI=mongodb+srv://<db_user>:<db_password>@<cluster-host>/?retryWrites=true&w=majority
MONGODB_DATABASE=av_care
USE_MONGOMOCK=False
```

5. Confirm connectivity from `backend\` with your virtual environment activated:

```powershell
python -c "import os, django; os.environ.setdefault('DJANGO_SETTINGS_MODULE','config.settings'); django.setup(); from database.connection import check_database_health; print(check_database_health())"
```

Expected output: `(True, 'ok')`. Then run `python manage.py ensure_indexes`.

---

### Step 4: Clerk Configuration

1. Create an application in the [Clerk Dashboard](https://dashboard.clerk.com/) (enable **Email** authentication and **Username/Password** sign-up as desired for patients and invited staff).
2. In **Configure → API Keys**, collect:
   - **Publishable Key** (`pk_test_...`)
   - **Secret Key** (`sk_test_...`)
   - Your Clerk Frontend API domain (for example `https://your-app.clerk.accounts.dev`), from which you get:
     - `CLERK_ISSUER=https://<your-clerk-frontend-api>`
     - `CLERK_JWKS_URL=https://<your-clerk-frontend-api>/.well-known/jwks.json`
3. In Clerk **Paths / URLs**, verify your app uses:
   - Home / Application URL: `http://localhost:3000`
   - Sign-in path: `/sign-in`
   - Sign-up path: `/sign-up`
   - Fallback redirect after sign-in/sign-up is handled in `AppProviders.tsx` (`/dashboard`).
4. Populate **both**:
   - `frontend\.env.local`:
     - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...`
     - `CLERK_SECRET_KEY=sk_test_...`
     - `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`
     - `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
     - `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1`
   - `backend\.env`:
     - `CLERK_SECRET_KEY=sk_test_...`
     - `CLERK_JWKS_URL=https://<your-clerk-frontend-api>/.well-known/jwks.json`
     - `CLERK_ISSUER=https://<your-clerk-frontend-api>`
     - `FRONTEND_URL=http://localhost:3000`

#### Localhost Without ngrok vs. Optional Local Webhook Forwarding

**Everything that works on `http://localhost:3000` WITHOUT ngrok or webhook forwarding:**
- Normal Clerk sign-in (`/sign-in`) and patient self-registration (`/sign-up`).
- RS256 JWKS Bearer JWT verification against Django `/api/v1/`.
- Unified `/dashboard` -> role-based routing (`/superadmin/dashboard`, `/admin/dashboard`, `/doctor/dashboard`, `/patient/dashboard`).
- **Invited Admin & Doctor onboarding and activation**: When an invited Admin or Doctor accepts their Clerk invitation link (`?__clerk_ticket=...` -> `/sign-up`), sets their password in Clerk, and lands on `/dashboard`, the frontend calls `POST /api/v1/auth/sync`. The backend (`resolve_or_provision_user` in `backend/core/authentication.py`) fetches the user via `CLERK_SECRET_KEY`, verifies their email matches the `INVITED`/`PENDING` MongoDB record, activates `status="ACTIVE"`, and records `accepted_at`—**with zero webhook dependency**.

**Optional local webhook forwarding (for `user.deleted` and real-time out-of-band Clerk Dashboard sync):**
- Django exposes `POST /api/v1/auth/webhooks/clerk` (`backend/apps/accounts/urls.py`), verified via Svix (`CLERK_WEBHOOK_SECRET`), supporting `user.created`, `user.updated`, and `user.deleted`.
- If you want Clerk Dashboard events (such as deleting a user directly inside the Clerk Dashboard) pushed immediately to localhost:
  1. Run ngrok on port `8000`:
     ```powershell
     ngrok http 8000
     ```
  2. In Clerk Dashboard → **Webhooks → Add Endpoint**, enter `https://<your-ngrok-domain>.ngrok-free.app/api/v1/auth/webhooks/clerk` and subscribe to `user.created`, `user.updated`, and `user.deleted`.
  3. Copy the **Signing Secret** (`whsec_...`) into `CLERK_WEBHOOK_SECRET=` in `backend\.env` and restart Django.
  4. Stopping `ngrok` only pauses incoming webhook deliveries from Clerk; ordinary localhost sign-in, JWT verification, invitation acceptance, and all role portals continue working normally.

---

### Step 5: First Super Admin Setup

> **First-Time Provisioning Only**: Run `bootstrap_super_admin` **once** when setting up a fresh AV Care database. Do **not** run this command on daily restarts or after an active `SUPER_ADMIN` is already configured.

From `backend\` (with `.\venv\Scripts\Activate.ps1` active):

- **Option A — Create a brand-new Clerk + MongoDB Super Admin** (you will be prompted interactively for the password via hidden `getpass` input; the password is sent to Clerk and never stored in MongoDB):

```powershell
python manage.py bootstrap_super_admin --email <admin-email@example.com> --name "<Full Name>"
```

- **Option B — Link an already-existing Clerk account safely without creating duplicates**:

```powershell
python manage.py bootstrap_super_admin --email <existing-clerk-email@example.com> --link-only
```

How `bootstrap_super_admin` protects the platform:
- Refuses to run in volatile memory unless `MONGODB_URI` is set (or `--allow-mock` is explicitly passed in tests).
- Runs `ensure_indexes()` before writing.
- Once any `ACTIVE` `SUPER_ADMIN` exists, creating or promoting another Super Admin is blocked unless `--allow-additional` is explicitly passed.
- Saves `clerk_user_id`, `email`, `name`, `role: "SUPER_ADMIN"`, and `status: "ACTIVE"` in MongoDB `users` and unsets any `password` / `password_hash` fields.
- Verify by signing in at `http://localhost:3000/sign-in` — you will be redirected automatically to `/superadmin/dashboard`.

---

### Step 6: Frontend Installation

1. Open a new terminal in `frontend\`:

```powershell
cd frontend
```

2. Install dependencies using the committed lockfile:

- **With Bun (recommended, uses `bun.lock`)**:

```powershell
bun install --frozen-lockfile
```

- **With npm (uses `package-lock.json`)**:

```powershell
npm ci --legacy-peer-deps
```

3. Create `frontend\.env.local` from `frontend\.env.example`:

```powershell
Copy-Item .env.example .env.local
```

Populate `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and verify `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1`.

4. Start the development server (`scripts/prepare-next.mjs dev` automatically runs via `predev` to guard against stale `.next` builds and busy ports):

```powershell
npm run dev
```

*(or `bun run dev` — if Bun does not invoke `predev` automatically, run `npm run predev` before `bun run dev` when switching between dev and build).*

Frontend URL: **`http://localhost:3000`**.

---

### Step 7: Run the Complete Application

Use separate PowerShell terminals from the project root (`AV-Care\`):

**Terminal 1 — Django Backend (`http://localhost:8000`)**:
```powershell
cd backend
.\venv\Scripts\Activate.ps1
python manage.py runserver 0.0.0.0:8000
```

**Terminal 2 — Next.js Frontend (`http://localhost:3000`)**:
```powershell
cd frontend
npm run dev
```

**Terminal 3 — Optional (only if testing external Clerk webhooks or async Redis queues)**:
```powershell
ngrok http 8000
```
*(Or Celery worker when Redis is running: `cd backend; .\venv\Scripts\Activate.ps1; celery -A config worker --loglevel=info`.)*

#### Closing and Reopening the Next Day

- **Shutdown**: Press **`Ctrl + C`** in each running terminal (`Terminal 1` and `Terminal 2`, plus `Terminal 3` if started). Stopping the servers preserves all MongoDB Atlas collections, Super Admin/staff records, appointments, and Clerk accounts.
- **Reopening the next day**: You do **not** need to recreate clusters, re-run `bootstrap_super_admin`, or re-invite users. Simply start **Terminal 1** (activate `venv`, `python manage.py runserver 0.0.0.0:8000`) and **Terminal 2** (`npm run dev`), then open `http://localhost:3000`.

---

### Step 8: Doctor and Admin Account Workflow

1. **Super Admin Invites an Admin**:
   - Sign in as `SUPER_ADMIN` -> open `/superadmin/admins`.
   - Submit the Admin's Full Name & Email -> backend checks for duplicates, sends a Clerk invitation email (`notify: True`, `redirect_url: http://localhost:3000/sign-up`), and stores a `users` record (`role: "ADMIN"`, `status: "INVITED"`) + `admin_invitations` tracking doc.
   - Admin opens their Clerk invitation email (`?__clerk_ticket=...`), chooses their own password in Clerk at `/sign-up`, and is routed to `/admin/dashboard` (activated automatically on `/api/v1/auth/sync` or via Clerk webhook).
2. **Admin Creates & Invites a Doctor**:
   - Sign in as `ADMIN` (or `SUPER_ADMIN`) -> open `/admin/doctors` (or `/superadmin/doctors`) -> **Add Doctor**.
   - Enter Name, required Clinician Email, Qualification, Specialization, Department, Experience, and optional Fee/Phone (no password field is shown).
   - Backend validates uniqueness, triggers a passwordless Clerk invitation (`role: "DOCTOR"`), creates the `doctors` profile (`user_id` linked to the invited `users._id`), seeds default Mon–Fri `09:00–17:00` weekly schedule slots, and exposes **Resend Invite** / **Revoke** actions.
   - Doctor accepts their Clerk invitation email, sets their own password in Clerk at `/sign-up`, signs in, and lands on `/doctor/dashboard`.
3. **Patient Books Appointment -> Assigned Doctor Receives It**:
   - Patient signs up/in at `/sign-up` or `/sign-in` -> navigates to `/appointments/book`.
   - Selects Department -> selects Doctor -> picks an available slot -> submits booking.
   - Backend reserves `slot_reservations.slot_key` atomically, creates the appointment with `doctor_id` and `doctor_user_id`, and dispatches an in-app notification to the assigned Doctor.
   - The Doctor sees the visit in `/doctor/dashboard` (under **Pending Requests** or **Today's / Upcoming Appointments** once approved) and `/doctor/appointments`, and can open patient charts scoped to their assigned patients.

*(Note: Real email invitation delivery uses Clerk's email infrastructure. If changing your local frontend URL/port from `http://localhost:3000`, update `FRONTEND_URL` in `backend\.env` so Clerk invitation `redirect_url` links stay aligned.)*

---

### Step 9: Optional Email Notifications

- **Always Active (No Extra Config Needed)**: All booking, approval, rejection, cancellation, reschedule, and completion alerts are persisted in MongoDB `notifications` and shown in-app across user dashboards.
- **External Email Delivery (`backend/integrations/email_client.py`)**: Appointment transactional emails only deliver externally when configured with either:
  1. **Resend API**: set `RESEND_API_KEY` and `DEFAULT_FROM_EMAIL` in `backend\.env`.
  2. **Django SMTP**: set `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, and `DEFAULT_FROM_EMAIL`.
- Do not assume external appointment emails deliver in localhost development without configuring and testing one of the providers above (otherwise use `EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend` to log emails in the Django terminal).

---

### Step 10: Testing and Verification

#### Backend Checks (`backend\` with `venv` active)

```powershell
python manage.py check
# Expected: System check identified no issues (0 silenced).

python -m pytest -v
# Runs isolated suite using mongomock + mocked Clerk/JWKS/Svix/Cloudinary (never mutates live Atlas)
# Expected: 17 passed

python -c "import os, django; os.environ.setdefault('DJANGO_SETTINGS_MODULE','config.settings'); django.setup(); from database.connection import check_database_health; print(check_database_health())"
# Expected: (True, 'ok') when Atlas MONGODB_URI is reachable
```

#### Frontend Checks (`frontend\`)

```powershell
node --test tests/frontend.test.mjs tests/authAndRoles.test.mjs
# Expected: 8 passed

node ./node_modules/typescript/bin/tsc --noEmit
# Expected: exit code 0

npm run lint
# Expected: exit code 0

npm run build
# Expected: clean Next.js production build (exit code 0)
```

---

### Step 11: Troubleshooting

| Issue | Cause & Exact Fix (Windows PowerShell) |
|---|---|
| **`Cannot find module './vendor-chunks/@clerk.js'`** or mixed Turbopack/Webpack `.next` errors | Running `next dev` over a production/Turbopack `.next` directory or vice-versa. Stop all Next processes first (`Ctrl+C`), then run `npm run dev` or `npm run build` (`scripts/prepare-next.mjs` cleans incompatible `.next` caches automatically). If locked, delete `.next` after closing servers: `Remove-Item -Recurse -Force frontend\.next`. |
| **`[av-care] Port 3000 is already in use`** or **Multiple Next.js processes lock (`.avcare-process.lock`)** | Find and terminate the lingering Node listener on port 3000: `Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue \| ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }` |
| **Django Port `8000` conflict** | Find and stop the process holding port `8000`: `Get-NetTCPConnection -LocalPort 8000 -ErrorAction SilentlyContinue \| ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }` |
| **MongoDB Atlas connectivity failure (`check_database_health() = (False, ...)` )** | Verify `MONGODB_URI` & `MONGODB_DATABASE=av_care` in `backend\.env`, check URL-encoded special characters in DB password, ensure your current public IP is allowed under Atlas **Network Access**, and confirm DNS/internet access for `mongodb+srv://`. |
| **Clerk webhook unavailable on localhost** | Ordinary localhost login, RBAC, and invitation acceptance still work via `/api/v1/auth/sync`. Start `ngrok http 8000` and update Clerk Webhook URL + `CLERK_WEBHOOK_SECRET` in `backend\.env` only if testing out-of-band webhook pushes. |
| **`Authentication Configuration Required` screen or 401 JWT errors** | Verify `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (`pk_test_...`) and `CLERK_SECRET_KEY` (`sk_test_...`) in `frontend\.env.local` come from the **same** Clerk app as `CLERK_SECRET_KEY`, `CLERK_JWKS_URL`, and `CLERK_ISSUER` in `backend\.env`, then restart both servers. |
| **Invited Doctor/Admin sees expired or failed invite activation** | Staff invitations expire after 7 days (`INVITED` -> `EXPIRED`). Have `SUPER_ADMIN` (for Admins) or `ADMIN`/`SUPER_ADMIN` (for Doctors) click **Resend Invite** in the dashboard rather than recreating accounts manually. |
| **CORS errors calling `http://localhost:8000/api/v1/...`** | Ensure `FRONTEND_URL=http://localhost:3000` (and `CORS_ALLOWED_ORIGINS` if set) in `backend\.env` matches the exact browser origin (`localhost` vs `127.0.0.1`), and `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1` in `frontend\.env.local`. |
| **`RuntimeError: DJANGO_SECRET_KEY must be set when DJANGO_DEBUG is False`** | Set a generated `DJANGO_SECRET_KEY` in `backend\.env` (Step 2.4). |
| **PowerShell blocks `.\venv\Scripts\Activate.ps1`** | Run `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` once in PowerShell, or invoke `.\venv\Scripts\python.exe` directly. |
| **`npm install` fails with `ERESOLVE` peer dependency error** | Install using `bun install --frozen-lockfile`, or pass `--legacy-peer-deps` with npm (`npm ci --legacy-peer-deps`). |

---

## Environment Variable Reference

Never commit `backend/.env` or `frontend/.env.local`. Use `backend/.env.example` and `frontend/.env.example` as templates.

### Backend (`backend/.env`)

| Variable | Required | Purpose | Where to Obtain / Default | Sensitive |
|---|---|---|---|---|
| `DJANGO_SECRET_KEY` | **Required** (unless `DJANGO_DEBUG=True`) | Django cryptographic signing key | Generate locally via Python `secrets.token_urlsafe(50)` | **Yes** |
| `DJANGO_DEBUG` | Optional | Enables debug mode (`True`/`False`) | Default `False` | No |
| `DJANGO_ALLOWED_HOSTS` | Optional | Comma-separated allowed host headers | Default `localhost,127.0.0.1,testserver` | No |
| `FRONTEND_URL` | Optional | Base frontend URL used for CORS & Clerk invite `redirect_url` | Default `http://localhost:3000` | No |
| `CORS_ALLOWED_ORIGINS` | Optional | Comma-separated explicit CORS origins | Defaults to `FRONTEND_URL` | No |
| `SECURE_SSL_REDIRECT` | Optional | Force HTTPS redirect when `DJANGO_DEBUG=False` | Default `False` (keep `False` on localhost HTTP) | No |
| `MONGODB_URI` | **Required** (live DB) | MongoDB Atlas connection URI | MongoDB Atlas → Connect → Drivers | **Yes** |
| `MONGODB_DATABASE` | **Required** | MongoDB database name | Default `av_care` | No |
| `USE_MONGOMOCK` | Optional | Forces volatile in-memory mock DB (tests only) | Default `False` | No |
| `CLERK_SECRET_KEY` | **Required** | Clerk Backend API key (invitations, user lookup, Super Admin CLI) | Clerk Dashboard → API Keys (`sk_test_...`) | **Yes** |
| `CLERK_JWKS_URL` | **Required** | RS256 JWKS public key endpoint for JWT verification | Clerk Dashboard (`https://<domain>/.well-known/jwks.json`) | No |
| `CLERK_ISSUER` | Recommended | Expected `iss` claim in Clerk JWTs | Clerk Dashboard Frontend API URL (`https://<domain>`) | No |
| `CLERK_WEBHOOK_SECRET` | Optional (for webhooks) | Svix signing secret for `/api/v1/auth/webhooks/clerk` | Clerk Dashboard → Webhooks (`whsec_...`) | **Yes** |
| `ALLOW_DEV_AUTH_BYPASS` | Optional | Development auth bypass toggle (only works if `DJANGO_DEBUG=True` or tests) | Default `False` (**must stay `False`** in prod) | No |
| `CLOUDINARY_CLOUD_NAME` | Optional | Cloudinary account name for signed medical uploads | Cloudinary Dashboard | No |
| `CLOUDINARY_API_KEY` | Optional | Cloudinary API key | Cloudinary Dashboard | **Yes** |
| `CLOUDINARY_API_SECRET` | Optional | Cloudinary signing secret | Cloudinary Dashboard | **Yes** |
| `REDIS_URL` | Optional | Celery broker & result backend URL | Default `redis://localhost:6379/0` | No |
| `CELERY_TASK_ALWAYS_EAGER` | Optional | Run Celery tasks synchronously in-process (`True`/`False`) | Auto-`True` during tests or when `REDIS_URL` unset | No |
| `EMAIL_BACKEND` | Optional | Django email backend class path | Default `console.EmailBackend` (`.env.example`: `smtp.EmailBackend`) | No |
| `EMAIL_HOST` | Optional | SMTP server hostname | Email provider / SMTP host | No |
| `EMAIL_PORT` | Optional | SMTP server port | Default `587` | No |
| `EMAIL_USE_TLS` | Optional | Enable STARTTLS (`True`/`False`) | Default `True` | No |
| `EMAIL_HOST_USER` | Optional | SMTP login username | SMTP provider | No |
| `EMAIL_HOST_PASSWORD` | Optional | SMTP login password / app password | SMTP provider | **Yes** |
| `DEFAULT_FROM_EMAIL` | Optional | Sender address on transactional emails | Default `noreply@avcare.health` | No |
| `RESEND_API_KEY` | Optional | Resend HTTP API key (preferred over SMTP if set) | Resend Dashboard | **Yes** |

### Frontend (`frontend/.env.local`)

| Variable | Required | Purpose | Where to Obtain / Default | Sensitive |
|---|---|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | **Required** | Base URL of Django REST API v1 | Local backend: `http://localhost:8000/api/v1` | No |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | **Required** | Clerk frontend publishable key | Clerk Dashboard → API Keys (`pk_test_...`) | No |
| `CLERK_SECRET_KEY` | **Required** | Clerk server key used by Next.js middleware (`clerkMiddleware`) | Clerk Dashboard → API Keys (`sk_test_...`) | **Yes** |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Optional | Sign-in route path for Clerk | Default `/sign-in` | No |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Optional | Sign-up route path for Clerk | Default `/sign-up` | No |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Optional | Cloudinary cloud name for client asset display | Cloudinary Dashboard | No |

---

## Additional Documentation (`backend/docs/`)

- [ARCHITECTURE.md](backend/docs/ARCHITECTURE.md)
- [API_REFERENCE.md](backend/docs/API_REFERENCE.md) & [openapi.yaml](backend/docs/openapi.yaml)
- [DATABASE_SCHEMA.md](backend/docs/DATABASE_SCHEMA.md)
- [RBAC_PERMISSION_MATRIX.md](backend/docs/RBAC_PERMISSION_MATRIX.md)
- [AUTHENTICATION.md](backend/docs/AUTHENTICATION.md)
- [APPOINTMENT_WORKFLOW.md](backend/docs/APPOINTMENT_WORKFLOW.md)
- [CLOUDINARY_INTEGRATION.md](backend/docs/CLOUDINARY_INTEGRATION.md)
- [DEPLOYMENT.md](backend/docs/DEPLOYMENT.md)
- [TESTING.md](backend/docs/TESTING.md)
- [FEATURE_IMPLEMENTATION_STATUS.md](backend/docs/FEATURE_IMPLEMENTATION_STATUS.md)
