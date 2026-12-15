# UniSpent — File Manifest

Generated: 15 December 2026  
Source: Consolidated from `UniSpent_Master_PRD.md` and accompanying assets.

## Root Files

| Path | Description | Size | Status |
|------|-------------|------|--------|
| `README.md` | Project overview, quick links, structure | — | ✅ Created |
| `AGENTS.md` | Persistent engineering instructions | 3.6 KB | ✅ Extracted |
| `PRD.md` | Product Requirements Document (F01–F26) + **mandatory dashboard visualizations** | 17.8 KB | ✅ Updated |
| `FILE_MANIFEST.md` | This file | — | ✅ Created |

## Documentation (`docs/`)

### Product & Planning
| Path | Description | Size | Status |
|------|-------------|------|--------|
| `docs/DECISIONS.md` | Decisions log (C/P/B statuses) | 3.6 KB | ✅ Extracted |
| `docs/IMPLEMENTATION_PLAN.md` | 12-phase backend-first plan | 4.4 KB | ✅ Extracted |
| `docs/PROGRESS.md` | Implementation progress tracker | — | ✅ Created |

### Architecture
| Path | Description | Size | Status |
|------|-------------|------|--------|
| `docs/architecture/ENGINEERING_BLUEPRINT.md` | Adapted full-stack blueprint | 5.6 KB | ✅ Extracted |

### Backend
| Path | Description | Size | Status |
|------|-------------|------|--------|
| `docs/backend/BACKEND_PLAN.md` | Backend implementation specification | 8.3 KB | ✅ Extracted |
| `docs/backend/AI_SMART_SCAN.md` | AI, receipt scanning & smart import | 5.6 KB | ✅ Extracted |

### Frontend
| Path | Description | Size | Status |
|------|-------------|------|--------|
| `docs/frontend/FRONTEND_PLAN.md` | Frontend design & implementation + **dashboard visualization specs** | 12.1 KB | ✅ Updated |

### Database & Financial
| Path | Description | Size | Status |
|------|-------------|------|--------|
| `docs/database/DATABASE_DESIGN.md` | PostgreSQL logical model & constraints | 9.1 KB | ✅ Extracted |
| `docs/database/FINANCIAL_RULES.md` | Financial domain rules & algorithms | 8.5 KB | ✅ Extracted |

### Security & Testing
| Path | Description | Size | Status |
|------|-------------|------|--------|
| `docs/security/SECURITY_PRIVACY.md` | Security, privacy & threat model | 6.2 KB | ✅ Extracted |
| `docs/testing/TESTING_PLAN.md` | Testing plan & definition of done (T01–T24) + **dashboard visualization tests** | 6.2 KB | ✅ Updated |

### Deployment & Operations
| Path | Description | Size | Status |
|------|-------------|------|--------|
| `docs/deployment/DEPLOYMENT_RUNBOOK.md` | Neon deployment & operations | 5.8 KB | ✅ Updated |

### Reference
| Path | Description | Size | Status |
|------|-------------|------|--------|
| `docs/reference/SOURCES.md` | Source & provenance register | 2.5 KB | ✅ Extracted |
| `docs/reference/PACKAGE_VALIDATION.md` | Planning kit validation notes | 1.4 KB | ✅ Extracted |

## Prompts (`prompts/`)

| Path | Description | Size | Status |
|------|-------------|------|--------|
| `prompts/01-backend-build.md` | Backend-first build prompt | 1.5 KB | ✅ Extracted |
| `prompts/02-backend-audit.md` | Backend-only audit prompt | 1.1 KB | ✅ Extracted |
| `prompts/03-frontend-build.md` | Frontend build prompt (post-gate) + **dashboard visualization requirements** | 2.1 KB | ✅ Updated |
| `prompts/04-production-audit.md` | Production-readiness audit prompt | 0.9 KB | ✅ Extracted |
| `prompts/05-resume.md` | Resume from milestone prompt | 0.5 KB | ✅ Extracted |

## Contracts (`contracts/`)

| Path | Description | Status |
|------|-------------|--------|
| `contracts/openapi.yaml` | OpenAPI 3.1 contract (84 paths, 107 ops, 76 schemas) | ✅ Restored from recovery ZIP |
| `contracts/postman/collection.json` | Postman starter collection (7 smoke requests with tests) | ✅ Restored from recovery ZIP |
| `contracts/postman/environment.json` | Postman environment (baseUrl, accessToken placeholders) | ✅ Restored from recovery ZIP |

## Config (`config/`)

