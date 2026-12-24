const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const { registerUuidParamValidation } = require('./uuidParams');

function buildApp() {
  const router = registerUuidParamValidation(express.Router());
  router.get('/campaigns/:campaignId', (_req, res) => res.json({ ok: true }));
  router.get('/transactions/:txHash', (_req, res) => res.json({ ok: true }));

  const app = express();
  app.use('/api', router);
  return app;
}

test('UUID route params reject invalid values with a 400 response', async () => {
  const response = await request(buildApp()).get('/api/campaigns/not-a-uuid');

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  assert.equal(response.body.error.fields.campaignId, 'campaignId must be a valid UUID');
});

test('UUID route params allow valid UUIDs and leave non-UUID params untouched', async () => {
  const app = buildApp();
  const campaign = await request(app).get('/api/campaigns/11111111-1111-1111-1111-111111111111');
  const transaction = await request(app).get('/api/transactions/stellar-tx-hash');

  assert.equal(campaign.status, 200);
  assert.equal(transaction.status, 200);
});
