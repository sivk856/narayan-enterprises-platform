# Development checkpoint — WhatsApp sample workspace

Baseline: main `da643d2`; separately preserved verified-auth integration branch `de3fb93` (contains checkpoint `159d4cf`). Do not assume integration changes have deployed. No database migration or production customer-data access was required for this phase.

## Implemented
- Public sample sign-in (account `sample`, code `demo`) issues a one-hour HttpOnly Secure SameSite=Lax demo cookie, signed with a domain-separated key derived from the existing JWT_SECRET. It is not an actual business account. Direct sample pages require that cookie; logout clears it.
- Protected sample inventory/invoice overview, WhatsApp demo dashboard, inbox with synthetic incoming/outgoing and media placeholders, editable keyword automations, custom template drafts, deterministic assistant simulation, human handover, consent/opt-out, campaign simulation and official API setup checklist. No phone numbers, tokens, external AI, messages, charges, or database writes. Changes are in-memory and reset on reload.
- Server-side page gate for private business routes. The legacy shared-localStorage business ledger is redirected to the real dashboard; existing browser records are not deleted or migrated. Existing database API authorization remains in place; full role/revocation/tenant hardening is still on the integration branch.
- Legacy password reset fails closed pending deployment of browser-bound recovery proof and compatible database migrations.
- No production secrets added. Google OAuth provider stays disabled if configuration is incomplete.

## Evidence before PR
- TypeScript passed on clean generated state.
- Unit/security test suite: 8/8 passed.
- Production Next build passed (pre-existing global CSS autoprefixer warnings).
- Local production HTTP smoke/security suite: 3/3 passed, including unauthorized redirects, signed demo isolation from business pages/APIs, forged cookie rejection, cross-origin rejection, logout, provider status and closed legacy recovery.
- Browser test has been written and added to CI; local browser install/runtime was unavailable (system chromium binary missing). CI must pass before merge/deploy. Browser tests cover all eight tabs, interaction, consent/campaign gating and viewport overflow.
- Rollback: previous tested live source `da643d2`, deploy `dep-dcj0h38u01pc73aqtog0`. No schema changes to roll back. Reverting would reintroduce prior demo exposure and legacy recovery risk; prefer fixing forward.

## Tracker
| Module | Status | Remaining |
| --- | --- | --- |
| Demo sign-in, overview, WhatsApp simulated workflow | Testing | Browser CI; deployment and live smoke |
| Real auth, customer portal, tenant isolation, staff permissions | Testing | integration PR #8 and production migration compatibility; never activate untested production schema |
| Google OAuth | Blocked | Real client secret; verify provider callback and consent |
| WhatsApp Cloud API & live AI | Blocked | Approved provider infrastructure, encrypted credential storage, signed webhook and verified consent; no real send or paid activation |
| Other master prompt modules | Pending | Module-by-module audit, implementation and evidence |

## 24 Dec 2026 — two-role demo accounts
- Public sample sign-in now offers two distinct fictional accounts: `demo-user` (customer) and `demo-admin` (admin), with public passwords displayed on the dedicated demo page. Old role-less demo cookies and legacy `sample/demo` login are intentionally rejected.
- Role is selected exclusively from the matched credentials, signed into the isolated session, and validated against the account on every protected demo page. The requested destination cannot elevate privileges. Neither identity authenticates to the real business system, even if its cookie is renamed.
- Customer records are projected on the server to the account's own fictional order/invoice only. Catalog previews omit stock levels. Customers can create sample order drafts locally; no real order, payment, message or record is saved. Admin can browse fictional inventory, all sample orders/invoices/customers and the already-tested WhatsApp Studio.
- Both accounts can be tried through /demo/sign-in; sign out to switch. No real user account, database migration, environment key or paid service is created. Production data is unchanged.
- Automated tests cover public credential matching, role/session binding, server-side record projection, login/logout, unauthorized URLs and actual business API denial. CI browser suite also covers all existing WhatsApp flows plus both role dashboards and sample draft creation, 390/768/1024px layouts.
