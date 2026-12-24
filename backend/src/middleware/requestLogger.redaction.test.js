/** #556: the request logger never logs secrets, tokens, wallet secrets or reset links. */
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const proxyquire = require('proxyquire').noCallThru();

function build() {
  const logged = [];
  const { requestLogger } = proxyquire('./requestLogger', {
    '../config/logger': {
      info: (msg, meta) => logged.push(meta),
      warn: (msg, meta) => logged.push(meta),
      error: (msg, meta) => logged.push(meta),
    },
  });
  const app = express();
  app.use(requestLogger);
  app.all('*', (req, res) => res.json({ ok: true }));
  return { app, logged };
}

const SEED = 'SCVMQUS5EMTHWBLJTE5XCSCMHB2ZOVKRR4ATVTRPUNRCOGKRENIL3LHR';
const RESET = 'a3f1c2d4e5b60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOiJ1MSJ9.c2lnbmF0dXJl';
const API_KEY = 'cp_live_0123456789abcdef0123456789abcdef0123456789abcdef';

for (const [label, url, secret] of [
  ['reset token query', `/api/auth/reset-password?token=${RESET}`, RESET],
  ['reset token path', `/reset-password/${RESET}`, RESET],
  ['email verification code', '/api/auth/verify-email?code=839201', '839201'],
  ['wallet secret under an innocent name', `/api/wallets/import?s=${SEED}`, SEED],
  ['wallet_secret param', '/api/wallets?wallet_secret=hunter2', 'hunter2'],
  ['jwt in a query', `/api/x?jwt=${JWT}`, JWT],
  ['jwt under another name', `/api/x?t=${JWT}`, JWT],
  ['api key', `/api/x?api_key=${API_KEY}`, API_KEY],
  ['reset link nested in a redirect', `/login?next=${encodeURIComponent(`/reset?token=${RESET}`)}`, RESET],
  ['password', '/api/x?password=correct-horse', 'correct-horse'],
]) {
  test(`does not log the ${label}`, async () => {
    const { app, logged } = build();
    await request(app).get(url);
    assert.equal(logged.length, 1);
    const line = JSON.stringify(logged[0]);
    assert.ok(!line.includes(secret), `${label} leaked: ${line}`);
    assert.match(logged[0].path, /REDACTED/);
  });
}

test('keeps ordinary paths, ids, public addresses and harmless query params', async () => {
  const { app, logged } = build();
  const url = '/api/campaigns/7d1c0e2a-3b4c-4d5e-8f60-718293a4b5c6/wallet/GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5?search=solar&page=2';
  await request(app).get(url);
  assert.equal(logged[0].path, url);
});

test('logs only method, path, status and duration; never headers or bodies', async () => {
  const { app, logged } = build();
  await request(app)
    .post('/api/auth/login')
    .set('Authorization', `Bearer ${JWT}`)
    .set('Cookie', `cp_token=${JWT}`)
    .send({ email: 'a@b.c', password: 'secret-pass' });
  assert.deepEqual(Object.keys(logged[0]).sort(), ['duration_ms', 'method', 'path', 'status']);
  assert.ok(!JSON.stringify(logged[0]).includes(JWT));
  assert.ok(!JSON.stringify(logged[0]).includes('secret-pass'));
});

test('a malformed percent-escape in a param name does not throw', async () => {
  const { app, logged } = build();
  const res = await request(app).get('/api/x?bad%=1&code=999');
  assert.equal(res.status, 200);
  assert.ok(!logged[0].path.includes('999'));
});
