# Testing and definition of done
Use Vitest unit, Supertest API with real PostgreSQL, integration against Neon (development branch), Postman/Newman or supported runner, Playwright browser E2E after frontend. Separate test DB/roles/storage and synthetic identities; never production. Fixture resets deterministic; concurrent tests use separate connections, no all-mock DB. Mock provider only for unit/outage tests; real staging auth/storage/email/AI required to claim integration. Tests run lint, typecheck, build, migrations fresh+upgrade, audit, contract validation. Record actual command, result, test count, failures/skips and evidence in PROGRESS.

| ID | Scope | Required scenarios and assertion |
|---|---|---|
| T01 | F01 auth | Register/verify/resend/reset/login/logout/Google, duplicate verified identity, forged/expired/revoked/unverified token denied, safe callback, rate limit; actual SMTP delivery staging. |
| T02 | F02/F17 | Resume onboarding, skip optional, day scholar/hosteller/PG category presets, no fake opening balance, irregular cycle and timezone. |
| T03 | F03/F04 | Opening equity not income, income, expense, transfer, refund, edit/reversal, archive, pagination, search; all totals match journal, cross-user IDs rejected. |
| T04 | Ledger | Multi-connection simultaneous writes, retry, same idempotency key same body vs different body, rollback mid-operation, projection reconcile, no unbalanced entry even direct DB attempt. |
| T05 | F05/F06 | Weekly/monthly/custom irregular, no horizon/expired, shortfall, zero days, expected vs actual, excluded wallet, savings and bills not double counted, owed/receivable distinction, alert once. |
| T06 | F07/F18 | Day boundary Asia/Kolkata, custom dates, zero prior period, refund later, calendar and weekly recap reconcile; no transfers/repayments counted as spending. |
| T07 | F08 | Reserve/release/completion, two concurrent reservations cannot over-reserve, archived goal resolution, underfunded reserve warning. |
| T08 | F09 | 31st month clamp, leap year, pause/skip/edit future, due reminder vs posted, worker crash/retry unique occurrence and no double notification. |
| T09 | F10 | Invite token hashed/single-use/expiry, no enumeration, duplicate friend, group member role, former member, guest claim consent; no other wallet exposure. |
| T10 | F11 | Equal 100/3 rounding, exact sum, percentages basis points, payer own share vs cash, participant consent, partial settlement, duplicate concurrent settlement, overpay reject, dispute/revision and unauthorized group edits. |
| T11 | F12/F14 | English/Hindi/Hinglish, multiple transactions, rules/favorite mapping, ambiguity, schema invalid/negative, prompt injection, quota concurrency, provider outage fallback, no write before confirm. |
| T12 | F13 | Actual sample anonymized GPay/PhonePe/Paytm successful/failed/pending/refunded/incoming, physical low-light bill and digital/scanned PDF; subtotal vs total, missing date/wallet, duplicate reference and fuzzy override, batch rollback/retry, opt-in storage, cancellation. |
| T13 | F13 security | Unauthorized file/download, MIME mismatch, traversal, executable, corrupt/oversized PDF, page/dimension limits, signed URL expiry, original not retained without consent. |
| T14 | F15/F16 | Insufficient history, zero pace, forecast assumptions, immediate purchase simulation no mutation, shortfall, rounding. |
| T15 | F19/F20 | Preset validation, duplicate rapid clicks, read/unread, opt-in/out, job idempotency and no private notification preview. |
| T16 | F21/F24 | PDF totals/multipage/Unicode rupee, CSV escaping/formula injection, own-only export, account deletion session block, shared data and backup policy, download expiry. |
| T17 | F22/F23 | All amount masks, desktop/mobile, browser install/fallback, camera/upload and share target where supported, cross-device update, no authenticated cache, logout/identity switch, offline shell no false save. |
| T18 | F25/F26 | Demo isolation/reset no external sends, admin role denied, aggregate stats no private records, feedback XSS/rate limit. |
| T19 | Security | Every endpoint auth/role/IDOR, malicious nested ID, CORS/CSRF, body/rate limits, DB API bypass, restricted role, secrets/logs/CI audit. |
| T20 | Operations | Fresh+upgrade migration, readiness dependency outage, graceful shutdown, worker restart, backup restore auth/storage/DB consistency, reconciliation and monitoring alerts. |
| T21 | UI/UX | All public/auth/app pages and real flows, 320–1440 px, keyboard and focus, reduced motion, contrast, loading/empty/error/long strings, 404/500/offline/maintenance. |
| T22 | Performance | Proposed p95 reads <500ms, writes <1s at 50 concurrent synthetic users; query plans, memory/DB pool, OCR limits; measure and document hardware/test profile. |

| T23 | Dashboard visualizations | All 10 mandatory charts render on `/app` with real data; responsive 320–1440px; privacy mode masks amounts; light/dark contrast pass; keyboard accessible; tooltips/date filters/drill-downs work; empty/loading/error states; tabular fallback visible; Recharts no console errors; cross-device sync verified. |
| T24 | Dashboard data accuracy | Chart values reconcile to ledger postings; category doughnut sums to total expenses; daily bars match transaction effective dates; trend line uses correct timezone (Asia/Kolkata); forecast assumptions documented; budget progress = spent/limit; savings progress = reserved/target; heatmap intensity = daily net spending; wallet distribution = actual balances; shared expenses = confirmed obligations only. |

|`tests/financial-vectors.json` contains expected values in paise to seed unit/integration tests. It is not a test runner. Validate domain and API payloads against actual schema; generate full Postman collection per endpoint, not only starter health/list checks. CI: npm ci, lint, strict typecheck, unit, integration with DB, contract validation, audit, production build; frontend adds E2E. Secret scan and dependency review. Run tests after each module; no disabling test or weakening assertion to pass. Use real staging SMTP verification, Google OAuth browser flow, upload/download permission, worker restart and backup restore before backend gate. Public gate adds privacy/terms, age/retention, cost/hosting, PWA and accessibility approval. All high/critical findings resolved; any accepted medium/low documented. No claims of production readiness without evidence.


---