# Database and authentication setup — M/S NARAYAN ENTERPRISES

## Implemented in source

- PostgreSQL connection pool using `DATABASE_URL` (server-side only).
- Signup creates a business, owner user and OWNER membership in one transaction.
- Passwords are hashed with bcrypt; plain-text passwords are never stored.
- Login issues a signed JWT in an HTTP-only, SameSite=Lax cookie.
- Logout clears the session cookie; `/api/auth/me` checks the current session.
- Customer list/create API scopes all records to the business ID in the verified session.
- Customer creation is restricted to OWNER and ADMIN and writes an audit event.

## Important deployment state

The API code is committed, but it is **not ready for real accounts until the database schema and secrets are configured**. The running preview still has browser-local demo modules; the new APIs do not automatically migrate those demo records.

## Configure for the free Render + Neon setup

1. Open the dedicated Neon project and its SQL Editor.
2. Review and execute `schema.sql` in that project. Do not run it in an unrelated database.
3. In Neon, copy the pooled connection string. Keep it private.
4. Open the Render service Environment page and add:
   - `DATABASE_URL` = Neon pooled connection string (secret).
   - `JWT_SECRET` = a cryptographically random secret of at least 32 characters.
5. Save the environment changes and wait for Render to redeploy.
6. Test signup with a throwaway test account, then sign in, inspect `/api/auth/me`, create a test customer and confirm that the row is stored in the correct business.
7. Delete test data before any real business use.

Generate a JWT secret in a trusted password manager or with a secure local generator. Never paste database passwords or JWT secrets into chat, GitHub, source code, screenshots or a public issue.

## API endpoints

- `POST /api/auth/signup`: fullName, businessName, email or mobile, password (minimum 10 characters).
- `POST /api/auth/login`: identity (email/mobile), password.
- `POST /api/auth/logout`: clears session cookie.
- `GET /api/auth/me`: returns authenticated user and tenant context.
- `GET /api/business/customers`: authenticated tenant's customer list.
- `POST /api/business/customers`: OWNER/ADMIN only; name, mobile, optional alternateMobile.

## Security and production limitations

This is an initial authentication milestone, not a production security certification. Before real customer, GST or payment data is used, add rate limiting and login lockout, password reset and email/mobile verification, CSRF/origin tests, stronger role/permission enforcement for every module, session revocation, database migrations, tenant isolation tests, backups/restore drills, monitoring, privacy/terms and a security review. Configure a strong JWT secret and restrict database access. Do not expose `DATABASE_URL` or `JWT_SECRET` to browser variables such as `NEXT_PUBLIC_*`.

## Schema

See [schema.sql](./schema.sql) for the initial tenant-aware relational model. The SQL file must be applied before the API can read or write business data.
