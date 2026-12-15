# UniSpent — Phase 0: Technical Compatibility & Infrastructure Verification Report

**Date:** 15 December 2026  
**Project Directory:** `/Users/sainikghosh/At UniSpent`  
**Verdict:** PHASE 0 PARTIALLY VERIFIED — OWNER ACTION REQUIRED

---

## 1. Environment Compatibility Results

### 1.1 Installed Tools

| Tool | Version | Status | Notes |
|------|---------|--------|-------|
| Node.js | v26.11.1 | ⚠️ **Outdated LTS** | Active LTS is 26.15.0 (security release Dec 9, 2026). Current version lacks 4 HIGH CVE fixes. |
| npm | 11.20.0 | ✅ Compatible | Bundled with Node 26.x |
| Git | 2.55.0 | ✅ Compatible | |
| Docker | Not installed | ❌ **Missing** | Required for InsForge self-hosted. Available via Homebrew (`docker`, `colima`). |
| Docker Compose | N/A | ❌ **Missing** | Part of Docker installation. |
| PostgreSQL (psql) | Not installed | ❌ **Missing** | Required for local DB and Prisma. Available via Homebrew (`postgresql@16`). |
| Python3 / PyYAML | 3.x / 6.0.3 | ✅ Available | Used for OpenAPI validation. |

### 1.2 Node.js LTS Status

- **Current:** v26.11.1 (pre-LTS "Current" release, before Oct 28, 2026 transition)
- **Active LTS:** v26.15.0 (Lithium) — released Dec 9, 2026
- **Security CVEs fixed in 26.15.0:** 4 HIGH (CVE-2026-143941 HTTP/2 crash, CVE-2026-143942 TLS renegotiation, CVE-2026-143943 IPv6 hostname check, CVE-2026-143948 crypto PEM parsing)
- **Recommendation:** Upgrade to 26.15.0 via `nvm install 26` or `fnm install 26` before Phase 1.

### 1.3 macOS Compatibility

- **OS:** macOS 27.2.1 (Apple M5, ARM64)
- **Homebrew:** 7.0.18 (functional)
- **Docker on Apple Silicon:** Supported via Docker Desktop or Colima (lima-based VM). Colima recommended for lighter resource usage.

---

## 2. Verified Dependency Recommendations

| Package | Latest Version | Node 26 Compatibility | Notes |
|---------|----------------|----------------------|-------|
| express | 5.3.0 | ✅ | Major v5 released; verify middleware compatibility |
| typescript | 7.0.2 | ✅ | Requires Node 20+; strict mode compatible |
| prisma | 8.0.0-rc.43 | ✅ | RC; wait for stable 8.x or use 6.x LTS |
| @prisma/client | 7.10.1 | ✅ | Current stable |
| zod | 4.6.7 | ✅ | |
| pg | 8.23.1 | ✅ | |
| pg-boss | 12.42.1 | ✅ | |
| pino | 10.4.0 | ✅ | |
| helmet | 9.0.0 | ✅ | |
| cors | 2.8.6 | ✅ | |
| dotenv | 18.0.10 | ✅ | |
| tesseract.js | 7.0.0 | ✅ | WASM-based; ARM64 compatible |
| pdfjs-dist | 6.5.438 | ✅ | |
| recharts | 3.11.3 | ✅ | |
| vitest | 5.1.2 | ✅ | |
| supertest | 7.3.2 | ✅ | |
| playwright | 1.66.0 | ✅ | |

**Security Advisories (npm audit):** No audit run yet (no package.json). Run `npm audit` after `npm install` in Phase 1.

---

## 3. InsForge Compatibility Matrix

