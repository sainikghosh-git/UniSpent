# Web operation map

The 107 application operations below come from [OpenAPI](../../contracts/openapi.yaml). Direct means a UI action or query calls that method and route. Other entries use data already returned by another operation or are service probes. This inventory describes implementation intent. [Backend evidence](../API_COVERAGE.md) and [browser results](WEB_HANDOFF.md) have different scopes. The [identity contract](../../contracts/auth.yaml) is separate. Registration, verification, resend, login, recovery, password reset, logout and Google initiation use POST. Express receives the Google callback and the app fetches the verified profile. GET Google initiation remains available for the local harness.

| Operation | Screen | Use |
|---|---|---|
| GET `/health` | Service probe | Operations only |
| GET `/ready` | Readiness probe | Operations only |
| GET `/me` | Session, onboarding & settings | Direct |
| PATCH `/me` | Session, onboarding & settings | Direct |
| POST `/onboarding` | Onboarding | Direct |
| DELETE `/account` | Settings · request deletion | Direct |
| GET `/wallets` | My wallets | Direct |
| POST `/wallets` | My wallets | Direct |
| GET `/wallets/{id}` | My wallets | Direct |
| PATCH `/wallets/{id}` | My wallets | Direct |
| POST `/wallets/{id}/archive` | My wallets | Direct |
| GET `/categories` | Settings · categories | Direct |
| POST `/categories` | Settings · categories | Direct |
| GET `/categories/{id}` | Settings · categories | Collection supplies detail |
| PATCH `/categories/{id}` | Settings · categories | Direct |
| POST `/categories/{id}/archive` | Settings · categories | Direct |
| GET `/transactions` | Activity & entry | Direct |
| POST `/transactions` | Activity & entry | Direct |
| GET `/transactions/{id}` | Activity & entry | Direct |
| PATCH `/transactions/{id}` | Activity & entry | Direct |
| DELETE `/transactions/{id}` | Activity & entry | Direct |
| GET `/allowance-cycles` | Smart budgets & setup | Direct |
| POST `/allowance-cycles` | Smart budgets & setup | Direct |
| GET `/allowance-cycles/{id}` | Smart budgets & setup | Collection supplies detail |
| PATCH `/allowance-cycles/{id}` | Smart budgets & setup | Direct |
| GET `/budgets` | Smart budgets | Direct |
| POST `/budgets` | Smart budgets | Direct |
| GET `/budgets/{id}` | Smart budgets | Collection supplies detail |
| PATCH `/budgets/{id}` | Smart budgets | Direct |
| POST `/budgets/{id}/archive` | Smart budgets | Direct |
| GET `/savings` | Savings goals | Direct |
| POST `/savings` | Savings goals | Direct |
| GET `/savings/{id}` | Savings goals | Collection supplies detail |
| PATCH `/savings/{id}` | Savings goals | Direct |
| POST `/savings/{id}/archive` | Savings goals | Direct |
| GET `/recurring` | Recurring | Direct |
| POST `/recurring` | Recurring | Direct |
| GET `/recurring/{id}` | Recurring | Collection supplies detail |
| PATCH `/recurring/{id}` | Recurring | Direct |
| POST `/recurring/{id}/archive` | Recurring | Direct |
| GET `/groups` | Split expenses | Direct |
| POST `/groups` | Split expenses | Direct |
| GET `/groups/{id}` | Split expenses | Direct |
| PATCH `/groups/{id}` | Split expenses | Direct |
| POST `/groups/{id}/archive` | Split expenses | Direct |
| POST `/wallets/{id}/adjust` | My wallets | Direct |
| POST `/transfers` | My wallets | Direct |
| POST `/transactions/{id}/refunds` | Activity & entry | Direct |
| GET `/favorites` | Favourites | Direct |
| POST `/favorites` | Favourites | Direct |
| DELETE `/favorites/{id}` | Favourites | Direct |
| POST `/allowance-cycles/{id}/close` | Smart budgets & setup | Direct |
| GET `/budgets/safe-to-spend` | Smart budgets | Included in dashboard overview |
| POST `/budgets/simulate` | Smart budgets | Direct |
| GET `/budgets/forecast` | Smart budgets | Included in dashboard overview |
| POST `/savings/{id}/reserve` | Savings goals | Direct |
| POST `/savings/{id}/release` | Savings goals | Direct |
| POST `/recurring/{id}/pause` | Recurring | Direct |
| POST `/recurring/{id}/resume` | Recurring | Direct |
| GET `/recurring/occurrences` | Recurring | Direct |
| POST `/recurring/occurrences/{id}/confirm` | Recurring | Direct |
| POST `/recurring/occurrences/{id}/skip` | Recurring | Direct |
| GET `/dashboard/overview` | Dashboard | Direct |
| GET `/analytics/overview` | Analytics & report preview | Direct |
| GET `/analytics/trends` | Analytics & report preview | Direct |
| GET `/analytics/calendar` | Analytics & report preview | Daily series in overview |
| GET `/analytics/weekly-recap` | Analytics & report preview | Direct |
| GET `/friends` | Friends | Direct |
| POST `/friends/invite` | Friends | Direct |
| POST `/friends/guests` | Friends | Direct |
| DELETE `/friends/{id}` | Friends | Direct |
| POST `/invitations/accept` | Friends & invite | Direct |
| POST `/invitations/decline` | Friends & invite | Direct |
| GET `/groups/{id}/members` | Split expenses | Direct |
| POST `/groups/{id}/members` | Split expenses | Direct |
| POST `/groups/{id}/invite` | Split expenses | Direct |
| DELETE `/groups/{id}/members/{memberId}` | Split expenses | Direct |
| GET `/groups/{id}/expenses` | Split expenses | Direct |
| POST `/groups/{id}/expenses` | Split expenses | Direct |
| POST `/groups/{id}/expenses/preview` | Split expenses | Direct |
| GET `/groups/{id}/balances` | Split expenses | Direct |
| GET `/shared-expenses/{id}` | Split expenses · bill review | Group expense list includes shares |
| POST `/shared-expenses/{id}/confirm` | Split expenses · bill review | Direct |
| POST `/shared-expenses/{id}/dispute` | Split expenses · bill review | Direct |
| POST `/shared-expenses/{id}/reverse` | Split expenses · bill review | Direct |
| GET `/settlements` | Split expenses · repayments | Direct |
| POST `/settlements` | Split expenses · repayments | Direct |
| POST `/settlements/{id}/confirm` | Split expenses · repayments | Direct |
| POST `/settlements/{id}/reverse` | Split expenses · repayments | Direct |
| POST `/ai/parse-expense` | Smart Entry | Direct |
| POST `/receipts/parse` | Smart Scan & transaction details | Direct |
| POST `/input-drafts/{id}/confirm` | Review & confirm | Direct |
| DELETE `/input-drafts/{id}` | Review & confirm | Direct |
| POST `/receipts` | Smart Scan & transaction details | Direct |
| GET `/receipts/{id}` | Smart Scan & transaction details | Upload returns metadata |
| DELETE `/receipts/{id}` | Smart Scan & transaction details | Direct |
| GET `/receipts/{id}/download` | Smart Scan & transaction details | Direct |
| GET `/notifications` | Notifications | Direct |
| POST `/notifications/{id}/read` | Notifications | Direct |
| POST `/notifications/read-all` | Notifications | Direct |
| POST `/reports/exports` | Reports & personal export | Direct |
| GET `/reports/exports/{id}` | Reports & personal export | Creation returns the export status |
| GET `/reports/exports/{id}/download` | Reports & personal export | Direct |
| POST `/feedback` | Help | Direct |
| POST `/contact` | Contact | Direct |
| GET `/admin/metrics` | Admin | Direct |
| GET `/admin/feedback` | Admin | Direct |
