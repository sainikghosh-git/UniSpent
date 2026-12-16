# UniSpent backend handoff

16 December 2026 · Development only. Owner authorized the [local web integration](frontend/WEB_HANDOFF.md). Live identity acceptance and approved staging verification remain open. No production deployment is authorized.

## Run locally

Use Node 26.15.0 and the existing npm workspace. Start from the repository root. No Neon plugin is required. Clear inherited database and provider overrides. Keep ignored files at mode 0600.

```sh
npm run build
node --env-file=.env.local --env-file=.env.storage.local apps/api/dist/server.js
```

Run one listener on port 4000. During acceptance use the existing local-only `LOG_LEVEL=fatal node --env-file=.env.local tmp/accept.cjs` instead. This ignored helper is present on this Mac. It loads the API without private storage settings and prints HTTP statuses. A checkout elsewhere can use the interactive auth collection. Never expose the helper externally.

- Organization `org-dark-credit-04861810`, project `long-dawn-71234352`, branch `br-gentle-truth-bib76wi8`, AWS Singapore Free. Never fall back to the default branch. PostgreSQL 18.7 database `neondb`, schema `unispent`, TLS verify-full. API role `unispent_api` uses `ep-royal-forest-bixbnngq-pooler.c-5.ap-southeast-1.aws.neon.tech`. Only the migration CLI may use `unispent_migrate` and the corresponding direct host without -pooler. The ignored .env.migration.local contains DIRECT_URL. Map it to MIGRATION_DATABASE_URL with schema=unispent in the CLI process only.
- Root .env.local supplies DATABASE_URL, NEON_AUTH_ISSUER, NEON_AUTH_AUDIENCE, NEON_AUTH_JWKS_URI and RECEIPT_HMAC_KEY. Keep that key stable. [Identity configuration](PHASE_2_IDENTITY.md) lists public origins. Root .env.storage.local supplies branch-specific storage settings, write credentials and separate read credentials for signing. Both development credentials expire 14 January 2027. Rotate before expiry. Omit unused optional values from [the server template](../config/api.env.example).
- The browser needs only the public API base `http://localhost:4000/api/v1`. Origin `http://localhost:3000` is trusted. Never bundle provider or database settings. Keep the approved branding, flows and pages intact.

## Identity acceptance

Owner confirmed configuration only. Brevo custom SMTP uses port 465 in Neon. Google uses shared development credentials. No inbox results, successful login, OAuth consent or identity linking were supplied. The saved live smoke covered EdDSA key discovery, rejection and OAuth initiation only.

