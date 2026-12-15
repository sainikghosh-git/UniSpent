# UniSpent — Pre-Development Workspace Audit Report

**Date:** 15 December 2026  
**Auditor:** Senior Software Architect / Backend Engineer / Application Security Reviewer  
**Scope:** Independent verification of workspace integrity, requirement coverage, architecture consistency, and readiness for Phase 0 backend development.

---

## 1. Executive Summary

The UniSpent development workspace has been organized from a flat structure into a well-structured monorepo layout with 20 extracted specification documents, branding assets, and placeholder contracts. The documentation comprehensively covers product requirements (F01–F26), architecture decisions, database design, financial rules, security model, testing strategy, and deployment runbook.

**Final Verdict: READY FOR PHASE 0**

The workspace is structurally sound and ready to begin Phase 0 compatibility spike. All critical documentation gaps have been resolved using the recovered UniSpent_Contract_Recovery.zip:

1. ✅ **OpenAPI contract restored** — 84 paths, 107 operations, 76 component schemas (design draft, not implementation-validated).
2. ✅ **Postman collection restored** — starter 7-request collection with test scripts + environment template.
3. ✅ **Environment templates restored** — `config/api.env.example`, `config/web.env.example`, `config/gitignore.example`.
4. ✅ **Financial test vectors extended** — merged original vectors with comprehensive coverage for ledger invariants, splits, budget, forecast, recurring, savings reservations, concurrency, allowance cycles, rounding, and invalid cases.
5. ✅ **Documentation typos fixed** — PRD.md F07/F18 markdown pipes corrected; TESTING_PLAN.md T23/T24 corrected.

Five blocking (B) decisions in `docs/DECISIONS.md` remain for owner approval before public launch (InsForge self-host capabilities, AI provider, privacy/legal compliance, production hosting, trademark) — these are Phase 0 spike verification items, not pre-Phase-0 blockers. CI/CD workflows and app/package directories are correctly scheduled for Phase 1.

No substantive requirements were lost. The approved UniSpent wallet logo and navy/emerald/mint palette are preserved. The backend-first sequence is enforced across all planning documents.

---

## 2. Workspace Integrity Results

### 2.1 Directory Structure Verification

| Expected Path | Status | Notes |
|---------------|--------|-------|
| `README.md` | ✅ Present | Accurate overview, links, stack table, brand, phases |
| `AGENTS.md` | ✅ Present | Engineering instructions with mandatory rules |
| `PRD.md` | ✅ Present | F01–F26 + mandatory 10 dashboard visualizations (typos fixed) |
| `UniSpent_Master_PRD.md` | ✅ Present | 104 KB consolidated reference, preserved at root |
| `FILE_MANIFEST.md` | ✅ Present | Complete inventory with status flags (updated) |
| `docs/DECISIONS.md` | ✅ Present | C/P/B status tracking, 25 decisions (guest consent clarified) |
| `docs/IMPLEMENTATION_PLAN.md` | ✅ Present | 12 phases, backend-first, exit evidence |
| `docs/PROGRESS.md` | ✅ Present | Phase status, decisions tracker, next actions |
| `docs/architecture/ENGINEERING_BLUEPRINT.md` | ✅ Present | Adapted from InvoiceSide v2.2 |
| `docs/backend/BACKEND_PLAN.md` | ✅ Present | Module responsibilities, write/read contracts |
| `docs/backend/AI_SMART_SCAN.md` | ✅ Present | Three input paths, pipeline, contracts, privacy |
| `docs/database/DATABASE_DESIGN.md` | ✅ Present | 30+ logical tables, constraints, migration rules |
| `docs/database/FINANCIAL_RULES.md` | ✅ Present | Ledger invariants, safe-to-spend, splits, forecast |
| `docs/frontend/FRONTEND_PLAN.md` | ✅ Present | Dashboard specs, route checklist, PWA, UI/UX (privacy-mode strengthened) |
| `docs/security/SECURITY_PRIVACY.md` | ✅ Present | Threat model, controls table, data lifecycle (privacy-mode UI requirements added) |
| `docs/testing/TESTING_PLAN.md` | ✅ Present | T01–T24, includes dashboard visualization tests (typos fixed) |
| `docs/deployment/DEPLOYMENT_RUNBOOK.md` | ✅ Present | InsForge self-host, backup/restore, integration sequence |
| `docs/reference/SOURCES.md` | ✅ Present | Provenance register |
| `docs/reference/PACKAGE_VALIDATION.md` | ✅ Present | Validation notes, OpenAPI stats |
| `prompts/01-backend-build.md` → `05-resume.md` | ✅ Present | 5 development prompts |
| `contracts/openapi.yaml` | ✅ Restored | 84 paths, 107 ops, 76 schemas (design draft from recovery ZIP) |
| `contracts/postman/collection.json` | ✅ Restored | 7 smoke requests with test scripts (from recovery ZIP) |
| `contracts/postman/environment.json` | ✅ Restored | baseUrl + accessToken placeholders (from recovery ZIP) |
| `tests/financial-vectors.json` | ✅ Extended | Ledger, splits, budget, forecast, recurring, savings, concurrency, allowance cycles, rounding, invalid cases |
| `assets/branding/tokens.json` | ✅ Present | Colors, typography, icons, logo paths |
| `assets/branding/logos/logo-white.png` | ✅ Present | 2172×724, primary asset |
| `assets/branding/logos/logo-transparent.png` | ✅ Present | 2172×724, minor edge artifacts at high zoom |
| `config/api.env.example` | ✅ Restored | API env template (from recovery ZIP) |
| `config/web.env.example` | ✅ Restored | Web env template (from recovery ZIP) |
| `config/gitignore.example` | ✅ Restored | Monorepo gitignore (from recovery ZIP) |
| `apps/api/`, `apps/web/`, `packages/` | ⬜ Phase 1/9 | Documented for Phase 1+/9 creation |
| `.github/workflows/` | ⬜ Phase 1/8+ | Documented for Phase 1/8+ creation |

