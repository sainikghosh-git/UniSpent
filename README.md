<p align="center">
  <img src="assets/branding/logos/logo-white.png" alt="UniSpent logo" width="320">
</p>

<h1 align="center">UniSpent</h1>

<p align="center"><strong>Student life. Smarter spending.</strong></p>

<p align="center">
  UniSpent is a student-first personal finance management platform designed to help college students<br>
  track expenses, manage allowances, plan budgets, split bills and save toward personal goals —<br>
  all through a unified, mobile-first experience. No bank connection. No real payments processed.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.5.2-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16.5.2">
  <img src="https://img.shields.io/badge/React-19.3.1-61DAFB?style=flat-square&logo=react&logoColor=000000" alt="React 19.3.1">
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/Node.js-26.15.0-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 26.15.0">
  <img src="https://img.shields.io/badge/Express-5.3.0-000000?style=flat-square&logo=express&logoColor=white" alt="Express 5.3.0">
  <img src="https://img.shields.io/badge/Neon_PostgreSQL-Prisma_7.10.1-00E599?style=flat-square&logo=postgresql&logoColor=000000" alt="Neon PostgreSQL with Prisma 7.10.1">
</p>

<p align="center">
  <a href="https://unispent-staging-git-staging-shoorveer.vercel.app">
    <img src="https://img.shields.io/badge/▶_Live_Demo-unispent--staging--git--staging--shoorveer.vercel.app-10B981?style=for-the-badge" alt="Live Demo — UniSpent staging preview">
  </a><br>
  <a href="https://unispent-staging-git-staging-shoorveer.vercel.app"><strong>Live Staging Preview →</strong></a><br>
  <sub>Private staging deployment under controlled testing — access authorization is required and public registration is currently restricted. Not a production release.</sub>
</p>

---

## Overview

### The problem

Most students don't overspend in one big purchase — the money disappears in small daily amounts nobody tracks: chai, canteen lunch, a metro top-up. By the third week of the month, the allowance is gone and nobody knows why.

### How UniSpent solves it

UniSpent fixes that with one simple idea: **reserve first, then divide what's left.** Savings goals and upcoming commitments are set aside before daily spending, and the remainder is shown as a single honest number — *safe to spend today* — instead of a misleading wallet balance.

Unlike a conventional expense tracker, UniSpent is built on a proper double-entry ledger, plans around your allowance cycle rather than a calendar month, handles shared bills with consent, and can capture expenses from receipt and UPI screenshots with local OCR. Everything is private to your account, and the server — never the browser — is the authority for every rupee.

## Application preview

Genuine screenshots of the running application. Amounts shown are fictional demo data.

<p align="center">
  <img src="docs/screenshots/landing.jpg" alt="UniSpent landing page" width="820"><br>
  <sub><b>Landing</b> — safe-to-spend, front and centre</sub>
</p>

<p align="center">
  <img src="docs/screenshots/demo-dashboard.jpg" alt="UniSpent interactive demo dashboard" width="820"><br>
  <sub><b>Demo dashboard</b> — daily limit, today's activity and weekly spending (fictional data, no sign-up needed)</sub>
</p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/features.jpg" alt="UniSpent features" width="400"><br>
      <sub><b>Features</b> — Smart Budget, Smart Scan, splits, goals, insights</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/login.jpg" alt="UniSpent sign-in" width="400"><br>
      <sub><b>Sign in</b> — email or Google, via Neon Auth</sub>
    </td>
  </tr>
</table>

## Key features

| Area | What you get |
|---|---|
| **Tracking** | Expense & income entries, multiple wallets with opening balances, transfers, refunds and reversals, custom categories, search and history |
| **Smart Budget** | Allowance cycles, category limits, and a daily **safe-to-spend** figure that reserves savings and upcoming bills first |
| **Analytics** | Ten dashboard visualizations — category doughnut, daily bars, trend line, income vs expense, budget progress, savings progress, calendar heatmap, forecast, wallet distribution, shared-expense summaries — with privacy mode |
| **Smart Scan** | Receipt & UPI screenshot OCR processed locally in the browser, always reviewed before saving, with duplicate detection |
| **AI Smart Entry** | Provider-independent server adapter that proposes entries, with a local parsing fallback when no provider is configured |
| **Visual Wishlist Goals** | Savings targets with private product photos / shopping screenshots, optional OCR price suggestions, saved links and progress — saving is confirmed manually, never scraped automatically |
| **Shared expenses** | Friends, groups and equal / exact / percentage / custom splits. Nobody is charged without consent; partial settlements tracked |
| **Planning** | Recurring expenses, spending forecasts, affordability checks |
| **Reports** | PDF and CSV exports of your own financial history |
| **Experience** | Notification Centre, dark mode, privacy mode, optional interaction sounds, scroll animations, installable PWA with offline shell |