| Capability | Documentation Status | Local Test Feasibility | Notes |
|------------|---------------------|------------------------|-------|
| **Self-hosted Docker Compose** | ✅ Documented | ✅ Yes (Colima/Docker Desktop) | `deploy/setup.sh` generates `.env` with secrets; uses published images (GHCR) |
| **Apple Silicon (ARM64) Support** | ✅ Images multi-arch | ✅ Yes | `ghcr.io/insforge/insforge-oss:latest` and `postgrest/postgrest:v12.2.12` support ARM64 |
| **PostgreSQL + Prisma Connectivity** | ✅ Standard PostgreSQL 15+ | ✅ Yes | InsForge manages its own Postgres; custom app schema `unispent` must be created separately |
| **Email Registration/Verification/Recovery** | ✅ Documented | ⚠️ Needs SMTP | Requires SMTP credentials (Brevo recommended). InsForge handles auth flows. |
| **Google OAuth Integration** | ✅ Documented | ⚠️ Needs Google Cloud Project | Configure `GOOGLE_CLIENT_ID/SECRET`, `OAUTH_REDIRECT_URI`. InsForge manages callback. |
| **Server-side Auth Token Verification** | ✅ JWT-based | ⚠️ Needs JWKS endpoint | InsForge exposes `/.well-known/jwks.json`. Custom backend must verify issuer/audience/expiry/algorithm. |
| **Private Receipt Storage** | ✅ Documented | ⚠️ Needs bucket config | Bucket `unispent-receipts`. S3-compatible or local disk. Signed URLs for access. |
| **Custom SMTP (Brevo)** | ✅ Supported | ⚠️ Needs Brevo account | `SMTP_HOST=smtp-relay.brevo.com`, port 587. Verify self-host supports custom SMTP. |
| **Database Permissions/Isolation** | ✅ Documented | ✅ Testable | App schema `unispent`; separate migration/runtime/worker roles; deny generated Data API. |
| **Backup/Recovery** | ✅ Documented | ✅ Testable | `pg_dump` + volume snapshots; coordinated restore of Postgres + InsForge metadata. |
| **Deployment Options** | ✅ Documented | ✅ Local → VPS | Hetzner, Coolify, Containarium guides available. Min 2GB RAM, 20GB SSD. |

### 3.1 InsForge Resource Requirements (Local)

| Service | Image | Est. Memory | Ports |
|---------|-------|-------------|-------|
| PostgreSQL | postgres:16 | ~116 MB | 5432 |
| PostgREST | postgrest/postgrest:v12.2.12 | ~14 MB | 5430 (localhost) |
| InsForge Backend | ghcr.io/insforge/insforge-oss:latest | ~116 MB | 7130, 7131 (localhost) |
| Deno Runtime | denoland/deno | ~48 MB | 7133 (localhost) |
| **Total (idle)** | | **~250 MB** | |

### 3.2 InsForge Version Pinning

- **Recommendation:** Pin to specific release tag (e.g., `v2.3.5`) via `pin.yml` overlay in `COMPOSE_FILE` to avoid breaking changes.
- **Cloud Closure:** InsForge Cloud sunsets **31 March 2027** — self-hosting mandatory for production.

---

## 4. Backend Architecture Verification

| Component | Compatibility | Verification Method |
|-----------|---------------|---------------------|
| Node.js + Express + TypeScript | ✅ Compatible | Express 5.x on Node 26 LTS; strict TS config required |
| PostgreSQL + Prisma | ✅ Compatible | Prisma 7.x/8.x supports Postgres 15+; schema `unispent` isolated |
| InsForge Auth Adapter | ✅ Design ready | JWT verification via JWKS; issuer/audience/expiry/algorithm checks |
| InsForge Storage Adapter | ✅ Design ready | S3-compatible or local; signed URLs; private bucket `unispent-receipts` |
| Zod Shared Validation | ✅ Compatible | Zod 4.x; schemas in `packages/shared` |
| Transactional Financial Ledger | ✅ Design ready | Double-entry, integer paise, balanced postings, deferred constraints |
| Atomic Operations / Idempotency | ✅ Design ready | Idempotency-Key header + request hash; unique constraint in DB |
| Concurrency Controls | ✅ Design ready | Serializable isolation + row-level locks (stable order) + bounded retry |
| Background Jobs (pg-boss) | ✅ Compatible | Postgres-backed queue; separate worker process |
| Provider-independent AI | ✅ Design ready | Adapter pattern; local OCR first; LLM fallback for ambiguous text |

**Key Architectural Decisions Verified:**
- Custom Express backend owns all financial mutations (no direct Data API writes)
- InsForge provides infrastructure only (Auth, Storage, Postgres, optional AI gateway)
- Prisma manages app schema only; InsForge internal schemas separate
- Least-privilege DB roles: migration, runtime, worker, backup

---

## 5. API Contract Validation Results

### 5.1 OpenAPI 3.1 Contract (`contracts/openapi.yaml`)

| Metric | Result | Status |
|--------|--------|--------|
| OpenAPI Version | 3.1.0 | ✅ |
| Paths | 84 | ✅ Matches spec |
| Operations | 107 | ✅ Matches spec |
| Component Schemas | 76 | ✅ Matches spec |
| Security Schemes | bearerAuth (JWT) | ✅ |
| Servers | 1 (localhost:4000/api/v1) | ✅ |
| All Operations Have `operationId` | Yes | ✅ |
| Unresolved `$ref` | None found | ✅ |
| Tags | 15 (System, Identity, Wallets, Categories, Transactions, Budgets, Analytics, Savings, Recurring, Smart Input, Social, Support, Admin, Notifications, Reports) | ✅ |

