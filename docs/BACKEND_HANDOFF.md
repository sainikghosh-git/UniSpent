# UniSpent backend handoff to OpenCode

15 December 2026 · Essential setup complete. Begin Phase 1 foundation only. No Codex plugin, Docker, deployment or production access is required.

## Development target

- Free organization `org-dark-credit-04861810`, project `long-dawn-71234352`, AWS Singapore. Select **development** explicitly in the Neon Console. Branch `br-gentle-truth-bib76wi8` is a persistent schema-only root, with no parent or expiry. Never reset from production. The default branch `br-dark-truth-biers6kk` is production and off limits.
- PostgreSQL 18.7, database `neondb`, private schema `unispent`. Direct host `ep-royal-forest-bixbnngq.c-5.ap-southeast-1.aws.neon.tech`. Pooled host inserts `-pooler` before the first dot. Require exact host, user, database and verify-full TLS. Reject inherited environment overrides targeting anything else. The database name alone cannot identify a branch.
- Initial catalog contained nine empty neon_auth tables, zero rows and no app tables. Development Auth is disabled, storage enabled with zero buckets and Data API disabled. No production user, receipt or application records were used. This verifies initial separation only. No end-user access tests yet.

## Local configuration on this Mac

Run from the workspace root. The two files below are already populated, owner-only (0600) and ignored. Never display, source as shell code, upload, copy to web, commit or pass their values in arguments. Do not log URLs or raw connection exceptions. Node's --env-file reads them directly. Use a clean shell without pre-existing variables, which override file values.

| Local file | Variable | Scope |
|---|---|---|
| `.env.local` | DATABASE_URL | Pooled unispent_api for backend only. Schema usage, no DDL. |
| `.env.migration.local` | DIRECT_URL | Direct unispent_migrate for reviewed migrations only. Owns unispent, no database creation. |

Both roles lack neon_superuser membership, BYPASSRLS and neon_auth usage. Use schema-qualified queries and PrismaPg schema option unispent. Configure the Prisma CLI datasource from DIRECT_URL with the app schema explicitly selected. Grant minimum table and sequence privileges in each migration. No blanket default grants. Do not introspect or migrate provider schemas. Arrange a separate empty shadow database before migrate dev if needed. Never grant CREATEDB to the application. No shadow database or worker credentials were provisioned.

Safe preflight without installing dependencies or printing secrets, once per role in separate processes

```sh
node -v
npm -v
node --env-file=.env.local -e 'const u=new URL(process.env.DATABASE_URL); if(u.hostname!=="ep-royal-forest-bixbnngq-pooler.c-5.ap-southeast-1.aws.neon.tech" || u.username!=="unispent_api" || u.pathname!=="/neondb" || u.searchParams.get("sslmode")!=="verify-full") process.exit(1)'
node --env-file=.env.migration.local -e 'const u=new URL(process.env.DIRECT_URL); if(u.hostname!=="ep-royal-forest-bixbnngq.c-5.ap-southeast-1.aws.neon.tech" || u.username!=="unispent_migrate" || u.pathname!=="/neondb" || u.searchParams.get("sslmode")!=="verify-full") process.exit(1)'
```

On another machine or after rotation, use the Neon Console with the explicit development branch and matching roles. Store fresh URLs locally with owner-only permissions. Never retrieve an owner URL for the app. No project management key is required. Keep future Auth, storage and Brevo secrets separate.

## Evidence and constraints

Homebrew Node 26.15.0, npm 11.21.3. Temporary external harness only. Prisma CLI/client/adapter-pg 7.10.1 and pg 8.23.1 passed generation, direct CLI execution, verified TLS 1.3 on both connections, API DDL denial (42501), pooled interactive commit and intentional rollback verified from direct SQL. The synthetic table was removed. Full migration replay, TypeScript build and all business tests remain pending.

Prisma latest was an 8 release candidate. The stable CLI transitively pinned vulnerable Effect 3.20.0. A temporary npm override to 3.22.6 passed audit and the above tests. Recheck current stable packages, peers and [the advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw) before project installation. Prefer an upstream fix. No project packages or lockfiles were created. The workspace has no Git metadata. Preserve existing files and verify Git exclusions before tracking anything.

## Exact next task

1. Align provider references in AGENTS, PRD infrastructure and gates, implementation plan, architecture, database, security, deployment, testing, README and configuration examples with DECISIONS. Preserve product behavior and contracts. Replace self-host instructions with development, staging and production separation. Do not enable services on production.
2. Scaffold only the Phase 1 npm workspace and strict TypeScript Express API foundation. Separate app and listener, validate configuration with Zod, redact logs, implement existing contract health/readiness with a bounded pooled PostgreSQL check, configure Prisma and add startup rejection, integration and CI checks. Verify package versions and advisories first, retain the lockfile and use npm ci. No feature tables until schema review. Keep the 107 operations and 83 financial vectors intact.
3. Keep all F01–F26, pages, tabs, flows, approved branding, ten /app dashboard visualizations, AI review, Smart Scan, splitting, integer paise, atomic idempotent double-entry writes and InvoiceSide-derived security/testing standards. Express owns business logic, authorization, calculations and APIs. No frontend before backend gate approval.

## Deferred proofs

- Phase 2 — provision development Auth only, test verified sessions, revocation, Google OAuth, email verification and recovery with Brevo, trusted origins and two-user denials.
- Phases 3–5 — real PostgreSQL financial vectors, concurrency, replay, cross-user/group denial, restricted worker and durable schedules within Free quotas.
- Phases 6–7 — private development bucket, signed upload/download denial and expiry, deletion, AI privacy, email delivery and retries.
- Phase 8 — separate staging, full API/Postman checks, independent database and receipt recovery drills, quotas and owner approval. Render and Vercel are future hosting targets only. See [Neon evidence and limits](NEON_COMPATIBILITY_REPORT.md).
