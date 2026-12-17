# Database migrations

Run migrations only against the intended Neon database after checking the deployment environment.

## Apply migrations

```bash
npm run db:migrate
```

The runner applies, in order:

1. `database/schema.sql` (base tables)
2. `002_invoice_payment_ledger.sql`
3. `003_invoice_refunds.sql`
4. `004_refund_stock_returns.sql`
5. `005_stock_adjustments.sql`
6. `006_email_otp_auth.sql`
7. `007_session_version.sql`
8. `008_login_rate_limits.sql`
9. `009_customer_portal.sql`
10. `010_platform_tenant_controls.sql`

It uses a PostgreSQL advisory lock and records applied migration IDs plus SHA-256 checksums in `schema_migrations`. Re-running it is safe: applied migrations are skipped. Never edit an already-applied migration; add a new numbered migration instead.

The command requires `DATABASE_URL` and does not run automatically during web-service startup. This is intentional: schema changes must be explicitly applied and verified, not silently run on every application boot.

## Health and readiness

`GET /api/health` performs a lightweight database check and verifies that `businesses`, `users`, `memberships`, `email_otp_challenges`, and `auth_login_attempts` exist and that `users.session_version` is present. It returns HTTP 200 only when these schema prerequisites are present; otherwise it returns HTTP 503 with a non-sensitive status. It never returns connection strings or raw database errors.

## Important

- Back up the database before applying migrations to a database containing important data.
- Run against a development/demo database first where possible.
- Keep `DATABASE_URL` and all credentials out of source control.
- The app is not production-ready until migrations have been applied and auth, tenant isolation, and module smoke tests have passed.