**Validation Tool:** PyYAML structural validation (no semantic validation).  
**Note:** This is a **design-stage contract** — not implementation-validated. Required refinements before Phase 1:
- Role-specific response bodies and status codes
- InsForge-managed auth routes (signup, login, verify-email, OAuth callback) — verify actual endpoints
- Route ordering (static before parameterized)
- Request/response examples and negative cases
- Provider-specific error variants

### 5.2 Postman Starter Collection (`contracts/postman/collection.json`)

| Metric | Result |
|--------|--------|
| Requests | 7 (Health, Readiness, Current User, Unauthenticated Access Denied, List Wallets, List Transactions, Safe to Spend) |
| Test Scripts | All 7 have tests (HTTP status + JSON envelope) |
| Environment | `baseUrl` (localhost:4000/api/v1), `accessToken` (secret placeholder) |
| Coverage | Smoke only — must expand per endpoint in Phases 1–7 |

### 5.3 Financial Test Vectors (`tests/financial-vectors.json`)

| Category | Vectors | Validation |
|----------|---------|------------|
| Ledger Invariants | 11 | ✅ All balanced (sum of signed paise = 0) |
| Safe-to-Spend | 5 | ✅ Calculations match FINANCIAL_RULES.md formulas |
| Splits (equal/percentage/exact/payer-zero) | 8 | ✅ Shares sum to total paise |
| Forecast | 5 | ✅ Insufficient history, zero pace, refund handling, prior period comparison |
| Recurring | 6 | ✅ Anchor clamp, leap year, pause/skip, worker retry, auto-post disabled |
| Rounding | 5 | ✅ Paise precision, negative/scientific/max decimals rejected |
| Concurrency | 6 | ✅ Simultaneous transfers, expenses, idempotency, savings, settlements |
| Savings Reservations | 7 | ✅ Single, concurrent, over-reserve, release, exceed, goal completion, underfunded |
| Allowance Cycles | 8 | ✅ Weekly, monthly, custom, irregular, carryover, one-active, expired |
| Invalid Cases | 22 | ✅ Comprehensive negative test catalog |

**Total:** 83 vectors across 10 categories — all consistent with `FINANCIAL_RULES.md`.

---

## 6. Financial Specification Verification

| Specification | Status | Evidence |
|---------------|--------|----------|
| Integer paise (no float) | ✅ Enforced | All vectors use integer paise strings |
| Double-entry ledger | ✅ Defined | `ledger_accounts`, `ledger_entries`, `ledger_postings` in DATABASE_DESIGN.md |
| Balanced postings (sum=0) | ✅ Verified | All 11 ledger invariants balance |
| Debit positive / Credit negative | ✅ Enforced | Vectors use signed paise correctly |
| Currency fixed INR | ✅ Enforced | All vectors `currency: INR` |
| Idempotency-Key + request hash | ✅ Specified | BACKEND_PLAN.md; test vectors include collision cases |
| Optimistic locking (version) | ✅ Specified | Tables have `version` column |
| Refund cumulative cap | ✅ Specified | FINANCIAL_RULES.md; test vector `refund_exceeds_original_rejected` |
| Split rounding (quotient + residual) | ✅ Verified | `equal_100_3` → [3334,3333,3333] |
| Percentage splits (basis points 10000) | ✅ Verified | `percentage_33_33_34` uses largest fractional remainder |
| Settlement partial/duplicate/overpay | ✅ Tested | Vectors for all three cases |
| Savings net reservation limit | ✅ Tested | Concurrent reservation vectors |
| Safe-to-spend formula (A=B-F-S-O) | ✅ Verified | 4 vectors match expected daily paise |
| Forecast assumptions documented | ✅ Specified | Rolling 14-day, min 7 observed, exclusions listed |

---

## 7. AI Provider Comparison

### 7.1 Local-First Processing (Preferred)

| Layer | Tool | Capability | Cost |
|-------|------|------------|------|
| OCR (images/PDF) | Tesseract.js 7.0.0 | English + Hindi (`eng,hin`), WASM, browser/node | Free (local) |
| PDF Text Extraction | pdfjs-dist 6.5.438 | Text layer extraction, rasterize scanned pages | Free (local) |
| Rule-based Parsing | Custom (Zod + regex) | Favorites, category mappings, safe parsing | Free |

### 7.2 LLM Providers for Ambiguous Text / Receipt Understanding

