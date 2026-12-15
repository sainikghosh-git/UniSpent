# Frontend design and implementation plan — after backend approval
## Identity and components
Use the approved white and transparent UniSpent wallet logo, not earlier monogram or graduation-cap variants. Navy #0B1B2B, emerald #10B981, action green #047857, mint #A7F3D0, off-white #F6F8FB; white surfaces. Light default, dark optional, semantic tokens for both themes; test contrast (emerald accent is not automatically accessible on white). Plus Jakarta Sans headings, Inter body proposed, tabular numeric amounts, Lucide React, consistent icon sizing and spacing. Tailwind + shadcn/ui in `components/ui`, reusable primitives and domain feature components. Modern consumer fintech, not generic admin UI: restrained radii, hierarchy, useful whitespace, real financial content, no excessive gradients, repeated bento cards, generic AI art, fake statistics, testimonial/partner logos, or distracting 3D. Subtle Motion transitions for dialogs, navigation and feedback, reduced-motion fallback. Public marketing can use smooth purposeful scroll animation and real product screenshots; dashboard prioritizes speed and predictable layouts. No invented product screenshots; use explicitly demo fixtures until real screens exist.

## Architecture and interaction
Next.js App Router strict TypeScript; public static/server content where appropriate, client components for interactive finance forms/charts/OCR; shared Zod schemas, React Hook Form, TanStack Query server state, Zustand only if justified; no client financial authority. Same-origin API proxy if chosen auth supports it, no auth secrets exposed. Query keys scoped to identity; clear on logout/user change. Consistent loading skeletons, empty/actionable states, validation inline, recoverable errors, conflict/refresh, session expired, offline, unauthorized and success feedback. No optimistic ledger balance until authoritative commit (pending indicator acceptable). Forms keyboard accessible, labels, focus trap/restore, modal/sheet accessible, touch targets ≥44 px proposed, clear destructive confirmation/undo only through actual reversal. Never hide error behind generic toast. Amount input INR decimal, prevent scientific notation, date/time explicit. Display INR with Indian grouping (₹1,25,000), avoid floating-point calculations; use formatted decimal strings. Privacy mode masks numbers across all dashboard charts (labels, tooltips, legends, axis, data points), dashboard summary cards, transaction list, notifications, report previews, and analytics pages when enabled. Exports (PDF/CSV) always unmasked and require explicit user action. Financial data never appears in page titles, URLs, analytics events, or notification previews when privacy mode is active.



## Dashboard Visualization Specifications (mandatory)

All visualizations below must render on the main `/app` Dashboard using real backend data, not mocks. Each chart component must support:

- **Responsive layouts:** 320px–1440px, mobile-first, no horizontal overflow
- **Accessibility:** WCAG 2.2 AA — keyboard navigation, screen reader labels, sufficient contrast in both themes, reduced-motion fallback (static view)
- **Privacy mode:** Amounts masked consistently across all dashboard charts (labels, tooltips, legends, data points, axis), dashboard summary cards (safe-to-spend, total balance, reserves, owes/owed), transaction list, notifications, report previews, and analytics pages when enabled. Exports (PDF/CSV) always unmasked and require explicit user action (separate export button, re-authentication prompt for sensitive exports). Privacy mode toggle in settings and quick-access from dashboard header; state persists across sessions. Financial data never appears in page titles, URLs, analytics events, or notification previews when privacy mode is active.
- **Light/dark themes:** Semantic color tokens from `assets/branding/tokens.json` (navy, emerald, action green, mint, off-white)
- **Interactivity:** Date range picker (preset: 7d/30d/90d/custom), hover/tap tooltips with formatted INR, category drill-down navigation to `/app/transactions?category=...`, legend click to isolate series
- **Empty/loading/error states:** Skeleton loaders, actionable empty states ("Add your first expense"), retry buttons
- **Library:** Recharts (primary) with custom tooltip/label components; tabular data alternative for every chart

