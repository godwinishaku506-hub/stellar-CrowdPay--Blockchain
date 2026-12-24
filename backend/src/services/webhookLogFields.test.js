const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { deliveryContext } = require('./webhookLogFields');

test('builds structured context with identifiers', () => {
  assert.deepEqual(deliveryContext('d1', { attempt: 2 }), { component: 'webhook-dispatcher', deliveryId: 'd1', attempt: 2 });
});
test('dispatcher no longer uses console.error', () => {
  const src = readFileSync(require('node:path').join(__dirname, 'webhookDispatcher.js'), 'utf8');
  assert.ok(!src.includes('console.error'));
});
