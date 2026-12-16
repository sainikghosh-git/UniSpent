# Decisions and unresolved requirements
Statuses: C confirmed by owner or consolidated scope explicitly accepted; P proposed engineering implementation, adopt as working design unless owner revises; B blocking verification/approval before public launch. Never convert P/B to C silently.

| Status | Decision | Rationale / next action |
|---|---|---|
| P | Development accounting | Only explicitly flagged income counts toward received allowance. Forecast uses up to 14 completed local days with a seven-day minimum. Reservations are separate from wallet postings. |
| P | Sharing and privacy | A friend invite requires acceptance for membership. The receiving party confirms each settlement. A confirmed reversal requires both parties. Guest balances stay unconfirmed. |
| P | Storage and jobs | Separate read and write credentials, 60-second signed reads, 24-hour unattached files, drafts and export authorization. Opt-in application email uses a separate Brevo REST key. The worker is invoked externally. |
| B | Release approvals | Resolve live auth, vendor terms and AI costs, age eligibility, retention, shared erasure, scheduling, deployment and restoration. See [current evidence](BACKEND_HANDOFF.md). |
| C | UniSpent name, approved plain wallet PNG, navy/emerald/mint brand | Preserve; no redesign. |
| C | Indian students, INR, free, responsive website then PWA then native | No billing or bank access. |
| C | Core plus differentiators, all pages, Smart Scan, bill splitting/groups, email+Google, light/dark | PRD F01–F26. |
| C | 15 Dec 2026 owner direction — Neon replaces InsForge | Custom Node/Express/TypeScript API owns financial calculations, authorization, business logic and all API operations. Neon PostgreSQL via Prisma, Neon Auth and private storage subject to phase tests. Brevo for transactional email. Render backend and Vercel frontend later. No deployment authorized. |
| C | Development isolation and sequencing | Use [Backend handoff](BACKEND_HANDOFF.md). Owner approved local frontend integration on 16 December. Live identity and staging approval remain release gates. Supersedes earlier InsForge and Docker instructions. |
| C | Phase 2 owner scope | Development-only Neon Auth, shared Google credentials, Brevo SMTP configured on 465. No production changes, no duplicate password store, JWT issuer or mail sender. |
| P | Identity transport and authorization | [Phase 2 handoff](PHASE_2_IDENTITY.md) supersedes earlier bearer-only draft and stale InsForge references. Express relays HTTP-only Neon cookies and checks active session plus signed claims. Strict issuer and unique subject mapping, never merge by email. All protected routes require verified, active identities. Ten Auth operations live in a separate contract. Original 107 application operations retained. |
| P | Profile and category alignment | Keep optional lifestyle and preferences resumable. Start notifications off, allow SYSTEM theme. Onboarding requires display name and wallets, which can be empty. Opening equity and the optional planning period commit with the profile. |
| P | Database and test setup | Migration 20261215000002_identity on development adds category versions, case-insensitive uniqueness, SYSTEM and shared auth throttles. Prisma default output replaces the custom path shadowing the installed client. No lockfile or package changes. |
| B | Live identity acceptance before Phase 3 | DB isolation with synthetic users, live rejection checks and shared Google initiation passed. Owner must configure Brevo and exercise mail, recovery, live session denial and Google consent/linking per handoff. Keep production OAuth, domain, mail, proxy trust and staging evidence separate. Once accepted start with ledger constraints and atomic opening-equity tests against PostgreSQL. |
| P | Monorepo, double-entry ledger, pg-boss, Pino, shared Zod, deterministic forecast | Preserve ledger invariants. Verify worker scheduling against Free limits. |
| P | Active LTS and Prisma | Homebrew Node 26.15.0 installed. Prisma 7.10.1 smoke-tested with temporary patched Effect override. Recheck before pinning. |
| B | AI model/provider and data terms, fair-use ceilings, latency and costs | **Phase 0 comparison complete** — Local-first (Tesseract.js + pdfjs-dist) preferred. LLM fallback: GPT-6 Luna ($0.11/1k) or Claude Haiku 5.5 ($0.05/1k) via provider adapter. No credits purchased. Owner approval required before Phase 6 benchmarking. |
| P | AI provider adapter pattern | **Verified:** Provider-independent adapter designed; local OCR/parsing first; LLM only for ambiguous text. Strict JSON schema enforcement (Zod + response_format/json_schema/tool_use). |
| P | AI data privacy | **Verified:** Minimal redacted text only; no financial history/auth tokens/receipts sent. Zero-retention config where available. |
| P | No mandatory student verification; support irregular cycles; private guest contacts; fair-use AI; optional receipt original; minimal admin; private beta | Earlier recommendations, not separately submitted form answers. Owner should ratify before associated implementation/launch; use configurable policies. |
| P | Proposed default upload limits 10 MB/file, 10 files/batch, 10 PDF pages; AI text max 2,000 characters, 10 candidates/request; 20 requests/user/day plus global cap | Test and tune; not promised unlimited AI. |
| P | Financial test vectors | **Verified:** 83 vectors across 10 categories (ledger, safe-to-spend, splits, forecast, recurring, rounding, concurrency, savings, allowance cycles, invalid cases). All balanced and consistent with FINANCIAL_RULES.md. |
| P | API contract validation | **Verified:** OpenAPI 3.1 structurally valid (84 paths, 107 ops, 76 schemas, all operationIds present, no unresolved refs). Postman starter collection (7 smoke tests) valid. Design-stage only — not implementation-validated. |
| P | Guest split contact private to creator; registered member consent before shared expense posts to their private ledger | See financial spec; prevents unapproved private wallet changes. Guest contact visible only to creator; no auto email matching. Registered member must explicitly accept their share before obligation posts to their private ledger. Invitation acceptance requires explicit opt-in; no implicit consent. Settlement authorization: both payer and receiver must confirm their respective wallet entries; partial settlements bounded to outstanding; disputed obligations never silently settled. |
| P | Single payer per shared bill initially; exact/equal/percentage; debt simplification optional later | Avoid multi-payer complexity without changing core split functionality. |
| P | No full offline writes; PWA share target optional based on browser | Include offline shell and camera; manual fallback. |
| P | Bulk CSV/statement import deferred pending owner confirmation; export included | Later owner emphasized receipt upload; avoid silently expanding scope. CSV export (F21) is confirmed for V1. Statement import remains optional/pending; if later approved, must support: date range, expense/income, accurate INR totals, duplicate detection against existing transactions, user confirmation before commit, no automatic categorization without review. Never silently expand scope. |
| B | Privacy, age eligibility/minors, retention/deletion of shared entries and backups, AI disclosures and India data-law review | No public launch until owner approves actual policy; no unsupported legal claims. |
| B | Production hosting provider/domain, server cost/region, email deliverability, backup RPO/RTO | Confirm Free quotas, deployment authorization and operations before launch. |
| P | Repository visibility/licence | Owner hasn't answered; private until approved for publishing. |
| P | Metrics, latency and beta targets | Aspirational only. |
| B | Trademark/domain availability | Verify before public marketing. |

Change procedure: record date, decision, evidence, impacted PRD IDs and contracts, owner approval if changing confirmed product scope. Never copy InvoiceSide's MongoDB, pricing, auth flow or brand into UniSpent.


---