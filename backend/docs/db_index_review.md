# Index review: high-growth tables (#562)

| Table | Query (source) | Index |
|---|---|---|
| `contributions` | `WHERE campaign_id = $1 AND sender_public_key = $2` (per-user cap and per-user total, `routes/campaigns.js`) | `idx_contributions_campaign_sender` |
| `contributions` | Count or history by wallet (`routes/admin.js` user listing) | `idx_contributions_sender_created` |
| `contributions` | Campaign feed by date | existing `idx_contributions_campaign_created_id` |
| `webhook_deliveries` | Delivery log `JOIN webhooks ... ORDER BY created_at DESC` (`routes/webhooks.js`) | `idx_webhook_deliveries_webhook_created` |
| `webhook_deliveries` | Retry poller | existing `webhook_deliveries_retry_idx` |
| `webhook_deliveries` | Retention by status and age | `idx_webhook_deliveries_status_updated` |
| `campaign_webhook_deliveries` | Delivery log per webhook | `idx_campaign_webhook_deliveries_webhook_created` |
| `notifications` | Inbox `(user_id, created_at DESC)` and unread count | existing indexes |
| `notifications` | Retention by age | `idx_notifications_created` |
| `auth_events` | By email or type and date | existing indexes |
| `auth_events` | Retention by age | `idx_auth_events_created` |
| `api_key_usage_events` | By key or outcome and date | existing indexes |
| `withdrawal_approval_events`, `dispute_events`, `stellar_transactions` | Joins on foreign key columns and the `ON DELETE` checks from #563 | `idx_withdrawal_approval_events_actor`, `idx_dispute_events_dispute`, `idx_dispute_events_actor`, `idx_stellar_transactions_initiated_by` |

On a large production table, create an index with
`CREATE INDEX CONCURRENTLY` by hand before deploying. The migration's
`IF NOT EXISTS` then turns into a no-op. The migration runner wraps each
file in a transaction, and `CONCURRENTLY` cannot run inside one.