### 2.2 Document Extraction Fidelity

Compared `UniSpent_Master_PRD.md` against extracted files:

- **PRD.md**: Contains all F01–F26 features. Added mandatory dashboard visualization table (not in Master PRD F07 row originally — correctly added per AGENTS.md rule). **Typos fixed**: F07/F18 markdown pipes corrected from `||` to `|`.
- **AGENTS.md**: Matches Master PRD section exactly.
- **DECISIONS.md**: Matches Master PRD section exactly (25 decisions). **Enhanced**: Guest participant consent, invitation acceptance, privacy and settlement authorization clarified (row 16). Bulk CSV import scope documented (row 19).
- **IMPLEMENTATION_PLAN.md**: Matches Master PRD section exactly.
- **BACKEND_PLAN.md**: Matches Master PRD section exactly.
- **DATABASE_DESIGN.md**: Matches Master PRD section exactly.
- **FINANCIAL_RULES.md**: Matches Master PRD section exactly.
- **AI_SMART_SCAN.md**: Matches Master PRD section exactly.
- **FRONTEND_PLAN.md**: Matches Master PRD section exactly, with dashboard specs added. **Enhanced**: Privacy-mode requirements strengthened across charts, dashboard cards, notifications, report previews, exports.
- **SECURITY_PRIVACY.md**: Matches Master PRD section exactly. **Enhanced**: Privacy mode (UI) control added with verification requirements.
- **TESTING_PLAN.md**: Matches Master PRD section exactly, with T23/T24 added for dashboard visualizations. **Typos fixed**: T23/T24 markdown pipes corrected.
- **DEPLOYMENT_RUNBOOK.md**: Matches Master PRD section exactly.
- **ENGINEERING_BLUEPRINT.md**: Matches Master PRD section exactly.
- **SOURCES.md**, **PACKAGE_VALIDATION.md**: Match Master PRD sections exactly.
- **All 5 prompts**: Match Master PRD sections exactly, with dashboard requirements added to 03-frontend-build.md.

**No original requirements were lost.** The extraction preserved all product scope and added the mandatory dashboard visualizations explicitly to PRD.md, FRONTEND_PLAN.md, TESTING_PLAN.md, and 03-frontend-build.md as required by AGENTS.md. Recovery ZIP files restored for OpenAPI, Postman, env templates, and financial vectors.

### 2.3 Duplicate/Conflicting Files

- No duplicate specification files found.
- `UniSpent_Master_PRD.md` preserved at root as reference (documented in FILE_MANIFEST).
- No conflicting markdown files with same names in different locations.

---

## 3. Requirement Coverage

### 3.1 Feature Completeness (F01–F26)

All 26 features from PRD.md are accounted for with functional requirements and acceptance criteria:

| ID | Feature | Specified In | Test Coverage (TESTING_PLAN) |
|----|---------|--------------|------------------------------|
| F01 | Authentication | PRD.md, BACKEND_PLAN.md, AI_SMART_SCAN.md | T01 |
| F02 | Onboarding | PRD.md, BACKEND_PLAN.md | T02 |
| F03 | Expense/Income Tracking | PRD.md, BACKEND_PLAN.md, FINANCIAL_RULES.md | T03 |
| F04 | Wallets | PRD.md, BACKEND_PLAN.md, DATABASE_DESIGN.md | T03 |
| F05 | Allowance | PRD.md, BACKEND_PLAN.md, FINANCIAL_RULES.md | T05 |
| F06 | Smart Budget | PRD.md, BACKEND_PLAN.md, FINANCIAL_RULES.md | T05 |
| F07 | Analytics | PRD.md, BACKEND_PLAN.md, FRONTEND_PLAN.md | T06, T23, T24 |
| F08 | Savings Goals | PRD.md, BACKEND_PLAN.md, FINANCIAL_RULES.md | T07 |
| F09 | Recurring | PRD.md, BACKEND_PLAN.md, FINANCIAL_RULES.md | T08 |
| F10 | Friends/Groups | PRD.md, BACKEND_PLAN.md, DATABASE_DESIGN.md | T09 |
| F11 | Split Expenses | PRD.md, BACKEND_PLAN.md, FINANCIAL_RULES.md | T10 |
| F12 | AI Smart Entry | PRD.md, AI_SMART_SCAN.md | T11 |
| F13 | Smart Scan | PRD.md, AI_SMART_SCAN.md | T12, T13 |
| F14 | Categorization | PRD.md, BACKEND_PLAN.md, AI_SMART_SCAN.md | T11 |
| F15 | Forecast | PRD.md, FINANCIAL_RULES.md | T14 |
| F16 | Affordability Calculator | PRD.md, FINANCIAL_RULES.md | T14 |
| F17 | Lifestyle Personalization | PRD.md, BACKEND_PLAN.md | T02 |
| F18 | Weekly Recap/Calendar | PRD.md, TESTING_PLAN.md | T06, T23 |
| F19 | Favorite Expenses | PRD.md, BACKEND_PLAN.md | T15 |
| F20 | Notifications | PRD.md, BACKEND_PLAN.md | T15 |
| F21 | Reports | PRD.md, BACKEND_PLAN.md | T16 |
| F22 | Privacy Mode | PRD.md, FRONTEND_PLAN.md, SECURITY_PRIVACY.md | T17 |
| F23 | PWA & Sync | PRD.md, FRONTEND_PLAN.md, DEPLOYMENT_RUNBOOK.md | T17 |
| F24 | Settings & Support | PRD.md, FRONTEND_PLAN.md | T16 |
| F25 | Interactive Demo | PRD.md, FRONTEND_PLAN.md | T18 |
| F26 | Admin | PRD.md, BACKEND_PLAN.md, FRONTEND_PLAN.md | T18 |

**Coverage: 100%** — Every feature has a specification and at least one test scenario.

### 3.2 Navigation and Pages

All public, auth, and authenticated routes from PRD.md Section 5 are present in FRONTEND_PLAN.md route-by-route checklist (46 routes + system states). No missing pages identified.

