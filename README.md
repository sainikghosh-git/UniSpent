<p align="center"><img src="assets/branding/logos/logo-transparent.png" alt="UniSpent logo" width="220"></p>

# UniSpent

**Student life. Smarter spending. Make your pocket money last.**

UniSpent is a student-first personal finance platform for Indian college students. It tracks allowance, expenses, income, budgets, savings goals and shared bills — without connecting to a bank account and without processing real payments. You record money you actually have; UniSpent keeps the ledger honest and shows what is safe to spend today.

> Status: implemented full-stack application, verified in development. Live external-provider acceptance (email delivery, Google account linking) and production launch steps are still pending — see [Current status](#current-status-and-roadmap).

## Contents

- [Overview](#overview)
- [Screenshots](#screenshots)
- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Database and financial integrity](#database-and-financial-integrity)
- [Repository structure](#repository-structure)
- [Local setup](#local-installation-and-setup)
- [Environment variables](#environment-variables)
- [API documentation](#api-documentation)
- [Testing](#testing-and-quality-assurance)
- [Security and privacy](#security-and-privacy)
- [Current status and roadmap](#current-status-and-roadmap)
- [Documentation](#additional-documentation)
- [Author](#author-and-contribution)
- [License](#license)

## Overview

**Who it is for:** students living on a monthly allowance — day scholars, hostellers and PG residents.

**Why it exists:** pocket money rarely survives the month. Small daily spends (chai, canteen, metro top-ups) are invisible until the balance runs out. UniSpent makes that money visible: it reserves savings and upcoming commitments first, then divides what is left across the remaining days of the allowance cycle.

**What it solves**

- "Where did my allowance go?" — every expense and income, captured in seconds.
- "Can I afford this today?" — a daily safe-to-spend figure, not just a wallet balance.
- "Who owes whom?" — consent-based shared expenses with partial settlements.
- "Am I on track to save?" — savings goals with reserved money kept separate from spendable cash.

**How it differs from a basic expense tracker:** a double-entry ledger underneath (not a running total), budgets derived from allowance cycles, reserved savings, forecasts, recurring expenses, split expenses and receipt/screenshot scanning — in one private, per-account workspace.

## Screenshots

Captured from the running development application. All amounts shown are fictional demo data.

| Landing page | Interactive demo (fictional data) |
|---|---|
| ![UniSpent landing page](docs/screenshots/landing.jpg) | ![UniSpent interactive demo](docs/screenshots/demo-dashboard.jpg) |

| Features | Sign in |
|---|---|
| ![UniSpent features](docs/screenshots/features.jpg) | ![UniSpent sign-in](docs/screenshots/login.jpg) |

| How it works |
|---|
| ![How UniSpent works](docs/screenshots/how-it-works.jpg) |

## Features

UniSpent implements 26 approved feature groups (F01–F26) and 107 API operations. Highlights:

### Financial tracking
Expenses and income, multiple wallets with opening balances, wallet-to-wallet transfers, refunds and reversals, custom categories, search/filtering and full transaction history with revisions.

### Budgeting and planning
Allowance cycles, Smart Budgets, a daily safe-to-spend calculation, per-category limits, spending forecasts, an affordability check, and recurring expenses — so upcoming commitments are accounted for before daily spending.

### Analytics — ten dashboard visualizations
1. Category doughnut chart 2. Daily spending bars 3. Trend line 4. Income vs expense 5. Budget progress bars 6. Savings progress 7. Calendar heatmap 8. Forecast chart 9. Wallet distribution 10. Shared-expense summaries. All render real account data with tooltips, privacy mode and light/dark themes.

### Savings and Visual Wishlist Goals
Savings targets with reserved funds, product photos and shopping screenshots stored privately, optional OCR-assisted price suggestions, optional saved shopping links, progress and estimated completion. Saving is always confirmed manually — there is no automatic price tracking or retailer scraping.

### Smart entry
Manual entry; local receipt OCR and UPI-screenshot scanning (processed in the browser); review-and-confirm before anything is saved; duplicate detection and failed-payment handling. AI Smart Entry uses a provider-independent server adapter with a local parsing fallback — see [docs/backend/AI_SMART_SCAN.md](docs/backend/AI_SMART_SCAN.md) for what still needs a provider.

### Social finance
Friends, groups and shared expenses with equal, exact, percentage and custom splits. Participants must consent before a split affects their ledger; partial settlements and outstanding balances are tracked.

### Account and personalization
Email/password and Google sign-in via Neon Auth, email verification, password recovery, persistent sessions, student onboarding, dark mode, privacy mode (amounts hidden), notification preferences and optional interaction sounds. Live acceptance still pending: Brevo email delivery, Google account linking and password-reset session revocation (see roadmap).

### Reports and experience
PDF and CSV exports, a Notification Centre, Help & Feedback, mobile-first responsive design, an installable PWA with an offline application shell (no offline financial writes), scroll animations and smooth transitions that respect reduced-motion preferences.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16.5.2, React 19.3.1, TypeScript, Tailwind CSS, shadcn/ui (Radix), Lucide icons, Motion, Recharts |
| Frontend data/forms | TanStack Query, React Hook Form, Zod 4.6.7 |
| OCR | Tesseract.js (local, in-browser), PDF.js |
| Backend | Node.js ≥ 26.15.0, Express 5.3.0, TypeScript (strict), Zod |
| Database | Neon PostgreSQL via Prisma 7.10.1 (`@prisma/adapter-pg`, `pg`) |
| Auth & storage | Neon Auth (JWT/JWKS verified server-side), Neon private object storage |
| Email | Brevo (REST notifications; SMTP configured in Neon Auth) |
| Testing | Vitest, Node test runner, Playwright (browser tests), Postman collections |
| Contracts/CI | OpenAPI 3 contract, GitHub Actions CI (`.github/workflows/ci.yml`) |

No deployment is claimed: hosting providers are a future decision, not part of this repository's current state.

## Architecture

```mermaid
flowchart LR
  PWA[Browser / installable PWA] --> WEB[Next.js frontend<br/>apps/web]
  WEB -->|HTTPS JSON, Neon Auth JWT| API[Express REST API<br/>apps/api]
  WEB -.->|receipt / screenshot OCR, local| OCR[Tesseract.js]
  API --> FIN[Financial services<br/>ledger, budgets, splits]
  API --> PRISMA[Prisma]
  PRISMA --> PG[(Neon PostgreSQL<br/>schema: unispent)]
  API --> STORE[Neon private object storage<br/>receipts & goal images]
  API -.-> BREVO[Brevo<br/>email notifications]
  API -.-> AI[Optional AI provider<br/>adapter + local fallback]
```

The frontend never writes financial data directly: every mutation goes through the Express API, which validates with Zod, authorizes against the verified session subject, and writes atomically to PostgreSQL. The server is the authoritative source of financial truth; the browser is a presentation and capture layer.

## Database and financial integrity

- **Double-entry ledger:** every transaction posts balanced debit/credit `LedgerPosting`s to ledger accounts (`LedgerAccount`, `LedgerEntry`, `LedgerPosting`, `BalanceProjection`).
- **Integer paise:** all money is integer paise (₹1 = 100) using `BigInt` — no floating-point drift.
- **Atomic & idempotent:** financial writes run in database transactions with `IdempotencyKey` records, so retries never double-post.
- **Transfers, refunds, reversals** are first-class ledger operations, not edits to past amounts.
- **Savings reservations** (`SavingsGoal`, `SavingsContribution`) earmark money without spending it.
- **Isolation:** every financial row belongs to a stable verified user subject; cross-account access is denied and tested.

Example — opening wallet balance ₹5,000; recorded expense ₹250 → wallet balance **₹4,750**. If ₹500 of that is reserved for a goal, the **available** balance is **₹4,250**. Reserved savings still belongs to the student; it is simply not safe to spend, which is exactly what the daily safe-to-spend figure reflects.

Core models (of ~30 in `apps/api/prisma/schema.prisma`): `Profile`, `Preference`, `Wallet`, `Category`, `LedgerAccount/Entry/Posting`, `BalanceProjection`, `Transaction`, `TransactionRevision`, `AllowanceCycle`, `Budget`, `SavingsGoal`, `RecurringRule/Occurrence`, `Receipt`, `Notification`, `IdempotencyKey`, `AuditEvent`, `ExportJob`, `Feedback`, `DeletionJob`.

## Repository structure

```
apps/api/            Express API, Prisma schema + migrations, Vitest tests
apps/web/            Next.js frontend (marketing, demo, authenticated app, PWA)
packages/shared/     Shared types/constants
packages/validation/ Zod schemas shared by web and API
contracts/           OpenAPI contract + auth contract + Postman collection
tests/               83 financial test vectors (10 categories, JSON)
config/              Sanitized environment templates (placeholders only)
assets/branding/     Approved UniSpent logo assets
docs/                PRD companion docs, handoffs, ADRs/decisions, reports
.github/workflows/   CI
```

## Local installation and setup

Prerequisites: Node.js 26.15.0+ (Active LTS line used by this project) and npm 11. No Docker required.

```bash
git clone https://github.com/sainikghosh-git/UniSpent.git
cd UniSpent
npm ci
```

1. **Environment:** copy the templates and fill in your own values (never commit real secrets):
   - API: `cp config/api.env.example .env.local` (idempotent local file; keep out of Git)
   - Web: see `config/web.env.example` for the `NEXT_PUBLIC_*` variables.
2. **Database (Neon):** create a Neon PostgreSQL project/branch, put its pooled connection string in `DATABASE_URL` and the direct string in `MIGRATION_DATABASE_URL`.
3. **Auth/storage:** configure Neon Auth (issuer/audience/JWKS URI) and Neon private storage per `config/api.env.example`; Brevo keys are optional until email acceptance.
4. **Migrations & client:**
   ```bash
   npm run db:migrate   # applies prisma/migrations to your dev branch
   npm run db:generate  # regenerates the Prisma client (also runs on postinstall)
   ```
5. **Backend:** `npm run dev` (root script delegates to `apps/api`, `tsx watch`) — default `http://localhost:4000`, check `GET /health` and `GET /ready`.
6. **Frontend:** `npm run dev --workspace=@unispent/web` — `http://localhost:3000`. The interactive demo at `/demo` uses explicitly fictional data and needs no account.

Development and production configuration are separate: production requires the approved retention/limits from the env templates and must never reuse development credentials.

## Environment variables

Full annotated templates: [`config/api.env.example`](config/api.env.example) · [`config/web.env.example`](config/web.env.example) · [`config/.env.example`](config/.env.example). Placeholders only — obtain real values from your own Neon/Brevo consoles.

| Variable | Purpose | Required | Scope |
|---|---|---|---|
| `DATABASE_URL` | Pooled Neon PostgreSQL URL for the API | Yes | Server only |
| `MIGRATION_DATABASE_URL` / `WORKER_DATABASE_URL` | Direct connection for migrations/worker | Yes | Server only |
| `NEON_AUTH_ISSUER`, `NEON_AUTH_AUDIENCE`, `NEON_AUTH_JWKS_URI` | Verify Neon Auth session JWTs | Yes | Server only |
| `NEON_STORAGE_*`, `NEON_STORAGE_BUCKET` | Private receipt/goal-image storage | For uploads | Server only |
| `RECEIPT_HMAC_KEY` | Key for private scan fingerprints (≥32 chars) | For scanning | Server only |
| `BREVO_API_KEY`, `EMAIL_FROM` | Email notifications | Optional | Server only |
| `AI_ENABLED`, `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY` | Optional AI Smart Entry adapter | Optional | Server only |
| `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_APP_URL` | Web → API base URL | Yes (web) | Client-safe |
| `PORT`, `NODE_ENV`, `LOG_LEVEL` | Runtime configuration | Defaults exist | Server only |

## API documentation

- Base URL (local): `http://localhost:4000/api/v1`
- Contract: [`contracts/openapi.yaml`](contracts/openapi.yaml) — **107 operations**, the authoritative design contract.
- Postman: [`contracts/postman/`](contracts/postman/) (collection + sanitized environment).
- Coverage/integration map: [`docs/API_COVERAGE.md`](docs/API_COVERAGE.md) and [`docs/frontend/API_MAP.md`](docs/frontend/API_MAP.md).

Conventions: JSON REST; success/error response envelopes; Zod-validated requests and responses; Bearer JWT from Neon Auth on authenticated routes; stable error codes (e.g. `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR`).

## Testing and quality assurance

```bash
npm test                          # API Vitest suite (incl. 83 financial vectors)
npm run typecheck --workspaces    # strict TypeScript, all workspaces
npm run lint --workspaces
npm run build                     # shared + validation + API
npm --workspace=@unispent/web run test:browser   # Playwright browser tests
npm audit --audit-level=high
```

Evidence recorded during development (see [`docs/PROGRESS.md`](docs/PROGRESS.md)): financial regression vectors pass against the ledger rules; live `/health` and `/ready` were verified against the Neon development branch; browser flows (landing, demo, auth pages, dashboard states) were exercised in a real browser. Tests executed for the current checkpoint are reported in the commit/PR description — nothing here should be read as a production-readiness claim.

## Security and privacy

- Neon Auth sessions verified server-side via JWKS; the user subject comes from verified claims, never from request bodies.
- Zod validation at every boundary; parameterized SQL through Prisma; least-privilege database roles.
- Receipts and Wishlist images live in private storage; access is authorized per account (cross-user isolation is tested).
- Rate limiting, Helmet/CORS hardening, redacted structured logging, and safe error envelopes (no internals or secrets leaked).
- Privacy mode hides amounts on screen; private responses are never cached by the PWA.
- Secrets live only in ignored local env files; the repository contains placeholders only. No certifications or compliance claims are made.

## Current status and roadmap

**Implemented & verified in development:** full-stack application (marketing site, demo, onboarding, wallets/ledger, budgets, savings goals, splits/settlements, notifications, exports, PWA shell), persistence on Neon, account isolation, CI workflow.

**Pending owner/external acceptance:**

- Live Brevo email delivery (verification + password reset) in a real inbox
- Google OAuth account linking/consent acceptance
- Password-reset session-revocation acceptance
- Confirmation of the original financial account
- Physical-device testing (mobile layouts, PWA install, camera/screenshot flows)
- Production data-retention, scheduling and recovery testing
- Production deployment decision (hosting/costs) — not deployed today

## Additional documentation

- [Product Requirements (PRD)](PRD.md) · [Decisions](docs/DECISIONS.md) · [Progress](docs/PROGRESS.md)
- [Backend handoff](docs/BACKEND_HANDOFF.md) · [Frontend handoff](docs/frontend/WEB_HANDOFF.md) · [Frontend API map](docs/frontend/API_MAP.md)
- [Persistence acceptance](docs/PERSISTENCE_ACCEPTANCE.md) · [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Financial rules](docs/database/FINANCIAL_RULES.md) · [Database design](docs/database/DATABASE_DESIGN.md)
- [Security & privacy](docs/security/SECURITY_PRIVACY.md) · [Testing plan](docs/testing/TESTING_PLAN.md) · [Deployment runbook](docs/deployment/DEPLOYMENT_RUNBOOK.md)
- [Engineering blueprint](docs/architecture/ENGINEERING_BLUEPRINT.md) · [API coverage](docs/API_COVERAGE.md)

## Author and contribution

**Sainik Ghosh** — product conception, requirements definition, architecture decisions, feature planning, AI-assisted implementation, UI/UX direction, testing and iterative refinement. Development was AI-assisted; code was reviewed and verified through builds, tests and live browser checks rather than authored entirely by hand.

GitHub: <https://github.com/sainikghosh-git>

## License

No license has been selected for this repository yet. All rights are reserved by the author unless a `LICENSE` file is added later.