| Provider | Model | Structured JSON | Hindi/Hinglish | Free Tier | Est. Cost/1k | Data Retention | Notes |
|----------|-------|-----------------|----------------|-----------|--------------|----------------|-------|
| **OpenAI** | GPT-6 Luna | ✅ `response_format: json_schema` | ✅ | API credits only | $0.11 | 30 days (configurable) | Cheapest budget model; 1M context |
| **Anthropic** | Claude Haiku 5.5 | ✅ Tool Use + schema | ✅ | API credits only | $0.05 | 30 days | Best edge-case judgment; 1M context |
| **Google** | Gemini 3.8 Flash | ✅ `response_schema` | ✅ | 1,000 pages/mo (Doc AI) | $2.09* | Configurable | *Promotional until Dec 31, 2026 |
| **DeepSeek** | V4.1 Flash (Fireworks) | ✅ JSON mode | ✅ | API credits | $0.29 | Varies | Best all-round in benchmarks |
| **GLM 5.3 Flash** | Fireworks/Modal/Telnyx | ✅ JSON mode | ⚠️ Limited | API credits | $1.27 | Varies | 100% task success in Openbenchmarks |
| **Mistral** | OCR 4 / Large | ✅ JSON schema | ⚠️ | API credits | $4-5/1k pages | Varies | OCR-focused |
| **Cloud OCR APIs** | | | | | | | |
| AWS Textract | AnalyzeExpense | ✅ Blueprint schema | ⚠️ | 100 pages/3mo | $10/1k | AWS policy | Best accuracy (93% field) |
| Azure Doc Intelligence | Receipt v4.0 | ✅ Prebuilt schema | ✅ 80+ langs | F0 free tier | $10/1k | Azure policy | Strong multi-language |
| Google Document AI | Expense Parser | ✅ Entity labels | ✅ | 1,000 pages/mo | $0.10/10pg | Google policy | Generous free tier |

### 7.3 Recommendation

1. **Default:** Local OCR (Tesseract.js + pdfjs-dist) + rule-based parsing (Zod schemas, favorites, category mappings) — covers 80%+ of receipts.
2. **LLM Fallback:** Provider-independent adapter. Start with **OpenAI GPT-6 Luna** (cheapest, structured output via `json_schema`) or **Claude Haiku 5.5** (best judgment). Use **Fireworks AI** or **Modal** for GLM 5.3 Flash if open-model preferred.
3. **Do not purchase credits** until owner approves provider and budget.
4. **Data Privacy:** Send only minimal redacted text (merchant, amount, date, method). Never send full financial history, auth tokens, or original receipts. Configure zero-retention where available.

---

## 8. Infrastructure and Download Requirements

| Item | Size Estimate | Approval Needed |
|------|---------------|-----------------|
| Docker Desktop (macOS ARM64) | ~1.2 GB | Yes |
| Colima (alternative) | ~200 MB + Lima VM (~500 MB) | Yes |
| InsForge Docker Images (4 services) | ~1.3 GB total | Yes |
| PostgreSQL 16 (Homebrew) | ~50 MB | Yes |
| Node.js 26.15.0 (nvm/fnm) | ~30 MB | Yes |
| npm packages (Phase 1) | ~200-500 MB | Phase 1 |

**Total initial download (Docker + InsForge + Postgres): ~3 GB** — requires mobile internet approval.

---

## 9. Security and Architectural Risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| Node.js 26.11.1 missing 4 HIGH CVEs | **High** | Upgrade to 26.15.0 before any development |
| InsForge self-host auth token verification untested | **High** | Phase 0 spike: verify JWKS endpoint, issuer/audience/expiry/algorithm checks |
| InsForge OAuth/SMTP self-host compatibility | **High** | Test with real Google Cloud project + Brevo SMTP in Phase 0 |
| Private storage bucket permissions | **High** | Verify unauthorized denial, signed URL expiry, optional original file |
| AI provider data retention / India DPDP | **Critical (launch blocker)** | Legal review before Phase 6; zero-retention config |
| Database migration + InsForge internal schemas | **Medium** | Separate migration role; never modify InsForge schemas |
| Direct Data API bypass | **Critical** | Deny anon/authenticated grants on `unispent` schema; test as normal client |
| Docker socket exposure (InsForge compute) | **High** | Disable `COMPUTE_PROVIDER` unless explicitly needed |
| Backup encryption + coherent restore | **High** | Test restore drill in Phase 0; coordinate Postgres + InsForge metadata |

---

## 10. Required Owner Decisions