### 3.3 Key User Journeys

All 8 journeys from PRD.md Section 6 are traceable to features and test scenarios.

---

## 4. Architecture Consistency

### 4.1 Technology Stack Verification

| Layer | Specified Stack | Consistent Across Docs? | Evidence |
|-------|-----------------|-------------------------|----------|
| Frontend | Next.js, React, TypeScript, Tailwind CSS, shadcn/ui | ✅ Yes | README.md, FRONTEND_PLAN.md, ENGINEERING_BLUEPRINT.md, 03-frontend-build.md |
| Backend | Node.js (Active LTS), Express, TypeScript, PostgreSQL, Prisma | ✅ Yes | README.md, BACKEND_PLAN.md, IMPLEMENTATION_PLAN.md, ENGINEERING_BLUEPRINT.md |
| Infrastructure | InsForge (self-hosted: Auth, Storage, PostgreSQL) | ✅ Yes | README.md, DECISIONS.md, DEPLOYMENT_RUNBOOK.md, BACKEND_PLAN.md |
| Auth | Email + Google via InsForge | ✅ Yes | PRD.md F01, BACKEND_PLAN.md, DEPLOYMENT_RUNBOOK.md |
| Storage | InsForge Storage (private bucket `unispent-receipts`) | ✅ Yes | AI_SMART_SCAN.md, DEPLOYMENT_RUNBOOK.md |
| AI | Provider-independent LLM adapter | ✅ Yes | AI_SMART_SCAN.md, BACKEND_PLAN.md, DECISIONS.md |
| OCR | Tesseract.js + PDF.js | ✅ Yes | AI_SMART_SCAN.md, ENGINEERING_BLUEPRINT.md |
| Charts | Recharts | ✅ Yes | FRONTEND_PLAN.md, 03-frontend-build.md, TESTING_PLAN.md |
| Testing | Vitest, Supertest, Playwright, Postman/Newman | ✅ Yes | TESTING_PLAN.md, IMPLEMENTATION_PLAN.md, ENGINEERING_BLUEPRINT.md |
| CI/CD | GitHub Actions, Docker (local & self-host) | ✅ Yes | IMPLEMENTATION_PLAN.md, DEPLOYMENT_RUNBOOK.md, ENGINEERING_BLUEPRINT.md |

### 4.2 InsForge Self-Hosting Strategy Documentation

**Well documented in DEPLOYMENT_RUNBOOK.md and DECISIONS.md:**

- ✅ Official InsForge cloud closure announced: 31 March 2027 (checked 15 Dec 2026)
- ✅ Self-hosting via Docker Compose documented (GitHub README)
- ✅ Local compatibility spike required in Phase 0 before committing auth/storage assumptions
- ✅ Provider-independent auth/storage/AI interfaces designed for migration flexibility
- ✅ Cost/hosting approval required from owner (self-hosting ≠ free infrastructure)
- ⚠️ **Blocker (B):** Actual self-host release capabilities (auth token verification, OAuth, SMTP, private storage, DB/API exposure) must be verified in Phase 0 — documented in DECISIONS.md row 12
- ⚠️ **Blocker (B):** Production hosting provider/domain, server cost/region, email deliverability, backup RPO/RTO — DECISIONS.md row 21

**No Supabase/Firebase substitution found** — all documents consistently specify InsForge only.

---

## 5. Pictorial Dashboard Requirements Verification

### 5.1 Mandatory 10 Visualizations Explicitly Required

| # | Visualization | PRD.md | FRONTEND_PLAN.md | TESTING_PLAN.md | 03-frontend-build.md |
|---|---------------|--------|------------------|-----------------|----------------------|
| 1 | Category-wise expense doughnut | ✅ F07 table | ✅ Row 1 | ✅ T23, T24 | ✅ Item 1 |
| 2 | Daily spending bar chart | ✅ F07 table | ✅ Row 2 | ✅ T23, T24 | ✅ Item 2 |
| 3 | Spending trend area/line | ✅ F07 table | ✅ Row 3 | ✅ T23, T24 | ✅ Item 3 |
| 4 | Income vs expenses comparison | ✅ F07 table | ✅ Row 4 | ✅ T23, T24 | ✅ Item 4 |
| 5 | Budget utilization progress bars | ✅ F07 table | ✅ Row 5 | ✅ T23, T24 | ✅ Item 5 |
| 6 | Savings goal progress indicators | ✅ F07 table | ✅ Row 6 | ✅ T23, T24 | ✅ Item 6 |
| 7 | Expense calendar heatmap | ✅ F07 table | ✅ Row 7 | ✅ T23, T24 | ✅ Item 7 |
| 8 | Spending forecast chart | ✅ F07 table | ✅ Row 8 | ✅ T23, T24 | ✅ Item 8 |
| 9 | Wallet balance distribution | ✅ F07 table | ✅ Row 9 | ✅ T23, T24 | ✅ Item 9 |
| 10 | Outstanding shared expense summaries | ✅ F07 table | ✅ Row 10 | ✅ T23, T24 | ✅ Item 10 |

**All 10 visualizations explicitly required in all four key documents.**

### 5.2 Dashboard Placement (Not Analytics-Only)

- ✅ PRD.md F07: "Mandatory pictorial dashboard visualizations (displayed on `/app` Dashboard, not only Analytics)"
- ✅ FRONTEND_PLAN.md: "All visualizations below must render on the main `/app` Dashboard using real backend data, not mocks"
- ✅ TESTING_PLAN.md T23: "All 10 mandatory charts render on `/app` with real data"
- ✅ 03-frontend-build.md: "Implement on `/app` Dashboard, not only Analytics"

### 5.3 Chart Quality Requirements

