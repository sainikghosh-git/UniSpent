# UniSpent — Implementation Progress

**Started:** 15 December 2026  
**Status:** Phase 2 backend implemented. Live acceptance pending. [Identity checks and Phase 3 handoff](PHASE_2_IDENTITY.md)

## Phase Status

| Phase | Work | Status | Evidence |
|-------|------|--------|----------|
| 0 — Compatibility | Neon, runtime and dependency verification | Complete for development | Development isolation, direct/pooled TLS and Prisma commit/rollback passed. Detailed proofs phased. |
| 1 — Foundation | npm workspaces, API strict TS, configs, logging, health, migrations, shared schemas, CI | ✅ Complete | Build/lint/typecheck/test pass; 2 migrations applied on Neon dev branch; /health+/ready verified live; audit 0 vulnerabilities |
| 2 — Identity | Provider adapter, profiles, onboarding, preferences, session checks, categories | Partial | Development migration and isolated checks pass. Brevo delivery and real account flows outstanding. |
| 3 — Financial Core | Ledger, wallets, opening balance, expenses/income, transfers/refunds, presets, revisions | ⬜ Not started | — |
| 4 — Planning | Allowance cycles, budgets/safe amount, savings, recurring worker, forecast, analytics | ⬜ Not started | — |
| 5 — Social | Friend requests, guest contacts, groups, split math, confirmation, partial settlements | ⬜ Not started | — |
| 6 — Intelligent Input | Rule categorization, AI parser, receipt extraction, batch confirmation, private storage, quotas | ⬜ Not started | — |
| 7 — Services | Notification/outbox, export/report, feedback, admin, erasure/export job, monitoring | ⬜ Not started | — |
| 8 — Staging + Backend Audit | Connect to approved staging, real email/Google/storage/DB, verify all | ⬜ Not started | — |
| 9 — Frontend | Approved brand, marketing/auth/onboarding, dashboard, every module, responsive UI | ⬜ Not started | — |
| 10 — PWA + Release Audit | Install, camera/share fallback, offline shell, privacy/cache, performance, legal pages | ⬜ Not started | — |
| 11 — Beta | Real student opt-in, usability study, feedback, stability, fixes | ⬜ Not started | — |

## 15 December 2026 — Phase 2 identity

- Initialized local Git and checkpointed Phase 1 as `6dfbf8a`. Both root env files excluded, mode 0600. Kept the pre-existing recovery archive untracked. No remote push, new dependencies, lockfile edits, frontend work or production access. Development-only Auth settings added to ignored local configuration without printing credentials.
- Official Neon plugin provisioned Better Auth on development root `br-gentle-truth-bib76wi8` only. Verified email/password, mandatory signup OTP, no automatic login after verification, reset session revocation, localhost origins on 3000 and 4000, shared Google, shared email and Data API off. Checked branch and endpoint separation. No production query. Live EdDSA JWKS and shared Google redirect URI confirmed.
- Changed apps/api/src app, server, config, health and middleware plus modules/identity. Added provider routes, session and JWT verification, structured redaction, account/IP throttles, issuer and subject checks, default opt-in preferences, 12 expense and 6 income categories, ownership checks, optimistic edits, idempotent onboarding and categories. Updated packages/shared and packages/validation schemas, config/api.env.example and CI generation.
- Updated apps/api/prisma/schema.prisma and applied only 20261215000002_identity via guarded development prisma migrate deploy. Two prior migrations unchanged. Custom Phase 1 generated output masked the installed client and caused a generation failure. Moved only generated cache aside, restored standard output, npm run db:generate passed repeatedly. Supersedes the old generator note below.
- Tests in apps/api/tests/{health,identity,neon-live}.test.ts and interactive mail-acceptance.mjs. See [exact commands](PHASE_2_IDENTITY.md). Sandbox initially denied socket binding. Reruns with local networking passed. Corrected an invalid fixture log level and mocked the DB cleanup in local tests. A shared auth bucket returned 429 after consecutive suites. Used separate loopback IPs for DB and live tests, retaining the actual limiter.
- Final npm run build, npm run lint, npm run typecheck, npm audit passed with zero vulnerabilities. npm test passed 12 with 5 opt-in cases skipped, including the local readiness test allowing an unavailable DB. TEST_NEON_DB=1 suite passed 12 with 1 local rate test skipped. Real development PostgreSQL exercised concurrent bootstrap, private defaults, conflicts, preferences, disabled accounts, two-user isolation, category versions and onboarding replay. Cleaned synthetic profiles. Provider responses in this suite were simulated with test-signed EdDSA tokens.
- TEST_NEON_AUTH=1 passed 1 live suite. Real readiness 200, invalid session, credentials, verification link, OTP and reset denied, Google challenge and 302 to Google with state. No successful live sign-in or consent claimed. Automated registration, resend, verification, expiry, recovery, callback and logout with residual JWT are fixture evidence. Real inbox delivery, valid and expired email proof, login, refresh, revocation, OAuth consent and linking remain open. Neon still showed shared SMTP on last inspection.
- Updated contracts/openapi.yaml and contracts/postman/collection.json, added contracts/auth.yaml, docs/PHASE_2_IDENTITY.md, updated docs/DECISIONS.md and this record. Python YAML/JSON checks resolved schema references, compared all 107 application operation IDs/methods/paths to Phase 1, counted 10 companion Auth operations, 23 Postman requests and 83 unchanged financial vectors. Postman and financial workflows were not executed. node --check passed for the interactive mail test.
- Next owner steps are linked above. Once live identity acceptance passes, Phase 3 starts with reviewed ledger constraints, atomic wallet openings against opening equity, integer-paise balance, authorization, concurrent idempotency and rollback tests. No frontend until backend approval.

