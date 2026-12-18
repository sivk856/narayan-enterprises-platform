# M/S NARAYAN ENTERPRISES — Demo

This repository is being prepared for a free-tier preview. The Phase 2 starter includes a Next.js web app, NestJS API, PostgreSQL/Prisma schema, JWT signup/login, tenant-scoped business dashboard, and basic customer management.

This is a development demo, not production software. Do not use real customer or payment data. Payment gateways and external SaaS integrations are not yet implemented.

Deployment target: Railway Free plan only. Services may sleep and stop when the monthly included usage is exhausted.

## Authentication provider configuration

The authentication upgrade adds Google OAuth, email OTP signup, email OTP sign-in, and email OTP password recovery. Configure these values in the hosting provider's encrypted environment settings before enabling the feature:

- `OTP_SECRET`: random secret of at least 32 characters, used to HMAC OTP codes.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`: outbound email delivery.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: Google OAuth web application credentials.
- `GOOGLE_REDIRECT_URI`: exact HTTPS callback URL, `https://YOUR_HOST/api/auth/google/callback`; add the same URL to the Google OAuth client's authorized redirect URIs.

Apply database migrations in order using `npm run db:migrate` after deploying the code and configuring `DATABASE_URL`. Migration `006_email_otp_auth.sql` adds OTP challenge storage and email verification state.

Security notes: OTPs expire after 10 minutes, are HMAC-hashed at rest, and have per-email request and attempt limits. Never commit provider secrets or send them in chat. Google OAuth sign-in matches a verified Google email to an existing active business membership; first-time Google users must complete the email-verified business signup flow.

## Privacy-safe sample workspace

Visit `/demo` for a read-only inventory and invoice example. It uses fictional in-memory records, no browser storage, no account, and no database calls. Do not put real personal details in the public demo or repository. Actual authentication and private business modules remain separate. Google sign-in is shown as unavailable when its required configuration is absent; no credentials are exposed by the provider status endpoint.
