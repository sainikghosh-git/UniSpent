# UniSpent

> Student life. Smarter spending.

**UniSpent** is a completely free, mobile-first financial management website for Indian college students. Track expenses, manage your allowance, split bills and build better money habits — all in one place. No bank connection required.

## Quick Links

- **Product Requirements:** [`PRD.md`](PRD.md)
- **Engineering Instructions:** [`AGENTS.md`](AGENTS.md)
- **Decisions & Blockers:** [`docs/DECISIONS.md`](docs/DECISIONS.md)
- **Implementation Plan:** [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)
- **Progress Tracker:** [`docs/PROGRESS.md`](docs/PROGRESS.md)
- **File Manifest:** [`FILE_MANIFEST.md`](FILE_MANIFEST.md)

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Backend** | Node.js (Active LTS), Express, TypeScript, PostgreSQL, Prisma |
| **Infrastructure** | Neon (PostgreSQL, Auth, Private Storage) + Brevo (Transactional Email) |
| **Frontend** | Next.js App Router, React, Tailwind CSS, shadcn/ui, Motion, Lucide |
| **Testing** | Vitest, Supertest, Playwright, Postman/Newman |
| **CI/CD** | GitHub Actions |
| **AI/OCR** | Provider-independent (Tesseract.js, PDF.js, LLM adapter) |

## Project Structure

```
UniSpent/
├── README.md                 # This file
├── AGENTS.md                 # Persistent engineering instructions
├── PRD.md                    # Product Requirements Document
├── FILE_MANIFEST.md          # Complete file inventory
├── apps/
│   ├── api/                  # Express/TypeScript backend (to be created)
│   └── web/                  # Next.js frontend (to be created)
├── packages/
│   ├── shared/               # Shared types, Zod schemas, utilities
│   └── validation/           # Validation utilities
├── docs/
│   ├── product/              # Product specifications
│   ├── architecture/         # Architecture decisions (ADRs)
│   ├── backend/              # Backend implementation specs
│   ├── frontend/             # Frontend design & implementation
│   ├── database/             # Database design & financial rules
│   ├── security/             # Security, privacy, threat model
│   ├── testing/              # Testing plan & definition of done
│   ├── deployment/           # Deployment runbook & operations
│   ├── reference/            # Sources, package validation
│   ├── IMPLEMENTATION_PLAN.md
│   └── PROGRESS.md
├── contracts/
│   ├── openapi.yaml          # OpenAPI 3.1 contract (to be created)
│   └── postman/              # Postman collection (to be created)
├── config/                   # Environment templates (.env.example)
├── prompts/                  # Development prompts for AI agents
├── tests/
│   └── financial-vectors.json # Test vectors in paise
├── assets/
│   └── branding/
│       ├── logos/
│       │   ├── logo-white.png
│       │   └── logo-transparent.png
│       └── tokens.json       # Design tokens (colors, typography)
└── .github/
    └── workflows/            # CI/CD workflows (to be created)
```

## Brand

- **Name:** UniSpent (exact capitalization)
- **Logo:** Plain wallet icon with two cards, navy/emerald wordmark
- **Colors:** Navy `#0B1B2B`, Emerald `#10B981`, Action Green `#047857`, Mint `#A7F3D0`, Off-white `#F6F8FB`, White `#FFFFFF`
- **Typography:** Plus Jakarta Sans (headings), Inter (body)
- **Icons:** Lucide React

## Development Phases

1. **Phase 0** — Compatibility spike (Neon setup, dependencies)
2. **Phases 1–7** — Backend modules (identity → financial core → planning → social → intelligent input → services)
3. **Phase 8** — Staging integration & backend audit gate
4. **Phase 9** — Frontend implementation
5. **Phase 10** — PWA & release audit
6. **Phase 11** — Private beta

> **Backend-first rule:** No frontend code until Phase 8 backend gate approval.



## Mandatory Dashboard Visualizations

The `/app` Dashboard must display **10 real-time pictorial visualizations** (not only in Analytics):

| # | Visualization | Type | Key Features |
|---|---|---|---|
| 1 | Category-wise expense breakdown | Doughnut | Tap segment → filter transactions |
| 2 | Daily spending | Vertical bar | Date range filter, INR tooltips |
| 3 | Spending trend | Area/line | Multi-series, zoom/pan |
| 4 | Income vs expenses | Grouped bar | Period selector, stacked toggle |
| 5 | Budget utilization | Progress bars | Threshold colors (green/yellow/red) |
| 6 | Savings goals progress | Circular/linear | Tap → goal detail, reserve/release |
| 7 | Expense calendar heatmap | Calendar grid | Month nav, tap day → transactions |
| 8 | Spending forecast | Line + confidence band | Assumptions toggle, what-if link |
| 9 | Wallet balance distribution | Stacked bar/doughnut | Tap → wallet detail |
| 10 | Outstanding shared expenses | Summary cards + mini-bar | Tap → split detail, settle CTA |

**All charts:** real backend data, responsive 320–1440px, WCAG 2.2 AA, privacy mode masking, light/dark themes, interactive date filters/tooltips/drill-downs, tabular fallback, Recharts-based.

## Key Constraints

- ✅ Free for users, INR first (paise precision)
- ✅ Email + Google auth via Neon Auth
- ✅ AI natural-language entry & receipt scanning (Smart Scan)
- ✅ Group bill splitting (single payer V1)
- ✅ Light/dark mode, PWA installable
- ❌ No bank connections, UPI payments, or payment initiation
- ❌ No paid subscriptions, crypto, loans, investment features
- ❌ No native mobile app in V1
- ❌ No Supabase/Firebase — Neon only

## Getting Started (for agents)

```bash
# Read these first
cat AGENTS.md
cat PRD.md
cat docs/DECISIONS.md
cat docs/IMPLEMENTATION_PLAN.md
cat docs/PROGRESS.md

# Then begin Phase 1 foundation
```

## License

Proprietary — repository visibility pending owner approval (see `docs/DECISIONS.md`).
