/**
 * Campaign categories have one source of truth (#567): the backend's
 * VALID_CATEGORIES. The schema CHECK constraint, the migration that added it,
 * the frontend's CATEGORY_KEYS and every locale's labels must list exactly
 * the same keys.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..', '..');
const proxyquire = require('proxyquire').noCallThru();

const { VALID_CATEGORIES } = proxyquire('../middleware/validation', {
  '../services/stellarService': { getSupportedAssetCodes: () => ['XLM', 'USDC'] },
});

function quoted(text) {
  return [...text.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
}

function categoryCheck(sql) {
  const match = sql.match(/category\s+TEXT\s+CHECK\s*\(\s*category\s+IN\s*\(([\s\S]*?)\)\s*\)/i);
  assert.ok(match, 'category CHECK constraint not found');
  return quoted(match[1]);
}

const sorted = (list) => [...list].sort();

test('VALID_CATEGORIES is exported, non-empty and unique', () => {
  assert.ok(Array.isArray(VALID_CATEGORIES) && VALID_CATEGORIES.length > 0);
  assert.equal(new Set(VALID_CATEGORIES).size, VALID_CATEGORIES.length);
});

test('schema.sql CHECK constraint matches VALID_CATEGORIES', () => {
  const sql = fs.readFileSync(path.join(ROOT, 'backend', 'db', 'schema.sql'), 'utf8');
  assert.deepEqual(sorted(categoryCheck(sql)), sorted(VALID_CATEGORIES));
});

test('the categories migration matches VALID_CATEGORIES', () => {
  const sql = fs.readFileSync(
    path.join(ROOT, 'backend', 'db', 'migrations', '20260602_campaign_categories.sql'),
    'utf8'
  );
  assert.deepEqual(sorted(categoryCheck(sql)), sorted(VALID_CATEGORIES));
});

test('frontend CATEGORY_KEYS matches VALID_CATEGORIES, in the same order', () => {
  const src = fs.readFileSync(path.join(ROOT, 'frontend', 'src', 'lib', 'categories.js'), 'utf8');
  const block = src.match(/CATEGORY_KEYS\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(block, 'CATEGORY_KEYS not found');
  assert.deepEqual(quoted(block[1]), VALID_CATEGORIES);
});

test('every locale has a label for every category', () => {
  const dir = path.join(ROOT, 'frontend', 'src', 'locales');
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const labels = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')).categories || {};
    for (const key of VALID_CATEGORIES) {
      assert.ok(labels[key], `${file} has no categories.${key} label`);
    }
  }
});
