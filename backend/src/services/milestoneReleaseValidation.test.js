const assert = require('node:assert/strict');
const { test } = require('node:test');
const { validateMilestoneRelease } = require('./milestoneReleaseValidation');

test('accepts a valid release', () => {
  assert.equal(validateMilestoneRelease({ milestoneId: 'm1', amount: '10.5' }).valid, true);
});
test('rejects missing and malformed fields via the shared schema', () => {
  const r = validateMilestoneRelease({ amount: 'abc' });
  assert.equal(r.valid, false);
  assert.ok(r.errors.includes('milestoneId is required'));
  assert.ok(r.errors.includes('amount is invalid'));
});