## Technology stack

> Verified against the actual `package.json` manifests in this repository. Design and AI-assisted development tools are listed separately from runtime technologies.

### Frontend

| Technology | Version | Role |
|---|---|---|
| Next.js (App Router) | 16.5.2 | Web application & PWA |
| React / React DOM | 19.3.1 | UI |
| TypeScript | 7.0.2 (strict) | Type safety |
| Tailwind CSS | 4.3.5 | Styling |
| shadcn/ui (Radix primitives) | — | Accessible components |
| Lucide React | 1.92.0 | Icons |
| Motion | 15.0.3 | Animation |
| Recharts | 3.11.3 | Dashboard charts |
| TanStack Query | 5.108.7 | Server state |
| React Hook Form + Zod | 7.93.0 / 4.6.7 | Forms & validation |
| Fontsource (Inter, Plus Jakarta Sans) | 5.3.x | Typography |

### Backend

| Technology | Version | Role |
|---|---|---|
| Node.js | 26.15.0 | Runtime |
| Express | 5.3.0 | REST API |
| Prisma ORM (`@prisma/adapter-pg` + `pg`) | 7.10.1 | Database access |
| Zod | 4.6.7 | Request/response validation at every boundary |
| Pino | 9.6.0 | Structured, redacted logging |
| Helmet + CORS | 9.0.0 / 2.8.6 | HTTP hardening |
| `jose` | 5.9.6 | JWT/JWKS verification for Neon Auth sessions |

### Database & infrastructure

| Technology | Role |
|---|---|
| Neon PostgreSQL | Development database (pooled API role, direct migration role) |
| Neon Auth | Email/password + Google OAuth, managed sessions — verified server-side via JWKS |
| Neon private object storage | Private receipt and Wishlist Goal images |
| Brevo | Email notifications (REST); SMTP for auth mail is configured in Neon Auth |

### Financial intelligence & document processing

| Technology | Role |
|---|---|
| Double-entry ledger | Balanced `LedgerPosting`s; all money as integer paise (`BigInt`) — no floating-point drift |
| Tesseract.js | Local, in-browser receipt & screenshot OCR |
| PDF.js | Client-side PDF processing for scanning |
| Server-side financial engine | Safe-to-spend, forecasts, splits and rounding — deterministic, version-controlled rules |

### Testing & API development

| Technology | Role |
|---|---|
| Vitest | API/unit tests, including the 83 financial vectors |
| Playwright + axe-core | Browser integration & accessibility tests |
| OpenAPI | 107-operation contract in `contracts/openapi.yaml` |
| Postman | Collection + sanitized environment in `contracts/postman/` |
| ESLint | Lint across workspaces |
| GitHub Actions | CI: install, generate, build, typecheck, audit, test |

### Design & AI-assisted development tools

Google Stitch (design references) · 21st.dev (design references) · OpenAI Codex · OpenCode · Git · GitHub

## Architecture

```mermaid
flowchart LR
  USER([Student]) --> WEB[Next.js PWA<br/>apps/web]
  WEB -->|HTTPS + Neon Auth JWT| API[Express REST API<br/>apps/api]
  WEB -.->|local OCR| OCR[Tesseract.js]
  API --> FIN[Financial services<br/>ledger · budgets · splits]
  FIN --> PRISMA[Prisma]
  PRISMA --> PG[(Neon PostgreSQL)]
  API --> STORE[Private object storage<br/>receipts · goal images]
  API -.-> BREVO[Brevo email]
  API -.-> AI[Optional AI provider<br/>+ local fallback]
```

**Server-authoritative by design.** The browser captures and displays; the API validates (Zod), authorizes against the verified session subject, and writes atomically. Every financial operation posts balanced double-entry ledger entries, is idempotent (safe to retry), and is isolated per account — one student can never read or write another's records.

A quick example: wallet ₹5,000 − expense ₹250 = **₹4,750**. Reserve ₹500 for a goal → **₹4,250 available**. Reserved savings is still your money; it's simply marked *not safe to spend*, which is exactly what the daily limit reflects.

## Project highlights

| | |
|---|---|
| **107** API operations in the OpenAPI contract | **26** approved feature groups (F01–F26) |
| **83** financial test vectors across 10 rule categories | **10** mandatory dashboard visualizations, all on real data |
| Double-entry ledger, integer paise, atomic & idempotent writes | Cross-account isolation enforced and tested |
| Private receipt & Wishlist image storage | Mobile-first, installable PWA |

