# Phase 2 identity acceptance and handoff

## Development only

Project `long-dawn-71234352`, branch [development](https://console.neon.tech/app/projects/long-dawn-71234352/branches/br-gentle-truth-bib76wi8), database neondb. Select the branch explicitly. Do not use the default branch. Auth and PostgreSQL use the same development compute. Data API off. No SMTP, Google or migration credential belongs in the running API.

The ignored root .env.local holds the pooled DATABASE_URL and the following public configuration. Keep the file private. Node shell variables override file values. Start in a clean terminal with no inherited provider or database overrides.

- NEON_AUTH_ISSUER and NEON_AUTH_AUDIENCE both use `https://ep-royal-forest-bixbnngq.neonauth.c-5.ap-southeast-1.aws.neon.tech`.
- NEON_AUTH_JWKS_URI uses that origin plus `/neondb/auth/.well-known/jwks.json`. The provider API base is the same origin plus `/neondb/auth`.
- Trusted local origins are http://localhost:3000 and http://localhost:4000. Neon Allow Localhost is enabled for development. Never enable this in production. Revisit the proxy trust boundary before hosting.
- Shared Google credentials are development only. The **observed shared Google redirect URI** is `https://neonauth.c-5.ap-southeast-1.aws.neon.tech/auth/oauth/callback/google`. The development branch callback for a custom client would be `https://ep-royal-forest-bixbnngq.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth/callback/google`. Do not register a new client now. The fixed application return is `http://localhost:4000/api/v1/auth/callback`.

## Secure live acceptance

Owner confirmed Brevo SMTP on port 465 and shared Google configuration. Delivery, password recovery and OAuth consent require a controlled inbox. Use the [local acceptance steps](BACKEND_HANDOFF.md#identity-acceptance). Keep only statuses in the record.

## Protocol and scope

[Authentication operations](../contracts/auth.yaml) complement the [107 application operations](../contracts/openapi.yaml). All writes require JSON and an exact trusted Origin. Use a cookie jar supporting Secure cookies on localhost. No localStorage or bearer-only access. The backend passes passwords to Neon without persistence, relays only selected secure cookies and checks the live session without the cookie cache on every protected call. It verifies the Neon JWT with EdDSA, expiry, age, issuer, audience, subject, email and verification status. If supplied, an Authorization bearer must also match the session. No tokens in JSON responses. The OAuth challenge cookie binds the verifier. Keep query strings and request/response bodies out of proxy logs.

The first authorized request creates a profile, opt-in preferences and 18 categories atomically. Subject is unique and must match the configured issuer. Email collisions, email changes, disabled profiles and mismatched issuers fail closed. No app-side automatic linking. Application-level controls cannot establish the provider's own linking behavior. The session endpoint, refresh, OTP, reset and OAuth completion still need successful real-account verification. The JWT-only rejection rule stays in force even after revocation.

Use PATCH /me to save partial preferences. GET /me resumes setup. POST /onboarding requires a profile with displayName and a wallets array (zero to ten), with an optional cycle. One transaction creates opening equity and the planning period.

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
