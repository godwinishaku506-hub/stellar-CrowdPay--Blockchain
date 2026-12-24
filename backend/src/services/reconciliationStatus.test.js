const assert = require('node:assert/strict');
const { test } = require('node:test');
const { reconciliationMetrics, adminSummary } = require('./reconciliationStatus');

test('reports run counts and backlog', () => {
  const m = reconciliationMetrics({ finishedAt: '2026-01-01T00:00:00Z', checked: 10, updated: 2, failed: 0 }, 5);
  assert.deepEqual(m, { lastRunAt: '2026-01-01T00:00:00Z', checked: 10, updated: 2, failed: 0, backlogSize: 5, healthy: true });
});
test('marks the endpoint as admin protected', () => {
  assert.equal(adminSummary(null, 0).protected, true);
});
