# UniSpent

![UniSpent logo](assets/branding/logos/logo-white.png)

> **Student life. Smarter spending.**

UniSpent is a free, mobile-first personal finance platform built specifically for Indian college students. It helps students track daily spending, stretch their pocket money across irregular allowance cycles, plan budgets with a clear "safe to spend today" number, save towards goals, and split shared expenses with friends — without connecting a bank account or moving any real money.

**Development status:** Backend substantially implemented and under active verification (Phases 0–2 complete for development, financial/social modules implemented with development-database tests). Frontend development has not started yet (mobile-first Next.js UI, with designs prepared separately). **Not deployed and not claims of production readiness.**

![Node.js](https://img.shields.io/badge/Node.js-26.15.0%20LTS-339933) ![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-4169E1) ![Prisma](https://img.shields.io/badge/Prisma-7.10.1-2D3748) ![Neon](https://img.shields.io/badge/Neon-PostgreSQL%20%7C%20Auth%20%7C%20Storage-00E48C)

## Table of contents

- [Problem statement](#problem-statement)
- [Proposed solution](#proposed-solution)
- [Key features](#key-features)
- [Technical highlights](#technical-highlights)
- [Technology stack](#technology-stack)
- [System architecture](#system-architecture)
- [Database architecture](#database-architecture)
- [Project structure](#project-structure)
- [API documentation](#api-documentation)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Testing and quality assurance](#testing-and-quality-assurance)
- [Security and privacy](#security-and-privacy)
- [Development status and roadmap](#development-status-and-roadmap)
- [My role and contribution](#my-role-and-contribution)
- [Project documentation](#project-documentation)
- [License and project information](#license-and-project-information)

## Problem statement

College students typically receive pocket money or family support on irregular cycles, spend in many small UPI and cash transactions, and share rent, food, and outings with friends. Common problems include:

- **Pocket money runs out before month-end.** There is no clear answer to "how much can I safely spend today?"
- **Small daily expenses are hard to track.** Canteen meals, auto rides, and recharges add up invisibly.
- **Budgeting feels complex.** Generic finance apps assume salaries, bank linking, and long-term planning — not student allowances.
- **Shared expenses cause confusion.** Who paid, who owes whom, and who has actually settled are tracked in group chats.
- **Savings are inconsistent.** Without a simple reserve-and-release habit tied to real balances, goals rarely survive the month.
- **Privacy matters.** Students are reluctant to connect bank accounts or share financial data with ad-supported apps.

## Proposed solution

UniSpent is designed around the student allowance cycle rather than a salary month:

- **Log spending in seconds** — manually, by natural-language text (English/Hindi/Hinglish), or by scanning receipts and UPI screenshots, always with a human review step before anything is saved.
- **Know your safe-to-spend** — a transparent calculation (`available = balance − fixed commitments − reserved savings − obligations`) divided by the days left in your cycle, with shortfall explained rather than hidden.
- **Budget by category and overall**, with threshold alerts and an affordability simulator that never mutates data.
- **Save deliberately** — reserve funds from real wallet balances without double-counting, then release them when needed.
- **Split expenses fairly** — equal, exact, percentage, or custom splits computed in integer paise, with explicit consent before anyone's private ledger is touched, plus partial settlements.
- **Privacy first** — no bank connections, no payment processing, no real money movement, private receipt storage, and a privacy mode that masks amounts everywhere (exports always require an explicit action).

UniSpent differs from conventional expense trackers by combining allowance-aware budgeting, a proper double-entry ledger, consent-based shared expenses, and India-specific inputs (INR integer paise, UPI screenshot scanning, Hindi/Hinglish entry) in one student-focused system.

## Key features

All 26 approved feature groups (F01–F26) are specified in the [PRD](PRD.md). Status below reflects actual repository evidence: **Implemented (backend)** = code merged with development-database tests; **Partially verified** = implemented, live-provider/final verification pending; **Planned** = frontend or provider configuration not yet done.

### Financial management
| Feature | Status |
|---|---|
| Expense / income tracking with edit, reversal, search, filters, pagination | Implemented (backend) |
| Wallets (cash, manually-tracked bank, stored-value) with opening balances and transfers | Implemented (backend) |
| Refunds linked to original expenses, capped cumulatively; reversals as compensating entries | Implemented (backend) |
| Category management (defaults, custom icons/colors, archive preserves history) | Implemented (backend) |

### Smart financial planning
| Feature | Status |
|---|---|
| Flexible allowance cycles (weekly/monthly/custom/irregular, expected vs received, carryover) | Implemented (backend) |
| Smart budgets (overall + per-category) with alerts | Implemented (backend) |
| Safe-to-spend per day after commitments, reservations, and obligations | Implemented (backend) |
| Savings goals with reserve/release from real balances | Implemented (backend) |
| Spending forecasts (explainable pace-based estimate, insufficient-history state) | Partially verified |
| Affordability calculator (what-if simulation, no mutation) | Implemented (backend) |
| Recurring expenses (rules, occurrences, pause/skip/confirm, idempotent posting) | Implemented (backend), worker verification ongoing |

### Social finance
| Feature | Status |
|---|---|
| Friends and groups with invitations, acceptance/decline, roles | Implemented (backend) |
| Shared bills: equal, exact, percentage, and custom splits in paise | Implemented (backend) |
| Consent-based posting (nobody's private ledger changes without acceptance) | Implemented (backend) |
| Partial settlements with payer/receiver confirmation, dispute and reversal states | Implemented (backend) |

### Intelligent expense tracking
| Feature | Status |
|---|---|
| Natural-language entry (English, Hindi, Hinglish) producing reviewable candidates | Partially verified (local parsing; live LLM provider pending) |
| Smart Scan: receipt/UPI screenshot/PDF OCR-first pipeline with duplicate flags | Partially verified (OCR + draft flow tested on dev; live LLM pending) |
| User-reviewed entry — AI only proposes data, never commits | Implemented (backend) |

### Analytics and reporting
| Feature | Status |
|---|---|
| Income vs expense, category breakdown, trends, calendar data for charts | Implemented (backend data endpoints) |
| Weekly summaries and calendar aggregates | Partially verified |
| PDF/CSV exports with server-side totals and safe CSV escaping | Implemented (backend), final verification pending |

The frontend dashboard (planned) will render 10 mandatory visualizations on the main `/app` Dashboard: category doughnut, daily spending bars, trend area/line, income vs expense, budget progress, savings progress, calendar heatmap, forecast with confidence band, wallet distribution, and outstanding shared expenses — all with real data, filters, tooltips, privacy mode, light/dark themes, and tabular fallbacks.

### Account and privacy
| Feature | Status |
|---|---|
| Email/password authentication + email verification | Partially verified (live inbox acceptance pending) |
| Google OAuth | Partially verified (challenge/redirect verified; live consent pending) |
| Private receipt storage with authorized, expiring signed access | Implemented (backend), dev-verified |
| Preferences, notifications (in-app), weekly recaps | Implemented (backend), verification ongoing |
| Privacy mode (preference flag; UI masking arrives with frontend) | Implemented (backend flag) |
| Account export and deletion workflows | Partially verified |

**Planned (not implemented):** responsive Next.js frontend, PWA install/offline shell, interactive demo mode, admin panel UI. No frontend code exists yet.

## Technical highlights

UniSpent is technically substantial because money correctness is treated as a first-class engineering problem:

- **Double-entry ledger.** Every financial event posts balanced journals (≥2 postings summing to exactly zero) across per-owner ledger accounts; corrections append reversals instead of editing history.
- **Integer-paise accounting.** All money is integer paise end-to-end (API decimal strings, `BigInt` internally) — no floating-point drift.
- **Atomic PostgreSQL transactions.** Journal, projection, outbox event, and idempotency record commit together; batch saves never partially persist.
- **Database-enforced balancing.** Deferred checks guarantee no unbalanced entry can commit, even bypassing service validation.
- **Idempotency.** Financial mutations require an `Idempotency-Key`; same key + same body replays the prior result, same key + different body returns `409`.
- **Concurrency safety.** Stable lock ordering, optimistic versions, and bounded serializable retries protect concurrent transfers, settlements, and reservations.
- **Refund/reversal semantics.** Refunds are capped by the original expense and reduce category spend (never income); edits after settlement require revision/dispute workflows.
- **Cross-user isolation.** Every object is scoped to its owner or an authorized group relation; unauthorized access returns `404`.
- **Least-privilege database roles.** Separate migration/runtime/worker roles; runtime cannot run DDL; app schema `unispent` is private with the generated Data API disabled.
- **Consent-based shared accounting.** A shared expense never posts to another user's ledger until they explicitly accept their share.

### Worked examples

**Shared expense (₹1,200 split 4 ways equally).** The payer's ledger posts: personal expense ₹300 + receivable ₹900 (debit), wallet ₹1,200 (credit) — consumption ₹300, cash outflow ₹1,200. Each other participant, on acceptance: expense ₹300 (debit), payable ₹300 (credit), cash unchanged. Settlements later clear receivable/payable without counting as income or new expense.

**Safe-to-spend.** Balance ₹5,800 − fixed commitments ₹1,500 − reserved savings ₹500 − obligations ₹0 = ₹3,800 over 15 remaining days → **₹253.33/day** (floor to paise). With ₹300 outstanding obligations: ₹233.33/day. Expired cycles return an explicit `needs_setup` state instead of inventing a number.

## Technology stack

| Area | Technology (versions as configured) |
|---|---|
| Backend | Node.js 26.15.0 LTS, Express 5.3.0, TypeScript 7.0.2 (strict) |
| Database & ORM | PostgreSQL (Neon, 18.x dev branch), Prisma 7.10.1 + `@prisma/adapter-pg`, `pg` 8.23.1 |
| Authentication | Neon Auth (Better Auth under the hood): email/password + mandatory verification, Google OAuth, EdDSA JWT via JWKS |
| Validation | Zod 4.6.7 (shared schemas in `packages/shared` / `packages/validation`) |
| Security | Helmet, CORS allowlist, rate limiting, Pino redacted logging, `jose` JWT verification |
| Object storage | Neon Storage (S3-compatible, private bucket, signed URLs) |
| Email | Brevo SMTP (provider configuration; live delivery acceptance pending) |
| Testing | Vitest 5.1.2, Supertest-style HTTP tests against real PostgreSQL, Postman collections |
| API documentation | OpenAPI 3.1 (`contracts/openapi.yaml`), Postman (`contracts/postman/`) |
| CI/CD | GitHub Actions (`.github/workflows/ci.yml`) |
| AI/OCR | Tesseract.js + PDF.js (local-first), provider-independent LLM adapter (provider selection pending) |
| **Planned frontend** | Next.js App Router, React, Tailwind CSS, shadcn/ui, Recharts, Motion, Lucide, PWA |
| **Planned deployment** | Render (backend + worker), Vercel (frontend) |

## System architecture

```mermaid
flowchart TB
    subgraph planned["Planned (frontend not yet started)"]
        FE["Responsive Web / PWA<br/>Next.js · React · Tailwind · shadcn/ui · Recharts"]
    end
    subgraph api["Custom Express API (implemented)"]
        MW["Middleware: requestId · Helmet · CORS · rate limits<br/>authN/Zod validation · error envelope"]
        SVC["Application services<br/>identity · ledger · wallets · planning<br/>social · AI drafts · reports"]
        WRK["Background worker<br/>recurring · notifications/outbox · exports"]
    end
    subgraph neon["Neon infrastructure"]
        PG[("PostgreSQL 18<br/>schema unispent · Prisma")]
        AUTH["Neon Auth<br/>email · Google OAuth · JWKS"]
        STO["Private object storage<br/>receipts (signed URLs)"]
    end
    MAIL["Brevo SMTP<br/>(delivery acceptance pending)"]
    AI["Configurable AI provider<br/>(local OCR first; LLM pending)"]
    FE -->|"REST /api/v1 + Bearer JWT"| MW
    MW --> SVC
    SVC --> PG
    SVC --> AUTH
    SVC --> STO
    SVC --> AI
    WRK --> PG
    AUTH -.->|"verification / reset mail"| MAIL
```

The backend is a **modular monolith**: a versioned Express API plus a separately runnable worker, sharing one PostgreSQL database. Request lifecycle: request ID → security headers/CORS/body limits → rate limiting → verified identity → Zod validation → scoped authorization → controller → transactional service → normalized envelope (`{success, data}` / `{success:false, error:{code,message,fields?}, requestId}`).

## Database architecture

Major domains in the Prisma schema (`apps/api/prisma/schema.prisma`, schema `unispent`): profiles/preferences, wallets, ledger accounts/entries/postings/balance projections, transactions/revisions, categories, allowance cycles/budgets, savings goals/contributions, recurring rules/occurrences, friendships/guest contacts/invitations, groups/members, shared expenses/splits/obligations, settlements/allocations, receipts, input drafts, notifications/outbox, AI usage, idempotency keys, audit events, feedback, export/deletion jobs.

```mermaid
erDiagram
    Profile ||--o{ Wallet : owns
    Profile ||--o{ Transaction : owns
    Profile ||--o{ Category : defines
    Profile ||--o{ AllowanceCycle : plans
    AllowanceCycle ||--o{ Budget : contains
    Profile ||--o{ SavingsGoal : owns
    SavingsGoal ||--o{ SavingsContribution : receives
    Wallet ||--o{ Transaction : funds
    Wallet ||--o{ SavingsContribution : reserves_from
    Profile ||--o{ RecurringRule : schedules
    RecurringRule ||--o{ RecurringOccurrence : generates
    Profile ||--o{ Group : creates
    Group ||--o{ GroupMember : has
    Group ||--o{ SharedExpense : contains
    SharedExpense ||--o{ ExpenseSplit : divides_into
    ExpenseSplit ||--o{ Obligation : creates
    Settlement ||--o{ SettlementAllocation : settles
    Obligation ||--o{ SettlementAllocation : cleared_by
    Profile ||--o{ Receipt : stores
    Profile ||--o{ Notification : receives
    LedgerEntry ||--o{ LedgerPosting : contains
    LedgerAccount ||--o{ LedgerPosting : posted_to
```

Integrity rules: composite foreign keys prevent cross-owner associations, postings are immutable (corrections are compensating entries), shares must sum exactly to the shared total in paise, and settlement allocations are bounded by outstanding obligations under lock. See [Database design](docs/database/DATABASE_DESIGN.md) and [Financial rules](docs/database/FINANCIAL_RULES.md).

## Project structure

```
UniSpent/
├── apps/
│   ├── api/                  # Express/TypeScript backend (Prisma schema, migrations, modules, worker)
│   └── web/                  # Planned Next.js frontend (not yet created)
├── packages/
│   ├── shared/               # Shared Zod schemas and types
│   └── validation/           # Request validation schemas per resource
├── contracts/
│   ├── openapi.yaml          # OpenAPI 3.1 contract (107 operations, design-stage)
│   └── postman/              # Postman collection + environment (starter, expanding)
├── config/                   # Environment templates (api.env.example, web.env.example)
├── tests/
│   └── financial-vectors.json  # 83 approved financial test vectors (paise)
├── assets/branding/          # Official logo (white/transparent) + design tokens
├── docs/                     # PRD companions, architecture, progress, reports
├── prompts/                  # Development/audit prompts for coding agents
└── .github/workflows/        # CI (build, typecheck, audit, test)
```

## API documentation

- **Base:** versioned REST under `/api/v1`; health/readiness at `/health` and `/ready`.
- **Auth:** Bearer JWT issued by Neon Auth, verified server-side against JWKS (issuer, audience, expiry, EdDSA algorithm); financial actions require a verified email. Client-supplied user IDs are never trusted.
- **Validation:** strict Zod schemas at every boundary; unknown fields rejected.
- **Envelopes:** success `{success:true, data, pagination?}`; error `{success:false, error:{code,message,fields?}, requestId}` with documented status codes (400/401/403/404/409/413/415/422/429/500/503).
- **Idempotency:** mutating financial endpoints require `Idempotency-Key`; safe retries replay the committed result.
- **Contract:** [`contracts/openapi.yaml`](contracts/openapi.yaml) defines 107 application operations across System, Identity, Wallets, Categories, Transactions, Budgets (allowances), Analytics, Savings, Recurring, Smart Input, Social, Notifications, Reports, Support, and Admin tags — this is the approved design contract; implementation is in progress module-by-module and not every operation is yet verified live. See also [`contracts/postman/collection.json`](contracts/postman/collection.json) (starter collection, expanding with implementation phases).

## Getting started

**Prerequisites:** Node.js 26.15.0 LTS (Active LTS), npm 11.x, Git. You will need your own Neon development database — never point migrations at production.

```bash
git clone https://github.com/sainikghosh-git/UniSpent.git
cd UniSpent
npm install

# Configure environment (placeholders only — fill with your own dev values)
cp config/api.env.example .env.local

# Generate the Prisma client
npm run db:generate

# Apply migrations to YOUR development database
npm run db:migrate

# Start the API (default port 4000)
npm run dev

# Verify
curl http://localhost:4000/health
curl http://localhost:4000/ready
```

Useful scripts: `npm run build` (shared → validation → api), `npm run typecheck`, `npm run lint`, `npm test` (Vitest; most suites are opt-in via env flags such as `TEST_NEON_DB=1` against a reachable development database).

> Note on Prisma 7 in this repo: after `npm install`, re-run `npm run db:generate`. The generator output is configured to `apps/node_modules/@prisma/client` and generation may need to be run once after a fresh install.

## Environment variables

Templates: [`config/api.env.example`](config/api.env.example) (backend) and [`config/web.env.example`](config/web.env.example) (frontend, planned). Never commit real values.

| Variable | Purpose | Required |
|---|---|---|
| `NODE_ENV`, `PORT`, `APP_URL`, `API_BASE_URL`, `ALLOWED_ORIGINS` | Server/runtime settings | Dev defaults provided |
| `DATABASE_URL` | Pooled Neon PostgreSQL URL (API runtime, least-privilege role) | **Yes** |
| `MIGRATION_DATABASE_URL` / `DIRECT_URL` | Direct (non-pooled) URL for migrations (owns `unispent` schema) | **Yes** for migrations |
| `WORKER_DATABASE_URL` | Reserved for a dedicated deployment role | Development worker uses the restricted pooled connection |
| `NEON_AUTH_ISSUER`, `NEON_AUTH_AUDIENCE`, `NEON_AUTH_JWKS_URI` | Neon Auth JWT verification | **Yes** |
| `NEON_PROJECT_ID`, `AUTH_MODE=neon` | Project/auth configuration | Project ID optional |
| `NEON_STORAGE_BUCKET`, `NEON_STORAGE_ENDPOINT`, `NEON_STORAGE_ACCESS_KEY_ID`, `NEON_STORAGE_SECRET_ACCESS_KEY`, `NEON_STORAGE_REGION`, `NEON_STORAGE_READ_ID`, `NEON_STORAGE_READ_SECRET`, `RECEIPT_HMAC_KEY` | Private receipt storage (S3-compatible, server-only credentials) | Optional until storage phase |
| `BREVO_API_KEY`, `EMAIL_FROM` | Opt-in application email. Auth SMTP stays in Neon | Optional until live acceptance |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth (via Neon Auth) | Optional |
| `AI_ENABLED`, `AI_ENDPOINT`, `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, limits | Provider-independent AI adapter (disabled by default) | Optional |
| `LOG_LEVEL`, `SENTRY_DSN`, push/VAPID keys | Logging, monitoring, push | Optional |

Configure secrets in ignored local env files (e.g. `.env.local`, mode `0600`) or your platform secret manager — never in Git, prompts, logs, or browser bundles (`NEXT_PUBLIC_*` must never contain secrets).

## Testing and quality assurance

Strategy ([testing plan](docs/testing/TESTING_PLAN.md)): Vitest unit tests, HTTP/integration tests against **real PostgreSQL** (Neon development branch), Postman smoke collections, and Playwright later for the frontend. No all-mock database shortcuts for financial logic.

Recorded results (see [PROGRESS](docs/PROGRESS.md) for exact commands):

- Foundation: build/lint/typecheck pass; health tests 3/3; live `/ready` verified against Neon.
- Identity: `npm test` passed 12 cases (5 opt-in skipped); `TEST_NEON_DB=1` passed 12 against real PostgreSQL (concurrent bootstrap, isolation, conflicts, onboarding replay); one live-auth suite passed (readiness, denied flows, Google redirect).
- Finance/planning/social: filtered development suites passed on real PostgreSQL covering double-entry invariants, concurrent reservations and settlements, refund caps, rollback, duplicate detection, private-storage denial/expiry, and draft confirmation.
- [Verification evidence](docs/BACKEND_HANDOFF.md) covers 83 financial vectors and 107 application operations. The Postman ledger walkthrough uses fixture identities on development PostgreSQL.
- `npm audit` currently reports **0 dependency vulnerabilities** (dependency-tree result only; not a claim about application security).

Not yet complete: full live auth acceptance (real inbox delivery, OAuth consent/linking), live LLM benchmarking, staging restore drills, and native Postman execution.

## Security and privacy

- **Mandatory email verification** before financial actions; verified session/JWT checks (signature, issuer, audience, expiry, algorithm) on every request; revocation checked for sensitive operations.
- **Authorization:** every object scoped to its owner or authorized group relation; deny-by-default; `404` for unauthorized objects (no existence leaks).
- **Least-privilege data access:** separate migration/runtime/worker roles, private `unispent` schema, generated Data API disabled, parameterized SQL only.
- **Private receipts:** optional originals in a private bucket, generated keys, upload/download authorized per-owner, short-lived signed URLs, malware/size/MIME limits.
- **Input & abuse controls:** Zod everywhere, strict unknown-field rejection, body/size limits, per-IP/account rate limits, Helmet/CORS/CSRF-ready configuration.
- **Redacted logging:** Pino logs never contain amounts, notes, receipt content, tokens, or signed URLs.
- **Secrets:** placeholders in templates only; real credentials live in ignored local files/secret managers.

UniSpent **does not connect to bank accounts, initiate payments, scrape SMS/notifications, or move real money**. It is a manual-tracking and shared-expense bookkeeping tool. No legal-compliance or security certification is claimed; privacy/DPDP and age-eligibility policies require owner/legal review before any public launch.

## Development status and roadmap

| Area | Status |
|---|---|
| Infrastructure (Neon dev branch, roles, TLS) | ✅ Verified |
| Backend foundation (scaffold, config, logging, CI) | ✅ Complete |
| Identity backend (profiles, onboarding, categories, sessions) | Implemented — live acceptance pending |
| Financial core (ledger, wallets, transactions, refunds) | Implemented — final verification ongoing |
| Planning (allowances, budgets, savings, forecast, recurring) | Implemented — verification ongoing |
| Social (friends, groups, splits, settlements) | Implemented — verification ongoing |
| Intelligent input (Smart Entry, Smart Scan/OCR drafts) | Partial — live LLM provider pending |
| Notifications, reports/exports, admin/support backend | Implemented — verification ongoing |
| Frontend (Next.js/PWA, 10 dashboard visualizations) | ⏳ Planned — not started |
| Deployment (Render/Vercel) | ⏳ Planned — not deployed |

Active backend development and verification are ongoing; the frontend is intentionally gated behind backend approval. The planned frontend is mobile-first responsive with all 10 mandatory dashboard visualizations on `/app`.

## My role and contribution

**Author: Sainik Ghosh** — project creator and developer responsible for product conception, requirements engineering, architecture decisions, financial rules and product workflows, technology selection, infrastructure configuration, AI-assisted implementation, testing oversight, UI/UX direction, and development coordination. Implementation was produced with AI coding assistants under my direction and review; architecture, financial correctness, and verification decisions are mine.

## Project documentation

- [PRD](PRD.md) · [Decisions](docs/DECISIONS.md) · [Implementation plan](docs/IMPLEMENTATION_PLAN.md) · [Progress](docs/PROGRESS.md)
- [Backend handoff](docs/BACKEND_HANDOFF.md) · [Neon compatibility](docs/NEON_COMPATIBILITY_REPORT.md) · [Phase 2 identity](docs/PHASE_2_IDENTITY.md)
- Architecture: [engineering blueprint](docs/architecture/ENGINEERING_BLUEPRINT.md) · [backend plan](docs/backend/BACKEND_PLAN.md) · [database design](docs/database/DATABASE_DESIGN.md) · [financial rules](docs/database/FINANCIAL_RULES.md)
- [AI & Smart Scan](docs/backend/AI_SMART_SCAN.md) · [Security & privacy](docs/security/SECURITY_PRIVACY.md) · [Testing plan](docs/testing/TESTING_PLAN.md) · [Deployment runbook](docs/deployment/DEPLOYMENT_RUNBOOK.md) · [Frontend plan](docs/frontend/FRONTEND_PLAN.md)
- Contracts: [OpenAPI](contracts/openapi.yaml) · [Postman collection](contracts/postman/collection.json)

## License and project information

No license file is currently included; all rights are reserved by the author pending an explicit license decision. Repository visibility and publishing decisions are recorded in [DECISIONS](docs/DECISIONS.md).

---

*UniSpent — Student life. Smarter spending. Free for students, INR-first, no bank connection required.*
