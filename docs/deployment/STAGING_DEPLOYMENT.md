# UniSpent tester staging

**19 December owner direction** — Keep Vercel Authentication OFF for unispent-staging. Anonymous signup page access should return 200 and anonymous proxied profile access 401. Allow staging registration with mandatory verification. Keep application login and the backend staging key intact. Earlier SSO instructions below are historical.

## Live deployment · 19 December 2026

| Component | Target | Last verified result |
|---|---|---|
| Vercel | [Tester Preview](https://unispent-staging-git-staging-shoorveer.vercel.app) · project unispent-staging | READY, staging commit 91c16fa, Node 26.x |
| Render | [API health](https://unispent-api-staging.onrender.com/health) · unispent-api-staging | Live, staging commit 91c16fa, native Node 26.15.0, Singapore Free |
| Neon | long-dawn-71234352 · br-odd-salad-bitx6m07 · neondb | Schema-only branch, no expiration, PostgreSQL 18.7, eight migrations current |
| Auth | Neon Better Auth, staging only | Verified email required, OTP, email sign-up enabled, automatic login after verification off, reset revocation on, localhost off |
| Auth mail | Brevo custom SMTP | Saved on staging and read back from Neon with the verified UniSpent sender, smtp-relay.brevo.com and port 587 |
| Storage | Private unispent-receipts bucket on staging | Separate read and write credentials, anonymous read denied, signed GET matched synthetic bytes |

On 17 December Preview 5d30a0e replaced 04ac63d. Restored standard SSO again after a second anonymous 200. Both anonymous checks now redirect to Vercel. Investigate access history before testing.

Previous Preview 04ac63d (dpl_3eneUV14UjdyD5RE2gjAFwu1AtrD) supersedes the previous frontend. Toolbar disabled for both environments. Verified visually on Preview only. Before rollout, anonymous root returned 200 and Vercel reported SSO disabled. Restored standard protection and verified root and profile redirect to Vercel before and after deployment. Duration and cause unknown. Review access history before tester onboarding.

Manual Render deploy f6cf151 succeeded. Health and readiness returned 200, keyless profile 403 and both anonymous Preview checks 302 to Vercel. No application migration. The staging-only diagnostics view and separate monitor role are recorded in [operations](OPERATIONS_ACCEPTANCE.md). Vercel deployment dpl_8qLgWi3EThm8Y5y2KpJHetGAprjW was pinned to f6cf151. Both deployment and staging alias returned READY with null target. Anonymous SSO checks passed again. Both Google icons passed local Chrome checks. Desktop Chrome showed both icons on protected staging after refresh. No OAuth flow initiated.

No master deployment. Previous Preview deployment `dpl_JBuFx4wTUK5562PLEH78Y6Hc78EK` came from the GitHub staging ref pinned to its commit. The initial Vercel request with an explicit preview target returned a production classification. It was cancelled during build before publication. Subsequent deployment omitted the target and verified a null target, the Preview environment and only the staging branch alias. Vercel Authentication is enabled with standard protection. Never promote this preview or attach a public domain. The project only accepts builds with VERCEL_ENV=preview and VERCEL_GIT_COMMIT_REF=staging.

## Operating configuration

- Use the stable Preview URL above for APP_URL, ALLOWED_ORIGINS and Neon Auth trusted origins. Render API_BASE_URL and the server-only Vercel API_PROXY_TARGET both use https://unispent-api-staging.onrender.com without a path. The Google callback into the app is the Preview origin plus /api/v1/auth/callback. The managed Google provider is shared for staging by owner choice. Never put the Google secret in the app.
- The Next.js project uses apps/web with files outside the root enabled. Install with `cd ../.. && npm ci --ignore-scripts`. The build command in apps/web/vercel.json checks the branch and environment before npm run build. Preview-only NEXT_PUBLIC_API_BASE_URL=/api/v1, NEXT_PUBLIC_APP_NAME=UniSpent and NEXT_PUBLIC_APP_URL use public information only. The proxy injects STAGING_ACCESS_KEY server-side. Never use a public variable or share link for access. Restrict deployment rights to trusted maintainers because preview code can use server variables.
- Render uses the repository root, manual deployments from staging, `npm ci --ignore-scripts && npm run db:generate && npm run build`, then `npm --workspace=@unispent/api run start`. Health path /health. NODE_ENV=staging. PORT is assigned by Render. Keep AI_ENABLED and PUSH_ENABLED false. Receipt uploads are limited to 4,000,000 bytes before multipart overhead, wishlist WebP to 256 KiB decoded. Keep the HMAC key stable. Rotate the shared staging key in both services together during a maintenance window.
- The Neon Auth issuer and audience are the origin of https://ep-twilight-morning-bi3lrazb.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth. Keep the full path when appending /.well-known/jwks.json for NEON_AUTH_JWKS_URI. The database host is ep-twilight-morning-bi3lrazb-pooler.c-5.ap-southeast-1.aws.neon.tech with sslmode=verify-full and schema=unispent. The storage endpoint is https://br-odd-salad-bitx6m07.storage.c-5.ap-southeast-1.aws.neon.tech in ap-southeast-1. Never use a development credential or parent-branch key.
- Render holds only the restricted unispent_api connection, storage key pairs and application secrets. Keep MIGRATION_DATABASE_URL and WORKER_DATABASE_URL out of the service. Use the separate direct neondb_owner connection only for migrations through a protected environment. The application notification mailer, external AI and scheduled worker remain off. Brevo Auth settings belong in Neon only.

### Test access and auth mail

Use a fresh browser session at the stable Preview origin. The dedicated Brevo key belongs only in this branch’s Better Auth email provider. Monitor expiration and inactivity in Brevo. For rotation, replace it in Neon, verify delivery, then retire the old key with owner authorization. No SMTP password belongs in Render, Vercel or Git.

Use [tester signup](https://unispent-staging-git-staging-shoorveer.vercel.app/signup) in an isolated profile. A successful registration requires an inbox code and separate sign-in. Two older passwordless fixtures are unrelated to new registrations. Test Google consent and linking separately.

## Database operations

Use the staging direct endpoint without -pooler, verify-full, schema unispent and a trusted terminal. Verify the exact staging host before using migration credentials. Never source the development environment for staging. From the repository root run `npm run db:deploy --workspace=@unispent/api` and `cd apps/api && ../../node_modules/.bin/prisma migrate status` with the direct URL injected privately. Do not pass credentials on the command line.

The original grant migration included the tracking table. Access to it and future automatic table grants were revoked on staging. Retain explicit grants only. The runtime has no admin membership, schema creation, role creation, database creation, RLS bypass or access to neon_auth. The Data API is off. Verified 65 foreign keys and zero unvalidated constraints. Application queries must scope ownership because the shared runtime role serves multiple users.

Historical incident on the empty staging branch only: migration 202612160001_finance ended with RESET search_path and Prisma P1014. All DDL had committed. Checked the exact checksum, new enum, column, dropped index, both final triggers and privilege revocations before resolving that specific migration as applied. Deployed the remaining four normally. Do not repeat the resolution on other databases. Diagnose any future interruption independently. A fresh installation should keep the tracking schema on the direct session’s default search path.

## Hosted evidence and outstanding checks

- 19 December, revision 91c16fa. Fresh browser registration, Brevo inbox delivery, OTP, separate login, saved onboarding, dashboard reload, logout, recovery, session revocation and old password rejection passed. Google reached its account chooser. External consent and linking remain pending.
- Run node scripts/staging-health.mjs on incidents. Expect API health and readiness 200, direct anonymous profile 403, public signup page 200 and proxied anonymous profile 401. Neon staging monitor deployment 2 runs every four hours. Inspect function logs for unispent-availability-failed and per-route status. No external alert recipient configured.

### Historical checks before tester signup opened

- Anonymous HTTPS requests to the branch alias, deployment URL and Preview /api/v1/me redirected to Vercel SSO. Signed-in Chrome opened the landing, login and recovery pages, manifest and proxied health response. Signed-out /api/v1/me returned UNAUTHORIZED. /app routed to the expired session screen.
- Render /health and /ready returned 200. Direct /api/v1/me returned 403 without the staging key. Keyed checks returned 401 for missing sessions on profile, wallet, savings and notification reads. Missing and foreign write origins returned 403. Registration returned 403. Invalid credentials returned 401. Google initiation returned 200, an issuer redirect and a Secure HttpOnly SameSite=Lax challenge. No Google consent was submitted.
- A synthetic image PUT and signed read through the actual staging storage adapter matched byte-for-byte. Anonymous GET returned 403. A second synthetic image returned 200 initially, 403 on the same 60-second link after 66 seconds and 200 with identical bytes on a freshly signed link. Both probes were removed. This is separate from hosted account-level image acceptance.
- Registration was previously closed. Use controlled test identities only. Check provider consent, OTP delivery, linking, recovery, old session denial, login, refresh and logout. Follow [persistence acceptance](../PERSISTENCE_ACCEPTANCE.md) manually against the hosted UI with two controlled users. Its local automated command is development-only and must never be pointed at staging. Verify all ten charts, budgets, financial records, splits, private receipt and wishlist downloads, OCR, notifications, exports, upload limits, mobile layout and offline behaviour on the deployed build. No local result counts as hosted evidence.
- On Render, ten keyed, closed registration requests from a synthetic forwarded address returned 403 as the auth allowance fell from nine to zero. The eleventh returned 429 with Retry-After. A second synthetic address received 403 with nine remaining. This verifies backend enforcement only. Check real Vercel forwarding from separate networks. The service worker source preloads only the offline document and icon. Hosted install and offline navigation still need device testing.
- Before release verify authenticated cookie renewal, job scheduling, disabled-account object cleanup, recovery rehearsal, retention, legal approvals, monitoring and the separate production configuration.

## Redeployment and rollback

Verify staging Git SHA, clean builds and the access rules above first. Trigger the Render deployment and a tester-accessible Vercel Preview from that SHA. Inspect the actual build events, migration status and service readiness. Repeat anonymous and signed-in checks. Render auto-deploy is off. Do not assume a Git push deploys either service.

For rollback redeploy the last known safe staging revisions as a staging Preview and a matching Render build. Never promote to production. If no safe pair is available, suspend access until corrected. Fix schema issues forward after inspection. Coordinate database recovery, identity state and object storage separately.

## Historical follow-up verification

Both dashboards still showed 74d5441 after the documentation push. See [operations, recovery and decision record](OPERATIONS_ACCEPTANCE.md) and [external acceptance](../testing/EXTERNAL_TESTER_GUIDE.md). No web or API redeploy was required for the standalone worker and scripts. The timer is inactive.

## Render idle incident · 18 December UTC / 19 December IST

Evidence for Render support, staging only. Service unispent-api-staging on Free in Singapore, deployment dep-dciodcs9v7es73c0cu70, revision 91c16fa. One instance, maintenance off, port 10000 detected, health path /health. Service was not suspended. Vercel Authentication was off.

- After deployment, direct /health and /ready returned 200. Real tester verification, onboarding, dashboard and logout worked through the Preview. Last observed logout around 19:22 UTC. Memory samples ended at 19:37 UTC, peak about 239 MiB. No corresponding failed build, crash or out-of-memory event was observed.
- At 19:40 UTC a fresh browser loaded /signup (200) but its session request returned 502 with x-render-routing no-deploy. At 19:41 UTC direct Chrome /health returned the same response, Render request ID 94408e06-a95f-4ae0. At 19:42:19 UTC health, readiness, direct profile and proxied profile still returned that routing error. The deployment remained marked live. Render showed no new application start. Two earlier affected instances last reported memory at 17:30 and 18:09 UTC, before separate no-deploy incidents.
- Ask Render to inspect why ingress did not start or route to a live instance after idle spin-down. Supply timestamps and request ID only. Never include cookies, user records or environment values. Render documents a roughly one-minute restart after 15 minutes of inactivity on Free (https://render.com/docs/free). The platform's reason for failed wake-up is unconfirmed.
- Do not replay financial writes or auth submissions. Check the service and staging probe first. Do not schedule artificial keepalives or automatic redeploys. An owner-approved always-on instance would avoid idle spin-down but cannot guarantee resolution of a routing fault.
- At 19:50 UTC the actual scheduled Neon function reported unispent-availability-failed, including no-deploy on the four API probes and 200 on signup. The failure persisted over nine minutes. Check Neon function logs for incident evidence. An alert inbox has not been assigned.
