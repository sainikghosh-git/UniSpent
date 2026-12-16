# UniSpent — Private Staging Deployment (Vercel + Render + Neon)

Exact configuration for an isolated staging environment. Nothing here is deployed by
this document — follow the steps in order when you are ready.

```
Browser ──► Vercel (Next.js, apps/web) ──/api/v1/* proxy──► Render (Express, apps/api)
                                                              │ Prisma (pooled)
Browser ──► Vercel UI only (direct API blocked)               ▼
                                                    Neon PostgreSQL (staging branch)
```

Why the proxy: session cookies are host-only `SameSite=Lax` (`__Secure-neon-auth.session_token`).
They only work first-party, so the browser talks to the **Vercel origin** and the Next.js
route handler at `apps/web/app/api/v1/[...path]/route.ts` forwards method, headers, cookies
and streaming bodies to Render, preserving `Set-Cookie`. The proxy also injects the staging
access key server-side, so direct browser/curl calls to the Render URL are rejected (403)
while `/health` stays open for Render health checks.

Placeholders: `<VERCEL_DOMAIN>` = your Vercel staging domain (no scheme in some fields,
scheme shown per-variable), `<RENDER_DOMAIN>` = e.g. `unispent-api-staging.onrender.com`.

---

## 1. Neon — isolated staging database

1. Neon console → UniSpent project → **Branches → New branch**, name it `staging`.
   (Runs on the same project; production/development branches are untouched.)
2. **Roles → New role**: create role `unispent_api` (login enabled). This must exist
   *before* migrations, because migration `20251215000001_api_grants` grants schema/table
   rights to it. Do not put its password in this repo — Neon shows connection strings per role.
3. Copy three connection strings for the staging branch:
   - **Pooled, role `unispent_api`** → Render `DATABASE_URL` (host contains `-pooler`).
   - **Direct (non-pooled), branch owner role** → `MIGRATION_DATABASE_URL` and `WORKER_DATABASE_URL`.
4. Apply migrations **once**, from a terminal on your machine, with the staging direct URL:

   ```bash
   MIGRATION_DATABASE_URL='<staging direct owner URL>' npm run db:deploy --workspace=@unispent/api
   ```

   `prisma migrate deploy` applies the 8 migrations in `apps/api/prisma/migrations/`
   (init → api_grants → identity → finance → social → privacy → notifications → wishlist)
   and creates the `unispent` schema grants for `unispent_api`. Check with:

   ```bash
   MIGRATION_DATABASE_URL='<staging direct owner URL>' npx prisma migrate status --schema apps/api/prisma/schema.prisma
   ```

   Never run `db:push` or `migrate dev` against staging, and never point these commands at
   the development/production branch URLs.
5. **Neon Auth (staging branch settings)**
   - Trusted origins / callback origins: `https://<VERCEL_DOMAIN>` and `https://<RENDER_DOMAIN>`.
   - Google OAuth: create a **separate** Google OAuth client for staging; add the redirect URI
     shown in the Neon Auth console for the staging branch. (Configured in Neon, not in this repo.)
   - Email: configure Brevo SMTP in the Neon Auth settings for the staging branch.
   - Copy the staging branch's issuer/audience/JWKS values into Render (below).

## 2. Render — Express API (`apps/api`)

Create a Web Service from this repo/branch, or apply `render.yaml` at the repo root.
Exact settings:

| Setting | Value |
|---|---|
| Root Directory | *(repo root — leave empty)* |
| Build Command | `npm ci --ignore-scripts && npm run db:generate && npm run build` |
| Start Command | `npm --workspace=@unispent/api run start` |
| Health Check Path | `/health` |
| Node version | `NODE_VERSION=26.15.0` (also pinned by `engines` + `.nvmrc`) |

`start` is now plain `node dist/server.js` — configuration comes only from platform
environment variables (no `.env.local` on Render). Local development still works via
`npm run start:local --workspace=@unispent/api`.

Environment variables (Render dashboard → Environment; values are yours, never committed):

| Variable | Exact value / format |
|---|---|
| `NODE_ENV` | `staging` |
| `PORT` | *(Render injects it — do not set)* |
| `APP_URL` | `https://<VERCEL_DOMAIN>` |
| `API_BASE_URL` | `https://<RENDER_DOMAIN>` |
| `ALLOWED_ORIGINS` | `https://<VERCEL_DOMAIN>` (comma-separated exact origins, no paths) |
| `DATABASE_URL` | staging pooled URL, role `unispent_api` |
| `MIGRATION_DATABASE_URL` | staging direct owner URL |
| `WORKER_DATABASE_URL` | staging direct owner URL |
| `NEON_AUTH_ISSUER` | staging branch auth origin, e.g. `https://<auth-host>` |
| `NEON_AUTH_AUDIENCE` | issuer origin (must equal `NEON_AUTH_ISSUER`) |
| `NEON_AUTH_JWKS_URI` | `<issuer>/.well-known/jwks.json` on a `*.neon.tech` host |
| `NEON_PROJECT_ID` | staging Neon project id |
| `NEON_STORAGE_BUCKET` / `NEON_STORAGE_ENDPOINT` / `NEON_STORAGE_ACCESS_KEY_ID` / `NEON_STORAGE_SECRET_ACCESS_KEY` / `NEON_STORAGE_READ_ID` / `NEON_STORAGE_READ_SECRET` | staging private-storage credentials |
| `RECEIPT_HMAC_KEY` | ≥32 chars, e.g. `openssl rand -hex 32` |
| `STAGING_ACCESS_KEY` | ≥32 chars, **same value in Vercel** (see §3) |
| `RECEIPT_UPLOAD_MAX_BYTES` | `4000000` (see upload-limit note in §4) |
| `BREVO_API_KEY`, `EMAIL_FROM` | staging sender values |
| `AI_ENABLED` | `false` (until an AI provider is approved) |

