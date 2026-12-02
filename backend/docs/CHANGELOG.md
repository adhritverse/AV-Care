# Changelog

## v1.0.0 — Full-Stack Baseline Implementation
- Reorganized repository into strict `frontend/`, `backend/`, and root `README.md` structure.
- Built Django REST Framework backend (`/api/v1/`) with 12 modular apps and OpenAPI 3.x schema (`drf-spectacular`).
- Implemented PyMongo repository layer, schema validators, and idempotent index/seed scripts.
- Implemented Clerk JWT verification (`RS256` JWKS), Svix webhook synchronization, and 4-role RBAC + object-level authorization.
- Implemented atomic slot-reservation appointment engine with concurrent collision protection and safe rescheduling.
- Implemented care-relationship-restricted medical records, Cloudinary signed media workflow, and idempotent Celery/Redis notification tasks.
- Redesigned Next.js 15 frontend with the white/blue clinical design system, all public routes, live booking wizard, and four dedicated role-based dashboards.
