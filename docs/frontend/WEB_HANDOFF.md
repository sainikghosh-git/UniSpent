# UniSpent web handoff

16 December 2026 · Local integration. Development branch `br-gentle-truth-bib76wi8` only. The owner authorized web development while identity acceptance is pending. No production release or staging approval is implied.

## Local use

Use Node 26.15.0 and the existing npm workspace from the repository root. Use a single API listener. The current Mac has the ignored acceptance helper. [Backend handoff](../BACKEND_HANDOFF.md) covers environment setup, branch checks, provider credentials and the alternatives for a clean checkout.

```sh
npm run build
LOG_LEVEL=fatal node --env-file=.env.local --env-file=.env.storage.local tmp/accept.cjs
```

On another machine replace the helper with apps/api/dist/server.js using the same verified development environment. Keep the API private. In another terminal run the following commands for a production-mode web check.

```sh
npm run build -w apps/web
npm run start -w apps/web -- --hostname localhost
```

For iteration use `npm run dev -w apps/web -- --hostname localhost` instead. Use [localhost](http://localhost:3000) consistently for the trusted Origin. The browser uses only NEXT_PUBLIC_API_BASE_URL, defaulting to http://localhost:4000/api/v1. Use a same-site HTTPS deployment with approved origins before staging. Never put database, auth, email or storage keys in web configuration. No plugin is needed. The web build copies pinned worker and language files from node_modules into ignored public/reader for lazy same-origin use. A production release must distribute these files and accompanying third-party licenses.

## What to verify

The [operation map](API_MAP.md) accounts for all 107 application operations. 94 have direct requests, 11 use response data already returned by other endpoints and two are operational probes. This is a static screen mapping. See the [HTTP matrix](../API_COVERAGE.md) for backend tests. The [83-vector index](../PROGRESS.md) includes grouped integration scenarios. No new feature group or financial rule replaces the 26 approved groups.

- Public pages include a resettable fictional demo with no account calls. The photo and illustration library contains six campus photos and four product illustrations. Both logo variants and icons derive from approved originals.
- The web client uses credentialed requests, session checks, server authorization, privacy masking, actor-scoped in-memory queries and versioned edits. In-flight forms are locked. Failed identical writes retain their idempotency key while mounted. If the browser closes during a write, check history before repeating it. A device preference stores appearance and optional sound. The cross-tab session-change marker is random and carries no identity or session data.
- Dashboard and analytics use server aggregates. Safe-to-spend uses the backend value. Charts convert amounts to numbers for plotting only. Exact labels use integer paise. The forecast graph illustrates remaining funds at the reported pace for up to 30 days. Short or missing history gets an explanation. Read summaries mask amounts. Editing, review and explicitly authorized exports can show them.
- Group membership and recipient consent are enforced by Express. Invitations are visible under Friends for matching verified users. Delivery via email is unconfirmed. Repayment records describe money already moved elsewhere. Only the payer records a shared bill.
- Smart Entry supports the rule parser. External AI stays gated. Smart Scan runs English image OCR and selectable-text PDF extraction locally, then sends reviewed text and hashes for draft creation. Originals require separate opt-in. Use manual entry when extraction fails. Uploading and confirming are separate steps. A failed confirmation can leave a private unattached file until cleanup.
- The PWA caches only a public fallback document and icon. It never queues writes. No push notification or OS share-target integration is claimed. Camera input uses the mobile browser file picker. Installation depends on browser support.

## Owner acceptance checklist

Use one controlled test inbox with Google access, a fresh private browser and synthetic records. Keep passwords, email addresses, codes and cookies private. Report only step names and pass, fail or pending. A successful request does not confirm delivery.

1. [Sign up](http://localhost:3000/signup). Check actual Brevo delivery. Before verification, attempt login and open /app. Both should deny access.
2. [Resend](http://localhost:3000/verify-email) after the countdown. Check the second email and verify using the newest six digits. Sign in with the original password.
3. Check display name, lifestyle, allowance dates, wallet setup and reminders. Finish and reload. Confirm the same profile, wallet and setup persist.
4. Keep the session open. Use [recovery](http://localhost:3000/forgot-password), confirm actual delivery, then submit the latest code and a different password. Check old-session denial in the original window. The local helper also checks the previous cookie when present on reset. Confirm the old password fails and the new one works.
5. Sign out and revisit /app. Start Google sign-in from [login](http://localhost:3000/login), consent with the same verified address and confirm the original profile and balances without another onboarding. A duplicate account or unexpected automatic merge requires investigation. Test sign-out everywhere in a second browser. Do not share redirects or token values.
6. On real phones verify install, reopening, camera and file chooser, offline fallback, keyboard focus, screen reader, opt-in sounds, contrast, dates and long values. Check private download and expiry with a synthetic receipt and second authorized development account. Test manual split acceptance and both sides of repayment.

## Automated checks

Run from the repository root. The web production server must be running for the Chrome tests. The guarded browser test uses the existing Google Chrome installation, an ephemeral loopback Express listener, a synthetic identity provider and the actual development database. It disables its generated profile afterward. No user session or provider credentials enter the browser test. Never run integration tests on a default or production branch.

```sh
npm run typecheck
npm run lint
npm run test -w apps/web
npm run test:browser -w apps/web
TEST_WEB_DB=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run --root apps/api tests/web.test.ts
TEST_NEON_DB=1 TEST_FINANCE=1 TEST_CONTRACT=1 node --env-file=.env.storage.local --env-file=.env.local node_modules/vitest/vitest.mjs run --root apps/api
npm audit
```

## Release hold

Live delivery, Google account linking and recovery revocation require the above manual results. The legal pages are development notices. Approve age eligibility, privacy terms, retention, removal, shared history, backup restoration and erasure before release. Configure separate application email, scheduler, retry monitoring and approved AI controls. Verify real upload and PDF variants, production cookie topology and provider redirects, service limits, rate-limit behavior, key rotation, operational alerts and staging recovery. No machine-local measurement establishes ordinary mobile network performance.

Transaction payment method and notification read state now filter before pagination. Wallet and category choices follow cursors and offer search above 20 options. History remains date-based. Verify that clearing search keeps the selected option and that the first wallet can be created from Add. For scans, check each selected amount and wallet against the source before confirming. Missing or ambiguous amounts require correction. The confirmation checkbox is a UI safeguard. OCR confidence does not establish financial accuracy. Recheck high-cardinality accounts, stale edits, connectivity interruptions, multiple tabs, long scroll views and assistive technology before broad rollout. No physical device, Safari, Firefox or external provider acceptance is implied.

## 16 December 2026 — navigation, reports and cooldowns

- Settings supports a desktop sidebar and a mobile selector. Deep links use `/app/settings?section=` with profile, appearance, notifications, categories, security, data or deletion. Appearance includes local sound preferences, privacy and receipt choices. The API does not expose a linked-provider list or unlink action.
- Reports shows both dates inclusively. The web client sends the following day as endExclusive. The preview uses server ledger trends and resets on filter changes. Transactions export gross rows, daily summaries export income and net expenses, and both PDF types show totals. The category breakdown is a preview. Budget progress opens Smart budgets. Personal JSON lives in Settings. Downloads are unmasked and reflect current records when generated.
- On HTTP 429 inspect the status, X-RateLimit-Scope and Retry-After only. Never capture credentials or bodies. Reads and writes have independent pre-authentication IP buckets. The 180 reads/minute setting is a local engineering default, not a Neon quota. Auth retains its IP and database IP/account checks. Provider session checks remain live. The browser respects server deadlines across reloads in the same tab. Unknown waits have no countdown. Resend has a separate local 60-second guard after an accepted code request. No automatic submission on expiry.
- Keep the server's direct-client IP behavior until staging verifies the exact proxy chain. Shared IPs and multiple processes need load testing. Never trust arbitrary forwarded IP headers. A local reproduction cannot identify the historical owner response without its headers.
- Test the production web build on localhost:3088 with TEST_WEB_ALT_PORT=1 for the guarded web database test when port 3000 is already occupied. The flag affects the synthetic test server only. The normal development origin remains localhost:3000.

## 16 December 2026 — owner acceptance

Use [the local application](http://localhost:3000) and one API on localhost:4000. Keep the hostname consistent. The local development API was restarted with the cookie relay change. A guest GET /me returning 401 is expected. A valid session must resolve to the dashboard or incomplete onboarding. On sign-in failure report only the route, status and approximate time, never the query string, address, credentials, cookies or codes.

### Manual checklist

- [ ] Use a development-only address. Confirm Brevo delivery, resend, verification, verified sign-in and onboarding. Return home, open Dashboard, reload, visit /login and /signup, open another tab and reopen the browser within the provider's persistence window.
- [ ] Sign out and test sign out everywhere. Confirm that protected views require authentication after revocation. Recover the password, test the old and new passwords and verify that prior sessions are invalidated. Complete Google consent and check that the same verified identity retains its existing profile.
- [ ] On phones check the tab icon and installed icon, light/dark appearance, scrolling, keyboard and camera, interaction sounds and assistive technology. Test difficult redacted UPI screenshots against their known amounts before approving. Do not record failed or pending payments.
- [ ] Before release approve legal terms, retention, deletion and restore procedures. Verify provider redirects, production cookie topology, proxy and rate limits, transactional jobs, mail, monitoring and recovery in staging. Keep external AI disabled until approved.

### Changes for frontend maintainers

The shared public destination query keeps only a route in memory. It checks GET /me with credentials. The private guard requires a fresh result on mount. Storage events request a fresh check and never prove identity. The API accepts provider Max-Age or Expires, retains the existing seven-day ceiling and leaves cookies without a lifetime session-only. Protected requests still require live provider verification. No browser storage contains a sign-in token added by this change.

Transactions shows ledger totals for the displayed period, defaulting to 30 days, with wallet and category filters. The history itself starts unbounded and also supports search, payment method, type, sort and reversals. The date picker selects one day using an exclusive end. The list still uses server cursors and Details retains the edit, reversal and refund actions.

The home route combines navigation, hero, product shortcuts, dashboard demo, student scenarios, wallet tracking, budgeting, affordability, scan review, editable entry, analytics, savings, bill splitting, recurring costs, setup walkthrough, phone preview, privacy, FAQ, closing CTA and footer. Examples are fictional and isolated. The scan examples simulate results. Smart Entry examples do not call an external model. The balance panel is shared with the actual dashboard. See [asset inventory](ASSETS.md).
