# UniSpent — Implementation Progress

**Started:** 15 December 2026  
**Status** — Local web integration in verification. Live identity acceptance and staging open. [Backend handoff](BACKEND_HANDOFF.md)

## Phase Status

| Phase | Work | Status | Evidence |
|-------|------|--------|----------|
| 0 — Compatibility | Neon, runtime and dependency verification | Complete for development | Development isolation, direct/pooled TLS and Prisma commit/rollback passed. Detailed proofs phased. |
| 1 — Foundation | npm workspaces, API strict TS, configs, logging, health, migrations, shared schemas, CI | ✅ Complete | Build/lint/typecheck/test pass; 2 migrations applied on Neon dev branch; /health+/ready verified live; audit 0 vulnerabilities |
| 2 — Identity | Provider adapter, profiles, onboarding, preferences, session checks, categories | Partial | Development migration and isolated checks pass. Brevo delivery and real account flows outstanding. |
| 3 — Financial Core | Ledger, wallets, opening balance, expenses/income, transfers/refunds, presets, revisions | Development verified | Ledger and concurrency evidence below |
| 4 — Planning | Allowance cycles, budgets/safe amount, savings, recurring worker, forecast, analytics | Development verified | Planning, recurrence and dashboard tests |
| 5 — Social | Friend requests, guest contacts, groups, split math, confirmation, partial settlements | Development verified | Consent and settlement scenarios |
| 6 — Intelligent Input | Rule categorization, AI parser, receipt extraction, batch confirmation, private storage, quotas | Partial | Local parsing and private PNG verified |
| 7 — Services | Notification/outbox, export/report, feedback, admin, erasure/export job, monitoring | Partial | Delivery and retention gates open |
| 8 — Staging + Backend Audit | Connect to approved staging, real email/Google/storage/DB, verify all | Partial | Development audit only. Staging pending |
| 9 — Frontend | Approved brand, marketing/auth/onboarding, dashboard, every module, responsive UI | In verification | [Screen map](frontend/API_MAP.md) |
| 10 — PWA + Release Audit | Install, camera/share fallback, offline shell, privacy/cache, performance, legal pages | Partial | Browser checks, device and release gates pending |
| 11 — Beta | Real student opt-in, usability study, feedback, stability, fixes | ⬜ Not started | — |
## 16 December 2026 — Backend verification checkpoint

Resumed a clean workspace at 3dc5489 after checkpoints e133333 (immutable journals), a7b1d10 (planning), b9dc097 (shared finance and storage) and 2062629 (services and test harnesses). Preserved README work, history, lockfile, branding, all 26 groups, 83 vectors, 107 application operations and 10 dashboard data sources. Only development br-gentle-truth-bib76wi8 was used. No packages installed, production changes, frontend work, pushes or deployment.

### Evidence and recovery

- The saved full Vitest run passed health, identity, live Neon negative/discovery/Google initiation and vector files. Finance passed 9 of 10 scenarios. Its sole failure was a stale occurrence assertion. Initial HTTP coverage was 99/107. No successful full rerun is claimed. The owner requested focused resumptions only.
- One resumed setup timed out reaching pooled PostgreSQL. Local readiness recovered to 200. Fixed both recurring assertions to use the public amountPaise field and omitted transactionId before payment. Latest focused scenarios passed for recurring crash rollback, double counting, administration, recent-session deletion request, allowance revisions, refund reversal, Postman walkthrough, exact journals and notification replay. Positive admin and deletion paths use fixture authentication and simulated revocation. Synthetic profiles are disabled after tests.
- Combined [operation matrix](API_COVERAGE.md) shows a 2xx observation for all 107 operations. The opt-in contracts.ts checker uses Python 3 with PyYAML and the existing Ajv installation, storing only status codes and schema errors under ignored tmp. Tests checked observed JSON, paths, method names and templates, not exhaustive schema or negative-path conformance. The saved and resumed captures contained no reported schema errors. The Postman consistency test passed. Twelve ledger templates executed against Express via Vitest. Neither native Postman nor Newman ran.
- The existing 60-case vectors file passed. Of the 83 source entries, 56 have individual vector tests. The other 27 are grouped real PostgreSQL scenarios below. The file also checked inventory, parsing, provider fallback and file/export validation. New ambiguous UPI and privacy checks passed separately. A mocked Brevo worker test passed after replacing incomplete environment mocks with validated synthetic settings. No live AI, OCR engine or application email result is claimed.
- Development migration status reported up to date. A separate SHA-256 check found a missing CREATE SCHEMA IF NOT EXISTS line in the tracked Phase 1 init SQL. Restored that line locally and matched the applied hash byte for byte. All seven SQL files now correspond to the applied checksums. No DB history changes or migration reapplication. Aggregate development check found zero invalid journals.
- npm run build, npm run typecheck and npm run lint passed. Corrected the lint finding for an inline Prisma type import. npm audit reported zero known vulnerabilities. Pattern scan over seven existing revisions found no matches for the tested key, URL, token and private-key patterns. This is a limited check. Environment and test scratch files are ignored.
- Changed paths include apps/api/src/modules/finance, env config, worker, initial SQL restoration, apps/api/tests, config/api.env.example, contracts/openapi.yaml, README, DECISIONS, PHASE_2_IDENTITY, this file, BACKEND_HANDOFF and API_COVERAGE. Some service and test files were formatted from the previous checkpoint.