## Getting started

**Prerequisites:** Node.js 26.15.0+ and npm 11. No Docker required.

```bash
git clone https://github.com/sainikghosh-git/UniSpent.git
cd UniSpent
npm ci
```

1. **Configure environment** — copy `config/api.env.example` to your local (ignored) env file and fill in your own Neon values; see `config/web.env.example` for the web variables. Full detail in [Backend handoff](docs/BACKEND_HANDOFF.md).
2. **Set up the database** — create a Neon PostgreSQL branch, then:
   ```bash
   npm run db:migrate    # apply migrations
   npm run db:generate   # generate the Prisma client (also runs on install)
   ```
3. **Run the backend** — `npm run dev` starts the API on <http://localhost:4000> (`/health`, `/ready`).
4. **Run the frontend** — `npm run dev --workspace=@unispent/web` starts the web app on <http://localhost:3000>.
5. **Try the demo** — open <http://localhost:3000/demo>: a fully interactive, explicitly fictional week of student spending. No account needed.

## Repository structure

```
apps/
  api/                 Express API · Prisma schema & migrations · Vitest tests
  web/                 Next.js frontend · PWA · Playwright tests
packages/
  shared/              Shared types and constants
  validation/          Zod schemas shared by web and API
contracts/             OpenAPI contract · Postman collection
tests/                 83 financial test vectors (JSON)
config/                Sanitized environment templates (placeholders only)
assets/branding/       Approved UniSpent logo assets
docs/                  PRD companions, handoffs, decisions, reports
.github/workflows/     CI
```

## Testing, security & documentation

**Testing** — Vitest (financial vectors, ledger invariants, account isolation), Playwright browser tests, strict TypeScript, lint, dependency audit in CI. Commands: `npm test`, `npm run typecheck --workspaces`, `npm run build`. See the [testing plan](docs/testing/TESTING_PLAN.md) and [progress log](docs/PROGRESS.md) for recorded evidence.

**Security** — Neon Auth sessions verified via JWKS (identity comes from verified claims, never request bodies); Zod at every boundary; parameterized SQL via Prisma; least-privilege database roles; private storage with per-account authorization; rate limiting and redacted logging; privacy mode; PWA never caches private responses. No compliance certifications are claimed.

**Documentation** — [PRD](PRD.md) · [Backend handoff](docs/BACKEND_HANDOFF.md) · [Frontend handoff](docs/frontend/WEB_HANDOFF.md) · [API map](docs/frontend/API_MAP.md) · [API coverage](docs/API_COVERAGE.md) · [Financial rules](docs/database/FINANCIAL_RULES.md) · [Database design](docs/database/DATABASE_DESIGN.md) · [Security & privacy](docs/security/SECURITY_PRIVACY.md) · [Persistence acceptance](docs/PERSISTENCE_ACCEPTANCE.md) · [Deployment runbook](docs/deployment/DEPLOYMENT_RUNBOOK.md) · [Decisions](docs/DECISIONS.md)

## Deployment status

UniSpent is implemented and verified in development, and a **private staging deployment is live** (link above): Next.js frontend on Vercel, Express API on Render, PostgreSQL on an isolated Neon staging branch — protected by Vercel Deployment Protection and a server-side staging access key. It is a controlled-testing preview, **not** a public production release.

Details and exact configuration: [Staging deployment guide](https://github.com/sainikghosh-git/UniSpent/blob/staging/docs/deployment/STAGING_DEPLOYMENT.md) (on the `staging` branch).

## Roadmap

- Final owner acceptance on staging; live Brevo delivery and Google account linking sign-off
- Physical-device testing and recovery drills
- AI provider approval and activation (adapter + local fallback already implemented)
- Production launch: dedicated hosting, retention/scheduling policies, monitoring sign-off

## Developer information

**Sainik Ghosh** — product conception and requirements, system architecture decisions, full-stack AI-assisted development, UI/UX direction, financial feature planning, testing and iterative refinement.

Acknowledgements: built with AI-assisted development tools (OpenAI Codex, OpenCode) under the author's direction and verification; design references via Google Stitch and 21st.dev. All financial logic, architecture decisions and acceptance testing are the author's responsibility.

GitHub: [@sainikghosh-git](https://github.com/sainikghosh-git)

## License

No license has been selected for this repository yet. All rights are reserved by the author unless a `LICENSE` file is added later.
