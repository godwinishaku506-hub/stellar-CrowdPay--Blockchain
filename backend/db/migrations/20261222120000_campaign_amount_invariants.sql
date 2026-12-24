-- #564: amount invariants enforced by the database, not only the API.
--
-- Added NOT VALID so the migration never fails on historical rows: every new
-- INSERT/UPDATE is checked immediately. After confirming there are no
-- violators (see docs/data_model.md, "Amount invariants"), run
--   ALTER TABLE campaigns VALIDATE CONSTRAINT <name>;
-- for each constraint below.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_target_amount_positive_chk') THEN
    ALTER TABLE campaigns ADD CONSTRAINT campaigns_target_amount_positive_chk
      CHECK (target_amount > 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_raised_amount_nonnegative_chk') THEN
    ALTER TABLE campaigns ADD CONSTRAINT campaigns_raised_amount_nonnegative_chk
      CHECK (raised_amount >= 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_contribution_limits_positive_chk') THEN
    ALTER TABLE campaigns ADD CONSTRAINT campaigns_contribution_limits_positive_chk
      CHECK (
        (min_contribution IS NULL OR min_contribution > 0)
        AND (max_contribution IS NULL OR max_contribution > 0)
        AND (max_per_user IS NULL OR max_per_user > 0)
      ) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_min_le_max_contribution_chk') THEN
    ALTER TABLE campaigns ADD CONSTRAINT campaigns_min_le_max_contribution_chk
      CHECK (min_contribution IS NULL OR max_contribution IS NULL OR min_contribution <= max_contribution) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_min_contribution_le_per_user_chk') THEN
    ALTER TABLE campaigns ADD CONSTRAINT campaigns_min_contribution_le_per_user_chk
      CHECK (min_contribution IS NULL OR max_per_user IS NULL OR min_contribution <= max_per_user) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contributions_amount_positive_chk') THEN
    ALTER TABLE contributions ADD CONSTRAINT contributions_amount_positive_chk
      CHECK (amount > 0) NOT VALID;
  END IF;
END $$;
