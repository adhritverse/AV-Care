# Authentication & Clerk Synchronization

## Identity & Verification Flow

1. **Frontend Sign-In / Sign-Up**: Managed by `@clerk/nextjs` (`/sign-in`, `/sign-up`).
2. **Backend Token Verification (`core/authentication.py`)**:
   - Every protected endpoint requires `Authorization: Bearer <clerk_jwt>`.
   - `ClerkJWTAuthentication` validates the RS256 signature against `CLERK_JWKS_URL` using cached JWKS keys (`PyJWKClient`) and enforces `exp`, `nbf`, `iat`, and `sub` claims.
   - Expired, malformed, or tampered tokens are rejected with `401 UNAUTHORIZED`.
3. **Role Provisioning Rules**:
   - Self-registered users synced via `POST /api/v1/auth/sync` or Clerk webhook `user.created` ALWAYS receive `PATIENT`.
   - Frontend-supplied `role` fields in payloads or unverified token claims are ignored.
   - **First Super Admin Bootstrap (CLI-Only)**: Provisioned strictly via `python manage.py bootstrap_super_admin --email <email> --name "<Full Name>"`. Links an existing Clerk account or creates a new Clerk-managed account (passwords are never stored in MongoDB), writes `role: "SUPER_ADMIN"` and `status: "ACTIVE"` into `users`, and refuses creating additional Super Admins unless `--allow-additional` is explicitly supplied on the server CLI.
   - `DOCTOR` accounts are provisioned via `POST /api/v1/doctors` by Admin / Super Admin.
   - `ADMIN` and additional `SUPER_ADMIN` accounts are provisioned exclusively by an authenticated `SUPER_ADMIN` (`POST /api/v1/users/admins`, `PATCH /api/v1/users/{id}/role`).
4. **Clerk Webhook (`POST /api/v1/auth/webhooks/clerk`)**:
   - Verifies Svix signatures (`svix-id`, `svix-timestamp`, `svix-signature`) using `CLERK_WEBHOOK_SECRET`.
   - Deduplicates event deliveries in `webhook_events` by `svix-id` for idempotency.