## Decisions Tracker

See `docs/DECISIONS.md` for full list. Key confirmed (C) decisions:
- C: UniSpent name, approved wallet logo, navy/emerald/mint brand
- C: Indian students, INR, free, website → PWA → native
- C: Core + differentiators, all pages, Smart Scan, bill splitting, email+Google, light/dark
- C: Custom backend first, Node/Express/TS/PostgreSQL/Prisma. Neon replaces InsForge. Brevo email, Render and Vercel later.

Key blocking (B) decisions requiring owner approval:
- B: Staging isolation, verified sessions, Google/Brevo, private storage and restore proof
- B: AI model/provider, data terms, fair-use ceilings, latency, costs
- B: Privacy, age eligibility, retention/deletion, AI disclosures, India data-law review
- B: Production hosting provider, server cost/region, email deliverability, backup RPO/RTO
- B: Trademark/domain availability

## 15 December 2026 — Development setup and handoff

- Updated docs/NEON_COMPATIBILITY_REPORT.md, docs/DECISIONS.md and docs/PROGRESS.md. Created docs/BACKEND_HANDOFF.md and owner-only ignored .env.local and .env.migration.local. No application modules, repository packages or production changes.
- Neon Console schema-only creation succeeded after Chrome retry. Plugin confirmed development root br-gentle-truth-bib76wi8, no expiry, no Auth service, nine empty Auth tables, zero buckets and Data API disabled. Created SQL roles unispent_migrate and unispent_api plus private unispent schema. Initial password provisioning required a server-generated bootstrap before Neon rotation. Only development credentials stored locally.
- Approved brew upgrade node updated 26.11.1 to 26.15.0 with required dependencies. node -v and npm -v returned v26.15.0 and 11.21.3. See prior registry evidence below. npm view version/engines/peerDependencies checks reused cache and online fallback. Prisma CLI latest 8.0.0-rc.43 excluded. Matching stable CLI/client/adapter-pg 7.10.1 and pg 8.23.1 selected for temporary tests.
- Temporary npm install --package-lock-only --ignore-scripts and npm audit reported three High entries (prisma, @prisma/config, effect) from [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw). npm view effect@3.22.6 version engines peerDependencies confirmed patched 3.x. Temporary override from 3.20.0 to 3.22.6, lock refresh, npm audit --audit-level=high and npm ci --ignore-scripts passed with zero findings, 156 packages installed outside workspace. Reassess before project install. No force fix.
- prisma generate and node probe.mjs initially hit sandbox ENOTFOUND, then passed with network access. Both pg connections verified TLS 1.3 and restricted roles. API CREATE denied 42501. PrismaPg pooled transaction committed ID 1, then ID 2 was visible inside the second transaction and absent after forced rollback. Direct read returned only ID 1. Probe removed. prisma db execute --stdin confirmed migration role and absent test table. No full migrations, application suite or feature tests yet.
- stat confirmed both local files 0600. git check-ignore -v using copied rules in a temporary repository matched both. Workspace itself has no .git. Downloads targeted the approved budget, total network bytes unmetered.
- Next: OpenCode aligns provider docs and starts Phase 1 foundation. No owner action for that step. Deferred identity, email, storage, jobs, staging, backup and security gates are listed in the handoff.