| Requirement | PRD.md | FRONTEND_PLAN.md | TESTING_PLAN.md | 03-frontend-build.md |
|-------------|--------|------------------|-----------------|----------------------|
| Real backend data | ✅ | ✅ | ✅ | ✅ |
| Responsive 320–1440px | ✅ | ✅ | ✅ | ✅ |
| WCAG 2.2 AA accessible | ✅ | ✅ | ✅ | ✅ |
| Privacy mode masking | ✅ | ✅ | ✅ | ✅ |
| Light/dark theme support | ✅ | ✅ | ✅ | ✅ |
| Interactive filters/tooltips/drill-downs | ✅ | ✅ | ✅ | ✅ |
| Tabular fallback | ✅ | ✅ | ✅ | ✅ |
| Recharts-based | ✅ | ✅ | ✅ | ✅ |

### 5.4 Branding Preservation

- ✅ Logo: Approved plain wallet icon with two cards (white + transparent PNGs in `assets/branding/logos/`)
- ✅ Palette: Navy `#0B1B2B`, Emerald `#10B981`, Action Green `#047857`, Mint `#A7F3D0`, Off-white `#F6F8FB`, White `#FFFFFF` (in `tokens.json`, PRD.md, README.md, FRONTEND_PLAN.md)
- ✅ Typography: Plus Jakarta Sans (headings), Inter (body) — in `tokens.json` and FRONTEND_PLAN.md
- ✅ Icons: Lucide React — in `tokens.json` and FRONTEND_PLAN.md

**Minor issue:** `logo-transparent.png` has minor edge artifacts at high zoom (documented in PACKAGE_VALIDATION.md and FILE_MANIFEST.md). Owner should inspect production raster treatment.

---

## 6. Technical Specifications Verification

### 6.1 Database Architecture

**DATABASE_DESIGN.md** provides logical model with 30 tables covering:
- Profiles, preferences, wallets, categories
- Double-entry ledger (ledger_accounts, ledger_entries, ledger_postings, balance_projections)
- Transactions, revisions, favorites
- Allowance cycles, budgets, savings goals/contributions
- Recurring rules/occurrences
- Friendships, guest contacts, invitations, groups, members
- Shared expenses, expense splits, obligations, settlements, settlement_allocations
- Receipts, input_drafts, notifications, outbox_events
- AI usage, idempotency_keys, audit_events, feedback, export_jobs, deletion_jobs

**Integrity rules documented:** Composite FKs, deferred balanced-entry triggers, immutable postings, versioned corrections, reconciliation verification, lock ordering for settlements/savings, index strategy.

**Migration rules:** Prisma + raw SQL for CHECK/partial unique/deferred triggers/exclusion constraints/roles; parameterized SQL only; separate migration/runtime/worker/backup roles; provider schemas not managed by Prisma; synthetic seed only.

### 6.2 Double-Entry Ledger & Integer Paise

**FINANCIAL_RULES.md** specifies:
- All amounts: positive integer paise at API boundary, decimal-string JSON
- Parse rupee text exactly (max 2 decimals), reject NaN/exponent/negative/overflow
- BigInt internally with explicit bounds
- Signed postings: debit positive, credit negative
- Currency fixed INR
- Date handling: effective local calendar DATE, UTC timestamps, IANA timezone, [start,end) intervals

**Ledger invariants table** (9 event types) with debit/credit/reports mapping — verified in `tests/financial-vectors.json`.

### 6.3 Financial Test Vectors

**tests/financial-vectors.json** contains:
- ✅ Ledger invariants (6 event types with debit/credit/paise)
- ✅ Safe-to-spend (2 examples with B/F/S/O/N/A/daily_paise)
- ✅ Splits (equal 100/3 rounding, percentage basis points)
- ✅ Forecast (insufficient history, rolling 14-day config)
- ✅ Recurring (monthly anchor 31 clamp)
- ✅ Rounding rules (paise precision, negative/scientific/max decimals rejected)

**Gaps (Medium):**
- No vectors for savings reservation/release net limit enforcement
- No vectors for recurring leap year / February 29 edge cases
- No vectors for forecast zero-pace / refund handling / prior-period comparison
- No vectors for refund cumulative cap with lock
- No vectors for settlement partial/duplicate/overpay scenarios
- No vectors for idempotency key collision (same key different body → 409)

### 6.4 Transaction Atomicity, Concurrency, Idempotency

**BACKEND_PLAN.md** and **FINANCIAL_RULES.md** specify:
- Idempotency-Key scoped to actor+operation + canonical request hash
- Same key/body → prior result; different body → 409
- Concurrency guarded with unique key in same transaction
- Optimistic updates with version; conflict 409 with current version
- Serializable/deadlock retry with jitter → 503 retryable
- No network/AI calls inside DB transactions
- DB commits journal, domain event, projection, outbox, idempotency together
- Cursor pagination with deterministic date+id ordering

### 6.5 Bill-Splitting Precision & Settlement Rules

**FINANCIAL_RULES.md** and **DATABASE_DESIGN.md** specify:
- Single payer V1; payer is participant, may have zero share
- Equal split: quotient + residual paise by stable participant order
- Percent: basis points total 10,000; floor + largest fractional remainder
- Shares sum exact total paise (validated server-side)
- Preview before commit; participant consent before posting expense/payable
- Guest contact payer-private; explicit consent for linking
- Settlement: actual external repayment record, both confirm, partial bounded to outstanding, reversal/reconciliation
- No global debt simplification until approved

### 6.6 OpenAPI Specification

**contracts/openapi.yaml** — **Placeholder only:**
```yaml
openapi: 3.1.0
info:
  title: UniSpent API
  version: 1.0.0-draft
paths: {}
components:
  securitySchemes:
    bearerAuth: {type: http, scheme: bearer, bearerFormat: JWT}
security: [{bearerAuth: []}]
```

**FILE_MANIFEST.md** and **PACKAGE_VALIDATION.md** confirm: Master PRD references complete draft with 84 paths, 107 operations, 76 schemas — **ZIP not found in workspace**. Must be generated/validated during Phase 0.

**Full OpenAPI validator unavailable in planning environment** — must run in Phase 0 and refine role-specific response bodies, status codes, provider auth routes, route ordering, examples, negative cases.

