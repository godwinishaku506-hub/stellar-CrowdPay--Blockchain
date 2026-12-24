-- #562: indexes for the queries that hit high-growth tables.
-- Each index is named after the query it serves (see docs/db_index_review.md).

-- Per-contributor caps and "my contribution to this campaign":
--   WHERE campaign_id = $1 AND sender_public_key = $2
CREATE INDEX IF NOT EXISTS idx_contributions_campaign_sender
  ON contributions (campaign_id, sender_public_key);

-- Admin user listing counts contributions by wallet; contributor history by date.
CREATE INDEX IF NOT EXISTS idx_contributions_sender_created
  ON contributions (sender_public_key, created_at DESC);

-- Developer delivery log: JOIN webhooks ... ORDER BY d.created_at DESC per webhook.
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_webhook_created
  ON webhook_deliveries (webhook_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaign_webhook_deliveries_webhook_created
  ON campaign_webhook_deliveries (webhook_id, created_at DESC);

-- Retention sweeps (docs/data_retention policy) delete by age and status.
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_status_updated
  ON webhook_deliveries (status, updated_at);
CREATE INDEX IF NOT EXISTS idx_notifications_created
  ON notifications (created_at);
CREATE INDEX IF NOT EXISTS idx_auth_events_created
  ON auth_events (created_at);

-- Foreign keys on audit/event tables used in joins and in the ON DELETE checks
-- added by 20261222130100 (Postgres does not index FK columns itself).
CREATE INDEX IF NOT EXISTS idx_withdrawal_approval_events_actor
  ON withdrawal_approval_events (actor_user_id);
CREATE INDEX IF NOT EXISTS idx_dispute_events_dispute
  ON dispute_events (dispute_id);
CREATE INDEX IF NOT EXISTS idx_dispute_events_actor
  ON dispute_events (actor_id);
CREATE INDEX IF NOT EXISTS idx_stellar_transactions_initiated_by
  ON stellar_transactions (initiated_by_user_id);
