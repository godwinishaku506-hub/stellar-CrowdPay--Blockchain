const assert = require('node:assert/strict');
const { test } = require('node:test');
const { limitFor, DEFAULT_LIMIT } = require('./bodyLimits');

test('tunes known write endpoints and keeps a safe default', () => {
  assert.equal(limitFor('POST', '/api/webhooks'), '1mb');
  assert.equal(limitFor('POST', '/api/uploads'), '10mb');
  assert.equal(limitFor('POST', '/api/unknown'), DEFAULT_LIMIT);
});
