# Deployment Guide

## Target Platforms

- **Frontend**: Vercel (`frontend/` root directory, Next.js 15 App Router)
- **Backend API & Celery Worker**: Render (`backend/` root directory)
- **Database**: MongoDB Atlas
- **Cache & Broker**: Managed Redis
- **Media**: Cloudinary

## Production Commands

### Backend Web Service (Render)
- Build: `pip install -r requirements.txt && python scripts/init_db.py && python manage.py collectstatic --noinput`
- Start: `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 3 --timeout 60`

### Celery Worker (Render Background Worker)
- Start: `celery -A config worker --loglevel=info`
- Beat Scheduler: `celery -A config beat --loglevel=info`

### First Super Admin Provisioning (Fresh Production Install)
After configuring `MONGODB_URI` and Clerk environment variables (`CLERK_SECRET_KEY`, `CLERK_JWKS_URL`) on your deployment host/CLI:
```bash
cd backend
python scripts/init_db.py
python manage.py bootstrap_super_admin --email <admin-email> --name "<Full Name>"
```
- Creates a new Clerk user (prompting for a Clerk-managed password) or links an existing Clerk user by email (`--link-only`).
- Stores only `clerk_user_id`, `email`, `name`, `role: "SUPER_ADMIN"`, and `status: "ACTIVE"` in MongoDB `users` (no passwords stored in MongoDB).
- Refuses to overwrite or add another active Super Admin without `--allow-additional`.

### Frontend (Vercel)
- Root Directory: `frontend`
- Build Command: `bun run build` (or `npm run build`)
- Env Vars: `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLERK_SECRET_KEY`