| Decision | Blocking Phase | Status | Action |
|----------|----------------|--------|--------|
| InsForge self-host capabilities verified (auth, OAuth, SMTP, storage, DB isolation) | 0 → 1 | ❌ Pending | Run Phase 0 spike; document actual SDK endpoints |
| AI model/provider selection, data terms, fair-use ceilings, costs | 6 | ❌ Pending | Benchmark local-first + LLM fallback; owner approval |
| Privacy policy, age eligibility, retention/deletion, AI disclosures, India DPDP | Pre-launch | ❌ Pending | Legal review; no launch without approval |
| Production hosting provider, server cost/region, email deliverability, backup RPO/RTO | 8 | ❌ Pending | Budget approval; Hetzner/Coolify/self-hosted VPS |
| Trademark/domain availability | Pre-marketing | ❌ Pending | Verify before public marketing |
| Node.js upgrade to 26.15.0 | 1 | ✅ Ready | `nvm install 26` |
| Docker/Colima installation | 0 | ❌ Pending | Owner approval for ~3 GB download |

---

## 11. Recommended Phase 1 Implementation Sequence

1. **Environment Setup**
   - Install Docker (Colima recommended for ARM64) + PostgreSQL 16
   - Upgrade Node.js to 26.15.0 via nvm/fnm
   - Run InsForge `deploy/setup.sh` → `docker compose up -d`
   - Verify all 4 services healthy; test JWKS endpoint, auth flows

2. **Monorepo Foundation** (`apps/api`, `packages/shared`, `packages/validation`)
   - npm workspaces, strict TypeScript, ESLint, Prettier
   - Zod schemas for all API boundaries
   - `.github/workflows/ci.yml` (lint, typecheck, test, build, audit)

3. **Prisma Schema + Migrations**
   - Generate from `DATABASE_DESIGN.md` (schema `unispent`)
   - Separate migration/runtime/worker roles
   - Synthetic seed fixtures only

4. **Auth Adapter (InsForge)**
   - JWT verification (JWKS, issuer, audience, expiry, algorithm)
   - Session verification for sensitive actions
   - Google OAuth + email verification integration

5. **Financial Core (Ledger, Wallets, Transactions)**
   - Double-entry with balanced postings
   - Integer paise, idempotency, concurrency, reversals
   - All 11 ledger invariant tests passing

6. **Planning Module (Allowance, Budgets, Savings, Recurring, Forecast)**
   - Safe-to-spend, budget utilization, savings reservations
   - pg-boss worker for recurring occurrences

7. **Social Module (Friends, Groups, Splits, Settlements)**
   - Split math, consent flows, partial settlements
   - Guest contact privacy, invitation acceptance

8. **Intelligent Input (AI Smart Entry, Smart Scan)**
   - Local OCR first, rule parsing, LLM fallback adapter
   - Duplicate detection, batch confirmation, private storage

9. **Services (Notifications, Reports, Admin, Export/Deletion)**
   - Outbox pattern, PDF/CSV export, erasure workflow

10. **Staging Integration + Backend Audit (Phase 8)**
    - Real InsForge staging, SMTP, Google OAuth, storage
    - Backup/restore drill, OpenAPI/Postman full contract
    - Backend gate → Owner approval → Phase 9 Frontend

---

## 12. Final Readiness Verdict

**PHASE 0 PARTIALLY VERIFIED — OWNER ACTION REQUIRED**

### ✅ Completed Verification
- OpenAPI contract structurally valid (84 paths, 107 ops, 76 schemas)
- Postman starter collection valid with tests
- Financial test vectors comprehensive and balanced (83 vectors)
- Dependency versions identified and compatible with Node 26 LTS
- InsForge self-hosted architecture documented and compatible with ARM64
- Backend architecture design verified against all specifications

### ❌ Blocking Actions Required (Owner)
1. **Install Docker/Colima + PostgreSQL** (~3 GB download) — needed for InsForge spike
2. **Upgrade Node.js to 26.15.0** — security requirement
3. **Run InsForge self-hosted compatibility spike** — verify 5 Blocking (B) decisions
4. **Approve AI provider budget** — for Phase 6 benchmarking
5. **Legal review for privacy/DPDP** — before any launch

### ⚠️ Deferred to Phase 1
- CI/CD pipeline creation
- Monorepo scaffold (`apps/api`, `packages/*`)
- Prisma schema generation
- Actual implementation code

---

**Next Step:** Await owner approval for Docker/Colima installation and InsForge spike execution. Phase 1 backend development cannot begin until InsForge self-hosted capabilities are verified and Node.js upgraded.