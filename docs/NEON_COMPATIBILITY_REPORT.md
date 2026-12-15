# UniSpent Phase 0 — Neon compatibility

15 December 2026 · Essential development setup complete. [OpenCode handoff](BACKEND_HANDOFF.md) governs the next step.

The owner selected Neon and moved detailed integration tests to their implementation phases. The earlier read-only findings below describe production at inspection time. They are not development settings or prerequisites for starting Phase 1.

## Development runtime evidence

The Console created schema-only root development (`br-gentle-truth-bib76wi8`) in this project. The plugin confirmed no parent, no expiry, separate compute, Auth disabled, no buckets and Data API off. Nine inherited Auth table definitions contained zero rows in total. Production was untouched.

PostgreSQL 18.7 on neondb passed direct and pooled verify-full TLS 1.3 using separate non-admin roles. The migration role owns unispent. The API role could not create a table. Neither had Auth schema usage. A generated Prisma 7.10.1 client committed one synthetic row and rolled back a second. Direct SQL verified both outcomes and Prisma CLI verified cleanup. No production SQL, app migrations or business tests. See [test record](PROGRESS.md).

## Historical read-only review

## Observed through the official Neon plugin

| Read-only checks | Result on 15 December |
|---|---|
| list_organizations, describe_project, get_branch | Free organization `org-dark-credit-04861810` owns `long-dawn-71234352` in AWS Singapore (`aws-ap-southeast-1`). Branch `br-dark-truth-biers6kk` is named **production**, default, ready and unprotected. |
| describe_project, list_branch_computes | PostgreSQL 18, one idle compute configured for 0.25–2 CU, branch logical limit 1,073,741,824 bytes, history setting 21,600 seconds. |
| get_auth, get_neon_auth_config | Managed Better Auth provisioned with a JWKS URL. Email/password and signup enabled. OTP selected but verification on signup, on signin and required verification are all **off**. Session revocation on password reset is **off**. Shared mail provider. |
| list_auth_oauth_providers, list_auth_trusted_domains | Shared Google client, zero trusted domains, localhost allowed. |
| get_data_api, get_storage, list_storage_buckets | Data API disabled for the Auth database. Storage enabled in Singapore, one private bucket. No assertion about its purpose, contents or per-user access. |
| list_triggers, get_snapshot_schedule | No Function triggers. Empty snapshot schedule. |

This proves management access only. No owner SQL, connection string retrieval, database rows, users, object listings, tokens, signed links, mail, installs, provisioning or mutations. SQL/TLS reachability from the intended runtime, JWKS response and actual provider permissions remain untested. Only targeted metadata and text were requested. Total network bytes were not metered.

## Documented fit and tests still required

### PostgreSQL, Prisma and tenant boundaries

