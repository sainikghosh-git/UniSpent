# Backend implementation specification
## Architecture
Modular monolith: Express/TypeScript API and separately runnable job worker; PostgreSQL via Prisma. Neon is infrastructure for PostgreSQL, identity, storage; custom API is the only financial mutation path. Website/PWA and future Expo app use versioned REST. Use auth, storage and AI ports so core domain has no provider dependency; Neon development branch first, real integration before backend gate. Do not implement frontend during backend phases.

Layer flow: request ID → security headers/origin/CORS/body limits → rate limiting → verified identity/account status → Zod request validation → scoped authorization → controller → service/transaction → repository → normalized response. Error middleware redacts details; request correlation. Public health/readiness outside heavy rate limits; readiness checks actual required dependencies with bounded timeouts and no secrets. API and worker graceful shutdown; drain requests, stop claiming jobs, retry safely.

Auth adapter verifies Neon Auth JWT signature/issuer/audience/expiry and expected algorithm (EdDSA); if provider offers authoritative session verification, use for sensitive actions and revocation checks. Never just decode JWT. Do not invent JWKS endpoint, assume token shape, or build duplicate passwords. Provider principal mapped to application profile by stable issuer+subject; not email. OAuth state/PKCE/redirect validation, verified email, secure callback, explicit linking/recovery policy; test session refresh/revocation and deletion. Prefer same-origin web API proxy and secure HttpOnly session cookies if supported by selected auth flow; CSRF protection; future mobile bearer tokens via secure OS store. Never persist tokens in browser localStorage; verify actual SDK configuration supports desired flow. No direct client writes to finance schema, even with valid Neon tokens.

Data layer: single migration owner for app schema (Prisma + SQL migrations for constraints and grants); do not edit provider internal schemas. Separate migration role, runtime app role, worker and backup roles; runtime not DB owner, no broad grants, no superuser. Place app tables in dedicated unexposed schema `unispent`; revoke public/anon/authenticated grants, verify Data API disabled, RLS where appropriate. If RLS uses request context, use transaction-local safe context only; pooling must not leak identity. Server authorization still mandatory. Runtime credentials not exposed to browser/MCP. Schema scope and indexes in DATABASE_DESIGN.

## Module responsibilities
| Module | Services and invariants |
|---|---|
| auth/users | identity verification, bootstrap one profile idempotently, onboarding, preferences, account status, export/deletion jobs, no password table |
| categories | seed default expense/income categories per user; customize/archive; historic references stable; case-normalized name uniqueness per type |
| ledger | create journal entry and >=2 balanced postings; transaction isolation, lock wallet rows in stable order, append corrections, reconcile; canonical monetary source |
| wallets | opening entries, transactions, transfer/adjust/archive; archive only if zero balance or explicit resolution; no silent balance edits |
| transactions | create expense/income/refund, edit by replacement/reversal, list/detail/search/filter/pagination, favorite presets, attach authorized receipt; atomic batch |
| allowances | create/close budget periods, expected vs actual income; one active period per user; preserve prior cycles |
| budgets | category/overall limits, pacing, safe budget, simulation; read-only calculations; threshold notifications emitted once per cycle |
| savings | reservations and releases, target progress; no extra income/consumption; available money must reflect actual eligible wallet balance |
| recurring | future rules, timezone/anchor date, occurrences, due/skip/confirm; future edits only; worker retries unique occurrence |
| analytics | ledger-derived aggregates by effective local dates, calendar, income/expense, comparison and forecast; no unconfirmed income |
| friends | privacy-preserving invite flow, hash token/expire/single use, accept/decline, remove/block (access revocation), private guest contact scope |
| groups | role and membership checks; authorized list, invite, rename, archive; prevent orphan debts when member leaves |
| splits | compute exact shares, payer's receivable, participant confirmation/obligations, revision and dispute; no access to other wallets |
| settlements | actual external repayment record, payer and receiver confirmation, partial amount bounded to outstanding, reversal and reconciliation |
| ai | structured extraction only; rule fallback, request quota/circuit breaker, draft TTL, no write until confirmation |
| receipts | OCR text ingestion, PDF/image checks, dedupe, optional private attachment and signed short expiry; metadata ownership |
| notifications | in-app, read state, outbox, opt-in email/push, no sensitive notification content by default |
| reports | PDF/CSV with server totals, bounded date/size, export jobs and private short-lived download |
| feedback/admin | sanitized feedback, aggregate operational metrics, scoped moderation, separate admin auth and audit, no unrestricted financial data |

## Write/read contract
All financial mutations use Idempotency-Key scoped to actor+operation and a canonical request hash. Same key/body returns prior committed result, different body returns 409; concurrency guarded with unique key in same transaction. Store no secret response payload in idempotency record; use minimal response refs. For updates use expected version; conflict 409 with current version or safe refresh. Retry serializable/deadlock errors a bounded number with jitter, then 503 retryable; no network/AI calls inside DB transactions. DB commits journal, domain event, projection, outbox and idempotency together. Read authoritative scoped records; use cursor pagination with deterministic date+id ordering (default 25, max 100 proposed). Date filters inclusive start/exclusive end using user timezone, server converts UTC. Never trust client balances or category totals.

Envelope: success `{success:true,data:...}`; list adds `pagination:{nextCursor,hasMore}`; error `{success:false,error:{code,message,fields?},requestId}`. 400 invalid request; 401 no/expired token; 403 unverified/role/feature disabled; 404 missing or unauthorized object; 409 version/idempotency/business conflict; 413 too large; 415 unsupported file; 422 valid shape but invalid domain operation; 429 quota/rate limit + Retry-After; 500 generic; 503 dependency unavailable. All operation-specific codes documented. Use appropriate MIME/attachment for binary downloads, no JSON wrapper. API proposal in contracts/openapi.yaml, refine and contract-test before implementation; no undocumented endpoints.

## Jobs and monitoring
PostgreSQL-backed queue (pg-boss proposed, verify version) or equivalent approved DB queue; separate worker process with bounded concurrency. Transactional outbox avoids external send before commit. Job payload contains record IDs not receipt text or secrets; claim, lease, retry with jitter, dead-letter/review; idempotency at operation boundary, not just queue. Due-occurrence unique(rule, local due date/version) with stable key across retries; never auto-post unconfirmed actual expenses unless explicitly enabled and clear. Notifications and exports dedupe and expiry. Track request latency/error, DB pool saturation, queue age, duplicate conflicts, reconciliation failures, AI quota errors, storage and backup failures. Alerts actionable with request IDs and no private amounts/notes. Document runbooks and restore drill.

## Foundation deliverables
Strict TS and validated env, README scripts, lockfile, DB migrations/seed synthetic fixtures, unit/integration/Postman collection, OpenAPI validation, CI, architecture decision log, auth/storage compatibility evidence, security audit and progress. Implement each module's routes/services/repos/tests only as needed. Build/test modules in order; all financial and security gates before frontend.


---