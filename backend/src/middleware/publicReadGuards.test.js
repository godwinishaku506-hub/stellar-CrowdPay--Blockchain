const assert = require('node:assert/strict');
const { test } = require('node:test');
const { cacheHeaders, rateLimitKey, PUBLIC_READ_ROUTES } = require('./publicReadGuards');

test('sets cache headers on public read endpoints', () => {
  assert.match(cacheHeaders('/api/campaigns')['Cache-Control'], /public, max-age/);
  assert.match(cacheHeaders('/api/seo')['Cache-Control'], /public/);
});
test('isolates rate-limit buckets by ip and route', () => {
  assert.notEqual(rateLimitKey('1.2.3.4', '/api/campaigns'), rateLimitKey('1.2.3.5', '/api/campaigns'));
  assert.ok(PUBLIC_READ_ROUTES.includes('/api/campaigns'));
});
