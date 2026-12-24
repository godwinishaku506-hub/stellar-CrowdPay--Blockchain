const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { STELLAR_NETWORKS } = require('./env');

const BACKEND = path.join(__dirname, '..', '..');

// A minimal, valid testnet environment (values match the npm test script).
const BASE_ENV = {
  PATH: process.env.PATH,
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://postgres:password@localhost:5432/crowdpay',
  JWT_SECRET: 'testsecret',
  API_KEY_PEPPER: 'test-api-key-pepper',
  PLATFORM_SECRET_KEY: 'SCVMQUS5EMTHWBLJTE5XCSCMHB2ZOVKRR4ATVTRPUNRCOGKRENIL3LHR',
  STELLAR_NETWORK: 'testnet',
  STELLAR_HORIZON_URL: 'https://horizon-testnet.stellar.org',
  USDC_ISSUER: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
  WALLET_SECRET_LOCAL_KEK: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
};

// validateEnv() calls process.exit on failure, so run it in a child process.
function runValidateEnv(overrides = {}) {
  const script = "require('./src/config/env').validateEnv(); console.log('ENV_OK');";
  return spawnSync(process.execPath, ['-e', script], {
    cwd: BACKEND,
    env: { ...BASE_ENV, ...overrides },
    encoding: 'utf8',
  });
}

test('STELLAR_NETWORK accepts only testnet and mainnet', () => {
  assert.deepEqual(STELLAR_NETWORKS, ['testnet', 'mainnet']);
});

test('validateEnv accepts STELLAR_NETWORK=testnet', () => {
  const result = runValidateEnv({ STELLAR_NETWORK: 'testnet' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /ENV_OK/);
});

test('validateEnv accepts STELLAR_NETWORK=mainnet with non-default secrets', () => {
  const result = runValidateEnv({
    STELLAR_NETWORK: 'mainnet',
    STELLAR_HORIZON_URL: 'https://horizon.stellar.org',
    // Mainnet USDC: the testnet issuer is refused on mainnet (#534).
    USDC_ISSUER: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN',
    JWT_SECRET: 'a-real-jwt-secret',
    API_KEY_PEPPER: 'a-real-pepper',
    PLATFORM_SECRET_KEY: 'SBPQUZ6G4FZNWFHKUWC5BEYWF6R52E3SEP7R3GWYSM2XTKGF5LNTWW4R',
    WALLET_SECRET_LOCAL_KEK: 'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /ENV_OK/);
});

for (const value of ['MAINNET', 'Mainnet', 'TESTNET', 'main', 'public', 'futurenet', ' mainnet', 'mainnet ']) {
  test(`validateEnv refuses to start with STELLAR_NETWORK=${JSON.stringify(value)}`, () => {
    const result = runValidateEnv({ STELLAR_NETWORK: value });
    assert.equal(result.status, 1, `expected startup failure for ${JSON.stringify(value)}`);
    assert.match(result.stderr, /Cannot start: invalid STELLAR_NETWORK/);
    assert.doesNotMatch(result.stdout, /ENV_OK/);
  });
}

// #534: obvious testnet/mainnet mismatches stop startup.
const MAINNET_OK = {
  STELLAR_NETWORK: 'mainnet',
  STELLAR_HORIZON_URL: 'https://horizon.stellar.org',
  USDC_ISSUER: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN',
  JWT_SECRET: 'a-real-jwt-secret',
  API_KEY_PEPPER: 'a-real-pepper',
  PLATFORM_SECRET_KEY: 'SBPQUZ6G4FZNWFHKUWC5BEYWF6R52E3SEP7R3GWYSM2XTKGF5LNTWW4R',
  WALLET_SECRET_LOCAL_KEK: 'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=',
};

for (const [label, overrides, pattern] of [
  ['testnet Horizon on mainnet', { STELLAR_HORIZON_URL: 'https://horizon-testnet.stellar.org' }, /testnet Horizon/],
  ['futurenet Horizon on mainnet', { STELLAR_HORIZON_URL: 'https://horizon-futurenet.stellar.org/' }, /testnet Horizon/],
  ['testnet USDC issuer on mainnet', { USDC_ISSUER: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5' }, /testnet USDC issuer/],
  ['MoneyGram sandbox on mainnet', { ANCHOR_MONEYGRAM_ENABLED: 'true', ANCHOR_MONEYGRAM_ENV: 'sandbox' }, /sandbox/],
  ['custom anchor on testnet', { ANCHOR_CUSTOM_NETWORK: 'testnet' }, /ANCHOR_CUSTOM_NETWORK=testnet/],
]) {
  test(`validateEnv refuses ${label}`, () => {
    const result = runValidateEnv({ ...MAINNET_OK, ...overrides });
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, /mixes testnet and mainnet values/);
    assert.match(result.stderr, pattern);
  });
}

test('validateEnv refuses mainnet Horizon or USDC issuer on testnet', () => {
  for (const overrides of [
    { STELLAR_HORIZON_URL: 'https://horizon.stellar.org' },
    { USDC_ISSUER: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN' },
  ]) {
    const result = runValidateEnv(overrides);
    assert.equal(result.status, 1, JSON.stringify(overrides));
    assert.match(result.stderr, /mixes testnet and mainnet values/);
  }
});

test('a private Horizon host and a custom issuer are never flagged', () => {
  const result = runValidateEnv({
    ...MAINNET_OK,
    STELLAR_HORIZON_URL: 'https://horizon.internal.example',
    USDC_ISSUER: 'GCKFBEIYV2U22IO2BJ4KVJOIP7XPWQGQFKKWXR6DOSJBV7STMAQSMTGG',
  });
  assert.equal(result.status, 0, result.stderr);
});
