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

## 19 December 2026 IST checkpoint

- Resumed exact head 159d4cf. PR 8 remains open, draft, mergeable. Main and the Render live deploy still identify 88a104a.
- Render key-name inspection confirms GOOGLE_CLIENT_ID and GOOGLE_REDIRECT_URI, no GOOGLE_CLIENT_SECRET. The direct OAuth endpoint probe returned HTTP 502 from this environment; successful provider authentication is unverified. Never invent or print the secret.
- Neon read-only status: production 17 public tables, test and recovery branches 21; none has schema_migrations. Snapshot before-portal-migrations-20261218 exists, and recovery-check-20261218 is marked restored. Compared row counts across businesses, users, customers, products, invoices, invoice_items, purchases, expenses; all eight matched production. This is partial recovery evidence, not comprehensive backup verification or proof of schema parity. No production DDL or writes performed.
- Business role access: OWNER and ADMIN may read each existing business module. EMPLOYEE may read bookings, customers, products, stock adjustments, purchases, suppliers and expenses. CASHIER may read customers, products, invoices and payments, with purchase price redacted. Unknown roles denied. Write restrictions remain unchanged. Dashboard navigation reflects module permissions. Granular custom roles and narrower field-level staff permissions are still pending.
- All-device business logout: revokes user session version transactionally and writes an audit entry; normal sign out still only clears the browser cookie. Existing customer sessions are separate. No new migration required.
- Tests: PGlite route tests extend existing two-tenant fixture to verify denied reports, refunds and purchases for cashier; redacted and scoped products; employee access; admin access; changed roles with an existing JWT; revocation replay and audit record. TypeScript and local build verification are performed before publishing. CI must confirm current head.
- Release remains blocked by missing production schema history and incomplete schema reconciliation. Next: compare restored native PostgreSQL catalog against the SQL manifest, rehearse migrations and verify actual provider flows before production release. Add business switching, per-session revocation and granular permissions with tests. Remaining Master Prompt modules retain prior tracker statuses.

### Native Neon rehearsal and staff management

- Read-only PostgreSQL catalog comparison against fresh PGlite migration schema: production has 156 of 195 expected column definitions, no extra or differing common columns; missing 39 correspond to migrations 006–011. Production has 39 of 51 expected indexes; the two extra composite unique constraints on invoice_items and invoice_refunds are equivalent to the expected unique indexes. Recovery branch matches all 195 comparison column definitions and all 51 index definitions, and has all 252 expected constraint definitions plus the same two extra unique constraints. Column comparison covers table/name/data type/nullability/default; constraints and indexes compared by definitions. This does not cover every database object or verify all row content.
- On the pre-existing temporary branch mcp-migration-2026-12-17T19-32-33 only, applied the three statements from migration 011 in one Neon transaction. Existing booking count 0, after 0, linked count 0. Afterward the 254 constraints and 51 indexes matched the recovery branch exactly. SHA256 of 011: 24855bce939f773cbc735e3f589eaf9738080365b2176930b73fc68c3b0a34fc. No history rows were fabricated. Production and recovery branches were read only.
- Role / all-device logout commit 0b6f5fa: [CI 46 passed](https://github.com/sivk856/narayan-enterprises-platform/actions/runs/50366303530). Local production server returned 200 for public pages and 401 for unauthenticated reports, products and all-device logout.
- Staff management: business owners and admins can see members of their own tenant. Owners alone may update another member's non-owner role (admin, employee, cashier); owner access rechecked in the transaction; cross-tenant membership updates rejected, role change audited atomically. Dashboard has a staff link and a basic responsive form. Tests cover employee/admin denial, owner protection, foreign membership, role change and immediate JWT authorization refresh. Staff invitations, account lifecycle and custom permissions still pending.
- Next: establish a reviewed, explicit legacy migration baseline with verified provenance and no modification of historical SQL files. Compare catalog details including PostgreSQL type modifiers, row policies and other objects; verify recovery data more thoroughly before any production change. Run provider OAuth and OTP tests once configuration is available. No production release yet.