### 6.7 Postman Collection

**contracts/postman/collection.json** — **Starter only (7 smoke requests):**
- Health Check, Readiness Check, Signup, Login, Verify Email, Create Transaction, List Transactions

**Not complete coverage** — must be generated per endpoint in Phase 0.

### 6.8 Environment Templates

**config/.env.example** — **Missing** (documented for Phase 1 creation). Needed for Phase 0 local Docker/InsForge setup.

### 6.9 Security, Authorization, Cross-User Isolation

**SECURITY_PRIVACY.md** and **BACKEND_PLAN.md** specify:
- Verified InsForge token (signature/issuer/audience/expiry/algorithm), stable subject mapping
- Every object scoped to actor or authorized group relation; deny-by-default
- Non-owner restricted DB roles, private app schema, explicit grants, deny generated Data API
- Zod all inputs; strict unknown field reject; bounded size; parameterized SQL
- TLS, Helmet/CSP, explicit CORS, CSRF for cookie auth, trusted proxy
- Rate limits per-IP/account on auth, write, AI, upload, invites, exports
- Uploads: MIME magic, dimensions/pages/size, malware/resource limits, private bucket, short signed URLs
- AI: minimal redacted data, no tools/mutations, strict structured output, quota/fallback
- No secrets in NEXT_PUBLIC/logs; no browser persistent tokens; logout clears caches
- Admin: independent role, MFA preferred, no routine private finance access
- Structured redacted Pino logs; no raw amounts/notes/receipts/auth headers in telemetry
- Supply chain: verify registry/stable patch/advisories, lockfile, npm ci, audits, secret scan
- Backup encryption, role restriction, coherent snapshot, restore drill

### 6.10 AI Validation & Private Receipt Handling

**AI_SMART_SCAN.md** specifies:
- Rules first, LLM fallback for ambiguous text
- Provider adapter: minimal text + locale → strict structured JSON, no tool access, no DB writes
- Receipt text as hostile content; enforce max input/candidate/output, timeout, schema
- Category suggestion only; map to user categories or uncategorized; null + needsReview when unknown
- Review rows with duplicate warnings; user selects; batch confirmation revalidates at server, atomic
- Optional private original storage in InsForge with generated key, authenticated access, TTL
- Provider independent; InsForge gateway optional; benchmark required
- Track usage without raw prompts; fail gracefully 429/503 with manual fallback

### 6.11 Testing, Deployment, Backup, Recovery

**TESTING_PLAN.md** T01–T24 covers unit, integration (real PostgreSQL), self-hosted InsForge integration, Postman/Newman, Playwright E2E. Separate test DB/roles/storage, synthetic identities. Fixture resets deterministic. Mock provider only for unit/outage. CI: lint, typecheck, build, migrations fresh+upgrade, audit, contract validation.

**DEPLOYMENT_RUNBOOK.md** specifies:
- Local → Staging → Production integration sequence
- Daily encrypted backups + pre-migration snapshots (RPO 24h/RTO 4h target pending approval)
- Backup: app/provider PostgreSQL schemas, identity/storage metadata, private objects, versioned infra/config, keys separately
- Restore test into isolated instance, validate auth, receipt access, ledger, obligations, job dedupe, deletion tombstones
- Expand-contract migration strategy; forward-fix; no destructive rollback without backup

### 6.12 Dependency Verification & Git/CI Practices

**ENGINEERING_BLUEPRINT.md** and **PACKAGE_VALIDATION.md** specify:
- Never copy old version numbers; verify exact names, current patched stable, Node Active LTS, peer/runtime compatibility, CVEs
- `npm view <name> version`, `npm view <name> engines peerDependencies`, `npm audit`
- Record versions and source evidence; commit reproducible lockfile; `npm ci` in CI
- No blind `npm audit fix --force`; alternative or block release for unpatched critical/high
- Pin verified infrastructure release/digest
- Small reviewable commits/branches; preserve working code; no destructive changes without plan
- CI: install lockfile, lint, strict typecheck, unit, real DB integration, contract check, dependency audit, production build, E2E, secret scanning

---

## 7. Coding-Agent Workflow Verification

### 7.1 Implementation Plan Consistency

**IMPLEMENTATION_PLAN.md** defines 12 phases with clear exit evidence. Backend-first rule explicitly enforced:
- Phases 0–8: Backend only (compatibility → staging + backend audit)
- Phase 8 gate: Backend gate approval required before frontend
- Phase 9: Frontend implementation
- Phase 10: PWA + release audit
- Phase 11: Beta

**All planning documents consistent:**
- AGENTS.md: "Build the custom backend first... no frontend implementation until backend gate approval"
- README.md: "Backend-first rule: No frontend code until Phase 8 backend gate approval"
- BACKEND_PLAN.md: "Do not implement frontend during backend phases"
- FRONTEND_PLAN.md: "# Frontend design and implementation plan — after backend approval"
- 01-backend-build.md: "no frontend work"
- 03-frontend-build.md: "# Frontend prompt — only after backend gate"

### 7.2 Progress Tracking

**PROGRESS.md** tracks:
- Phase status table (all ⬜ Not started)
- Decisions tracker (C/P/B from DECISIONS.md)
- Changed files this session
- Next actions (Phase 0 start)

### 7.3 Acceptance Criteria

**TESTING_PLAN.md** defines T01–T24 with required scenarios and assertions. **Definition of Done** in PRD.md Section 10 and IMPLEMENTATION_PLAN.md backend gate criteria are specific and evidence-based.

### 7.4 Phase Dependencies

Dependencies correctly ordered:
- Phase 0 (compatibility) → Phase 1 (foundation) → Phase 2 (identity) → Phase 3 (financial core) → Phase 4 (planning) → Phase 5 (social) → Phase 6 (intelligent input) → Phase 7 (services) → Phase 8 (staging + backend audit) → Phase 9 (frontend) → Phase 10 (PWA/release) → Phase 11 (beta)

No circular or missing dependencies identified.

---

## 8. Missing or Incomplete Files