1. In a private window open [the development check](http://localhost:4000/). Enter a new controlled Google inbox and a unique 8–128 character test password. Use register. Confirm delivery separately. Login and profile must deny access before verification.
2. Use resend and verify delivery. Enter the newest six-digit code and click verify-email. Login, profile and onboarding should each return 200.
3. Keep the session. Use forgot-password and confirm receipt. Enter the reset code and a different password before reset-password. Verify that profile and the server's prior-session check return 401. Confirm the old password fails and the new one succeeds. Verify logout blocks profile.
4. Select Google consent for the same address. Check onboardingComplete remains true after redirect. Verify the same application identity locally. Never merge profiles based on email alone. Sign out and check denial again. A 429 requires waiting for the rate window. Record only steps and statuses, including any consent or delivery failure. A 202 alone proves no delivery.
5. Remaining live security proof includes binding any residual pre-reset JWT to the revoked session and confirming denial. Synthetic signature, issuer, audience and expiry tests are separate evidence. Do not paste tokens into chat or logs.

## HTTP integration

Use the [application specification](../contracts/openapi.yaml), [auth companion](../contracts/auth.yaml), [operation evidence](API_COVERAGE.md) and [Postman collection](../contracts/postman/collection.json). Keep requests credentialed with `credentials: 'include'`. Auth paths below are under /api/v1/auth.

- POST register, resend, verify-email, login, forgot-password, reset-password and logout. Use POST google with an empty JSON object and navigate to the returned URL. Callback redirects to APP_URL/auth/callback when APP_URL is an explicitly allowed origin, falling back to /api/v1/me otherwise. Express relays a Secure, HttpOnly, SameSite=Lax cookie. It checks a live provider session and signed token. A bearer token alone is insufficient. Do not persist tokens in browser storage.
- GET /me bootstraps the verified subject and preferences. PATCH /me supports partial setup, privacyMode, retainReceipts, aiConsent, emailNotifications and notificationPreferences. POST /onboarding accepts profile.displayName, wallets (0–10) and optional cycle atomically.
- JSON writes require the trusted Origin, Content-Type application/json, and Idempotency-Key where specified. Generate a UUID per user action and reuse only for identical retries. For bodyless writes use {}. Versioned edits include expectedVersion. On conflict refresh the resource before resubmitting. POST /receipts uses FormData with file and storeOriginal=true. Allow the browser to supply its boundary.
- Success is `{success:true,data}`. Lists add `pagination:{hasMore,nextCursor}`. GET /notifications also returns unreadCount. Errors use `{success:false,error:{code,message},requestId}`. Handle 400/422 corrections, 401 reauthentication, 403 consent or access, 404 missing or private records, 409 stale/duplicate, 413/415 upload rejection, 429 Retry-After and 503 provider outage. Downloads return bytes. Use no-store and never cache authenticated responses in the PWA.
- Amounts are decimal integer paise strings in INR. Parse with BigInt. Dates are local YYYY-MM-DD, start inclusive and endExclusive. Explicit INCOME with isAllowance=true contributes to cycle.receivedPaise. Expected money never credits a wallet. Transfers, reservations and repayments are excluded from consumption. Show personal expense separately from a split payer's gross outflow.
- Group invitations must be accepted. Use the incoming invitation ID as token with the matching verified account. Select member IDs from /groups/{id}/members. Preview shares before saving. Only the participant may confirm a payable. The sender records an external settlement and the recipient confirms their own wallet. Both must agree to reverse a confirmed settlement. Guests have no ledger. Corrections require unwinding allocations and accepted shares first. No money is moved.
- POST /ai/parse-expense or /receipts/parse returns a review draft. OCR and PDF extraction run locally in the web client. Send extracted text and optional hash. Submit selected candidateId and reviewed transaction values in rows to POST /input-drafts/{id}/confirm. Block failed payments, exact duplicates and expired drafts. Override only a reviewed possible duplicate. Originals are opt-in. Fetch the authorized /receipts/{id}/download link only when needed. It expires after 60 seconds.
- POST /reports/exports authorizes on-demand generation for 24 hours. GET /reports/exports/{id}/download reads current data under a consistent snapshot. No frozen export file is retained. Personal data uses JSON and confirmUnmasked=true. The same confirmation is required in privacy mode. DELETE /account requires a session under five minutes old and confirm=true. It requests session revocation, blocks access and returns 202 pending review. It does not complete erasure.

## Dashboard contract

GET /dashboard/overview supplies all ten datasets. Send startDate, endExclusive, categoryId and walletId for spending drill-down. Planning and wallet totals stay account-wide. Use /analytics/overview, /analytics/trends, /analytics/calendar and /analytics/weekly-recap for history. The client must mask visible values when privacyMode is true and provide accessible tables, empty states and drill-downs.

| Dashboard visual | Response data |
|---|---|
| Category doughnut | categories with net amountPaise. Show negative refund totals separately |
| Daily bars | series by local date, including zero days |
| Trend | daily amountPaise, previous and comparison |
| Income versus expense | daily incomePaise and amountPaise |
| Budget progress | budgets with effectiveLimitPaise, spentPaise, remainingPaise, warning |
| Savings progress | savings with reservedPaise, targetPaise and history |
| Calendar heatmap | daily rows keyed by date |
| Forecast | forecast status, observedDays, averageDailyPaise, estimatedDaysRemaining and assumptions |
| Wallet distribution | distribution with included, excluded and underfunded wallets |
| Shared balances | outstanding by group and purpose, owedPaise and owePaise |

Also consume safeToSpend, currentCycle, upcoming, alerts and recentTransactions. Treat NEEDS_SETUP and EXPIRED as missing daily capacity. POST /budgets/simulate with purchasePaise returns before and after without persisting a purchase.

## Remaining gates

- Complete identity acceptance first. No production credentials. Use a dedicated approved Google client, HTTPS origins, cookie/CORS and reverse proxy tests before deployment.
- Application mail is separate from Auth SMTP. For the opt-in worker set BREVO_API_KEY and EMAIL_FROM in an ignored server environment only after approval. Verify sender, [Brevo deduplication](https://developers.brevo.com/docs/heterogenous-versions-batch-emails), quota and actual delivery. No real application email was sent. AI remains off. Approve provider, privacy, retention, minor eligibility and a no-cost cap before setting AI_ENABLED, AI_PROVIDER=structured-json, AI_ENDPOINT, AI_MODEL, AI_API_KEY and AI_GLOBAL_DAILY_BUDGET. Benchmark synthetic multilingual examples before live use.
- The one-shot development worker is apps/api/dist/worker.js. It needs the API and storage environment. No scheduler runs automatically. Verify dedicated worker grants, retry monitoring, durable invocation, missed-run recovery and free-plan limits before hosting. Never depend on a sleeping web process. Admin profile IDs must be operator-controlled. Default access is denied.
- Owner review must settle retention, shared record anonymization, guest reconciliation, identity removal, backups and restoration. Test policy-safe erasure before launch. Staging, restore drills, production domain configuration, upload corpus testing, resource limits, operational monitoring and native Postman verification remain open. No frontend implementation or deployment in this checkpoint.