### Financial vector index

Numbering follows tests/financial-vectors.json in source order. Run apps/api/tests/vectors.test.ts together with finance.test.ts for full coverage. There are 83 covered cases across runs, not 83 independent live tests.

| Grouped IDs | PostgreSQL evidence in finance.test.ts |
|---|---|
| 23, 46, 82, 83 | Concurrent settlement requests and confirmation, guest denial, no participant posting before consent |
| 33–35, 70 | Worker interruption and replay, occurrence uniqueness, pause, skip, edit and explicit posting |
| 41–44, 65 | Opposing transfers, competing expenses, identical key and conflicting payload |
| 45, 48, 52, 53, 60, 79–81 | Concurrent reservation, completion, underfunding, cycle uniqueness, out-of-period posting, category mismatch and wallet exclusion |
| 63 | Cross-owner posting rejected at database boundary |
| 64, 66, 67 | Duplicate reversal, unauthorized wallet and cumulative refund denial |
| 72, 73 | No draft write before confirmation and expiry denial |

The additional exact-amount scenario reconciled V1–10 directly against committed posting lines, checked V11 refund rejection, V48 remaining funds and a zero-share correction. Debit-positive and credit-negative journal lines are intentional. V78 rejects zero postings and negative unsigned transaction inputs.

### Reproduction

Run from the repository root with a clean process environment. The opt-in command below is for a future full verification, including the tests that were intentionally not repeated during resumption. The local throttle test is only enabled without TEST_NEON_DB.

```sh
npm run build
npm run typecheck
npm run lint
npm test
TEST_CONTRACT=1 TEST_NEON_DB=1 TEST_NEON_AUTH=1 TEST_FINANCE=1 node --env-file=.env.storage.local --env-file=.env.local node_modules/vitest/vitest.mjs run --root apps/api
npm audit
```

For the focused checks run the same Vitest entry point with TEST_CONTRACT=1 TEST_FINANCE=1 and tests/finance.test.ts -t followed by the scenario name. The filters used were recurring replay, scoped administration, twelve Postman, posted allowance, matches V1, and feedback and read-all replay. Also ran tests/postman.test.ts, tests/mail-worker.test.ts and the additional ambiguous UPI case in tests/vectors.test.ts.

### Scope and final audit

| Feature groups | Development status |
|---|---|
| F01–02 | Identity and onboarding implemented. Live owner acceptance pending. |
| F03–09 | Transactions, wallets, allowance, budget, analytics, savings and recurring supported. No live scheduler. |
| F10–11 | Connection, group, guest, split, dispute, settlement and reversal flows exercised. No automatic guest conversion. |
| F12–14 | Rule parsing, consent controls, structured adapter, category suggestions, review and storage. Provider terms and representative OCR evaluation open. |
| F15–19 | Forecast, simulation, lifestyle, recap, calendar and favorites available. |
| F20–22 | Preferences, notifications, export and privacy controls. No real app mail delivery. Client masking remains a frontend obligation. |
| F23–25 | Private responses use no-store. PWA, offline shell and fictional resettable demo remain client work. F24 settings and support implemented. Account deletion stops at blocked access and pending review. |
| F26 | Deny-by-default aggregate metrics and feedback access. No administrative wallet or receipt reader. |

Reviewed auth/session boundaries, grants, writes, group locks, uploads, exports, jobs and rate limits. Fixed reversed refund totals, explicit received allowance, stale recurring assertions and date filters, reversal of a confirmed zero share, notification replay, push flag parsing, additional UPI failure markers and raw lock retry classification. Limited email retry age to avoid delayed duplicates. Private storage proof covers a synthetic PNG only. File checks are structural and do not constitute full PDF validation or malware scanning. Production review must address upload corpus testing, unbounded per-owner list/export memory use, single-process limits, proxy and worker isolation, email quotas, restoration, retention, guest handling and deployment. No claim of security certification.

