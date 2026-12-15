# Phase 2 identity acceptance and handoff

## Development only

Project `long-dawn-71234352`, branch [development](https://console.neon.tech/app/projects/long-dawn-71234352/branches/br-gentle-truth-bib76wi8), database neondb. Select the branch explicitly. Do not use the default branch. Auth and PostgreSQL use the same development compute. Data API off. No SMTP, Google or migration credential belongs in the running API.

The ignored root .env.local holds the pooled DATABASE_URL and the following public configuration. Keep the file private. Node shell variables override file values. Start in a clean terminal with no inherited provider or database overrides.

- NEON_AUTH_ISSUER and NEON_AUTH_AUDIENCE both use `https://ep-royal-forest-bixbnngq.neonauth.c-5.ap-southeast-1.aws.neon.tech`.
- NEON_AUTH_JWKS_URI uses that origin plus `/neondb/auth/.well-known/jwks.json`. The provider API base is the same origin plus `/neondb/auth`.
- Trusted local origins are http://localhost:3000 and http://localhost:4000. Neon Allow Localhost is enabled for development. Never enable this in production. Revisit the proxy trust boundary before hosting.
- Shared Google credentials are development only. The **observed shared Google redirect URI** is `https://neonauth.c-5.ap-southeast-1.aws.neon.tech/auth/oauth/callback/google`. The development branch callback for a custom client would be `https://ep-royal-forest-bixbnngq.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth/callback/google`. Do not register a new client now. The fixed application return is `http://localhost:4000/api/v1/auth/callback`.

## Secure live acceptance

1. In [Brevo](https://app.brevo.com/) verify a sender under Settings → Senders, Domains & Dedicated IPs → Senders. Complete any transactional activation or DNS checks. Under [SMTP & API → SMTP](https://app.brevo.com/settings/keys/smtp) create a separate UniSpent development SMTP key. In Neon development → Settings → Better Auth → Email provider select Custom SMTP. Use smtp-relay.brevo.com, 587 STARTTLS, SMTP login, SMTP key as password, verified sender, name UniSpent. Save only in Neon. Keep email verification by OTP, signup verification required, auto sign-in off and session revocation on reset. Send a test to a controlled inbox and check receipt and Brevo delivery events. Never share an OTP, login, URL with verifier, cookie or key. See [Brevo](https://help.brevo.com/hc/en-us/articles/7959631848850-Create-and-manage-your-SMTP-keys) and [Neon](https://neon.com/docs/auth/production-checklist).
2. Run the following from the workspace root in a private interactive terminal. The test creates a real development account using a fresh controlled inbox and random passwords held only in memory. It sends verification, resend and reset emails. Confirm the first arrived and enter the latest codes only at hidden prompts. Expect rejection before verification, successful login and profile, reset, denial of the old session, new login, revoke-all and denial. It leaves a development account and profile. Use recovery for subsequent access. A 202 response alone never proves delivery.

```sh
npm run build
node --env-file=.env.local apps/api/tests/mail-acceptance.mjs
```

3. For Google run `node --env-file=.env.local apps/api/dist/server.js`, then type [the Google start URL](http://localhost:4000/api/v1/auth/google) directly into the browser address bar. Use localhost consistently. Grant consent with a controlled test account. Confirm the final URL is /api/v1/me and the same profile ID returns on repeat. Verify cancellation and refusal of conflicting identities. Use a separate test account to verify provider linking policy before allowing shared-email sign-in. Stop the server after testing. Production requires a separate [Google OAuth web client](https://console.cloud.google.com/auth/clients) with the exact production callback from Neon, hosted allowlist, secure same-site deployment and separate mail configuration.

## Protocol and scope

[Authentication operations](../contracts/auth.yaml) complement the [107 application operations](../contracts/openapi.yaml). All writes require JSON and an exact trusted Origin. Use a cookie jar supporting Secure cookies on localhost. No localStorage or bearer-only access. The backend passes passwords to Neon without persistence, relays only selected secure cookies and checks the live session without the cookie cache on every protected call. It verifies the Neon JWT with EdDSA, expiry, age, issuer, audience, subject, email and verification status. If supplied, an Authorization bearer must also match the session. No tokens in JSON responses. The OAuth challenge cookie binds the verifier. Keep query strings and request/response bodies out of proxy logs.

The first authorized request creates a profile, opt-in preferences and 18 categories atomically. Subject is unique and must match the configured issuer. Email collisions, email changes, disabled profiles and mismatched issuers fail closed. No app-side automatic linking. Application-level controls cannot establish the provider's own linking behavior. The session endpoint, refresh, OTP, reset and OAuth completion still need successful real-account verification. The JWT-only rejection rule stays in force even after revocation.

Use PATCH /me to save partial setup, GET /me to resume and POST /onboarding with a profile containing displayName and wallets set to [] to finish identity setup. No wallet, cycle or other financial data is accepted yet. Preserve opening-equity and planning requirements in later phases. Provide an Idempotency-Key for onboarding and category writes. Same inputs replay the resource reference with current state. Reusing a key for different inputs conflicts. Category patch/archive require expectedVersion. The Postman collection adds 16 interactive requests, with Vault variables and a cookie jar. Do not export runtime secrets. Run the anonymous check without cookies. Finance requests remain future work.

## Verification commands

```sh
npm run db:generate
npm run build
npm run lint
npm run typecheck
npm test
TEST_NEON_DB=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run --root apps/api tests/identity.test.ts
TEST_NEON_AUTH=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run --root apps/api tests/neon-live.test.ts
npm audit
```

The DB suite uses synthetic provider responses and locally signed EdDSA tokens. It cleans up its own generated profiles and replay keys. The live Auth suite performs no mail or consent action. Both consume development quotas. Allow a minute between repeated runs if throttled. Never bypass a failed live check with a mock.

## Phase 3 entry

First record real acceptance results and resolve failures. Then review FINANCIAL_RULES, DATABASE_DESIGN, the existing Prisma models and 83 vectors against wallet contracts. Start with a reviewed migration and real PostgreSQL integration tests for user-scoped ledger accounts, balanced signed integer-paise postings and one idempotent wallet opening against opening equity. Test simultaneous retries, payload conflicts, cross-user denial, rollback and reconciliation before expanding to income, expenses, transfers, refunds and audited reversals. Use only the authenticated actor. Extend onboarding for atomic wallet creation when the ledger exists. Do not start frontend.
