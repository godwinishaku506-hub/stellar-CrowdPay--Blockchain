const test = require('node:test');
const assert = require('node:assert/strict');
const proxyquire = require('proxyquire').noCallThru();

function load({ queryImpl, idempotencyImpl }) {
  const calls = [];
  const mod = proxyquire('./tokenCleanup', {
    '../config/database': {
      query: async (sql, params) => {
        calls.push({ sql, params });
        return queryImpl(sql, params, calls.length);
      },
    },
    '../middleware/idempotency': {
      purgeExpiredIdempotencyKeys: idempotencyImpl || (async () => 3),
    },
  });
  return { mod, calls };
}

test('deleteInBatches repeats until a short batch and caps the number of batches', async () => {
  const full = load({ queryImpl: async (_s, params) => ({ rowCount: params[params.length - 1] }) });
  const total = await full.mod.deleteInBatches('DELETE', [], 10);
  assert.equal(total, 10 * full.mod.MAX_BATCHES_PER_RUN);
  assert.equal(full.calls.length, full.mod.MAX_BATCHES_PER_RUN);

  const sizes = [10, 10, 4];
  const short = load({ queryImpl: async (_s, _p, n) => ({ rowCount: sizes[n - 1] }) });
  assert.equal(await short.mod.deleteInBatches('DELETE', [], 10), 24);
  assert.equal(short.calls.length, 3);
});

test('refresh and reset purges use retention days from env and a LIMIT', async () => {
  process.env.REFRESH_TOKEN_RETENTION_DAYS = '45';
  process.env.PASSWORD_RESET_TOKEN_RETENTION_DAYS = '2';
  const { mod, calls } = load({ queryImpl: async () => ({ rowCount: 0 }) });
  await mod.purgeRefreshTokens(100);
  await mod.purgePasswordResetTokens(100);
  assert.match(calls[0].sql, /DELETE FROM refresh_tokens/);
  assert.match(calls[0].sql, /expires_at < NOW\(\)/, 'never deletes an unexpired token');
  assert.deepEqual(calls[0].params, [45, 100]);
  assert.match(calls[1].sql, /DELETE FROM password_reset_tokens/);
  assert.deepEqual(calls[1].params, [2, 100]);
  delete process.env.REFRESH_TOKEN_RETENTION_DAYS;
  delete process.env.PASSWORD_RESET_TOKEN_RETENTION_DAYS;
});

test('invalid retention env falls back to the defaults', async () => {
  process.env.REFRESH_TOKEN_RETENTION_DAYS = 'abc';
  const { mod, calls } = load({ queryImpl: async () => ({ rowCount: 0 }) });
  await mod.purgeRefreshTokens(10);
  await mod.purgePasswordResetTokens(10);
  assert.deepEqual(calls[0].params, [30, 10]);
  assert.deepEqual(calls[1].params, [7, 10]);
  delete process.env.REFRESH_TOKEN_RETENTION_DAYS;
});

test('runTokenCleanup reports per-table counts and survives one failing table', async () => {
  const errors = [];
  const { mod } = load({
    queryImpl: async (sql) => {
      if (sql.includes('password_reset_tokens')) throw new Error('relation missing');
      return { rowCount: 2 };
    },
  });
  const removed = await mod.runTokenCleanup({ error: (...a) => errors.push(a) });
  assert.deepEqual(removed, { refresh_tokens: 2, password_reset_tokens: null, idempotency_keys: 3 });
  assert.equal(errors.length, 1);
  assert.equal(errors[0][1].table, 'password_reset_tokens');
});
