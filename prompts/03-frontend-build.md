# Frontend prompt — only after backend gate
Read AGENTS, PRD, FRONTEND_PLAN, SECURITY_PRIVACY, API contract and current progress. Preserve official UniSpent wallet logo and palette (assets/branding). Build Next.js App Router + React + strict TypeScript + Tailwind + shadcn/ui + Motion/Lucide, light default/dark optional, polished fintech UI with responsive mobile bottom nav, desktop groups, real API data. All public/auth/onboarding/dashboard/subpages, Smart Scan and Smart Entry review, budgets/analytics/splits/wallets/recurring/savings/friends/settings/support/admin, demo, PWA and system states per scope. No pricing, fake statistics, generic AI visuals, dead buttons or excessive animation. Use API contract, shared validation, exact money formatting and server authority, no direct financial DB writes. Check alignment/hover/focus/mobile layout and all states, accessibility and privacy. Implement PWA offline shell only, no private cache. If Stitch design references are supplied, integrate approved elements without replacing brand or breaking working flows. Run real Playwright journeys and visual checks, update progress, do not claim completion before tests.

**Mandatory Dashboard Visualizations (implement on `/app` Dashboard, not only Analytics):**
1. Category-wise expense doughnut chart
2. Daily spending bar chart
3. Spending trend area/line chart
4. Income vs expenses comparison
5. Budget utilization progress bars (overall + per-category)
6. Savings goal progress indicators
7. Expense calendar heatmap
8. Spending forecast chart with confidence band
9. Wallet balance distribution
10. Outstanding shared expense summaries

**All charts must have:** real backend data (parallel TanStack Query fetches), responsive 320–1440px, WCAG 2.2 AA accessible (keyboard, screen reader, contrast, reduced-motion), privacy mode masking, light/dark theme via semantic tokens, interactive date filters, hover/tap tooltips with INR formatting, category drill-down navigation, empty/loading/error states, tabular fallback. Use Recharts with custom components in `components/features/dashboard/charts/`. Verify on Dashboard route — Analytics route provides deeper views only.