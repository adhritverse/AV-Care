# Two-Developer Team Workflow

## Team & Ownership

- **Himanshu (Project Lead — Backend & Architecture)**
  - Owns `backend/`: Django REST Framework, PyMongo repository layer, MongoDB Atlas indexes/schemas, Clerk JWT verification & webhooks, RBAC permissions, atomic appointment engine, Celery/Redis tasks, OpenAPI documentation, and backend test suite.
- **Shailesh (Development Team Member — Frontend & UI/UX)**
  - Owns `frontend/`: Next.js 15 App Router, clinical design system, public website routes, responsive layouts (320px to 1920px), four role-based dashboards, TanStack Query integration, and frontend validation/tests.

## Git Branching Strategy

- `main`: Production-ready, verified releases only. Never force-push or commit directly.
- `develop`: Integration branch for tested features.
- Feature branches: `feat/<owner>-<module>` (e.g., `feat/himanshu-appointment-engine`, `feat/shailesh-patient-dashboard`) or `fix/<scope>`.

## Recommended Git Commands (Manual Workflow)

```bash
# 1. Create and switch to develop from main
git checkout -b develop

# 2. Start a feature branch
git checkout -b feat/backend-core develop

# 3. Stage selected modules & commit using Conventional Commits
git add backend/core backend/database
git commit -m "feat(backend): add PyMongo repository layer and Clerk RBAC"

# 4. Push feature branch & open Pull Request into develop
git push -u origin feat/backend-core

# 5. Merge verified develop into main when ready for release
git checkout main
git merge --no-ff develop
git push origin main
```

## Pull Request & Code Review Process

1. All API contract changes must update `backend/docs/API_REFERENCE.md` and `backend/docs/openapi.yaml` before PR approval.
2. Backend PRs must pass `python manage.py check` and `python -m pytest -v`.
3. Frontend PRs must pass `npx tsc --noEmit`, `npm run lint`, and `npm run build`.
4. Never commit `.env` files, API secrets, or `node_modules/`.
