# Account restoration and Notification Centre acceptance

## Findings on 16 December 2026

An aggregate, read-only check on development branch `br-gentle-truth-bib76wi8` found two active profiles for the configured issuer with distinct subjects and distinct normalized emails. Both already had a lifestyle and completed onboarding. Only one had wallets, transactions and journal entries. No source wallet belonged to a different owner than its transaction. The restricted roles could not read the managed identity schema. There is no evidence here of deletion, and these counts cannot identify which login the owner used previously or prove every prior record is present.

A controlled account switch reproduced the difference in visible history. An incomplete setup also used to restart at step one because the browser alone held the current step, allowance cycle and proposed wallets. That explains interrupted setup, but it cannot explain a completed profile resetting. The same verified subject restored the same profile in the test. The historical incident remains unconfirmed pending owner verification. No owner data was reconstructed, reassigned or merged.

The API verifies a live session and signed subject, checks issuer and verified email, and bootstraps each subject only once. An email collision with another subject is denied. The prior bounded provider cookie relay remains in place. Setup and Settings now identify the account with a masked hint and short profile reference. Sign-out clears the private query cache, not the PostgreSQL records. Setup saves completed steps to the incomplete profile. Final submission clears the draft in the same transaction as the cycle, opening journals and completion flag. Skipping a step intentionally discards that proposal. Never recreate missing funds before confirming the account.

## Reproduction and results

Run the production web build first. With port 3088 free, existing protected local development configuration and Chrome, run the following from the repository root, separately from other authentication suites to avoid sharing the loopback login throttle.

```sh
TEST_RESTORE=1 LOG_LEVEL=fatal node --env-file=.env.local --env-file=.env.storage.local node_modules/vitest/vitest.mjs run --root apps/api tests/restore.test.ts
```

The test uses a temporary Chrome profile, two test subjects, signed EdDSA tokens and a synthetic upstream identity provider. It routes the browser to an isolated Express listener. Express responses, cookies, PostgreSQL commits and private object reads and writes are real. Test profiles are disabled after the run. It restarts the Next server and Express listener and reconnects Prisma. It does not restart Neon.

- Setup resumed at wallet and preferences after reloads. ₹5,000 opening less ₹250 expense yielded ₹4,750 in wallet postings. Journals balanced. A ₹500 reservation left ₹4,250 available. The budget, expense, goal contribution and all ten chart containers returned.
- Refresh, homepage link, second tab, browser restart, logout, alternate login, return login and service restart passed. B retained ₹300. A could not read B’s wallet. B could not read A’s transaction or private goal image. Signed-out and revoked access returned 401.
- Account setup and reserve generated real in-app events. Three synthetic historical events exercised date groups. Single read survived reload, bulk read survived account changes. Filters, budget link, preferences, bell, privacy, mobile widths and dark mode passed. Separate simulated network failure checked skeleton, error, retry and empty state only.
- A private photo survived browser and service restarts. Local OCR read a controlled INR 2500 sample. Target stayed at ₹2,000 until explicit confirmation. Image replacement changed the stored reference. Removal returned 404. This is one OCR sample, not a real-world accuracy measurement.

## Data handling

Existing savings operations accept optional priority, HTTPS shopping link, target date and WebP data URL. Omit optional properties to keep them on edit or send null to clear them. Images are resized locally and validated server-side up to 256 KiB decoded. Owner-scoped GET with `?image=true` returns private, non-cacheable WebP bytes. The browser receives no storage credentials or signed URL. Replaced and removed keys are queued for the existing cleanup tick. Unattached staged uploads expire after 24 hours. Run and monitor that worker before release, including disabled-account retention handling. No automatic shopping site requests are made.

Progress uses net reservations. The daily suggestion rounds up in paise through the future target date or over 30 days if no future date exists. The estimate extrapolates from net savings over calendar days since the first contribution. Neither calculation posts money.

## Owner acceptance still required

1. Open [Settings](http://localhost:3000/app/settings) after signing in with the original method. Compare the masked hint and profile reference privately. Confirm the expected wallet, history and onboarding state. If empty, sign out and try the original account before adding anything. If ownership remains unclear, pause and verify both accounts with the provider. Require explicit authorization, an audit record, rollback plan and journal reconciliation before any recovery.
2. Use controlled development inboxes. Confirm registration, Brevo delivery, resend, verification and verified login. Check reload, new tab, same browser restart within the provider lifetime and return from the homepage. Confirm the same reference, balances and read status.
3. Use two independent sessions. Check sign-out, sign-out everywhere, expiry and password reset. Verify old password rejection, new password acceptance and denial of every pre-reset session. The provider must invalidate old sessions. Clearing one cookie cannot prove this.
4. Test Google consent and cancellation on development. For an intentionally linked account confirm the original profile reference, history and setup state. An unrelated Google account must remain isolated. Stop on a conflict. Do not transfer records based on matching email alone.
5. Keep production gated on these checks, production origin and cookie validation, separate private storage configuration, monitored cleanup and mail jobs, retention approval, backup and restore rehearsal and remaining provider acceptance. No deployment or production data access occurred.
