/**
 * #550: a password reset bumps the user's token version, and every session
 * issued before it stops working: old refresh tokens, old access tokens and
 * the reset token itself. Runs the real auth router and auth middleware over
 * an in-memory users / refresh_tokens / password_reset_tokens store.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const proxyquire = require('proxyquire').noCallThru();

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

function buildStore() {
  const userId = crypto.randomUUID();
  const users = new Map([[userId, {
    id: userId, email: 'ada@example.com', name: 'Ada', role: 'contributor', password_hash: 'old',
    token_version: 0, is_admin: false, is_super_admin: false, is_banned: false,
  }]]);
  const refresh = [];
  const resets = [];
  const db = {
    query: async (text, params = []) => {
      const sql = text.replace(/\s+/g, ' ');
      if (/INSERT INTO refresh_tokens .* SELECT/.test(sql)) {
        const [uid, hash, expires, family] = params;
        refresh.push({ id: crypto.randomUUID(), user_id: uid, token_hash: hash, expires_at: expires, family_id: family, token_version: users.get(uid).token_version, revoked_at: null });
        return { rows: [] };
      }
      if (/FROM refresh_tokens rt JOIN users u/.test(sql)) {
        const rt = refresh.find((r) => r.token_hash === params[0]);
        if (!rt) return { rows: [] };
        const u = users.get(rt.user_id);
        return { rows: [{ ...u, token_id: rt.id, user_id: rt.user_id, family_id: rt.family_id, revoked_at: rt.revoked_at, expires_at: rt.expires_at, rt_token_version: rt.token_version }] };
      }
      if (/UPDATE refresh_tokens SET revoked_at = NOW\(\) WHERE user_id = \$1/.test(sql)) {
        refresh.filter((r) => r.user_id === params[0] && !r.revoked_at).forEach((r) => { r.revoked_at = new Date(); });
        return { rows: [] };
      }
      if (/UPDATE refresh_tokens SET revoked_at = NOW\(\) WHERE (id|token_hash) = \$1/.test(sql)) {
        const key = /WHERE id/.test(sql) ? 'id' : 'token_hash';
        refresh.filter((r) => r[key] === params[0]).forEach((r) => { r.revoked_at = new Date(); });
        return { rows: [] };
      }
      if (/UPDATE refresh_tokens SET revoked_at = NOW\(\) WHERE family_id/.test(sql)) {
        refresh.filter((r) => r.family_id === params[0] && !r.revoked_at).forEach((r) => { r.revoked_at = new Date(); });
        return { rows: [] };
      }
      if (/FROM password_reset_tokens prt/.test(sql)) {
        const row = resets.find((r) => r.token_hash === params[0] && !r.used_at && r.expires_at > new Date());
        return { rows: row ? [{ id: row.id, user_id: row.user_id }] : [] };
      }
      if (/UPDATE password_reset_tokens SET used_at = NOW\(\) WHERE id/.test(sql)) {
        resets.filter((r) => r.id === params[0]).forEach((r) => { r.used_at = new Date(); });
        return { rows: [] };
      }
      if (/UPDATE users SET password_hash = \$1, token_version/.test(sql)) {
        const u = users.get(params[1]);
        u.password_hash = params[0];
        u.token_version += 1;
        return { rows: [] };
      }
      if (/FROM users WHERE id = \$1/.test(sql)) {
        const u = users.get(params[0]);
        return { rows: u ? [u] : [] };
      }
      return { rows: [] };
    },
  };
  function issueResetToken() {
    const raw = crypto.randomBytes(32).toString('hex');
    resets.push({ id: crypto.randomUUID(), user_id: userId, token_hash: sha256(raw), expires_at: new Date(Date.now() + 3600e3), used_at: null });
    return raw;
  }
  return { db, userId, users, refresh, issueResetToken };
}

function build() {
  const store = buildStore();
  const authMiddleware = proxyquire('../middleware/auth', {
    '../config/database': store.db,
    '@sentry/node': { setUser: () => {} },
  });
  const router = proxyquire('./auth', {
    '../config/database': store.db,
    '../config/logger': { info() {}, error() {}, warn() {}, debug() {} },
    '../middleware/auth': authMiddleware,
    '../middleware/validation': {
      validateRequest: (req, res, next) => next(),
      validateRequestAsError: (req, res, next) => next(),
      registerValidation: [],
      loginValidation: [],
      forgotPasswordValidation: [],
      resetPasswordValidation: [],
    },
    '../services/stellarService': { ensureCustodialAccountFundedAndTrusted: async () => {} },
    '../services/kycProvider': { isKycRequiredForCampaigns: () => false },
    '../services/emailService': { sendEmail: async () => {}, sendEmailSafe: async () => {}, reserveEmailSend: async () => true },
    '../services/walletSecrets': { encryptWalletSecret: async () => 'encrypted-stub' },
  });
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', router);
  app.get('/api/me', authMiddleware.requireAuth, (req, res) => res.json({ userId: req.user.userId }));
  return { app, router, store };
}

async function signedInSession({ router, store }) {
  const { token: refreshToken } = await router.createRefreshToken(store.userId);
  const accessToken = jwt.sign({ userId: store.userId, role: 'contributor', tv: store.users.get(store.userId).token_version }, process.env.JWT_SECRET);
  return { refreshToken, accessToken };
}

const refreshWith = (app, router, token) =>
  request(app).post('/api/auth/refresh').set('Cookie', `${router.REFRESH_TOKEN_COOKIE_NAME}=${token}`);

test('reset bumps token_version and revokes every refresh token', async () => {
  const ctx = build();
  const a = await signedInSession(ctx);
  const b = await signedInSession(ctx);
  const res = await request(ctx.app).post('/api/auth/reset-password').send({ token: ctx.store.issueResetToken(), password: 'new-password-123' });
  assert.equal(res.status, 200);
  assert.equal(ctx.store.users.get(ctx.store.userId).token_version, 1);
  assert.ok(ctx.store.refresh.every((r) => r.revoked_at), 'all refresh tokens revoked');
  for (const s of [a, b]) {
    const r = await refreshWith(ctx.app, ctx.router, s.refreshToken);
    assert.equal(r.status, 401);
  }
});

test('an access token issued before the reset is rejected afterwards', async () => {
  const ctx = build();
  const { accessToken } = await signedInSession(ctx);
  assert.equal((await request(ctx.app).get('/api/me').set('Authorization', `Bearer ${accessToken}`)).status, 200);
  await request(ctx.app).post('/api/auth/reset-password').send({ token: ctx.store.issueResetToken(), password: 'new-password-123' });
  assert.equal((await request(ctx.app).get('/api/me').set('Authorization', `Bearer ${accessToken}`)).status, 401);
  // A token minted with the new version still works.
  const fresh = jwt.sign({ userId: ctx.store.userId, tv: 1 }, process.env.JWT_SECRET);
  assert.equal((await request(ctx.app).get('/api/me').set('Authorization', `Bearer ${fresh}`)).status, 200);
});

test('a refresh token with a stale version is rejected even if it was never revoked', async () => {
  const ctx = build();
  const { refreshToken } = await signedInSession(ctx);
  // Simulate a token that escaped the revoke (e.g. a race): only the version differs.
  ctx.store.users.get(ctx.store.userId).token_version = 1;
  const r = await refreshWith(ctx.app, ctx.router, refreshToken);
  assert.equal(r.status, 401);
});

test('the reset token is single-use', async () => {
  const ctx = build();
  const resetToken = ctx.store.issueResetToken();
  assert.equal((await request(ctx.app).post('/api/auth/reset-password').send({ token: resetToken, password: 'first-new-pass' })).status, 200);
  const again = await request(ctx.app).post('/api/auth/reset-password').send({ token: resetToken, password: 'second-new-pass' });
  assert.equal(again.status, 400);
  assert.equal(ctx.store.users.get(ctx.store.userId).token_version, 1);
});
