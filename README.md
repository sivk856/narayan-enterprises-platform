# M/S NARAYAN ENTERPRISES

Multi-tenant business SaaS preview built with Next.js, TypeScript and PostgreSQL (Neon), deployed on Render.

> **Status: development preview, not production-ready.** Do not enter real customer, financial, authentication or payment data until database migrations, backups, tenant isolation and security tests have been completed.

## Current implementation

- Staff email/mobile + password login and server-validated session.
- Business owner signup currently requires email OTP verification.
- Optional Google OAuth routes exist but require Google OAuth credentials and a verified deployment callback.
- Email OTP login and password recovery routes exist but require SMTP and OTP secret configuration.
- Tenant-scoped business APIs for customers, products, invoices, purchases, expenses, refunds, reports and bookings.
- Separate customer portal login and support-ticket APIs (requires migrations 009+).
- Super Admin tenant overview and tenant status/plan metadata (requires migration 010).
- WhatsApp and Marketing pages are planning previews only; they do not send messages or publish posts.

## Hosting and database

- Hosting: Render free web service (preview).
- Database: Neon PostgreSQL free plan.
- App build: `npm install && npm run build`
- App start: `npm start`
- Database migrations: `npm run db:migrate`

The migration runner applies the base schema and numbered migrations in order. It is intentionally not run automatically at application startup. Back up important data and verify the target Neon project before applying migrations.

## Environment variables

Required:
- `DATABASE_URL` — Neon pooled PostgreSQL connection string.
- `JWT_SECRET` — random secret, at least 32 characters.
- `SUPER_ADMIN_EMAIL` — platform administrator identity.

Email OTP / recovery:
- `OTP_SECRET` — random secret, at least 32 characters.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`.

Google OAuth:
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`.
- The redirect URI must exactly match the OAuth web client configuration.

Never commit or paste secrets into source code, issues, or chat. Set them only in the hosting provider's encrypted environment settings. The repository does not contain a WhatsApp access token, Meta App Secret, social-platform access token, or any customer OAuth credential.

## WhatsApp and social publishing — implementation requirements

These features must use official provider APIs and tenant-authorized connections. A business must connect its own account/number; platform operators must not share a single business token across tenants.

- WhatsApp Cloud API: Meta Business / WhatsApp Business Account onboarding, phone-number ID, system-user or OAuth access token, app secret, webhook verify token, webhook signature validation, templates, opt-in/opt-out, delivery status, media, conversation history, rate limits and usage metering.
- Social publishing: official OAuth connections for each supported network, per-platform publishing permissions, refresh-token handling where supported, media requirements, scheduled publishing queue, approval workflow and API-specific publishing restrictions.
- AI assistance: tenant-specific brand instructions, generated draft replies/posts, moderation and policy checks, human approval by default, audit history and per-tenant usage limits. Do not auto-send or auto-publish AI output until the tenant explicitly enables it.
- Secrets: encrypt tokens at rest with a dedicated server-side encryption key, never return secrets to the browser, redact them from logs, support disconnect/revoke/rotation and isolate every credential by tenant and provider.

No live provider integration is claimed until credentials are configured and end-to-end webhook/publish/reply tests pass. Provider fees, messaging charges and approval requirements must be disclosed before activation. Free-tier-only operation remains the default.

## Verification checklist

1. Apply migrations to the intended Neon database.
2. Confirm `GET /api/health` reports schema ready.
3. Test signup, OTP, password login, logout, password reset and Google OAuth (only when configured).
4. Test tenant isolation with two separate businesses.
5. Test each role against every protected API (not just hidden UI links).
6. Test customer portal activation, login and ticket creation.
7. Validate backups, restore, rate limits, audit logs, cookie security and secret rotation.
8. For WhatsApp/social, connect a test tenant and verify webhook signatures, consent, message delivery, publishing and revocation before enabling real customers.