Notes: `staging` mode rejects non-HTTPS `API_BASE_URL`/`ALLOWED_ORIGINS` at startup — that
failure is intentional. `trust proxy` is enabled automatically in `staging`/`production`.

## 3. Vercel — Next.js frontend (`apps/web`)

Import the repo, then set:

| Setting | Value |
|---|---|
| Root Directory | `apps/web` |
| Framework | Next.js (auto) |
| Install Command | `cd ../.. && npm ci --ignore-scripts` (also in `apps/web/vercel.json`) |
| Build Command | `npm run build` (runs `node workers.cjs && next build`) |
| Node.js Version | 26.x (Settings → General; pinned by `engines`/`.nvmrc` = 26.15.0) |
| Production Branch | `staging` |

Environment variables (Production scope; `NEXT_PUBLIC_*` are build-time — redeploy after changing):

| Variable | Exact value |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `/api/v1` (same-origin proxy — this is what makes cookies work) |
| `NEXT_PUBLIC_APP_URL` | `https://<VERCEL_DOMAIN>` |
| `NEXT_PUBLIC_APP_NAME` | `UniSpent` |
| `API_PROXY_TARGET` | `https://<RENDER_DOMAIN>` (server-only; **no** `/api/v1` suffix) |
| `STAGING_ACCESS_KEY` | **identical** to Render's value (server-only) |

**Staging access restriction:** Settings → Deployment Protection → enable **Vercel
Authentication** for this project (Production + Preview). Only your Vercel team members can
open the site. The API is protected independently by `STAGING_ACCESS_KEY`, including direct
calls to the Render URL. Anyone who can open the Vercel site can use the app through the proxy.

## 4. Security behaviour of the hosted setup

- **Cookies:** browser ↔ Vercel (first-party, host-only, `Secure; HttpOnly; SameSite=Lax`) ↔
  Render↔Neon Auth. The proxy forwards `Cookie` request header and all `Set-Cookie` responses verbatim.
- **OAuth callbacks:** Google redirects land on Neon Auth for the **staging branch** (§1.5),
  then the API relays the session cookie through the proxy; the web app returns to
  `https://<VERCEL_DOMAIN>/auth/callback`. All three domains must be in Neon trusted origins.
- **CSRF/trusted origins:** state-changing requests must carry `Origin: https://<VERCEL_DOMAIN>`,
  which must be in Render's `ALLOWED_ORIGINS`. The proxy forwards the browser `Origin` unchanged.
- **Direct API access:** without `x-staging-key` → `403 FORBIDDEN` on every `/api/v1/*` route
  except `GET /health` and `GET /ready`. Comparison is timing-safe (`crypto.timingSafeEqual`).
- **Upload limit:** Vercel functions/route handlers reject request bodies over ~4.5 MB.
  Staging therefore sets `RECEIPT_UPLOAD_MAX_BYTES=4000000` on Render (receipts and Wishlist
  images). Larger files get `413` — raise it only with a direct-to-storage upload flow (not implemented).
- **Rate limiting:** behind `trust proxy`, per-IP limits apply to the real client IP.
- No secrets in this repo: every value above is pasted into platform dashboards only.

## 5. Verify staging (checklist)

```bash
# 1) API health (public, for Render)
curl https://<RENDER_DOMAIN>/health                      # 200 {"status":"ok"}

# 2) Direct API access must be blocked without the key
curl -i https://<RENDER_DOMAIN>/api/v1/me                # 403 Staging access required

# 3) Through the Vercel proxy (no key needed from the browser)
curl -i https://<VERCEL_DOMAIN>/api/v1/health            # 200
curl -i https://<VERCEL_DOMAIN>/api/v1/me                # 401 (reaches API, no session yet)
```

Then, signed in as a Vercel team member in the browser: email login, Google login (callback
returns to `/auth/callback` with a persistent session after reload), create a wallet/expense
(persists after refresh), upload a receipt and a Wishlist image (<4 MB), check that a second
non-team account cannot open the Vercel site at all.

## 6. Rollback

Vercel: promote the previous deployment. Render: redeploy the previous commit.
Database migrations are forward-only — do not auto-revert schema; fix forward with a new migration.
