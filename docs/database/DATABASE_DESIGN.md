# PostgreSQL data model and constraints
Logical design, not executable migration. Validate against installed Prisma and Neon PostgreSQL versions; generate reviewed migrations after Phase 1. App schema `unispent` proposed; provider identity/storage schemas are not managed by Prisma. UUID IDs, UTC timestamptz, local calendar DATE for effective day and scheduled due day, `bigint` integer paise, JSON API money as decimal strings (no BigInt serialization/JS float loss), currency fixed INR. All user-owned rows include owner_id, created_at, updated_at where mutable, version integer for optimistic updates; immutable ledger rows only created_at. User IDs are app profile UUIDs; unique (issuer, subject) mapping. Soft archives exclude active lists but preserve ledger references. FK policies explicitly RESTRICT financial history, cascade only truly ephemeral data; erasure handled by approved workflow, not indiscriminate cascade.

## Logical tables
| Table | Principal columns (in addition to ID/timestamps as applicable) | Constraints / indexes |
|---|---|---|
| profiles | issuer, subject, display_name, status, onboarding_completed_at | unique(issuer,subject); status ACTIVE/DELETION_PENDING/DISABLED; no passwords |
| preferences | user_id, timezone, lifestyle, theme, privacy_mode, notification prefs, currency | unique user; valid IANA timezone; INR check |
| wallets | user_id, name, kind CASH/BANK/STORED_VALUE, status, account_id, include_in_budget | unique account_id; scoped name; index user/status |
| categories | user_id, kind EXPENSE/INCOME, label, icon_key, color, archived_at | normalized unique active user/kind/label; allow archived historical reference |
| ledger_accounts | owner_id, type ASSET/LIABILITY/EXPENSE/INCOME/EQUITY, purpose WALLET/RECEIVABLE/PAYABLE/CATEGORY/OPENING/etc, reference_id | unique owner/purpose/reference; composite ownership FKs |
| ledger_entries | owner_id, event_type, source_id, effective_date, occurred_at, reversal_of, correlation_id, status | unique reversal_of where set; unique source event/version; owner/date/id index; immutable once posted |
| ledger_postings | entry_id, owner_id, account_id, signed_paise | nonzero; account and entry same owner; debit positive/credit negative; deferred balanced entry check; index account/entry |
| balance_projections | account_id, owner_id, signed_balance_paise, version | unique account; transactional derived cache only, reconcile to postings |
| transactions | owner_id, type, wallet_id, destination_wallet_id?, category_id?, amount_paise, effective_date, description, method, source MANUAL/AI/SCAN/RECURRING/SPLIT, refund_of?, active_entry_id, status, version | amount>0; FK scope; unique active entry; index owner/date/id, wallet/date, category/date; refund cumulative cap with lock |
| transaction_revisions | transaction_id, owner_id, version, prior_entry_id, replacement_entry_id, reason | unique transaction/version; append-only |
| favorites | owner_id, label, kind, wallet_id, category_id, amount_paise, method | scoped FK, positive amount |
| allowance_cycles | owner_id, start_date, end_exclusive, next_allowance_date?, expected_paise?, cadence, carryover, status | end>start; one active; nonoverlap exclusion where required; owner/start index |
| budgets | owner_id, cycle_id, category_id nullable, limit_paise, alert_threshold | unique cycle/category incl null overall; limit>=0; same owner |
| savings_goals | owner_id, label, target_paise, target_date?, status | target>0; owner/status index |
| savings_contributions | owner_id, goal_id, wallet_id, amount_paise, action RESERVE/RELEASE, idempotency reference | positive; enforce net reservation nonnegative and eligible funds under lock; index wallet/goal |
| recurring_rules | owner_id, type, wallet_id, category_id, amount_paise, cadence, anchor_date, timezone, auto_post, status, next_due | next_due index/status; interval validated; future revisions preserve occurrence IDs |
| recurring_occurrences | owner_id, rule_id, due_date, scheduled_paise, status, transaction_id? | unique rule/due_date; linked transaction unique; PLANNED/DUE/POSTED/SKIPPED/CANCELLED |
| friendships | requester_id, addressee_id, status, accepted_at | canonical unordered pair unique; cannot self; indexes each party |
| guest_contacts | owner_id, display_name, optional invite ref, claimed_profile_id? | owner scoped; explicit link/consent, no auto email matching |
| invitations | inviter_id, group_id?, target_identity_hint?, token_hash, expires_at, status | unique hash; one-use; do not log raw token; index expiry |
| groups | created_by, label, status, version | archive only after obligations handled or explicit state |
| group_members | group_id, profile_id? or guest_contact_id?, role, status | exactly one identity; unique per group+participant; guest visibility limited |
| shared_expenses | group_id, created_by, payer_member_id, amount_paise, date, category_hint, description, status, version | payer member of same group; amount positive; confirmed version immutable through revisions |
| expense_splits | expense_id, member_id, share_paise, confirmation_status, participant_ledger_entry_id? | unique expense/member; nonnegative; shares sum exact total; member same group |
| obligations | expense_split_id, debtor_member_id, creditor_member_id, principal_paise, status | unique expense_split; debtor!=creditor; remaining derived from confirmed settlement allocations |
| settlements | group_id, payer_member_id, receiver_member_id, amount_paise, effective_date, status, version, idempotency key | positive; same group; unique confirmed event; no self payment |
| settlement_allocations | settlement_id, obligation_id, amount_paise | unique pair; positive; sum exact settlement; cap outstanding under lock |
| receipts | owner_id, transaction_id?, storage_key?, media_type, size, content_hash?, masked_ref_hash?, status, delete_after? | unique generated storage key; owner scope; optional file; hash indexes scoped to owner; no full UPI identifiers needed |
| input_drafts | owner_id, source, validated_candidates, expires_at, state, confirm_key | TTL cleanup; no raw receipt text retained by default; single confirmed batch |
| notifications | owner_id, type, dedupe_key, minimal payload, read_at | unique owner/dedupe_key; index owner/read/date |
| outbox_events | kind, aggregate_id, minimal payload, status, attempts, next_attempt | unique event key; index pending/next; safe retries |
| ai_usage | owner_id, quota_bucket, request_count, token_estimate | unique owner/bucket; atomic increments and global budget |
| idempotency_keys | owner_id, operation, key, request_hash, result_ref, expires_at | unique owner/operation/key; retention >= retry window; enduring domain unique keys |
| audit_events | actor_id?, event_type, target_id?, request_id, outcome, redacted_metadata | append-only; index time/event; limited retention |
| feedback | owner_id?, type, sanitized message, status | limits, private; moderation access |
| export_jobs | owner_id, status, format, date_range, object_key?, expires_at | private, bounded TTL, owner index |
| deletion_jobs | owner_id, status, policy_version, requested_at, completed_at | durable workflow, idempotent, minimized audit |

