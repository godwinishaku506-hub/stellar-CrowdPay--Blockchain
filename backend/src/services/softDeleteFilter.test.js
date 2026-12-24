const assert = require('node:assert/strict');
const { test } = require('node:test');
const { withSoftDelete, buildQuery, QUERY_SURFACES } = require('./softDeleteFilter');

test('adds the deleted_at guard with and without an existing WHERE', () => {
  assert.equal(withSoftDelete(), 'WHERE c.deleted_at IS NULL');
  assert.equal(withSoftDelete('c.active = true'), 'c.active = true AND c.deleted_at IS NULL');
  assert.match(buildQuery('SELECT * FROM campaigns c', 'c'), /deleted_at IS NULL/);
});
test('names all campaign-related query surfaces', () => {
  for (const s of ['contributions', 'webhooks', 'stats', 'seo', 'dashboard', 'public']) {
    assert.ok(QUERY_SURFACES.includes(s));
  }
});
