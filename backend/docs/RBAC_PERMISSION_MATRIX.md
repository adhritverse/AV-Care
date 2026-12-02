# RBAC Permission Matrix

All permissions are enforced server-side in Django (`core/permissions.py` and service-layer object ownership checks). Frontend visibility never substitutes for backend authorization.

| Capability | Super Admin | Admin | Doctor | Patient |
|---|---|---|---|---|
| System dashboard (`/dashboard/super-admin`) | Yes | No | No | No |
| Admin dashboard (`/dashboard/admin`) | Yes | Yes | No | No |
| Doctor dashboard (`/dashboard/doctor`) | No | No | Yes (own) | No |
| Patient dashboard (`/dashboard/patient`) | No | No | No | Yes (own) |
| Manage administrators & roles | Yes | No | No | No |
| Manage doctors & departments | Yes | Yes | No | No |
| View all patients | Yes | Yes | No | No |
| View assigned patients | Yes | Yes | Yes (assigned) | No |
| Manage own profile | Yes | Yes | Yes | Yes |
| Book appointment | Yes | Yes (for patient) | No | Yes |
| View all appointments | Yes | Yes | No | No |
| View assigned appointments | Yes | Yes | Yes | Own only |
| Approve / reject appointments | Yes | Yes | No | No |
| Cancel / reschedule appointments | Yes | Yes | No | Own eligible |
| Complete / mark no-show | Yes | Yes | Yes (assigned) | No |
| Manage schedules | Yes | Yes | Own (policy-restricted) | No |
| Create / edit medical records | Yes | No | Yes (assigned) | No |
| View medical records | Yes | Metadata only (clinical redacted) | Assigned patients only | Own only |
| Operational reports & analytics | Yes | Yes | No | No |
| Audit logs & system settings | Yes | No | No | No |