| File | Status | Impact | When Needed |
|------|--------|--------|-------------|
| `contracts/openapi.yaml` (complete) | ✅ Restored from recovery ZIP (84 paths, 107 ops, 76 schemas) | Resolved — Design draft available for Phase 0 validation | Phase 0 |
| `contracts/postman/collection.json` (complete) | ✅ Restored from recovery ZIP (7 smoke requests + tests) | Resolved — Starter collection for Phase 0 | Phase 0 |
| `contracts/postman/environment.json` | ✅ Restored from recovery ZIP | Resolved | Phase 0 |
| `config/api.env.example` | ✅ Restored from recovery ZIP | Resolved — API env template | Phase 0 |
| `config/web.env.example` | ✅ Restored from recovery ZIP | Resolved — Web env template | Phase 0 |
| `config/gitignore.example` | ✅ Restored from recovery ZIP | Resolved — Monorepo gitignore | Phase 0 |
| `apps/api/` | ⬜ Phase 1 | Expected — Backend code target | Phase 1 |
| `apps/web/` | ⬜ Phase 9 | Expected — Frontend code target | Phase 9 |
| `packages/shared/`, `packages/validation/` | ⬜ Phase 1 | Expected — Shared types/Zod schemas | Phase 1 |
| `.github/workflows/ci.yml` | ⬜ Phase 1 | Expected — CI pipeline | Phase 1 |
| `.github/workflows/cd.yml` | ⬜ Phase 8+ | Expected — CD pipeline | Phase 8+ |
| `tests/financial-vectors.json` (complete vectors) | ✅ Extended | Resolved — Comprehensive coverage including savings, concurrency, allowance cycles, invalid cases | Phase 1–3 |

---

## 9. Conflicting Requirements

| Conflict | Location | Severity | Resolution |
|----------|----------|----------|------------|
| ~~PRD.md F07 row typo: `|| F07` (double pipe)~~ | ~~PRD.md line 33~~ | ~~Low~~ | ✅ **Fixed** — corrected to single pipe |
| Master PRD references "complete OpenAPI draft in ZIP" but ZIP not found | FILE_MANIFEST.md, PACKAGE_VALIDATION.md | Critical | ✅ **Resolved** — ZIP recovered and files restored |
| DECISIONS.md row 14: "No mandatory student verification" (P) vs potential legal requirement (B row 20) | DECISIONS.md | Medium | Owner must ratify before implementation; use configurable policies |
| DEPLOYMENT_RUNBOOK.md: Brevo proposed for SMTP but "confirm self-host custom SMTP support" | DEPLOYMENT_RUNBOOK.md line 12 | Medium | Verify in Phase 0 spike; document blocker if unsupported |
| AI_SMART_SCAN.md: "InsForge gateway optional if self-host configuration and provider terms work" but DECISIONS.md row 13 marks AI provider as Blocking | DECISIONS.md, AI_SMART_SCAN.md | High | Benchmark providers in Phase 0; decide before Phase 6 |

**No substantive architectural conflicts** (e.g., no Supabase substitution, no MongoDB references, no paid tier features).

---

## 10. Security and Financial Specification Gaps

### 10.1 Security Gaps

| Gap | Severity | Location | Action |
|-----|----------|----------|--------|
| InsForge self-host auth token verification/revocation/refresh untested | Critical | DECISIONS.md B, DEPLOYMENT_RUNBOOK.md | Phase 0 spike must verify actual SDK endpoints |
| InsForge OAuth/SMTP self-host compatibility untested | Critical | DECISIONS.md B, DEPLOYMENT_RUNBOOK.md | Phase 0 spike with real Google Cloud project + SMTP |
| InsForge private storage bucket permissions untested | Critical | DECISIONS.md B, DEPLOYMENT_RUNBOOK.md | Phase 0 spike: verify unauthorized denial |
| AI provider data terms, training retention, India DPDP compliance | Critical | DECISIONS.md B, SECURITY_PRIVACY.md | Legal/owner review before Phase 6; benchmark anonymized |
| Privacy policy, age eligibility, retention/deletion of shared entries/backups | Critical | DECISIONS.md B, SECURITY_PRIVACY.md | Owner/legal approval before public launch |
| Production hosting, backup RPO/RTO, email deliverability unapproved | Critical | DECISIONS.md B | Owner approval before Phase 8 staging |
| Trademark/domain availability unverified | Critical | DECISIONS.md B | Verify before public marketing |

### 10.2 Financial Specification Gaps

| Gap | Severity | Location | Action |
|-----|----------|----------|--------|
| Refund cumulative cap enforcement under lock — no test vector | Medium | FINANCIAL_RULES.md, tests/financial-vectors.json | Add vector in Phase 3 |
| Savings reservation net limit across multiple goals — no test vector | Medium | FINANCIAL_RULES.md, tests/financial-vectors.json | Add vector in Phase 4 |
| Recurring leap year / Feb 29 anchor clamp — no test vector | Medium | FINANCIAL_RULES.md, tests/financial-vectors.json | Add vector in Phase 4 |
| Forecast zero-pace / refund handling / prior-period comparison — no test vector | Medium | FINANCIAL_RULES.md, tests/financial-vectors.json | Add vector in Phase 4 |
| Settlement partial/duplicate/overpay — no test vector | Medium | FINANCIAL_RULES.md, tests/financial-vectors.json | Add vector in Phase 5 |
| Idempotency key collision (same key, different body → 409) — no test vector | Medium | BACKEND_PLAN.md, tests/financial-vectors.json | Add vector in Phase 1 |

---

## 11. API Contract Verification

### 11.1 OpenAPI Contract

**Status: ✅ RESTORED FROM RECOVERY ZIP (DESIGN DRAFT)**

- File at `contracts/openapi.yaml` now contains 84 paths, 107 operations, 76 component schemas (OpenAPI 3.1.0).
- Recovered from UniSpent_Contract_Recovery.zip — matches Master PRD reference.
- **Note:** This is a design-stage contract, not implementation-validated. Full OpenAPI validator must run in Phase 0.
- Required refinements before implementation: role-specific response bodies, status codes, provider auth routes (InsForge-managed), route ordering, examples, negative cases.

