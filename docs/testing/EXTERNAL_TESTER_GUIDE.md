# UniSpent staging acceptance

## Before testing

Use an adult tester, two dedicated tester-controlled inboxes A and B and separate browser profiles. Use invented identities, INR amounts and generated images. Never use bank statements, personal receipts, actual payment references, owner aliases or shared logins. No payment occurs. No production testing.

1. Open [staging signup](https://unispent-staging-git-staging-shoorveer.vercel.app/signup) in a fresh browser profile. You do not need a Vercel account.
2. Use a unique test password for each account. Use a dedicated Google test address for A if testing account linking. Never use a personal Google identity for this test.
3. Use a different browser profile for B. Never send passwords, email addresses, codes, cookies, raw logs, private URLs, screenshots of identifiers or financial exports to maintainers.

## Identity and recovery · F01–02

- Register A. Check the inbox and spam folder for the verification code. Test one wrong code, then verify with the latest code. Check that reuse fails and a separate sign-in is required. Repeat for B. Never forward a code.
- Sign in, complete onboarding once and reload. Confirm the same profile reference and no duplicate wallet. Test interrupted onboarding on B. Sign into A in a second profile, use [Forgot password](https://unispent-staging-git-staging-shoorveer.vercel.app/forgot-password) for A, confirm old password and previous session fail on a fresh request, new password succeeds and B remains independent. Also test sign out everywhere.
- After entering A's test data, sign out. Cancel Google once, then consent only with the approved exact A test address. Compare profile reference and history. Record any explicit linking prompt or rejection. Never merge manually. Stop on unexpected access or duplicate profile. Record consent, callback and linking separately. Verify email sign-in still works.

## Money and persistence · F03–11, F14–16, F18–19

Use today's date and Asia/Kolkata. Start A with a ₹5,000 cash opening balance and an empty second wallet. Avoid overlapping real or demo records. Check each line before proceeding.

| Event | Cash | Second wallet | Total |
|---|---:|---:|---:|
| Opening, excluded from income | ₹5,000 | ₹0 | ₹5,000 |
| Receive allowance once | ₹6,000 | ₹0 | ₹6,000 |
| Food expense ₹125.50 | ₹5,874.50 | ₹0 | ₹5,874.50 |
| Transfer ₹500 | ₹5,374.50 | ₹500 | ₹5,874.50 |
| Refund ₹25.50 against food | ₹5,400 | ₹500 | ₹5,900 |
| Reserve ₹400 for a goal | ₹5,400 | ₹500 | ₹5,900 |

- Verify ₹1,000 income and ₹100 net spending. Reservation leaves ₹5,500 before other commitments. Check safe-to-spend against remaining days and visible deductions. Do not count expected income. Test affordability without posting. Reload, logout, login, and compare all balances, dates, goals and categories.
- Exercise budget threshold and adjustment, favorite reuse, recurring bill, skip and confirm once. Planned bills must not post. Check weekly recap and due reminders only after a worker run. Mark scheduled checks BLOCKED if inactive.
- Check all ten dashboard views with matching period and wallet filters, drill-down, accessible table and privacy masking. Check category doughnut, daily bars, trend, income versus expense, budget, savings, heatmap, forecast, wallet distribution and shared summary. Insufficient history must be explicit. Never treat an empty forecast as proof of a calculation.
- Give B an independent ₹1,000 opening. Connect only A and B. A pays ₹301 split equally. Verify A total ₹5,599, receivable ₹150.50, B payable ₹150.50. Record one settlement from B, confirm both sides. Expect ₹5,749.50 and ₹849.50, no second expense. No real payment. Double-tap save and retry after an interrupted submission. Verify exactly one posting before any further retry.

## Privacy, files and features

- **F12–13** Try “Lunch 85” and a fictional clear and blurry screenshot. Review date, category and paise, correct and cancel before confirming once. Check duplicate warning and no unattended save. External AI is disabled. Test synthetic valid originals below 4,000,000 bytes and rejection above it, with retention off then on. Test Wishlist image change and removal. Confirm private retrieval after login. Use only disposable fixtures.
- **F17, F20–22, F24** Change lifestyle preference, privacy, theme and notifications. Check unread counts in both views, mark one then all, reload and sign back in. Check report filters and CSV/PDF totals against current entries. Test help and settings without sending personal details. Do not delete accounts.
- In B, revisit A's private application routes and a bookmarked owner-only image route on the same Preview. Never copy signed links or credentials. Verify denial or B-only data. Check reports, notifications, browser Back after logout and offline reload. Only intentionally shared entries can overlap. Stop immediately if any private data crosses accounts.
- **F23, F25–26** Test isolated fictional demo reset and no change to A. Ordinary accounts must have no admin data or privileges. Privileged success is for internal automation only.

## Physical devices

On Android Chrome and iOS Safari separately record OS, browser and build. Test portrait, landscape, large text, light/dark, reduced motion, keyboard overlap, focus, scrolling, chart tables, TalkBack or VoiceOver, camera/gallery selection, download and return from Google. Install via Chrome or Safari Add to Home Screen, launch standalone, reauthenticate through protection if prompted, test offline fallback and reconnect. Verify no stale private data, silent queues or duplicate writes. Record browser and installed-mode outcomes separately.

## Reporting and closeout

Record PASS only when observed results match expectations. Record FAIL for mismatches, BLOCKED for unmet prerequisites and NOT RUN for unattempted cases. No release sign-off with unresolved identity, data loss, privacy, money or access failures. Report only sanitized evidence through the agreed private channel.

> Build / timestamp with timezone / OS + browser / case ID / account A or B / steps / expected / actual / reproducibility / severity / redacted evidence / retest result

Sign out everywhere, remove downloaded test files and clear site data. Maintainer revokes test sessions, disables test identities, verifies denial, and follows the approved retention process. Do not delete shared history unilaterally.
