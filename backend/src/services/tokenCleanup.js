/**
 * Background cleanup for expired auth tokens and idempotency keys (#566).
 *
 * `refresh_tokens` and `password_reset_tokens` gain a row on every login,
 * refresh and reset request and were never pruned. This job deletes rows that
 * are past use, in bounded batches so no statement holds long locks:
 *
 * - refresh tokens expired or revoked more than REFRESH_TOKEN_RETENTION_DAYS
 *   ago (default 30). The grace period keeps revoked families visible to
 *   reuse detection for a while after expiry;
 * - password reset tokens expired or used more than
 *   PASSWORD_RESET_TOKEN_RETENTION_DAYS ago (default 7);
 * - idempotency keys, through the existing purgeExpiredIdempotencyKeys.
 *
 * Only counts are logged; token rows are never written to logs.
 */
const db = require('../config/database');
const { purgeExpiredIdempotencyKeys } = require('../middleware/idempotency');

const DEFAULT_BATCH_SIZE = 5000;
const MAX_BATCHES_PER_RUN = 20;

function daysFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function batchSize() {
  const value = Number(process.env.TOKEN_CLEANUP_BATCH_SIZE);
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_BATCH_SIZE;
}

/** Repeats a batched DELETE until a batch removes fewer rows than the limit. */
async function deleteInBatches(sql, params, limit) {
  let total = 0;
  for (let i = 0; i < MAX_BATCHES_PER_RUN; i += 1) {
    const { rowCount } = await db.query(sql, [...params, limit]);
    const removed = rowCount ?? 0;
    total += removed;
    if (removed < limit) break;
  }
  return total;
}

function purgeRefreshTokens(limit = batchSize()) {
  return deleteInBatches(
    `DELETE FROM refresh_tokens WHERE id IN (
       SELECT id FROM refresh_tokens
       WHERE COALESCE(revoked_at, expires_at) < NOW() - ($1::int * INTERVAL '1 day')
         AND expires_at < NOW()
       LIMIT $2)`,
    [daysFromEnv('REFRESH_TOKEN_RETENTION_DAYS', 30)],
    limit
  );
}

function purgePasswordResetTokens(limit = batchSize()) {
  return deleteInBatches(
    `DELETE FROM password_reset_tokens WHERE id IN (
       SELECT id FROM password_reset_tokens
       WHERE COALESCE(used_at, expires_at) < NOW() - ($1::int * INTERVAL '1 day')
       LIMIT $2)`,
    [daysFromEnv('PASSWORD_RESET_TOKEN_RETENTION_DAYS', 7)],
    limit
  );
}

/** Runs every purge; one failing table does not stop the others. */
async function runTokenCleanup(logger = console) {
  const tasks = {
    refresh_tokens: purgeRefreshTokens,
    password_reset_tokens: purgePasswordResetTokens,
    idempotency_keys: purgeExpiredIdempotencyKeys,
  };
  const removed = {};
  for (const [table, task] of Object.entries(tasks)) {
    try {
      removed[table] = await task();
    } catch (err) {
      removed[table] = null;
      logger.error('Token cleanup failed', { table, error: err.message });
    }
  }
  return removed;
}

module.exports = {
  runTokenCleanup,
  purgeRefreshTokens,
  purgePasswordResetTokens,
  deleteInBatches,
  DEFAULT_BATCH_SIZE,
  MAX_BATCHES_PER_RUN,
};