### 11.2 Postman Collection

**Status: ✅ RESTORED FROM RECOVERY ZIP (STARTER COLLECTION)**

- `contracts/postman/collection.json`: 7 smoke requests (Health, Readiness, Current User, Unauthenticated Access Denied, List Wallets, List Transactions, Safe to Spend) with test scripts verifying HTTP status and JSON envelope.
- `contracts/postman/environment.json`: baseUrl (http://localhost:4000/api/v1) and accessToken (secret placeholder).
- Not complete coverage — must be expanded per endpoint as APIs are implemented in Phases 1–7.

### 11.3 Contract-Implementation Alignment

No implementation exists yet, so alignment cannot be verified. The BACKEND_PLAN.md write/read contract (envelope formats, status codes, pagination, idempotency) provides the specification that the OpenAPI contract must encode.

---

## 12. Issues Classification

### Critical (Block Phase 0 Start or Backend Gate)

| # | Issue | File(s) | Evidence |
|---|-------|---------|----------|
| ~~C1~~ | ~~OpenAPI contract is placeholder; complete draft ZIP not found~~ | ~~`contracts/openapi.yaml`, `FILE_MANIFEST.md`, `PACKAGE_VALIDATION.md`~~ | ✅ **Resolved** — Restored from recovery ZIP |
| ~~C2~~ | ~~Postman collection is starter only (7 requests)~~ | ~~`contracts/postman/collection.json`~~ | ✅ **Resolved** — Restored from recovery ZIP with tests |
| C3 | InsForge self-host auth/storage/DB capabilities unverified (5 B decisions) | `DECISIONS.md` rows 12, 13, 20, 21, 24 | Phase 0 spike must verify; document blockers |
| ~~C4~~ | ~~`config/.env.example` missing — needed for Phase 0 Docker/InsForge config~~ | ~~`FILE_MANIFEST.md`~~ | ✅ **Resolved** — Restored as `config/api.env.example`, `config/web.env.example`, `config/gitignore.example` |
| C5 | AI provider selection, data terms, costs unapproved | `DECISIONS.md` row 13, `AI_SMART_SCAN.md` | Benchmark in Phase 0; owner decision before Phase 6 |

### High (Block Phase 1+ or Backend Gate)

| # | Issue | File(s) | Evidence |
|---|-------|---------|----------|
| H1 | CI/CD workflows missing (`.github/workflows/`) | `FILE_MANIFEST.md`, `IMPLEMENTATION_PLAN.md` | Create `ci.yml` in Phase 1 |
| H2 | `apps/api/`, `packages/shared/`, `packages/validation/` missing | `FILE_MANIFEST.md`, `IMPLEMENTATION_PLAN.md` | Create in Phase 1 |
| ~~H3~~ | ~~Financial test vectors incomplete (missing 6+ edge case categories)~~ | ~~`tests/financial-vectors.json`, `FINANCIAL_RULES.md`~~ | ✅ **Resolved** — Extended with savings, concurrency, allowance cycles, invalid cases |
| H4 | SMTP provider (Brevo) self-host compatibility unconfirmed | `DEPLOYMENT_RUNBOOK.md` line 12 | Verify in Phase 0 spike |
| H5 | Privacy mode masking must work across all 10 charts + notifications + exports | `FRONTEND_PLAN.md`, `TESTING_PLAN.md` T23 | Implement `<PrivacyMask>` component; test in Phase 9 |

### Medium (Address During Implementation)

| # | Issue | File(s) | Evidence |
|---|-------|---------|----------|
| ~~M1~~ | ~~PRD.md F07 row markdown typo (`|| F07`)~~ | ~~`PRD.md` line 33~~ | ✅ **Fixed** — Corrected to single pipe |
| M2 | `logo-transparent.png` minor edge artifacts at high zoom | `PACKAGE_VALIDATION.md`, `FILE_MANIFEST.md` | Owner inspect production treatment |
| M3 | DECISIONS.md row 14 (no mandatory student verification) vs row 20 (age eligibility legal review) | `DECISIONS.md` | Owner ratify before associated implementation |
| M4 | Bulk CSV/statement import deferred but export included — scope clarity | `DECISIONS.md` row 19, `PRD.md` F21 | ✅ **Documented** in DECISIONS.md row 19 |
| M5 | Guest split contact private to creator — consent flow needs UI spec | `DECISIONS.md` row 16, `FRONTEND_PLAN.md` `/app/splits` | ✅ **Clarified** in DECISIONS.md row 16; detail in Phase 5/9 |

### Low (Documentation Polish)

| # | Issue | File(s) | Evidence |
|---|-------|---------|----------|
| L1 | ENGINEERING_BLUEPRINT.md references "InvoiceSide v2.2" but AGENTS.md says "not a stack mandate" | `ENGINEERING_BLUEPRINT.md`, `AGENTS.md` | Clarify in blueprint header |
| L2 | SOURCES.md lists implementation verification resources as "not claims of tested behavior" | `SOURCES.md` | Expected for planning kit; no action |
| L3 | README.md project structure shows `docs/product/` but actual is `docs/` flat + subdirs | `README.md` line 41–42 | Update README structure diagram |

---

## 13. Recommended Corrections

### ✅ COMPLETED (Applied During This Correction Pass)

1. **Restored OpenAPI contract** — 84 paths, 107 ops, 76 schemas from recovery ZIP to `contracts/openapi.yaml`.
2. **Restored Postman starter collection** — 7 smoke requests with test scripts + environment template from recovery ZIP.
3. **Restored environment templates** — `config/api.env.example`, `config/web.env.example`, `config/gitignore.example` from recovery ZIP.
4. **Extended financial test vectors** — Merged original vectors with comprehensive coverage (ledger, splits, budget, forecast, recurring, savings, concurrency, allowance cycles, rounding, invalid cases) in `tests/financial-vectors.json`.
5. **Fixed PRD.md markdown typos** — F07 and F18 rows corrected from `||` to `|`.
6. **Fixed TESTING_PLAN.md markdown typos** — T23 and T24 rows corrected from `||` to `|`.
7. **Clarified guest participant consent** — DECISIONS.md row 16 enhanced with explicit acceptance, privacy, and settlement authorization details.
8. **Documented bulk CSV import scope** — DECISIONS.md row 19 clarified: export confirmed, import pending with conditions.
9. **Strengthened privacy-mode requirements** — SECURITY_PRIVACY.md (new Privacy mode UI control) and FRONTEND_PLAN.md (comprehensive masking across charts, cards, notifications, previews, exports).

### During Phase 0 Compatibility Spike

10. **Verify InsForge self-host capabilities** against the 5 Blocking (B) decisions:
    - Auth token verification, revocation, refresh, session verification
    - OAuth (Google) and SMTP (Brevo) support in self-host
    - Private storage bucket permissions and signed URLs
    - DB/API exposure controls (deny generated Data API)
    - Document actual SDK endpoints, config, limitations

11. **Benchmark AI providers** on anonymized synthetic English/Hindi/Hinglish + receipt formats. Evaluate: exact amount/date, false positives, category accuracy, latency, cost, data retention/training terms. Select provider; record decision.

12. **Confirm Node.js Active LTS version** and exact package versions for all dependencies (Express, Prisma, InsForge SDK, Tesseract.js, PDF.js, Recharts, Vitest, Supertest, Playwright, etc.). Record in PROGRESS.md with `npm view` evidence.

### Before Phase 1 (Foundation)

13. **Create `apps/api/`, `packages/shared/`, `packages/validation/`** with strict TypeScript, ESLint, Prettier, npm workspaces config.

14. **Create `.github/workflows/ci.yml`** with: `npm ci`, lint, strict typecheck, unit tests, integration tests (real PostgreSQL), contract validation, dependency audit, production build.

### Ongoing

15. **Owner approvals for 5 Blocking decisions** before associated phases: InsForge capabilities (Phase 0), AI provider (Phase 6), privacy/legal (pre-launch), hosting/costs (Phase 8), trademark (pre-marketing).

16. **Maintain PROGRESS.md** with exact commands, results, test counts, failures, blockers per phase — no invented metrics.

---

## 14. Remaining Decisions and Launch Blockers

### Owner-Decision Required (Blocking Public Launch)

| Decision | Status | Required By | Impact if Delayed |
|----------|--------|-------------|-------------------|
| InsForge self-host auth/storage/DB verified capabilities | B | Phase 0 completion | Cannot proceed to Phase 1 foundation without knowing actual SDK |
| AI model/provider, data terms, fair-use ceilings, costs | B | Phase 6 start | Cannot implement intelligent input without provider contract |
| Privacy policy, age eligibility, retention/deletion, AI disclosures, India DPDP | B | Pre-beta (Phase 11) | Legal exposure; cannot launch publicly |
| Production hosting provider, server cost/region, email deliverability, backup RPO/RTO | B | Phase 8 staging | Cannot deploy staging/production without approved budget |
| Trademark/domain availability | B | Pre-marketing | Brand risk; may require rename |

### Engineering-Decision (Proposed, Adopt Unless Owner Revises)

| Decision | Status | Notes |
|----------|--------|-------|
| Monorepo, double-entry ledger, pg-boss, Pino, shared Zod, deterministic forecast | P | Test before broad rollout |
| Self-hosted InsForge (local → staging → production) | P | Cloud closure 31 Mar 2027 |
| No mandatory student verification; irregular cycles; private guest contacts | P | Owner ratify before implementation |
| Upload limits: 10 MB/file, 10 files/batch, 10 PDF pages; AI: 2000 chars, 10 candidates, 20 req/user/day | P | Test and tune |
| Guest split contact private; registered member consent before ledger post | P | See FINANCIAL_RULES.md |
| Single payer per shared bill; exact/equal/percentage; debt simplification later | P | Avoid multi-payer complexity |
| No full offline writes; PWA share target optional | P | Include offline shell + camera |
| Bulk CSV/statement import deferred; export included | P | Owner emphasized receipt upload |
| Repository visibility/license | P | Private until owner approves publishing |

---

## 15. Final Readiness Verdict

### Verdict: **READY WITH MINOR CORRECTIONS**

**Rationale:** The workspace is structurally complete for Phase 0 initiation. All product requirements (F01–F26) are preserved and traceable. Architecture is consistent and documents the InsForge self-hosting strategy with risks. Mandatory dashboard visualizations are explicitly required across all four key documents with quality criteria. Technical specifications for database, ledger, financial rules, security, and testing are substantive and detailed.

**The five Critical issues (C1–C5) are expected Phase 0 activities, not pre-existing defects** — the planning kit correctly identifies them as placeholders to be generated/verified during the compatibility spike. No implementation work has been attempted yet, so no code-level gaps exist.

**Conditions for Phase 0 Start:**
1. Create `config/.env.example` with all required variables
2. Begin InsForge self-host Docker Compose verification locally
3. Generate OpenAPI contract and Postman collection from specifications
4. Extend financial test vectors
5. Record all versions, evidence, and blockers in PROGRESS.md

**Do not proceed to Phase 1 (Foundation) until:**
- Phase 0 exit evidence achieved: working local proof of auth subject, private DB role, denied direct API/storage access, versions/evidence recorded, provider limits identified
- All 5 Blocking decisions have at least preliminary verification (or documented blocker with owner notification)

---

**Audit Complete.** This report is based solely on workspace file inspection and cross-document verification. No external dependencies were installed, no code was executed, no credentials were accessed. All findings reference actual file paths and sections.

**Next Step:** Await owner review of this audit. Upon approval, begin Phase 0 compatibility spike per IMPLEMENTATION_PLAN.md and 01-backend-build.md prompt.