| # | Visualization | Type | Data Source | Key Interactions |
|---|---|---|---|---|
| 1 | Category-wise expense breakdown | Doughnut | `GET /analytics/category-breakdown` | Tap segment → filter transactions; legend toggle |
| 2 | Daily spending | Vertical bar | `GET /analytics/daily-spending` | Hover → tooltip with date/amount; date range filter |
| 3 | Spending trend | Area/line | `GET /analytics/spending-trend` | Multi-series (expense/income/net); date range; zoom/pan |
| 4 | Income vs expenses | Grouped bar | `GET /analytics/income-vs-expense` | Period selector; stacked/toggle view |
| 5 | Budget utilization | Progress bars (overall + per-category) | `GET /budgets` + `GET /analytics/budget-utilization` | Threshold color coding (green/yellow/red); tap → budget detail |
| 6 | Savings goals progress | Circular/linear progress | `GET /savings` | Tap goal → savings detail; reserve/release actions |
| 7 | Expense calendar heatmap | Calendar grid | `GET /analytics/calendar-heatmap` | Month navigation; tap day → transaction list; intensity legend |
| 8 | Spending forecast | Line + confidence band | `GET /analytics/forecast` | Assumptions toggle; projected zero-date; what-if simulator link |
| 9 | Wallet balance distribution | Horizontal stacked bar / doughnut | `GET /wallets` + `GET /analytics/wallet-distribution` | Tap wallet → wallet detail; include-in-budget toggle |
| 10 | Outstanding shared expenses | Summary cards + mini-bar | `GET /splits/outstanding` | Tap group → split detail; settle/record payment CTA |

**Implementation notes:**
- Fetch all dashboard data in parallel via TanStack Query with `staleTime: 30000`
- Chart components in `apps/web/components/features/dashboard/charts/`
- Shared chart primitives in `apps/web/components/ui/charts/`
- Privacy mode: wrap all numeric displays in `<PrivacyMask>` component
- Dark mode: use CSS variables from `tokens.json`, not hardcoded colors
- Test on 320, 375, 390, 768, 1024, 1440 viewports; verify no layout shift

## Route-by-route checklist
| Route / page | Required content and interactions |
|---|---|
| `/` Home | Navbar logo/Features/How it works/About/Log in/Get started; hero headline and actual demo preview, pain points, real responsive product showcase, Smart Budget/Smart Scan/Split cards, three-step onboarding, privacy, PWA, FAQ, CTA/footer. No pricing, unsupported social proof. |
| `/features` | Detailed feature grid grouped Track/Plan/Share/Smart; examples clearly fictional; links to demo and signup; no disabled feature advertising. |
| `/how-it-works` | Setup allowance/wallet, add expense three ways, understand budget, split/settle; explicit no bank link; accurate PWA support. |
| `/demo` | Isolated fictional workspace with clearly labeled balances/expenses, budget and split preview; reset; no actual user records, external invite or AI calls. |
| `/about` | Student-first mission and honest project story, no invented team. |
| `/contact` | Validated support form, anti-abuse, genuine confirmation; no fake phone/address. |
| `/faq` | Free, receipts, no bank/payment processing, privacy, account removal, PWA/device limitations, AI limits. |
| `/privacy`, `/terms` | Approved real policy, data collected, vendors, storage/AI, deletion, contact, age eligibility; no placeholder policy at launch. |
| `/login`, `/signup` | Consistent brand and real email/Google flows, verified error states, password reveal, keyboard support, links, no fake Google button. |
| `/verify-email`, `/forgot-password`, `/reset-password`, `/auth/callback` | Real provider integration, expiring link, resend countdown, safe redirects, generic errors. |
| `/onboarding` | Five steps: identity/name, lifestyle, allowance cycle, wallets/opening balances, optional budget/savings/reminders; progress/back/skip, resume; no mandatory college/phone unless approved. |
| `/app` Dashboard | Greeting and date range, dominant Safe-to-spend card with formula/details and next allowance, total actual balance, personal spending, reserves, owes/owed separated, trends, category summary, upcoming bills, recent activity and insights. First-run CTA; no fake balances. |
| `/app/transactions` | Search, filters (date/category/wallet/type/method), sort, pagination, list/calendar, detail edit/reversal, favorites; Add transaction opens sheet/modal (manual/Smart Entry/Smart Scan). Export link. |
| `/app/wallets` | Cash/bank/stored-value cards, totals and include-in-budget toggles; create/open balance, transfer, adjustment, archive; history and reconciliation warnings; no UPI wallet double-count. |
| `/app/budgets` | Cycle setup/next allowance, actual vs expected, overall/category caps and progress, safe-to-spend breakdown, spending forecast, what-if calculator, alerts. Explain shortfall/missing data. |
| `/app/analytics` | Daily/week/month/custom selector, accessible charts with tabular alternatives, income vs expenses, category distribution, average and prior comparison, drill-down/calendar, PDF/CSV reports. |
| `/app/savings` | Goals list, target/deadline, progress, reserve/release with wallet selection, archive/complete; show cash vs reserved distinction. |
| `/app/recurring` | Upcoming/subscription list, schedule amount/frequency, confirm paid/skip/pause/resume; planned vs recorded labels, no claim payment processed. |
| `/app/splits` | Groups cards, individual owe/owed, create group/bill, participant picker, equal/exact/percentage preview, confirm/dispute, record partial settlement, detail history and permissions. No actual payment. |
| `/app/friends` | Requests, invitations, accepted/guest contacts if approved, individual balance and group links; no contact discovery scraping. |
| `/app/notifications` | Read/unread, mark read, filters, link to authorized resource, opt-out settings. |
| `/app/settings` | Profile, lifestyle, currency INR, timezone, themes, privacy, categories, notification preferences, data export and deletion, session/recovery; explicit confirmations. |
| `/app/help` | FAQ, feedback form, support and status; sensitive details discouraged. |
| `/invite/[token]` | Expired/invalid and accept/decline, login redirects safe, no private group data before authorization. |
| `/admin` | Separate protected route, aggregate metrics/service health, feedback/moderation/AI quota; no private finance browser. |
| System states | 404, 500, offline, maintenance, session expiry, forbidden, empty, loading and unavailable features; real recovery actions. |

