const assert = require('node:assert/strict');
const { test } = require('node:test');
const { transitionProvisioningState, InvalidProvisioningTransition, adminVisibility } = require('./sorobanProvisioningState');

test('allows pending -> verified/failed and failed -> pending', () => {
  assert.equal(transitionProvisioningState('pending', 'verified'), 'verified');
  assert.equal(transitionProvisioningState('pending', 'failed'), 'failed');
  assert.equal(transitionProvisioningState('failed', 'pending'), 'pending');
});
test('rejects invalid transitions', () => {
  assert.throws(() => transitionProvisioningState('verified', 'pending'), InvalidProvisioningTransition);
  assert.throws(() => transitionProvisioningState('failed', 'verified'), InvalidProvisioningTransition);
});
test('admin visibility exposes retry eligibility', () => {
  assert.deepEqual(adminVisibility({ soroban_status: 'failed' }), { status: 'failed', contractIds: null, canRetry: true });
});