| Path | Description | Status |
|------|-------------|--------|
| `config/api.env.example` | API environment template (Neon, DB, AI, SMTP, Google OAuth) | ✅ Updated for Neon |
| `config/web.env.example` | Web environment template (NEXT_PUBLIC_* only) | ✅ Updated for Neon |
| `config/gitignore.example` | Proposed .gitignore for monorepo | ✅ Restored from recovery ZIP |

## Tests (`tests/`)

| Path | Description | Status |
|------|-------------|--------|
| `tests/financial-vectors.json` | Financial test vectors in paise (ledger, splits, budget, forecast, recurring, savings, concurrency, invalid cases) | ✅ Extended from recovery ZIP + local additions |

## Assets (`assets/branding/`)

| Path | Description | Size | Status |
|------|-------------|------|--------|
| `assets/branding/logos/logo-white.png` | Primary logo (white background) | 338 KB | ✅ Moved |
| `assets/branding/logos/logo-transparent.png` | Transparent background variant | 465 KB | ✅ Moved |
| `assets/branding/tokens.json` | Design tokens (colors, typography, icons) | — | ✅ Created |

### Logo Details
- **Dimensions:** 2172 × 724 px
- **Format:** PNG, 8-bit/color
- **Transparent:** Has actual alpha channel (minor edge artifacts at high zoom per validation)
- **White:** RGB (no alpha), primary asset for production use

## Apps & Packages (to be created)

| Path | Description | Status |
|------|-------------|--------|
| `apps/api/` | Express/TypeScript backend | ⬜ Phase 1+ |
| `apps/web/` | Next.js frontend | ⬜ Phase 9 |
| `packages/shared/` | Shared types, Zod schemas | ⬜ Phase 1 |
| `packages/validation/` | Validation utilities | ⬜ Phase 1 |

## CI/CD (`.github/workflows/`)

| Path | Description | Status |
|------|-------------|--------|
| `.github/workflows/ci.yml` | Lint, typecheck, test, build, audit | ⬜ Phase 1 |
| `.github/workflows/cd.yml` | Staging/production deployment | ⬜ Phase 8+ |

## Original Archive (preserved outside workspace)

| Path | Description |
|------|-------------|
| `/Users/sainikghosh/At UniSpent/UniSpent_Master_PRD.md` | Consolidated master document (104 KB) — **preserved as reference** |

## Hashes (for duplicate detection)

```bash
# Run to verify file integrity
sha256sum   PRD.md   AGENTS.md   docs/DECISIONS.md   docs/IMPLEMENTATION_PLAN.md   docs/backend/BACKEND_PLAN.md   docs/database/DATABASE_DESIGN.md   docs/database/FINANCIAL_RULES.md   docs/backend/AI_SMART_SCAN.md   docs/frontend/FRONTEND_PLAN.md   docs/security/SECURITY_PRIVACY.md   docs/testing/TESTING_PLAN.md   docs/deployment/DEPLOYMENT_RUNBOOK.md   docs/architecture/ENGINEERING_BLUEPRINT.md   docs/reference/SOURCES.md   docs/reference/PACKAGE_VALIDATION.md   prompts/01-backend-build.md   prompts/02-backend-audit.md   prompts/03-frontend-build.md   prompts/04-production-audit.md   prompts/05-resume.md   assets/branding/logos/logo-white.png   assets/branding/logos/logo-transparent.png   assets/branding/tokens.json
```

## Summary

- **Total extracted documents:** 20 (from Master PRD)
- **Logo assets:** 2 (moved to `assets/branding/logos/`)
- **Design tokens:** 1 (created `tokens.json`)
- **Recovered from UniSpent_Contract_Recovery.zip:** OpenAPI contract (84 paths, 107 ops, 76 schemas), Postman starter collection + environment, API/web env templates, gitignore template, original financial vectors
- **Placeholder files to create:** CI/CD workflows (Phase 1), apps/packages (Phase 1/9)
- **Original master PRD:** Preserved at root for reference
- **Dashboard visualizations:** Explicitly required in PRD.md, FRONTEND_PLAN.md, TESTING_PLAN.md, 03-frontend-build.md (10 mandatory charts)
- **Corrections applied:** PRD.md F07/F18 markdown typos fixed; DECISIONS.md guest consent/settlement clarified; bulk CSV import scope documented; privacy-mode strengthened in SECURITY_PRIVACY.md and FRONTEND_PLAN.md; TESTING_PLAN.md T23/T24 typos fixed; financial-vectors.json extended
