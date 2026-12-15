# Application operation verification

Development only, 16 December 2026. The saved suite and focused resumptions use HTTP against Express, fixture identities and development PostgreSQL. The storage scenario also used Neon object storage. Admin and reauthentication success use controlled fixtures. Statuses record observations rather than every possible error. See [handoff](BACKEND_HANDOFF.md) for version and external gates.

Each method and path maps to the same operation ID in [OpenAPI](../contracts/openapi.yaml) and [Postman](../contracts/postman/collection.json). Walk marks the twelve templates executed with Vitest. Other templates were checked statically. File names refer to apps/api/src/modules, with finance as the default directory. Query and path values are checked where consumed. JSON names refer to request schemas. Invalid JSON, unauthenticated, forbidden, missing, conflicting, oversized, throttled and provider failures use the common error contract. The separate [auth operations](../contracts/auth.yaml) are outside this count.

| Method and path | Router | Access | Input | HTTP observed | Postman |
|---|---|---|---|---|---|
| GET `/health` | health/routes | Public | None | 200 | Walk |
| GET `/ready` | health/routes | Public | None | 200 | Walk |
| GET `/me` | identity/routes | Owner | None | 200, 403 | Walk |
| PATCH `/me` | identity/routes | Owner | ProfilePatch | 200 | Checked |
| POST `/onboarding` | identity/routes | Owner | Onboarding | 200 | Checked |
| DELETE `/account` | support | Recent session | Deletion | 202, 403 | Checked |
| GET `/wallets` | routes | Owner | Path/query | 200 | Checked |
| POST `/wallets` | routes | Owner | WalletInput | 201 | Walk |
| GET `/wallets/{id}` | routes | Owner | Path/query | 200 | Walk |
| PATCH `/wallets/{id}` | routes | Owner | WalletPatch | 200 | Checked |
| POST `/wallets/{id}/archive` | routes | Owner | VersionInput | 200 | Checked |
| GET `/categories` | identity/routes | Owner | Path/query | 200 | Checked |
| POST `/categories` | identity/routes | Owner | CategoryInput | 201 | Checked |
| GET `/categories/{id}` | identity/routes | Owner | Path/query | 200 | Checked |
| PATCH `/categories/{id}` | identity/routes | Owner | CategoryPatch | 200 | Checked |
| POST `/categories/{id}/archive` | identity/routes | Owner | VersionInput | 200 | Checked |
| GET `/transactions` | routes | Owner | Path/query | 200 | Walk |
| POST `/transactions` | routes | Owner | TransactionInput | 201, 404, 409, 422 | Walk |
| GET `/transactions/{id}` | routes | Owner | Path/query | 200 | Walk |
| PATCH `/transactions/{id}` | routes | Owner | TransactionPatch | 200 | Checked |
| DELETE `/transactions/{id}` | routes | Owner | Reversal | 200, 409 | Checked |
| GET `/allowance-cycles` | planning | Owner | Path/query | 200 | Checked |
| POST `/allowance-cycles` | planning | Owner | CycleInput | 201, 409 | Checked |
| GET `/allowance-cycles/{id}` | planning | Owner | Path/query | 200 | Checked |
| PATCH `/allowance-cycles/{id}` | planning | Owner | CyclePatch | 200 | Checked |
| GET `/budgets` | planning | Owner | Path/query | 200 | Checked |
| POST `/budgets` | planning | Owner | BudgetInput | 201 | Checked |
| GET `/budgets/{id}` | planning | Owner | Path/query | 200 | Checked |
| PATCH `/budgets/{id}` | planning | Owner | BudgetPatch | 200 | Checked |
| POST `/budgets/{id}/archive` | planning | Owner | VersionInput | 200 | Checked |
| GET `/savings` | planning | Owner | Path/query | 200 | Checked |
| POST `/savings` | planning | Owner | GoalInput | 201 | Checked |
| GET `/savings/{id}` | planning | Owner | Path/query | 200 | Checked |
| PATCH `/savings/{id}` | planning | Owner | GoalPatch | 200 | Checked |
| POST `/savings/{id}/archive` | planning | Owner | VersionInput | 200, 409 | Checked |
| GET `/recurring` | recurring | Owner | Path/query | 200 | Checked |
| POST `/recurring` | recurring | Owner | RecurringInput | 201 | Checked |
| GET `/recurring/{id}` | recurring | Owner | Path/query | 200 | Checked |
| PATCH `/recurring/{id}` | recurring | Owner | RecurringPatch | 200 | Checked |
| POST `/recurring/{id}/archive` | recurring | Owner | VersionInput | 200 | Checked |
| GET `/groups` | social | Group role | Path/query | 200 | Checked |
| POST `/groups` | social | Group role | GroupInput | 201 | Checked |
| GET `/groups/{id}` | social | Group role | Path/query | 200 | Checked |
| PATCH `/groups/{id}` | social | Group role | GroupPatch | 200 | Checked |
| POST `/groups/{id}/archive` | social | Group role | VersionInput | 200 | Checked |
| POST `/wallets/{id}/adjust` | routes | Owner | Adjustment | 201 | Checked |
| POST `/transfers` | routes | Owner | Transfer | 201, 404 | Checked |
| POST `/transactions/{id}/refunds` | routes | Owner | Refund | 201, 409 | Checked |
| GET `/favorites` | routes | Owner | Path/query | 200 | Checked |
| POST `/favorites` | routes | Owner | FavoriteInput | 201 | Checked |
| DELETE `/favorites/{id}` | routes | Owner | Path/query | 200 | Checked |
| POST `/allowance-cycles/{id}/close` | planning | Owner | VersionInput | 200 | Checked |
| GET `/budgets/safe-to-spend` | analytics | Owner | None | 200 | Checked |
| POST `/budgets/simulate` | analytics | Owner | Simulate | 200 | Walk |
| GET `/budgets/forecast` | analytics | Owner | None | 200 | Checked |
| POST `/savings/{id}/reserve` | planning | Owner | Reserve | 200, 409 | Checked |
| POST `/savings/{id}/release` | planning | Owner | Reserve | 200, 409 | Checked |
| POST `/recurring/{id}/pause` | recurring | Owner | VersionInput | 200 | Checked |
| POST `/recurring/{id}/resume` | recurring | Owner | VersionInput | 200 | Checked |
| GET `/recurring/occurrences` | recurring | Owner | Path/query | 200 | Checked |
| POST `/recurring/occurrences/{id}/confirm` | recurring | Owner | Payment fields | 200, 409 | Checked |
| POST `/recurring/occurrences/{id}/skip` | recurring | Owner | Path/query | 200 | Checked |
| GET `/dashboard/overview` | analytics | Owner | Path/query | 200 | Walk |
| GET `/analytics/overview` | analytics | Owner | Path/query | 200 | Checked |
| GET `/analytics/trends` | analytics | Owner | Path/query | 200 | Checked |
| GET `/analytics/calendar` | analytics | Owner | Path/query | 200 | Walk |
| GET `/analytics/weekly-recap` | analytics | Owner | Path/query | 200 | Checked |
| GET `/friends` | social | Owner | Path/query | 200 | Checked |
| POST `/friends/invite` | social | Owner | Invite | 201 | Checked |
| POST `/friends/guests` | social | Owner | Guest | 201 | Checked |
| DELETE `/friends/{id}` | social | Owner | Path/query | 200 | Checked |
| POST `/invitations/accept` | social | Party | InviteToken | 200, 404 | Checked |
| POST `/invitations/decline` | social | Party | InviteToken | 200 | Checked |
| GET `/groups/{id}/members` | social | Group role | Path/query | 200, 404 | Checked |
| POST `/groups/{id}/members` | social | Group role | MemberInput | 200, 202 | Checked |
| POST `/groups/{id}/invite` | social | Group role | Invite | 201 | Checked |
| DELETE `/groups/{id}/members/{memberId}` | social | Group role | Path/query | 200 | Checked |
| GET `/groups/{id}/expenses` | bills | Group role | Path/query | 200 | Checked |
| POST `/groups/{id}/expenses` | bills | Group role | SplitInput | 201 | Checked |
| POST `/groups/{id}/expenses/preview` | bills | Group role | SplitInput | 200 | Checked |
| GET `/groups/{id}/balances` | bills | Group role | Path/query | 200 | Checked |
| GET `/shared-expenses/{id}` | bills | Group role | Path/query | 200 | Checked |
| POST `/shared-expenses/{id}/confirm` | bills | Group role | SplitConfirm | 200 | Checked |
| POST `/shared-expenses/{id}/dispute` | bills | Group role | DisputeInput | 200 | Checked |
| POST `/shared-expenses/{id}/reverse` | bills | Group role | Reversal | 200 | Checked |
| GET `/settlements` | settlements | Party | Path/query | 200 | Checked |
| POST `/settlements` | settlements | Party | SettlementInput | 201, 404, 409 | Checked |
| POST `/settlements/{id}/confirm` | settlements | Party | SettlementConfirm | 200, 409 | Checked |
| POST `/settlements/{id}/reverse` | settlements | Party | Reversal | 200 | Checked |
| POST `/ai/parse-expense` | drafts | Owner | ParseText | 200 | Checked |
| POST `/receipts/parse` | drafts | Owner | ParseReceipt | 200 | Checked |
| POST `/input-drafts/{id}/confirm` | drafts | Owner | ConfirmDraft | 201, 400, 404, 409, 422 | Checked |
| DELETE `/input-drafts/{id}` | drafts | Owner | Path/query | 200 | Checked |
| POST `/receipts` | storage | Owner | Multipart | 201, 403, 409, 422 | Checked |
| GET `/receipts/{id}` | storage | Owner | Path/query | 200 | Checked |
| DELETE `/receipts/{id}` | storage | Owner | Path/query | 200, 404 | Checked |
| GET `/receipts/{id}/download` | storage | Owner | Path/query | 200, 404 | Checked |
| GET `/notifications` | support | Owner | Path/query | 200 | Walk |
| POST `/notifications/{id}/read` | support | Owner | Path/query | 200, 404 | Checked |
| POST `/notifications/read-all` | support | Owner | Path/query | 200 | Checked |
| POST `/reports/exports` | exports | Owner | ExportInput | 201, 403 | Checked |
| GET `/reports/exports/{id}` | exports | Owner | Path/query | 200 | Checked |
| GET `/reports/exports/{id}/download` | exports | Owner | Path/query | 200, 404 | Checked |
| POST `/feedback` | support | Owner | Feedback | 201 | Checked |
| POST `/contact` | support | Public | Feedback | 200 | Checked |
| GET `/admin/metrics` | support | Admin | None | 200, 403 | Checked |
| GET `/admin/feedback` | support | Admin | Path/query | 200, 403 | Checked |