## Integrity and migration rules
Use composite keys/FKs to prevent cross-owner associations (transaction.wallet, category, posting.account, savings.wallet); group FKs include group ID. Ledger entry balancing requires deferred constraint trigger or equivalent audited DB mechanism in addition to service validation: >=2 postings and sum signed_paise=0 before commit, no later edit/delete by runtime. Prisma may need raw SQL migrations for CHECK, partial unique, deferred triggers, exclusion constraints, roles; parameterized SQL only. Postings immutable, correction uses compensating entry. Verify projection sum after each write in integration tests and periodically via read-only reconciliation; mismatch raises alert, never silently rewrites. For settlements lock obligations in stable order; bound aggregate allocations at commit. For savings reserve across multiple goals lock eligible wallet/owner and compute all net reservations. Prevent transaction edits that would break refund caps or already settled obligations. Use appropriate indexes for all FK joins and owner/date pagination; inspect EXPLAIN in staging, no speculative indexes everywhere.

Provider database: create restricted runtime/migration/worker roles, grant only required app schema; disable exposure to Neon generated Data API by schema config and explicit grants; test as unauthenticated and normal authenticated clients, not just admin. No provider internals in app migration ownership. Use reviewed SQL migration, test fresh install and upgrade, backup before destructive operations, expand-contract, rollback/forward-fix plan. Synthetic seed only, deterministic test IDs and fake data; no real accounts. Back up PostgreSQL + provider auth/storage metadata + object files + needed encryption config (separately secured). Restore as a coherent snapshot and reconcile.


---