# Foreign key and nullability review: audit and event tables (#563)

The review covered every table that records history: events, audits,
actions, approvals and usage. The migration
`20261222130100_audit_fk_on_delete_policies.sql` applies the changes below.
Indexes on the foreign key columns come first, in
`20261222130000_high_growth_table_indexes.sql` (#562), so the delete checks
stay cheap.

## Rules

- **Event to parent record:** `RESTRICT`. Audit rows must not disappear
  because their subject was deleted. Campaigns are soft-deleted
  (`deleted_at`), so ordinary operation never hard-deletes a parent.
- **Event to acting user:** `SET NULL` on a nullable column. The event
  survives account deletion, and the actor reference is cleared.
- **Telemetry** (usage counters): `CASCADE` is acceptable, because the rows
  have no audit value once their key or user is gone.

## Findings

| Table.column | Nullability | Before | After | Reason |
|---|---|---|---|---|
| `withdrawal_approval_events.withdrawal_request_id` | NOT NULL | CASCADE | **RESTRICT** | Deleting a request erased its approval trail. |
| `withdrawal_approval_events.actor_user_id` | NULL | NO ACTION | **SET NULL** | Blocked user deletion. |
| `dispute_events.dispute_id` | NOT NULL | CASCADE | **RESTRICT** | Dispute history was erasable. |
| `dispute_events.actor_id` | NULL | NO ACTION | **SET NULL** | Blocked user deletion. |
| `campaign_status_events.campaign_id` | NOT NULL | CASCADE | **RESTRICT** | Status history was lost on a hard delete. |
| `stellar_transactions.initiated_by_user_id` | NULL | NO ACTION | **SET NULL** | Blocked user deletion. The on-chain record stays. |
| `stellar_transactions.campaign_id`, `.contribution_id`, `.withdrawal_request_id` | mixed | NO ACTION | unchanged | Financial records. NO ACTION already prevents deleting the parent. |
| `admin_actions.admin_user_id` | NOT NULL | NO ACTION | unchanged | An admin with recorded actions cannot be hard-deleted. Deactivate the admin instead. Making the column nullable would weaken accountability. |
| `auth_events.user_id` | NULL | SET NULL | unchanged | Already correct. |
| `api_key_usage_events.api_key_id`, `.user_id` | NULL | CASCADE | unchanged | Telemetry, covered by the retention policy. |

## Operational notes

- The migration finds each existing constraint by table and column, so it
  works whatever name the constraint was created with. It then recreates the
  constraint as `<table>_<column>_fkey`.
- Re-adding a foreign key validates existing rows. The columns are indexed
  first, so the validation is a single indexed pass per table.
- Code that hard-deletes withdrawal requests, disputes or campaigns with
  history now gets error `23503` (`foreign_key_violation`). No route does
  this today: they soft-delete or change status.
