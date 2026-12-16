# Staging operations and acceptance · 16 December 2026

## Evidence boundaries

Both provider dashboards identified 74d5441. Render showed it as last successfully deployed and Vercel showed Ready. The current Preview served the fictional demo, including ₹85 split into ₹28.34, ₹28.33 and ₹28.33, and the protected /api/v1/ready reported database true. The public health monitor observed 200/200, protected direct API 403 and both Preview redirects to Vercel 302. No staging accounts were opened or changed. Earlier signed storage and auth initiation results are in [staging evidence](STAGING_DEPLOYMENT.md).

[Operation matrix](../API_COVERAGE.md) covers application operations. Auth endpoints are separate. A fresh development run recorded 107/107 with a 2xx and zero observed contract errors. This is not exhaustive negative or hosted coverage. The 83-vector inventory is split between 56 direct cases and 27 cases assigned to integration scenarios. No assertion of 83 independent hosted tests. The [tester guide](../testing/EXTERNAL_TESTER_GUIDE.md) covers remaining manual cases.

| PRD | Evidence exercised locally | Remaining live evidence |
|---|---|---|
| F01–02 | Synthetic identity, onboarding, persistence, revoked session, reload | Real OTP, Google, linking and recovery |
| F03–08 | Development PostgreSQL journals, concurrency, cycles, reports, budgets and reservations | Hosted balances, receipt and goal images |
| F09–11 | Occurrences, reminders, two-user split and settlement, reversal | Scheduled delivery and hosted reconciliation |
| F12–16 | Parsing, mocked fallback, scan fixtures, categories, forecast and simulation routes | Camera input and device accuracy, external AI disabled |
| F17–19 | Preferences, recap and favorites operations, dashboard rendering | Personalization and calendar interactions |
| F20–22 | Notification replay, mocked mail retries, exports and privacy | Provider delivery, downloads, cross-user privacy |
| F23–26 | Local offline fallback, accessibility, support, demo and scoped admin fixtures | Physical devices and hosted role isolation |

The restoration test asserts ten plots and checks persisted financial state. Series come from category totals, daily amounts, trend, income/expense, budgets, goals, calendar, forecast, wallet distribution and shared balances. Individual visual accuracy for every filter still requires acceptance.

## Jobs and monitoring

Run `node scripts/staging-health.mjs` on release and incidents. It checks reachability and protection without credentials or following redirects. Do not use it as a free-instance keepalive. No synthetic traffic is scheduled.

The old worker accepted only development. The new one-shot worker keeps development behaviour and requires explicit staging selection. Build the pinned reviewed revision with the lockfile, Prisma generation and root build. On a trusted machine use the restricted staging runtime environment documented in [deployment](STAGING_DEPLOYMENT.md). Use a service-specific secret store, never a checkout env file. The shared API environment validator still requires the staging proxy and receipt HMAC secrets. Limit access to a trusted runtime within the same security boundary. Do not copy them into general CI. No migration credentials. No Brevo SMTP key. Notification email requires an independently authorized Brevo API key and sender.

