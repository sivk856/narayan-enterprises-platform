# Narayan Enterprises checkpoint · 18 December 2026 IST

Continue on integration/verified-auth in [draft PR 8](https://github.com/sivk856/narayan-enterprises-platform/pull/8). Use its latest head and CI result. It includes open PRs 5, 6 and 7 through parents dda0c7b and 32b69b8. Avoid replaying those patches.

| Scope | Status | Evidence or next gate |
| --- | --- | --- |
| Existing Render preview | Live Verified | 88a104a, GET / and /login 200, /api/health 200 connected. Old health check does not prove auth readiness. |
| OTP proof, signup, password change, suspended sessions | Test Passed | 568b65a, [CI 40](https://github.com/sivk856/narayan-enterprises-platform/actions/runs/50143275335). Reset still defaults off. Test real delivery, provider redirects, abuse limits and expiry before enabling. |
| Empty PostgreSQL schema | Test Passed | Embedded PGlite with pgcrypto. 003a supplies both composite unique keys required by 004. |
| Booking ownership | Testing | Route tests passed with 011, explicit customer ID and unlinked same-phone booking. Verify picker on devices and reconcile historical links manually. Never infer ownership from phone. |
| Neon upgrade | Blocked | Read-only inspection found 17 production and 21 temporary public base tables, no public.schema_migrations on either. Production lacks account_status. No backup or changes made. |
| Portal, admin, staff, business access | In Progress | Check every role, tenant, customer session and audit transaction, then add account switching and granular permissions. |
| POS, GST, orders, inventory, reports, subscriptions | Pending | Audit existing flows and test reconciliation, tax and webhook idempotency in sandbox. |
| WhatsApp, social, assistant, marketing, catalog, tools, SEO, design | Pending | Isolate credentials, check consent and permissions before provider calls. |
| New release | Blocked | No approved schema baseline or verified restore. No merge or deployment. |

## Resume and release

Run npm ci, npm test, npm run typecheck and npm run build. Tests substitute the database adapter with embedded PostgreSQL and call route handlers. Add native PostgreSQL migration-runner, lint, browser, performance and provider tests. Confirm negative cases with two populated tenants.

Before any production DDL, obtain a recovery point and verify a separate restore against counts, constraints and business totals. Compare actual catalog definitions to the checked-in SQL manifest. Rehearse the runner twice on a disposable copy and investigate drift before recording any historical checksum. Keep password recovery disabled during rollout. Render tracks main automatically. Verify compatible schema before merge, compare the deployed SHA to GitHub and verify auth, booking and health after deployment. On failure roll the service back to the prior verified deploy, retain additive data and reconcile writes before any database recovery. Never restore over live writes automatically.
