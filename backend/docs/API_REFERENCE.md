# AV Care API Reference (v1)

Base URL: `/api/v1/`
OpenAPI 3.x Schema: `/api/v1/schema/` (also exported at `backend/docs/openapi.yaml`)
Interactive Docs: `/api/v1/docs/` (Swagger UI) and `/api/v1/redoc/`

## Standard Response Envelopes

**Success**:
```json
{
  "success": true,
  "message": "Request completed successfully",
  "data": {},
  "meta": null
}
```

**Error**:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": { "field": ["Error description"] },
  "code": "VALIDATION_ERROR"
}
```

## Endpoint Catalogue

### Health & Contact
- `GET /api/v1/health` (Public)
- `POST /api/v1/contact` (Public, throttled)

### Authentication & Profile
- `POST /api/v1/auth/webhooks/clerk` (Svix-verified webhook)
- `POST /api/v1/auth/sync` (Authenticated)
- `GET / PATCH /api/v1/auth/me` (Authenticated)
- `GET /api/v1/auth/permissions` (Authenticated)

### Users (Super Admin / Admin-restricted)
- `GET /api/v1/users` (Super Admin)
- `POST /api/v1/users/admins` (Super Admin)
- `GET / PATCH /api/v1/users/me` (Authenticated)
- `GET / PATCH /api/v1/users/{id}` (Super Admin / Admin for non-admins)
- `PATCH /api/v1/users/{id}/status` (Super Admin)
- `PATCH /api/v1/users/{id}/role` (Super Admin)

### Patients
- `GET / POST /api/v1/patients` (Super Admin / Admin)
- `GET / PATCH /api/v1/patients/me` (Patient)
- `GET / PATCH /api/v1/patients/{id}` (Admin / Assigned Doctor / Owner)
- `GET /api/v1/patients/{id}/appointments` (Authorized)

### Doctors & Schedules
- `GET /api/v1/doctors` (Public) & `POST /api/v1/doctors` (Admin / Super Admin)
- `GET /api/v1/doctors/{id}` (Public) & `PATCH / DELETE /api/v1/doctors/{id}`
- `GET /api/v1/doctors/{id}/availability` (Public)
- `GET /api/v1/doctors/{id}/appointments` (Admin / Doctor Owner)
- `PATCH /api/v1/doctors/me/profile` (Doctor)
- `GET / POST /api/v1/schedules`, `GET / PATCH / DELETE /api/v1/schedules/{id}`
- `GET / PATCH /api/v1/schedules/doctor/me` (Doctor)
- `GET /api/v1/schedules/slots` (Public)

### Departments
- `GET /api/v1/departments` (Public) & `POST /api/v1/departments` (Admin / Super Admin)
- `GET /api/v1/departments/{id}` (Public), `PATCH / DELETE /api/v1/departments/{id}`
- `GET /api/v1/departments/{id}/doctors` (Public)

### Appointments
- `GET /api/v1/appointments` (Admin / Super Admin) & `POST /api/v1/appointments` (Patient / Admin)
- `GET /api/v1/appointments/me` (Patient) & `GET /api/v1/appointments/doctor/me` (Doctor)
- `GET /api/v1/appointments/availability` (Public)
- `GET / PATCH /api/v1/appointments/{id}` (Authorized)
- `POST /api/v1/appointments/{id}/approve` (Admin / Super Admin)
- `POST /api/v1/appointments/{id}/reject` (Admin / Super Admin)
- `POST /api/v1/appointments/{id}/cancel` (Owner / Admin / Super Admin)
- `POST /api/v1/appointments/{id}/reschedule` (Owner / Admin / Super Admin)
- `POST /api/v1/appointments/{id}/complete` (Assigned Doctor / Admin / Super Admin)
- `GET /api/v1/appointments/{id}/history` (Authorized)

### Medical Records, Notifications, Media, Dashboards, Reports, Audit & Settings
- `GET / POST /api/v1/medical-records`, `GET / PATCH /api/v1/medical-records/{id}`, `GET /api/v1/medical-records/patient/me`, `GET /api/v1/medical-records/patient/{id}`
- `GET /api/v1/notifications`, `GET /api/v1/notifications/unread-count`, `PATCH /api/v1/notifications/{id}/read`, `POST /api/v1/notifications/read-all`, `DELETE /api/v1/notifications/{id}`
- `POST /api/v1/media/upload-signature`, `POST /api/v1/media/confirm`, `GET / DELETE /api/v1/media/{id}`
- `GET /api/v1/dashboard/{super-admin|admin|doctor|patient|appointments-summary|analytics}`
- `GET /api/v1/reports/{appointments|doctors|departments}`
- `GET /api/v1/audit-logs`, `GET /api/v1/audit-logs/{id}`
- `GET / PATCH /api/v1/settings`