## 15 December 2026 — Phase 1 foundation complete (Neon)

- Infrastructure revision done: AGENTS/PRD/README/IMPLEMENTATION_PLAN/BACKEND_PLAN/DATABASE_DESIGN/SECURITY/TESTING/DEPLOYMENT/env templates/prompts switched InsForge→Neon (historical audit reports preserved).
- Scaffolded npm workspaces monorepo: apps/api (Express 5.3 strict TS, Zod env, Pino redacted logging, Helmet/CORS, requestId, rate limits, error envelope, Neon Auth JWT middleware via JWKS/EdDSA, PrismaPg adapter), packages/shared (Zod schemas), packages/validation (request schemas). Health/readiness endpoints live.
- Prisma schema (30 models, schema `unispent`) generated; baseline migration applied to Neon dev branch `br-gentle-truth-bib76wi8` via migrate diff (migration role lacks CREATEDB, so no shadow DB) + grants migration for `unispent_api`. `migrate status`: up to date (2 migrations). Production branch untouched.
- Verified: `npm run build` ✅, `typecheck` ✅, `lint` ✅, `npm test` 3/3 health tests ✅, `npm audit` 0 vulnerabilities (effect override 3.22.6 for GHSA-7589-6fvf-x4pw; vitest 5.1.2; uuid 11.1.1). Live smoke vs Neon pooled: GET /health 200, GET /ready 200 `{database:true}`, unknown route 404 envelope.
- Known quirks: Prisma 7 generator output must be `../../node_modules/@prisma/client` (apps/node_modules) in this workspace layout; after `npm install` re-run `prisma generate`. Enums need `@@schema` inside enum block.
- Next: Phase 2 identity (Neon Auth provisioning on dev branch only, Brevo SMTP, Google OAuth, profiles/onboarding). No frontend.

## Historical record — superseded where the setup above differs

## 15 December 2026 — Neon read-only review

- Created [NEON_COMPATIBILITY_REPORT.md](NEON_COMPATIBILITY_REPORT.md) and updated docs/PROGRESS.md only. The InsForge spike and Docker steps are superseded. No application code, package, contract, credential or external configuration changes.
- Official Neon plugin confirmed Free, Singapore, PostgreSQL 18 and default production branch. Auth verification and reset revocation off, shared Google and mail, no trusted domains, one private bucket, Data API off for Auth DB. Snapshot schedule needed a branch ID and returned empty on retry. No triggers. No SQL or account/file access. Database restore excludes objects.
- node -v and npm -v returned v26.11.1 and 11.20.0. Official release index and security notes confirm 26.15.0 Active LTS patch. npm view prisma version engines peerDependencies --json initially failed ENOTFOUND in sandbox, succeeded with network access. npm view prisma dist-tags --json showed latest 8.0.0-rc.43 and prev 7.10.1. npm view prisma@7.10.1 version engines peerDependencies --json and registry /latest reads for client, adapter-pg, pg, express, typescript, zod and pg-boss gave the candidate matrix in the report. Node 26 runtime support still needs proof. No install, lockfile audit or build.
- Local inventory via grep counts in PRD and OpenAPI and Node Object.keys counts per financial vector category returned 26 groups, 107 operation IDs and 83 vectors. Reused OpenCode structural checks. No financial, Postman, integration or delivery tests ran. git status --short failed because this workspace has no Git repository.
- Next milestone requires owner approval for an empty isolated target, scoped test credentials, controlled inboxes and patched runtime. Prove identity, role/API denials, migration and transaction behavior, signed receipt access, job recovery and coordinated restore. Resolve quota and backup decisions before infrastructure revision. Phase 1 and frontend remain closed.

