# Implementation plan — backend first
No frontend coding before Phase 8 gate approval; design documentation may be read early. Small reviewable commits. Every phase: inspect repo, design contract, implement, tests, review security/diff, update progress. Maintain local fixtures; never test with real student data.

| Phase | Work | Exit evidence |
|---|---|---|
| 0 — compatibility | Verify dependency versions and Neon setup, auth token validation, OAuth/SMTP/storage capabilities and schema/API permissions; threat model and ADRs; settle blockers for first module | Working local proof of auth subject, private DB role, denied direct API access and storage access; versions/evidence recorded; provider limits identified |
| 1 — foundation | npm workspaces, API strict TS, app/server separation, configs, logging, error handling, health/readiness, migration ownership, test DB, shared schemas, CI | Build/lint/typecheck, local integration and CI pass, startup rejects insecure/missing config |
| 2 — identity | Neon Auth adapter + local test identity fixture, profiles, onboarding, preferences, session checks, categories, request auth middleware | Real verified/unverified/expired/revoked tests, cross-user denial, Google/email integration contract, no password duplication |
| 3 — financial core | Ledger accounts/postings, wallets, opening balance, expenses/income, transfers/refunds, presets, revisions/idempotency | Balanced journal, concurrent writes, reversal and reconciliation tests, no direct data API bypass |
| 4 — planning | Allowance cycles, budgets/safe amount, savings reservation, recurring worker, forecast, analytics/calendar | Exact vectors, boundary cases, worker retry/restart, aggregate reports reconcile |
| 5 — social | Friend requests, guest contacts (if approved), groups/members, split math, confirmation and partial settlements | Rounding sums, access matrix, invitations/expired token, disputed edits, duplicate settlement and concurrency tests |
| 6 — intelligent input | Rule categorization, provider adapter, AI parser, receipt extraction contracts, batch confirmation, private storage, duplicate detection, quotas | Valid/invalid outputs, fake provider test, real provider staging benchmark, malformed receipt and access checks; manual fallback |
| 7 — services | Notification/outbox, export/report, feedback, minimal admin, erasure/export job, monitoring | End-to-end authenticated export, data minimization, notification retries, admin isolation, approved deletion policy |
| 8 — staging + backend audit | Connect custom backend to Neon staging, real email/Google/storage/database, verify config, migrations, backups restore, jobs, OpenAPI/Postman full contract | Backend gate below; owner approval to begin frontend |
| 9 — frontend | Approved brand, marketing/auth/onboarding, dashboard, every module, responsive UI and demo | Live API not mocks, page-by-page acceptance, accessibility, browser E2E |
| 10 — PWA + release audit | Install, camera/share fallback, offline shell, privacy/cache, performance, monitoring, legal pages and beta readiness | Public release gate, evidence and approved ops budget |
| 11 — beta | Real student opt-in, usability study, feedback, stability, fixes | Actual measured metrics; approve wider launch |

Backend gate: all backend F01–F22/F24/F26 functionality including API parts of scan and PWA verified, documented contracts, production build, lint/types/tests passing, no known critical/high findings, real Neon staging integrations, backup/restore and job durability evidence, manual Postman smoke + automated checks, no unresolved backend blockers. UI-only acceptance is Phase 9/10. If provider feature unavailable, report and request decision; don't fake success or silently swap providers.

Repository target (not yet code): `apps/api/src/{config,middleware,modules,integrations,jobs,app.ts,server.ts}`, `apps/api/prisma/{schema.prisma,migrations,seed.ts}`, `apps/api/tests`, `apps/web/{app,components/ui,features,lib,public}`, `packages/{shared,validation,config}`, `docs`, `contracts`, `assets`, `.github/workflows`, `infra`, root package/workspace configs and lockfile. Each API feature contains route, controller, service, repository, schema and tests only where justified. Worker process separate from API process but same monorepo/DB.


---