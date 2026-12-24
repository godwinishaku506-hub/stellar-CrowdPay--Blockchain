-- #563: explicit ON DELETE policies for audit and event tables.
--
-- Audit history must outlive the rows it describes, and must not stop a user
-- account from being removed:
--   * event -> parent record: RESTRICT (was CASCADE). Deleting a withdrawal
--     request, dispute or campaign with history now fails instead of silently
--     erasing the audit trail; campaigns are soft-deleted anyway.
--   * event -> acting user: SET NULL (was NO ACTION). The event stays, the
--     actor reference is cleared when the user is deleted.
-- See docs/fk_policy_review.md for the full table.

CREATE OR REPLACE FUNCTION pg_temp.replace_fk(
  p_table TEXT, p_column TEXT, p_ref_table TEXT, p_on_delete TEXT
) RETURNS VOID AS $$
DECLARE
  existing TEXT;
BEGIN
  IF to_regclass(p_table) IS NULL THEN
    RETURN;
  END IF;
  SELECT c.conname INTO existing
  FROM pg_constraint c
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
  WHERE c.contype = 'f'
    AND c.conrelid = p_table::regclass
    AND a.attname = p_column
  LIMIT 1;
  IF existing IS NOT NULL THEN
    EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', p_table, existing);
  END IF;
  EXECUTE format(
    'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I(id) ON DELETE %s',
    p_table, p_table || '_' || p_column || '_fkey', p_column, p_ref_table, p_on_delete
  );
END;
$$ LANGUAGE plpgsql;

SELECT pg_temp.replace_fk('withdrawal_approval_events', 'withdrawal_request_id', 'withdrawal_requests', 'RESTRICT');
SELECT pg_temp.replace_fk('withdrawal_approval_events', 'actor_user_id', 'users', 'SET NULL');
SELECT pg_temp.replace_fk('dispute_events', 'dispute_id', 'disputes', 'RESTRICT');
SELECT pg_temp.replace_fk('dispute_events', 'actor_id', 'users', 'SET NULL');
SELECT pg_temp.replace_fk('campaign_status_events', 'campaign_id', 'campaigns', 'RESTRICT');
SELECT pg_temp.replace_fk('stellar_transactions', 'initiated_by_user_id', 'users', 'SET NULL');
