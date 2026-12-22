const test = require('node:test');
const assert = require('node:assert/strict');
const { getPagination, getPaginationMetadata } = require('./pagination');

test('getPagination applies defaults and maximum limits', () => {
  assert.deepEqual(getPagination({}), { limit: 20, offset: 0 });
  assert.deepEqual(getPagination({ limit: '999', offset: 'bad' }), { limit: 100, offset: 0 });
});

test('getPagination clamps negative and fractional values safely', () => {
  assert.deepEqual(getPagination({ limit: '-5', offset: '-10' }), { limit: 20, offset: 0 });
  assert.deepEqual(getPagination({ limit: '12.5', offset: '2.5' }), { limit: 20, offset: 0 });
});

test('getPaginationMetadata exposes stable offset paging metadata', () => {
  assert.deepEqual(
    getPaginationMetadata({ limit: 20, offset: 20, total: 45 }),
    {
      limit: 20,
      offset: 20,
      total: 45,
      has_more: true,
      next_offset: 40,
    },
  );
});