[Neon’s Prisma guide](https://neon.com/docs/guides/prisma) recommends a pooled runtime URL and a direct CLI URL. [PgBouncer](https://neon.com/docs/connect/connection-pooling) multiplexes up to 10,000 clients in transaction mode. This is not a concurrency budget. Use bounded pools, verified TLS, connection timeouts tolerant of cold starts, and no persistent session state. Use a direct migration role in Prisma config, reviewed versioned SQL and a separate disposable shadow database for development when needed. Exclude provider schemas including `neon_auth` from migration ownership.

[Neon roles](https://neon.com/docs/manage/roles) created via Console/API can inherit `neon_superuser` and bypass RLS. Create explicit SQL roles for migration, API and worker. Give the latter two only necessary schema usage and DML, no ownership, role escalation, DDL or BYPASSRLS. Restrict PUBLIC/default grants and search paths. Keep `unispent` private and Data API disabled. [PostgreSQL 18 RLS](https://www.postgresql.org/docs/18/ddl-rowsecurity.html) can reinforce server-side owner and group checks. Force policies where needed and set actor context inside each transaction only.

**Prove in isolation.** Connect directly and pooled, migrate a blank database, replay from scratch and detect drift. Demonstrate denied DDL, provider-table access, anonymous/direct API access and wrong-owner reads/writes, including reuse of one pooled connection across two actors. Verify group consent and revoked membership. Use parameterized SQL and one authorized PostgreSQL transaction for each idempotent write or confirmed batch, balanced double-entry postings in integer paise, unique replay keys, locking or serializable retries. Test rollback after partial failure, concurrent transfers, duplicate settlements and reconciliation against the 83 vectors. No financial tests ran here.

### Identity, email and Express

- [Email verification](https://neon.com/docs/auth/guides/email-verification), [password recovery](https://neon.com/docs/auth/guides/password-reset) and [OTP](https://neon.com/docs/auth/guides/plugins/email-otp) are documented. Require verification before financial access, enforce it again server-side and enable reset revocation. Test signup, resend, incorrect/expired/reused codes, recovery, enumeration resistance, logout and old-session rejection.
- [Google OAuth](https://neon.com/docs/auth/guides/setup-oauth) shared keys are for development. For launch use an owner-controlled web client and secret, exact Neon callback ending in `/auth/callback/google`, separate allowlisted app redirects and no production localhost. Test state/PKCE, cancellation, duplicate identities, safe linking, redirect rejection and cookie behavior across proposed hosting origins.
- [Managed JWT guide](https://neon.com/docs/auth/guides/plugins/jwt) documents 15-minute JWTs, EdDSA and the branch Auth URL origin as both issuer and audience. In Express use a maintained verifier with the configured branch JWKS, fixed algorithm, signature, issuer, audience, expiry and nonempty subject checks. Map trusted issuer and subject to one internal identity. Reject anonymous, unverified, wrong-branch and forged claims. Ignore body user IDs. Test key rotation, refresh, expiry and live session/account checks for sensitive operations. A signed JWT may outlive revocation. Prove the SDK returns a signed JWT distinct from any opaque session credential. Keep tokens out of persistent browser storage and logs. For cookies enforce Secure, HttpOnly, appropriate SameSite, origin and CSRF checks.
- [Neon’s production checklist](https://neon.com/docs/auth/production-checklist) accepts custom SMTP and requires it for verification links. [Brevo SMTP](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP) fits the documented fields with smtp-relay.brevo.com, port 587 STARTTLS, SMTP login, SMTP key and verified sender. Confirm Free account availability, sender/domain authentication and real delivery with controlled inboxes. No Brevo integration was tested. [Brevo Free](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) allows 300 sends/day. Reserve capacity for verification and resets, rate-limit resends and monitor delays.
- [Render Free](https://render.com/docs/free) blocks outbound ports 25, 465 and 587 and sleeps after 15 idle minutes. Neon would originate Auth SMTP. For future app-originated mail evaluate [Brevo HTTPS](https://developers.brevo.com/docs/send-a-transactional-email) with a separate server API key.

### Private originals and Smart Scan

[Storage](https://neon.com/docs/storage/overview) supports Singapore, private buckets and [S3 operations](https://neon.com/docs/storage/s3-compatibility). [Credentials](https://neon.com/docs/storage/authentication) are branch-scoped and write includes read/delete. Keep them server-only. A private bucket alone does not isolate students. [Presigned URLs](https://neon.com/docs/storage/objects) are bearer capabilities valid until expiry even after signer access changes.

Authorize each upload/download against verified ownership. Generate opaque keys, use short method/key-bound PUT into quarantine or proxy uploads, validate actual bytes, MIME, dimensions/pages, size, hash and resource limits before promoting an immutable original. Issue brief GET links only after a fresh check. Avoid logging URLs or caching private files. Prove anonymous denial, cross-user denial, expiration, overwrite/replay handling, cancellation, deletion and orphan cleanup with synthetic files. Keep originals optional and local OCR first. Object writes cannot join the ledger transaction. Track pending attachments and retry cleanup without allowing partial financial saves.

### Free capacity, scheduling and recovery

[Current plan limits](https://neon.com/docs/introduction/plans) are ceilings, not measured remaining headroom.

| Resource | Free allowance and implication |
|---|---|
| Projects and branches | 100 projects, 10 branches/project including up to 3 roots. No protected branches. |
| Compute | 100 CU-hours/project/month, up to 2 CU, sleeps after 5 idle minutes. Continuous 0.25 CU for 30 days needs 180 CU-hours. Frequent polling can exhaust the allowance. |
| Storage and transfer | 1 GB Postgres/project, 20 GB account total, 5 GB objects/project. Public egress shares 5 GB/project/month across DB, files and Functions. Exceeding egress can suspend compute and return HTTP 402. Bound uploads, reports and downloads, monitor usage and fail safely on exhaustion. |
| Auth and Functions | 60,000 monthly active users/project. Functions include 1 million invocations and 10 active / 400 waiting capacity-hours per project per month. Mail capacity is separate. |
| Recovery | Up to 6 hours or 1 GB of changes, whichever comes first. One manual snapshot, no scheduled snapshots on Free. |

[pg_cron](https://neon.com/docs/extensions/pg_cron) runs only on active compute. An always-polling pg-boss worker or sleeping Render process cannot guarantee reminders within this budget. Consider a [UTC Function trigger](https://neon.com/docs/compute/functions/triggers/overview) invoking a Neon Function to signal an authenticated backend job, subject to owner approval. Keep financial logic in the backend. Check the platform-injected X-Neon-Trigger-Invocation-Id inside the Function and authenticate the separate call to Express. Test duplicate and missed runs, retries, time-zone boundaries, cold starts and catch-up using durable occurrence keys and an outbox. Measure CU usage before choosing cadence.

[Database restore](https://neon.com/docs/postgres/backup-restore/branch-restore) does **not** roll back Object Storage or Functions. Branches can inherit files and Auth state. Never clone production for this spike. Agree acceptable data loss and downtime, encrypted independent [database backups](https://neon.com/docs/postgres/backup-restore/backups), receipt copies and manifests, retention, deletion replay and recovery of identity/configuration. Drill a synthetic restore to a separate target, reconcile ledger, accounts and file hashes, invalidate stale sessions and prevent duplicate notifications. No free independent backup destination or recovery time has been established.

## Runtime evidence

Before setup the local versions were Node v26.11.1 and npm 11.20.0. Homebrew subsequently installed Node 26.15.0 and npm 11.21.3. The [Node release index](https://nodejs.org/dist/index.json), [support schedule](https://github.com/nodejs/Release/blob/main/schedule.json) and [security release](https://nodejs.org/en/blog/release/v26.15.0/) identify **26.15.0 Lithium** as the latest observed Active LTS patch with four High fixes. Recheck before project dependency installation.

Registry metadata on 15 December contradicts the earlier blanket compatibility claim. [Prisma CLI](https://registry.npmjs.org/prisma/dist-tags) latest was 8.0.0-rc.43. The stable candidate is matching CLI, @prisma/client and @prisma/adapter-pg **7.10.1**. CLI/client engines allow Node >=24 and TypeScript >=5.4. The [v7 support table](https://www.prisma.io/docs/orm/v7/reference/system-requirements) lists Node majors 20/22/24 despite its general LTS policy. Verify Node 26 and TypeScript 7 via generation, strict compilation, migrations and transaction tests before pinning.

Adapter dependency pg ^8.16.3 and pg-boss 12.42.1 dependency pg ^8.23.1 admit pg 8.23.1. Express 5.3.0, pg 8.23.1, TypeScript 7.0.2 and pg-boss 12.42.1 declare Node minimums 18, 16, 16.20 and 22.12 respectively. Zod 4.6.7 returned no Node engine constraint. These are metadata checks only. Targeted [Express](https://github.com/expressjs/express/security/advisories) and [Prisma](https://github.com/prisma/prisma/security/advisories) advisory searches give no dependency-tree clearance. Recheck exact packages, SDKs, peers and advisories before installation, then audit the lockfile and run reproducible npm ci tests. No unresolved High/Critical findings permitted at release.