**Resume here** — [Complete the owner acceptance sequence](BACKEND_HANDOFF.md#identity-acceptance) and record status-only results. Owner confirmed SMTP and Google configuration only. Before acceptance, a branch-only aggregate query showed no provider users, sessions or actual-issuer profiles. The local helper was restarted and HTTP 200 verified. After live acceptance resolve external and policy gates and obtain staging approval. Keep frontend implementation gated.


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

## 16 December · Web foundation
Owner authorized frontend development on the isolated environment while acceptance remains open. This supersedes the earlier frontend freeze for local work only. Read Stitch's design system and HTML variants, Expo section layout references (15 reduced screenshot captures including the separate JPEG for section 07), and the supplied dashboard reference. No third-party reference code imported. Existing approved logo trimmed for display. Generated campus photos and wallet illustration converted to WebP.

Added apps/web workspace with App Router, public routes, isolated demo, auth UI, account shell, request and UI utilities, manifest and offline-only fallback. apps/api/src/modules/identity/authRoutes.ts now redirects to APP_URL/auth/callback only for explicitly trusted origins with original API fallback. Updated identity assertion. npm run typecheck -w apps/web passed at this stage. Callback and browser verification pending. Next implement onboarding, dashboard and financial workflows, then gates. No deployment.

Checked npm view version, engines, peerDependencies and homepage for each direct web dependency before installation. Exact versions in apps/web/package.json and package-lock.json. [Node 26.15 LTS](https://nodejs.org/en/blog/release), [Next installation](https://nextjs.org/docs/app/getting-started/installation), React 19.3.1 peers, [local OCR](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md) and [PDF.js advisory](https://github.com/mozilla/pdf.js/security/advisories/GHSA-hq66-cqwq-w95j) reviewed. PDF.js 6.5.438 uses text extraction without a scripted viewer. Registry refresh resolved stale @next/env metadata. npm install -w apps/web --ignore-scripts added 86 packages. No browser binary installed.

## 16 December · Local full-stack verification

Frontend implemented for development with external acceptance pending. Resume from [web handoff and owner checklist](frontend/WEB_HANDOFF.md) and [107-operation map](frontend/API_MAP.md). The existing 26 groups, 83 source vectors and 10 dashboard requirements remain in force. Foundation checkpoint 3eb1df5 follows backend eece976.

- Added apps/web/app routes, components, lib, tests, browser configuration, public assets and build-time local reader setup. Added apps/api/tests/web.test.ts for synthetic browser-to-Express integration. Updated contracts/auth.yaml, README, DECISIONS and BACKEND_HANDOFF for the trusted callback and new development scope. All original lockfile package versions unchanged.
- npm run build and npm run build -w apps/web passed, with 38 static outputs and a dynamic invitation route. Workspace typecheck and lint passed. npm run test -w apps/web passed 3/3. npm audit reported zero findings. A pattern check of browser JS found no database URL, named server credential markers, private key marker or production branch ID.
- TEST_NEON_DB=1 TEST_FINANCE=1 TEST_CONTRACT=1 with both development env files passed 93, skipped 2 in 274.73 s before adding the separate web test. Skips were the opt-in provider smoke and local-only throttle case. The real PostgreSQL suite exercised protected receipt storage, ledger concurrency, shared payments, contract checks and synthetic identity flows. No new positive Neon Auth results supplied.
- npm run test:browser -w apps/web passed 2/2 in Chrome. Tested keyboard skip focus, reduced motion, light/dark switch, mobile menu, public page loads, demo add/reset and network isolation, service worker offline navigation and axe checks on home, demo, login, signup and contact. Separate signed-out /me returned 401, /ready returned 200 and /app redirected to session expired.
- TEST_WEB_DB=1 focused browser integration passed 1/1 in 70.02 s. Isolated identity with real development DB and Express. Covered onboarding, two wallets, income, expense, allowance, budget, reserve, all ten dashboard containers, masked and dark presentation, sound preference persistence, mobile navigation, reports PDF and CSV, Smart Entry, transfer, refund, PNG OCR and reviewed confirmation, guest/group creation, equal-share preview and bill save. Axe checks on the populated dashboard passed on desktop light and mobile dark. No claim that all 94 direct UI operations were separately exercised in a browser.
- Inspected desktop and mobile screenshots. Corrected headline spacing, dark logo presentation, small viewport totals, compact controls and dashboard hit areas. Removed contrast reduction during entrance motion. Fixed test navigation races and an assumption that the funded wallet sorts first. Home and populated dashboard had no document overflow at 320, 360, 375, 390, 414, 430, 768, 1024, 1280 and 1440 px. Additional 390px touch emulation on localhost with 4x CPU slowdown measured 484 ms LCP, 0 CLS and 529,788 resource transfer bytes in one run before final polish. Cache contained only /offline.html and /192.png. This is a local sample, not field data.
- Next verify inbox, Google linking, recovery revocation, real-device install and camera, diverse PDF/image uploads, sound perception and assistive technology. Resolve limited list filters and picker sizes, production credentials and topology, retention/legal decisions, application mail, optional AI approval, job scheduling and staging recovery before release. No production resources, remote pushes or deployments used.

## 2026-12-16 — Entry, Smart Scan and help refinement after 8f11990

- Changed apps/api/src/modules/finance/{parser,routes,support}.ts, API vectors and web tests, contracts/openapi.yaml and contracts/postman/collection.json. Transaction payment method and notification read state apply before pagination. Preserved the ledger rules, 83-vector inventory and 107 operations.
- Changed apps/web/app, components, lib, tests/scan.spec.ts and public, plus docs/frontend/WEB_HANDOFF.md. Added wallet setup, balances, quick amounts, transfer and linked refund access, opt-in receipt attachment, explicit scan review, actionable error focus, insufficient-funds recovery and save feedback. Kept date-only transactions. Search follows wallet/category cursors and retains selection on clear. Hid the mobile dock during entry to avoid covering actions. Refined auth guidance without revealing account existence.
- Added searchable help, feedback navigation, animated FAQ answers and 16 original optimized WebP illustrations. Used the 21st.dev reference for the icon strip, angled showcase and hover treatment. Some preview media/fonts were unavailable. Retained wallet branding, palette and dashboard.
- Scan defect reproduced in text parsing. Joining lines lost context and loose numeric matching could treat identifiers or unrelated totals as payments. Scan parsing now requires monetary context, excludes unrelated lines and leaves ambiguous amounts unset. Local OCR scales and normalizes contrast, handles dark backgrounds and uses word positions and confidence. No original failing owner image was available to confirm its exact extraction path.
- Targeted High-reasoning OCR review if failures persist. Compare redacted crops with known amounts and local token boxes, especially split currency/digit columns, missing rupee signs, altered digits and balances beside payments. A single plausible misread can survive filtering. Keep manual review mandatory. Do not infer provider-wide accuracy from synthetic English fixtures.
- Passed API and web builds, npm run typecheck, npm run lint, web unit tests (3), public Chrome tests (2), Postman consistency (1) and npm audit (zero findings). Focused Vitest vectors and identity run passed 92, skipped 4 database-dependent cases. Includes 22 synthetic scan text cases. Local throttle checked separately from live provider acceptance. No full backend suite rerun.
- TEST_WEB_DB=1 Vitest tests/web.test.ts passed 1/1 in 74.63 s with synthetic identity, real Express and development Neon. Covered onboarding, insufficient funds rejection and recovery, filters, income/expense, transfer/refund, budget, reserve, ten dashboard charts, privacy/dark, group bill, reviewed PNG OCR, exports and dashboard accessibility. Checked Add at 320, 360, 375, 390, 414, 430, 768 and 1280 px. After selection polish, Playwright scan.spec.ts passed 1/1 with mocked account responses and real local OCR. Checked first-wallet dialog, wallet and category 101 selection after clearing search, and two synthetic light/dark PNGs with balance distractors. Initial mock omitted required pagination metadata and was corrected.
- Next obtain real device, image/PDF and assistive technology acceptance. Live Brevo delivery, registration and verification, recovery and session revocation, Google consent/linking and live onboarding remain unconfirmed. Resolve privacy, retention, job scheduling, application mail, AI approval, staging recovery and production configuration before launch. No production changes or deployment.

## 2026-12-16 — targeted refinement after d534ab9

- Recovered current scope, API map, identity and accounting rules, Stitch design guide, supplied 15-section brief and local 21st.dev preview captures. Preserved the newer Next guide checkpoint, palette, assets, Help, dashboard charts, 107 operations, 83-vector inventory, migrations and ledger logic.
- Confirmed in apps/api/src/app.ts and middleware that the pre-authentication write limiter counted reads by IP. Before the change the isolated 31st GET /me returned 429 instead of 401. The old browser test masked this with a 500-write override. Separate 180/minute GET/HEAD bucket, unchanged 30 writes/minute and auth limits. The guarded browser test now uses 30. Updated middleware, modules/identity, contracts/openapi.yaml and API health, identity and web tests. Actual remaining database delays and valid provider Retry-After values replace the blanket 60 seconds. Scoped response headers aid diagnosis. The original incident has no captured response. No live Neon Auth limit was deliberately triggered.
- Updated apps/web/lib/api.ts and account.tsx, components/{auth,ui/index,preferences,marketing,shell}.tsx, app/globals.css and tests/refinement.spec.ts. Added scoped cooldowns, callback and submit locks, local accepted-resend guard, no focus retry on a limited profile, Settings sections and private report previews. Editing report filters discards stale exports. Replaced barely perceptible tilt with scroll-linked perspective, chart growth, image reveal, depth, stagger and CTA movement. Added 200 ms route feedback, active navigation and targeted hover states. See frontend/WEB_HANDOFF.md.
- Passed npm run build -w apps/api and apps/web, npm run typecheck, npm run lint, npm run test -w apps/web (3), npm audit (zero findings). Vitest health, identity, vectors and Postman 98 passed with four database cases excluded locally. TEST_NEON_DB=1 identity 13 passed with the local-only throttle excluded, exercising those four on guarded development Postgres with synthetic identity responses. TEST_FINANCE=1 focused draft review 1 passed including duplicate receipt, failed UPI, rollback and expiry. Fourteen unrelated finance tests excluded by name.
- Playwright production Chrome 7/7 including synthetic cooldowns, interaction oscillator on/off, settings history, report invalidation, dark/light synthetic OCR, public accessibility and offline. TEST_WEB_DB=1 TEST_WEB_ALT_PORT=1 web integration 1/1 in 75.32 s after an initial fixture timeout and narrowing a nonunique selector. Synthetic session, real development DB and Express. Verified PDF income 2000.00 and net expenses 12.34, CSV corresponding gross rows and description, dashboard, settings and report axe checks, ten charts, insufficient funds, scan review, transfer, refund, budget, reserve and split. Final focus and label polish covered by the web checks. No broad backend rerun.
- Inspected Chrome frames at six scroll positions and route movement. Checked 320, 360, 375, 390, 414, 430, 768 and 1280 px with synthetic settings, reports, Help, scan, login and home, plus entry and dashboard integration. No horizontal document overflow observed. Confirmed dev homepage twice after final build with no page/console errors or HTTP failures. Restarted only the workspace development API on 4000 and verified unauthenticated /me still rejects with 401 and read limit 180.
- Next verify real device touch, keyboard, audio perception, assistive technology, owner-redacted OCR variants, Brevo delivery, verification, login, recovery, session revocation, Google consent/linking and live onboarding. Keep staging proxy limits, cross-instance enforcement, privacy/retention, scheduling, mail, AI controls, recovery and production configuration gated. No deployment or remote Git action.

## 2026-12-16 — final product refinement after 6a872da

- Public pages always offered sign-in and protected tabs treated every session change as expiry. Provider Expires-only cookies lost persistence in relay. Corrected apps/web/lib/account.tsx, components/auth.tsx, marketing.tsx and apps/api/src/modules/identity/provider.ts. A real owner session was unavailable. The provider cookie format and cause of any actual session loss remain unconfirmed.
- Updated apps/web/app metadata, manifest, [info], globals.css, public icons, service worker and two original WebPs. Added components/depth.tsx, daily-balance.tsx and showcases.tsx. Expanded the homepage using the supplied 21st.dev section and preview captures for composition, without importing Expo source. The former 502px square auth image was cropped to cover a tall pane. New landscape illustrations are fitted without cropping. Preserved Help and dashboard layout. Refined components/activity.tsx, dashboard.tsx and cursor indicators. See docs/frontend/ASSETS.md and WEB_HANDOFF.md.
- API and web production builds, workspace typecheck and lint passed. Web unit tests 3/3. Focused Vitest health, identity, vectors and Postman checks 99 passed, four PostgreSQL identity cases gated in that run. Added synthetic provider lifetime checks in apps/api/tests/identity.test.ts. Prior authenticated DB identity results remain separate. npm audit found zero vulnerabilities. No new dependencies or financial rules.
- Chrome Playwright production run 9/9 including apps/web/tests/session.spec.ts, public, refinement and scan. Public 3/3 passed again after requiring rendered content before snapshots and accessibility checks. Active-session redirects, logout and revocation used controlled responses. A separate fresh Chrome profile retained a synthetic Secure HttpOnly cookie across a browser restart. Chrome selected 16px and 32px ICO frames inspected from its isolated icon cache. No claim of live provider persistence or native install validation. Disabled an experimental cross-document transition after Chrome reported InvalidStateError. Retained CSS route entrance and button feedback.
- Guarded TEST_WEB_ALT_PORT=1 TEST_WEB_DB=1 Vitest tests/web.test.ts passed 1/1 in 72.95 s with development PostgreSQL and synthetic identity. Tightened the refund test locator because the added category label also matched Canteen. Covered ledger writes, all ten charts, reports, settings, OCR review, refund, transfer and group split. Duplicate UPI rejection was verified in the previous focused finance run. No repeated full backend audit.
- Inspected light and dark screenshots, recorded section positions, hover transform and reset, calendar day selection and public demonstrations. Home, login, signup, transactions, dashboard, Add, scan, settings, reports and help checked at 320, 360, 375, 390, 414, 430, 768, 1024, 1280 and 1440px with no document overflow observed. Real signed-out localhost checks returned one expected 401 on /me per navigation, no observed 429 or runtime crash. Authentication, real device and operational gates remain in the owner checklist. No production modification, deployment or push.

## 16 December 2026 — Account restoration, wishlist and Notification Centre

- See [persistence acceptance](PERSISTENCE_ACCEPTANCE.md) for the read-only findings, reproducible browser workflow, safe recovery boundary and remaining owner checks. Two distinct completed development profiles, one with financial history. No owner data moved. The original login pairing is unconfirmed. Fixed interrupted setup losing the current step and proposed financial details.
- Applied only additive migration 202612160005_wishlist on br-gentle-truth-bib76wi8 after checking all seven prior migrations. Eight finished migrations confirmed. Updated apps/api/prisma/schema.prisma, src/middleware/auth.ts, modules/identity/routes.ts and finance/{planning,jobs,support}. Added private wishlist staging, replacement and cleanup, setup and savings notices. Existing 107 operations preserved in contracts/openapi.yaml and contracts/postman/collection.json.
- Updated apps/web/lib/{account,api}, components/{setup,shell,dashboard,preferences,notifications,plans,wishlist,showcases,ui/index} and app/globals.css. Shared bell and full-page feed, date groups, state and category filters, safe previews and persisted read actions. Added mask-aware account hints, sign-out cache clearing and setup continuation. Updated apps/api/tests/web.test.ts and added restore.test.ts.
- Passed npm run db:generate, npm run build, npm run build -w apps/web, npm run typecheck, npm run lint, npm run test -w apps/web (3/3) and npm audit (zero reported vulnerabilities). Development Vitest with TEST_NEON_DB=1 TEST_FINANCE=1 TEST_CONTRACT=1 for identity, finance, vectors and Postman passed 113 with the offline throttle test skipped by design. Ran that test separately and it passed. All 107 operations recorded a 2xx status with zero contract errors. Preserved the 83-vector inventory and 26 feature groups.
- Initial Chrome attempts hit a metadata selector and the shared login throttle. Scoped the selector to the form body and ran separately after cooldown. Guarded TEST_RESTORE=1 passed 1/1 in 88.88 s and 1/1 in 91.94 s after adding OCR confirmation, mobile bell and preferences checks. Playwright tests/session.spec.ts passed 1/1. Inspected Chrome desktop, mobile dark, dropdown, empty and error renders. Corrected the unread badge and preferences alignment. Standalone UI failure simulation passed. Restarted the development API with private storage enabled. Local readiness and web route returned 200, unauthenticated feed returned 401.
- Next milestone is owner acceptance with actual email, Google linking and reset revocation. The development workflow passes with synthetic upstream authentication. Production remains gated. No dependencies installed or deployment performed.

## 16 December 2026 — Private staging deployment

- Deployed GitHub staging at 74d5441 to the protected Vercel Preview and free Singapore Render service. No master, production or development branch changes. URLs and rollback are in [staging operations](deployment/STAGING_DEPLOYMENT.md). No automatic production promotion. First Vercel attempt classified production was cancelled during build. Verified Preview-only build guard and Vercel Authentication. Automatic approval review rejected a proposed temporary share link. Used the signed-in Chrome session instead.
- Changes in apps/api/src/app.ts, config/env.ts, middleware/{requestId,rateLimiter}, modules/identity/{authRoutes,provider}, finance/storage.ts, apps/web/app/api/v1/[...path]/route.ts, apps/web/vercel.json and render.yaml. Pinned staging destinations, server-side key and credential separation, protected OAuth callback, cookie allowlist, client address handling, registration closed. Updated config/{api,web}.env.example and docs/deployment/{STAGING_DEPLOYMENT,DEPLOYMENT_RUNBOOK}.md.
- Neon br-odd-salad-bitx6m07 is schema-only without expiry. No app tables before deployment and zero provider users, sessions or accounts. Ran Prisma migrate deploy with in-memory direct owner credentials. P1014 after finance DDL was reconciled only after validating checksum, final database objects and grants. Prisma status current, 8 finished, zero unresolved. Revoked automatic future grants and migration-history access. Verified restricted pooled runtime, Data API off, private bucket, signed byte equality, anonymous 403 and removal of both synthetic probes. After correcting terminal input truncation, the 60-second signed GET returned 403 after 66 seconds and a fresh signature returned 200 with identical bytes.
- npm run build, npm run typecheck and npm run lint passed. Focused Vitest tests/health.test.ts and tests/identity.test.ts passed 15 with 4 development database tests intentionally gated. Hosted Render install, Prisma generation, build, start and port checks passed. Vercel install and Next build passed. Anonymous Preview requests redirected to Vercel SSO. Chrome checks covered protected landing, login, recovery, manifest, health, signed-out session and dashboard redirect. Direct API health/readiness 200, keyless me 403, invalid origins 403, signup 403, unauthenticated private endpoints 401 and Google initiation 200 with protected challenge. Shared Google client retained by owner request.
- Saved the dedicated Brevo SMTP key only in staging Better Auth. Read back branch selection, SMTP host, port 587 and exact Preview origin. Provisioned two unverified, passwordless synthetic identities with approval. Neon SMTP test succeeded and the first verification-code request returned 202 ACCEPTED with no-store. Owner paused account testing before confirming inbox receipt or OTP. No further email requested. Keyed Render auth throttle returned 429 with Retry-After on request 11, independent allowance for a second synthetic client. Actual multi-network forwarding remains unverified.
- Next milestone, when the owner resumes, is hosted verification, recovery and login, followed by Google consent and linking, financial and cross-user acceptance, end-to-end uploads, reports, OCR, mobile and offline behaviour. Worker, retention, restore and production configuration remain release gates. No public release authorization.

## 16 December 2026 — Operational follow-up

- Remote staging a379377 and master f94fe89 verified at start. Both dashboards showed 74d5441. Hosted demo split and protected readiness passed. node scripts/staging-health.mjs returned 200, 200, 403, 302, 302 with Vercel redirects validated. No personal account tests, provider changes or redeploy.
- Added apps/api/src/jobs/operations.ts, worker.ts staging guard and --check, tests/operations.test.ts, scripts/{recovery-drill,staging-health}.mjs, docs/deployment/runner templates, [operational record](deployment/OPERATIONS_ACCEPTANCE.md), staging report update and [tester handoff](testing/EXTERNAL_TESTER_GUIDE.md).
- npm run build, npm run build -w apps/web, npm run typecheck, npm run lint passed. npm audit returned zero findings. TEST_NEON_DB=1 TEST_FINANCE=1 TEST_CONTRACT=1 Vitest identity, finance, health, postman, vectors and mail-worker passed 118, one mutually exclusive throttle case passed separately. 107/107 operations observed 2xx, zero contract errors. 83-vector inventory. Worker checks passed 8/8. Development worker --check found zero journal, overdue cleanup or queue alarms. No live mail worker.
- npm run test -w apps/web 3/3, npm run test:browser in apps/web 9/9, TEST_RESTORE=1 Vitest restore.test.ts with synthetic identities and development PostgreSQL 1/1 including ten plots. Synthetic recovery drill passed for two owners, three journals, two file hashes, tamper rejection and migration/config checksums. No full provider recovery claim.
- Next milestone requires a designated tester and independent runner. No reviewer invited. Scheduled operations, external alert routing, offsite backups, legal/retention decisions, hosted account and physical-device evidence remain open. Production blocked.

## 16 December 2026 — Operational activation and recovery

- See [release evidence](PRODUCTION_READINESS_REPORT.md) for operational checkpoint 3353c41. Render and Vercel still showed 74d5441. New scripts/monitor/index.mjs is active only on Neon staging. First four-hour trigger succeeded. Direct 401 and node scripts/staging-health.mjs passed. scripts/operations/{build,index}.mjs bundled, inspector deployment unsuccessful, manual aggregate check clean on empty staging.
- npm run build, npm run typecheck, npm run lint, npm audit (zero), node scripts/operations/build.mjs and node --test scripts/monitor.test.mjs (3/3) passed. TEST_JOB_DRILL=1 Vitest apps/api/tests/jobs-live.test.ts passed after correcting fixture FK. LOG_LEVEL=fatal node --env-file=.env.local --env-file=.env.storage.local scripts/recovery-drill.mjs --objects passed. Real private object probes cleaned. Separate Free project synthetic snapshot restored into a new branch with exact ownership and balances.
- Snapshot scheduling unavailable. One staging snapshot with approved 30-day expiry verified. Alert email deferred by owner. No user records changed. Remaining work includes hosted worker, independent backups, external device/account acceptance, privacy decisions and the separate High-reasoning security and financial review.

## Security, finance and operations release review · 16 December 2026

- From 1326767, aef3361 corrected overdue recurring obligations and destination-wallet report filters in apps/api/src/modules/finance/{analytics,recurring,exports}.ts. Added PostgreSQL regressions in apps/api/tests/finance.test.ts. Shared auth form, CSS, public/google-g.svg and refinement.spec.ts cover the [Google branding](https://developers.google.com/identity/branding-guidelines) update without new dependencies.
- Both financial regressions failed first. Three focused tests then passed, including refund concurrency. TEST_NEON_DB=1 TEST_FINANCE=1 TEST_CONTRACT=1 Vitest finance, identity, vectors and postman passed 116 with one separately covered non-live throttle skip. All 83 vector mappings retained. OpenAPI and API_COVERAGE matched 107/107, each operation returned a 2xx, zero contract errors. npm run build, npm run build -w apps/web, npm run typecheck and npm run lint passed. Reused same-day npm audit with zero findings. Three local Chrome checks passed for submission, accessibility and Google marks on both forms.
- f6cf151 added scripts/operations/diagnostics.sql, restricted the inspector and tested parity with worker aggregates. node scripts/operations/build.mjs passed. Verified restricted staging login, no access to app or Auth tables and a scheduled seven-metric log at 12:07 UTC. Render deployment succeeded and Vercel Preview and alias returned READY at f6cf151. scripts/monitor/index.mjs probe returned 200, 200, 403, 302, 302 after rollout. Registration remains closed. No production changes.
- 25391e2 prepared scripts/operations/alert.mjs, runner templates and [operations instructions](deployment/OPERATIONS_ACCEPTANCE.md). node --test scripts/monitor.test.mjs passed 5/5. No Linux unit activation, alert delivery, independent backup or new recovery drill. See [staging](deployment/STAGING_DEPLOYMENT.md) and [release report](PRODUCTION_READINESS_REPORT.md) for costs, owner decisions, pending operational gates and external acceptance. Next milestone is controlled synthetic acceptance and recovery coverage before release reconsideration.
- Hosted check after 8cc77db on f6cf151 confirmed the multicoloured Google mark and aligned button text in Chrome on /login and /signup. An older open sign-up page required a refresh. Updated the release report and staging record. No credentials entered or OAuth acceptance claimed.

## Hero and protected Preview · 16 December 2026

- Preserved OpenCode README through f0e45c7. Changed only apps/web/components/marketing.tsx and app/globals.css for 04ac63d. Web workspace build, lint and typecheck passed. Four focused Playwright tests passed covering navigation, accessibility, demo and Google buttons. Reviewed 390, 768 and 1440px screenshots, 320px wrapping, CTA routes, motion and reduced motion. Reused previous financial evidence.
- Preview 04ac63d READY. Both toolbar flags set false, confirmed absent on the deployed hero. Restored standard SSO after anonymous 200. Monitor probe before and after deploy returned 200/200/403/302/302. See deployment/STAGING_DEPLOYMENT.md and PRODUCTION_READINESS_REPORT.md. Both Neon monitoring schedules remain enabled. Worker host, independent recovery, alert address, access-history review, policy approval and tester evidence still pending.

## 17 December 2026 · Hero and financial feedback

- Frontend 5d30a0e keeps the headline and Jakarta font, refines weight, spacing and mobile scaling in apps/web/app/globals.css. Account-scoped confirmations in lib/account.tsx and lib/feedback.ts use successful responses and refreshed wallet data. Updated the activity, dashboard, plans, preferences, setup, social, Wishlist and shared Form components. Confirmed writes close relevant sheets. Client navigation replaces the generic session storage flag.
- Web workspace build, lint, typecheck and npm test passed (3 unit tests). Focused Playwright run passed 10 checks including tests/feedback.spec.ts, failed expense retry, private income, transfers, navigation, accessibility, Google icons, reports and first wallet/scan. Compared local Chrome hero renders at 390, 768 and 1440px. Synthetic 375px walkthrough covered onboarding, dashboard, wallets, budgets, goals and splits with no horizontal overflow or browser errors. Synthetic responses do not establish hosted financial acceptance.
- Vercel again showed SSO off and anonymous root 200 before rollout. Restored standard protection, reasserted both toolbar flags off. Protected staging alias READY on 5d30a0e. Signed-in Chrome loaded the hero without toolbar controls or Vercel Live frames. Monitor probe returned 200/200/403/302/302. No backend or production deployment. Investigate recurring protection changes and complete external acceptance before release.

## 17 December 2026 · Transaction forms

- Frontend 3d6383b updates apps/web/app/globals.css, components/{activity,plans,social,notifications,preferences,ui/index}.tsx and lib/account.tsx. Shared selects keep native touch menus. Multiple wallets require a choice for new entries. Financial rules unchanged.
- Web npm run build, lint and typecheck passed. npm run test:browser with focused feedback.spec.ts, refinement.spec.ts and scan.spec.ts cases passed 6/6 including keyboard selection, retained expense inputs, private income and transfers. Synthetic Chrome walkthrough covered all entry modes at 1280px light and 375px dark, plus mobile reserve/release, recurring and transfer dialogs. No live writes or physical-device acceptance.
- Staging alias READY on 3d6383b. SSO enabled, both toolbar flags set off, signed-in Chrome showed no toolbar. Monitor probe 200/200/403/302/302. Next verify touch pickers and live confirmations during external acceptance. No Render or production changes.

## 17 December 2026 · Install UniSpent

- Web 4270579 shares components/install.tsx via providers across marketing and preferences, styled in app/globals.css. Existing manifest, service worker and authentication unchanged.
- Web build, focused ESLint, typecheck and three Playwright checks in tests/refinement.spec.ts passed (Settings, simulated browser prompt and appinstalled, simulated iOS instructions and standalone). Next verify actual installation on physical devices.
- Staging Preview READY on 4270579. SSO enabled, anonymous root 302. Vercel accepted both toolbar flags off. No production or backend deployment.

- Landing navbar follow-up bad4409 in web components/marketing.tsx, components/install.tsx and app/globals.css. Build and two Install UniSpent Playwright tests in tests/refinement.spec.ts passed. Chrome navbar fit 375, 971, 1101, 1231 and 1440px. Protected staging READY, toolbar flags off. Physical device check pending.

## 18 December 2026 · Staging signup

- Hosted Chrome reproduced GET /api/v1/me 502 before credential entry. Render returned x-render-routing no-deploy on health despite live metadata. Platform cause unknown. Redeployed staging f162709 with identical API and lockfile. Health/ready 200, unkeyed me 403. Restored Vercel standard protection after another anonymous 200. Anonymous Preview root and me 302. Investigate recurring settings drift.
- Web 32f9397 updates app/signup/page.tsx, components/auth.tsx and lib/api.ts. Preview explains closed registration and offers verification. Session gateway failures give retry guidance. Preview build, scoped ESLint, typecheck and three tests in tests/refinement.spec.ts passed. TEST_NEON_DB=0 npm test -w apps/api -- identity.test.ts passed 11 fixture tests, skipped four DB tests.
- Both staging credential rows remain unverified with null passwords following passwordless provisioning. Provider signup disabled. No hash material read. Complete authorized tester verification, password setup, login, Google consent and recovery before acceptance. Recheck aggregate storage after setup.
- Preview alias READY at 32f9397. Authorized Chrome redirected an existing session from signup to Dashboard. Signed-out notice tested locally.

## 19 December 2026 · Public tester Preview
- Owner requires Vercel Authentication OFF. Already off at inspection. Do not restore SSO. Keep UniSpent account controls. Updated docs/deployment/STAGING_DEPLOYMENT.md and scripts/monitor/index.mjs and scripts/monitor.test.mjs locally. Hosted monitor deployment pending.
- Repeated Render no-deploy 502 on health, ready and proxied me. Redeployed unchanged API at 147785c. Live probe passed 200/200/403/200/401, fresh Chrome reached signup notice and login without Vercel. node --test scripts/monitor.test.mjs passed 5/5. Escalate recurring routing loss to Render. Email signup still closed.

## 19 December 2026 · External tester access

- Staging only, 91c16fa on Vercel Preview and Render. Removed staging rejection in apps/api/src/modules/identity/authRoutes.ts and Preview restriction in apps/web/app/signup/page.tsx and components/auth.tsx. Enabled email signup on Neon staging only. Verified mandatory OTP, no automatic session after verification and session revocation on password reset. Vercel Authentication remains off.
- npm run build for apps/api and apps/web passed. TEST_NEON_DB=0 npm test -w apps/api -- identity.test.ts passed 11 with four database tests skipped. Five focused tests in apps/web/tests/refinement.spec.ts passed. node --test scripts/monitor.test.mjs passed five. scripts/monitor/index.mjs now checks tester access and logs Render no-deploy. Neon staging unispentmonitor deployment 2 active. No operator alert destination.
- Fresh Chrome on hosted staging used one isolated test inbox alias. Signup 202, Brevo verification received, verify 200, profile 401 until login. Secure HttpOnly SameSite=Lax session. Aggregate database checks at signup verification and after reset matched the salted credential format, without returning values. Recovery received, previous session denied, old password 401, new password 200. Resumed onboarding step 4 in a fresh session after a browser test selector error. Dashboard loaded and survived reload. Logout restored 401. Google reached accounts.google.com. Consent, callback and account linking left to external tester.
- Hosted anonymous profile, wallets, transactions, savings, dashboard and notifications returned 401. Foreign-origin signup and direct profile without staging key returned 403. Updated docs/testing/EXTERNAL_TESTER_GUIDE.md and docs/deployment/STAGING_DEPLOYMENT.md.
- Post-idle test reproduced Render routing failure after the instance stopped reporting memory. Local probe exited 1. The scheduled 19:50 UTC Neon run independently reported four no-deploy failures despite the public page being reachable. See the Render incident in docs/deployment/STAGING_DEPLOYMENT.md. Reliable unattended testing awaits a provider resolution and a post-idle retest. No hosting upgrade, provider change or production deployment.
- Temporary recovery at 19:52 UTC on unchanged staging revision 91c16fa. Render live, Preview READY with SSO off. node scripts/staging-health.mjs passed 200/200/403/200/401. A fresh Chrome session rendered the signup form.
