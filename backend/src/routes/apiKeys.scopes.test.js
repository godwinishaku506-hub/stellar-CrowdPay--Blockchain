/**
 * #545: API key scope restrictions through the HTTP routes, using the real
 * auth middleware (database mocked): privileged scopes are admin-only, and a
 * revoked key stops authenticating immediately.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const proxyquire = require('proxyquire').noCallThru();

function hash(raw) {
  return crypto.createHmac('sha256', process.env.API_KEY_PEPPER).update(raw, 'utf8').digest('hex');
}

/** In-memory api_keys table and users, behind the real auth middleware. */
function build({ isAdmin = false } = {}) {
  const keys = [];
  const users = { 'user-1': { role: 'contributor', is_admin: isAdmin, is_super_admin: false, is_banned: false, token_version: 0 } };
  const db = {
    query: async (text, params = []) => {
      if (/FROM users WHERE id/.test(text)) return { rows: users[params[0]] ? [users[params[0]]] : [] };
      if (/INSERT INTO api_keys/.test(text)) {
        const [userId, keyPrefix, keyHash, label, scopes] = params;
        const row = { id: crypto.randomUUID(), user_id: userId, key_prefix: keyPrefix, key_hash: keyHash, label, scopes, revoked_at: null, created_at: new Date().toISOString() };
        keys.push(row);
        return { rows: [{ id: row.id, label, scopes, key_prefix: keyPrefix, created_at: row.created_at }] };
      }
      if (/FROM api_keys WHERE key_hash/.test(text)) {
        const row = keys.find((k) => k.key_hash === params[0] && !k.revoked_at);
        return { rows: row ? [{ id: row.id, user_id: row.user_id, scopes: row.scopes }] : [] };
      }
      if (/UPDATE api_keys SET revoked_at/.test(text)) {
        const row = keys.find((k) => k.id === params[0] && k.user_id === params[1] && !k.revoked_at);
        if (!row) return { rows: [] };
        row.revoked_at = new Date().toISOString();
        return { rows: [{ id: row.id }] };
      }
      if (/FROM api_keys/.test(text)) return { rows: keys.filter((k) => k.user_id === params[0]) };
      return { rows: [] };
    },
  };
  const auth = proxyquire('../middleware/auth', {
    '../config/database': db,
    '@sentry/node': { setUser: () => {} },
  });
  const router = proxyquire('./apiKeys', { '../config/database': db, '../middleware/auth': auth });
  const app = express();
  app.use(express.json());
  app.use('/api/api-keys', router);
  // A plain resource to exercise read/write scopes.
  app.get('/api/campaigns', auth.requireAuth, (req, res) => res.json({ ok: true }));
  app.post('/api/campaigns', auth.requireAuth, (req, res) => res.status(201).json({ ok: true }));
  const session = `Bearer ${jwt.sign({ userId: 'user-1', tv: 0 }, process.env.JWT_SECRET)}`;
  return { app, keys, session };
}

async function createKey(app, session, body) {
  return request(app).post('/api/api-keys').set('Authorization', session).send(body);
}

test('non-admins get 403 for the full and developer scopes, and no key is stored', async () => {
  const { app, keys, session } = build();
  for (const scopes of [['full'], ['developer'], ['read', 'full']]) {
    const res = await createKey(app, session, { label: 'x', scopes });
    assert.equal(res.status, 403, JSON.stringify(scopes));
    assert.match(JSON.stringify(res.body), /require admin privileges/);
  }
  assert.equal(keys.length, 0);
});

test('admins can create keys with privileged scopes', async () => {
  const { app, session } = build({ isAdmin: true });
  const res = await createKey(app, session, { label: 'ops', scopes: ['full', 'developer'] });
  assert.equal(res.status, 201);
  assert.deepEqual(res.body.scopes.sort(), ['developer', 'full']);
  assert.match(res.body.api_key, /^cp_live_[0-9a-f]{48}$/);
});

test('unknown scopes are rejected and omitted scopes get the default set', async () => {
  const { app, session } = build();
  const bad = await createKey(app, session, { scopes: ['root'] });
  assert.ok(bad.status === 400 || bad.status === 422, `got ${bad.status}`);
  const def = await createKey(app, session, { label: 'default' });
  assert.equal(def.status, 201);
  assert.deepEqual(def.body.scopes, ['read', 'write', 'withdrawals']);
});

test('a read-only key can read but not write, and cannot manage keys', async () => {
  const { app, session } = build();
  const { body } = await createKey(app, session, { label: 'ro', scopes: ['read'] });
  const key = `Bearer ${body.api_key}`;
  assert.equal((await request(app).get('/api/campaigns').set('Authorization', key)).status, 200);
  assert.equal((await request(app).post('/api/campaigns').set('Authorization', key)).status, 403);
  // Managing keys needs the developer scope, which non-admins cannot get.
  assert.equal((await request(app).get('/api/api-keys').set('Authorization', key)).status, 403);
  assert.equal((await request(app).post('/api/api-keys').set('Authorization', key).send({ label: 'y' })).status, 403);
});

test('a revoked key is rejected with 401 on the very next request', async () => {
  const { app, session, keys } = build();
  const { body } = await createKey(app, session, { label: 'temp', scopes: ['read'] });
  const key = `Bearer ${body.api_key}`;
  assert.equal((await request(app).get('/api/campaigns').set('Authorization', key)).status, 200);

  const revoked = await request(app).delete(`/api/api-keys/${body.id}`).set('Authorization', session);
  assert.equal(revoked.status, 200);
  assert.deepEqual(revoked.body, { revoked: true, id: body.id });
  assert.ok(keys[0].revoked_at);

  const after = await request(app).get('/api/campaigns').set('Authorization', key);
  assert.equal(after.status, 401);
  // Revoking twice is a 404, not a silent success.
  assert.equal((await request(app).delete(`/api/api-keys/${body.id}`).set('Authorization', session)).status, 404);
});

test('the raw key is never stored, only its peppered hash', async () => {
  const { app, session, keys } = build();
  const { body } = await createKey(app, session, { label: 'h' });
  assert.equal(keys[0].key_hash, hash(body.api_key));
  assert.ok(!JSON.stringify(keys).includes(body.api_key));
});