## Historical OpenCode Phase 0 summary

Provider and package recommendations below are historical. The Neon report takes precedence for current actions.

### Environment
- Node.js: v26.11.1 (pre-LTS) → **Must upgrade to 26.15.0** (4 HIGH CVEs fixed)
- npm: 11.20.0 ✅
- Git: 2.55.0 ✅
- Docker: **Not installed** — requires ~3 GB download (Docker Desktop or Colima)
- PostgreSQL: **Not installed** — available via Homebrew

### Earlier dependency candidates (compatibility unproven)
- express 5.3.0, typescript 7.0.2, prisma 8.0.0-rc.43, zod 4.6.7
- pg 8.23.1, pg-boss 12.42.1, pino 10.4.0, helmet 9.0.0
- tesseract.js 7.0.0, pdfjs-dist 6.5.438, recharts 3.11.3
- vitest 5.1.2, supertest 7.3.2, playwright 1.66.0

### InsForge Compatibility (documentation verified)
- Self-hosted Docker Compose: ✅ Multi-arch ARM64 images available
- Local resource requirements: ~250 MB idle (4 services)
- Auth: JWT via JWKS; Google OAuth; email verification/recovery via SMTP
- Storage: Private bucket `unispent-receipts`; signed URLs; S3-compatible or local
- Version pinning recommended: `v2.3.5` via pin.yml overlay
- Cloud closure: 31 March 2027

### API Contract
- OpenAPI 3.1: 84 paths, 107 ops, 76 schemas — **structurally valid**
- Postman: 7 smoke requests with tests — starter only
- Financial vectors: 83 vectors, 10 categories — **all balanced/validated**

### AI Feasibility
- Local-first: Tesseract.js (eng,hin) + pdfjs-dist + Zod rules
- LLM fallback: Provider-independent adapter; GPT-6 Luna / Claude Haiku 5.5 leading candidates
- No credits purchased; owner approval required

### Risks Identified
- Node.js 26.11.1 missing security patches (High)
- InsForge self-host capabilities untested (5 B decisions)
- AI provider data retention / India DPDP compliance (launch blocker)

### Changed files in the earlier session

- Created `docs/PHASE_0_REPORT.md` with full verification results
- Updated `docs/DECISIONS.md` with 6 new verified decisions (Node LTS, Docker/Colima, InsForge resources, version pinning, AI provider adapter, AI data privacy, financial vectors, API contract)
- Updated `docs/PROGRESS.md` with Phase 0 verification summary

### Development planning and analytics checkpoint
- Added finance planning, recurring, math and ledger analytics routers, wallet/cycle onboarding and privacy flags. Budget and dashboard reads use posted amounts. Forecast uses completed local days.
- Build and lint passed. TEST_FINANCE=1 development Vitest filter planning|recurring passed 2/2 with a fixture identity and real PostgreSQL. Covered reservation races, release cap, excluded wallets, cycle uniqueness, underfunding, dashboard totals, simulated purchase, pause/skip/edit and duplicate confirmation. Live auth acceptance still open.

### Shared finance, receipt and review checkpoint
- Applied development migrations 202612160002_social and 202612160003_privacy. Added group invitations, sharing, settlement, Smart Entry, OCR draft confirmation and private storage. Tests disable synthetic profiles instead of requiring deletion rights.
- Development Vitest filters consent, private storage and draft review each passed. Initial signed GET returned 403 with write scope. A separate read-only signing credential fixed this. Verified PNG upload, unauthenticated denial, authorized byte equality, cross-account denial and deletion. Synthetic accounts exercised concurrent partial settlement, reversal, failed-payment blocking, duplicate references, idempotent batch save and rollback. No live LLM or real owner auth acceptance yet.