Desktop sidebar groups Overview (Dashboard, Transactions, My wallets), Plan & Analyze (Budgets, Analytics, Savings, Recurring), Social (Split Expenses, Friends), then Settings/Help. Top bar notification bell/profile; persistent Add. Mobile bottom nav Home, Activity, Add, Budgets, More; other routes accessible via More; no clipped horizontal layout, no nested scroll traps. Test 320/375/390/768/1024/1440 widths; align text and buttons, hover/focus/disabled/loading, prevent overflow from long merchant names and large rupee amounts. Page title, breadcrumb only when helpful; consistent button hierarchy. Public landing no fake content. Demo UI seeded separately.

## Smart input UI
Manual defaults editable (date today, last eligible wallet/category only if valid). Amount first, category chips, wallet/payment method, note, optional receipt. Favorites prefill. Smart Entry textarea English/Hindi/Hinglish with examples and review rows. Smart Scan camera/upload/drag drop, per-file OCR status, duplicate flags, low-confidence/error state; review editable amount, merchant/date/status/category/wallet, selected rows, optional store original opt-in; save button disabled during processing; explicit confirmation, no automatic commit. Do not store raw receipt in localStorage or send original to provider by default. Batch error and retry without duplicating. PWA share target routes to same flow on supported device.

## PWA and security
Manifest name/short_name, icons 192/512 and maskable, theme/background, standalone display, scope/start URL, HTTPS service worker. Generate icons from approved wallet asset without distortion; test actual install. Cache static shell/fonts/brand only; network-only for authenticated APIs, reports, receipts, auth and private pages; `Cache-Control: no-store` where needed. Clear caches on logout/version update, no sensitive offline snapshots; offline read of non-private shell and helpful retry, no queued financial mutation in V1. Web Share Target support detection with manual upload fallback, push opt-in and privacy-safe payload, browser limitations documented. Camera permission prompt contextual; fallback file input. OAuth redirect allowlist; prevent XSS/unsafe HTML, CSRF for cookie flows, secure headers/CSP, no private data in URLs or client logs, no raw tokens in persistent browser storage. Frontend authorization is UX only; server is authority.

## UI/UX acceptance
Every route works against real API; no disconnected components, fake data or dead controls. Check pixel alignment, hover/focus states, responsive nav, typography consistency, modal/sheet interactions, contrast in both themes, keyboard/screen reader, no reduced-motion violation, long amounts, mobile keyboard, slow network/loading/empty/error states. Test visual regression across desktop/mobile, real PDF/CSV downloads, camera/upload and PWA install on available devices. Verify onboarding and expense entry with students. Never claim completion based only on screenshots.


---