1. Run `node apps/api/dist/worker.js --check` first. Read-only aggregates cover journal balance and owner consistency, mail failures or jobs overdue over 15 minutes, cleanup overdue over an hour and database bytes. Set positive integer JOB_DB_WARN_BYTES and JOB_OBJECT_WARN_BYTES below allocated limits. Tracked bytes include receipts plus a conservative 256 KiB per Wishlist row. These counts exclude untracked objects, other branches and platform overhead. Compare provider usage, compute, transfer, builds and mail quotas directly before each test cycle. No automatic provider quota feed is connected.
2. With isolated staging fixtures run `node apps/api/dist/worker.js --run-staging` twice. Check one notice per dedupe key, no duplicate ledger entry and removal of expired unlinked uploads. Only active users are swept. No deletion of unmatched bucket keys, disabled accounts or retained originals. Inventory missing references separately, quarantine discrepancies and require approval for disposal.
3. [Service](runner/unispent-staging.service) and [timer](runner/unispent-staging.timer) are inactive Linux templates. Validate with systemd-analyze verify on an existing trusted host. Use Node 26.15.0 or reviewed compatible patch, a read-only release at /opt/unispent-staging and root-only environment at /etc/unispent/staging-worker.env. One service instance every five minutes, catch up once after downtime. Stop the timer before rollback. Test cold starts, failed runs and job catch-up before enabling. Never start alongside another scheduler.
4. Route nonzero exit and missing successful run over 15 minutes to an approved operator. On a journal alert pause posting and investigate affected entries without editing balances. On connectivity failures check /ready and provider incidents. On queue failures inspect aggregate counts, configuration and opt-in. No automatic replay of terminal failures. Current code claims 20 rows per run with a 90-second lease and at most four attempts. Five-minute polling can delay retries beyond the configured backoff. Monitor backlog and expiry. Test with a controlled inbox before activation.
5. Neither an always-on runner nor alert destination has been assigned. [GitHub scheduled events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) require the default branch and can be delayed. No master changes. [Render cron](https://render.com/docs/cronjobs) has a monthly minimum of $1 per job. No purchase. A trusted existing always-on machine avoids a new subscription. A sleeping laptop is unsuitable.

## Recovery

From repository root run `node --env-file=.env.local scripts/recovery-drill.mjs` with the development runtime only. This creates transaction-local scratch tables, exports only invented mappings and lines, authenticates a temporary AES-GCM archive, rejects a changed byte, restores to a second temporary table, verifies both subject mappings, three balanced journals, wallet balances of 487450 and 10000 paise, two synthetic binary hashes and checksums of eight migration scripts and build configuration. The transaction rolls back. The ephemeral key is discarded. Only synthetic artifacts are in the OS temporary directory. This is a drill, never a backup of user data.

Proposed independent backup procedure, pending destination and retention approval:

1. Establish a consistent cutoff by pausing writes, worker and file cleanup. Record UTC, approved revision, schema version, migration history/checksums, provider configuration and secret version references. Export the app schema and migration tracking with a version-compatible PostgreSQL tool under a dedicated backup role. Encrypt before leaving the trusted boundary. Keep decryption keys separate and rehearse key recovery.
2. Inventory private objects and compare with referenced receipt and Wishlist keys. Copy bytes under encryption with size, owner reference and SHA-256 manifest. Flag missing and extra objects. Preserve approved deletion markers independently. Confirm copy verification before resuming cleanup.
3. Record issuer, subject and profile mappings under the same protection. Require provider-supported Auth recovery or verified re-enrollment with reviewed mapping reconciliation. Never merge by email, export login credentials or assume database rewind restores sessions or objects.
4. Restore into an isolated database and private bucket with outbound mail, external login and scheduling disabled. Check tracking history, grants, ownership, journal counts and sums, wallet and shared balances, every file digest and two-user denial. Apply pending deletion markers before enabling access. Invalidate sessions and suppress stale mail retries. Require a reviewed cutover and rollback plan.
5. Proposed daily copies and quarterly isolated drills target at most 24 hours lost and four hours to restore. Neither is demonstrated. No independent live backup, provider Auth recovery test, full database restore, storage restoration or guaranteed recovery window exists. Keep release blocked.

## Decisions for approval

- **Access** — identify one adult tester and two dedicated inboxes, review expiry and the Preview request. [Vercel Authentication](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication) allows one external user on Hobby. If occupied, wait for an approved reviewer change. No public link, bypass or team admin grant.
- **Operations** — assign a trusted runner, alert recipient, usage thresholds, optional notification sender, independent encrypted backup destination, key custodian and recovery objectives.
- **Deletion and shared records** — propose recent authentication, immediate disable and session revocation, export before deletion, a 30-day recovery window, then purge personal content. Retain minimal pseudonymous shared postings where necessary to preserve other participants’ balances. Resolve outstanding disputes and obtain review before defining exceptions. A disable request alone is not erasure.
- **Retention and exports** — propose no original by default, current 24-hour unattached expiry, attached originals until explicit removal or an approved shorter limit, and 30-day rolling backup expiry. Reapply deletion records during restores. Offer authenticated scoped CSV/JSON portability plus optional private files, excluding other users' details. PDF reports alone are insufficient. Verify CSV safety and expiry before release.
- **Audience and notices** — propose 18+ self-attestation without collecting full birth date or ID. Review terms, contact and complaint process, providers, purposes, consent, transfers, retention and deletion with counsel before publication. Minimize logs, avoid raw receipts, OTPs and detailed lock-screen notifications. No ads, banking connections or payment processing. Keep AI and push disabled. No policy or disposal window has been activated.

## Subsequent activation

The [production readiness report](../PRODUCTION_READINESS_REPORT.md) supersedes the earlier availability and recovery status. Neon now runs the staging availability probe every four hours. The application worker timer remains inactive.
