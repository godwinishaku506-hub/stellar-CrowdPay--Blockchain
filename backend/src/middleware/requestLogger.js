const logger = require('../config/logger');

const SENSITIVE_QUERY_PARAMS = [
  'token',
  'secret',
  'key',
  'signature',
  'api_key',
  'apikey',
  'access_token',
  'refresh_token',
  'password',
  // #556: other credentials and one-time codes that can reach a URL.
  'code',
  'otp',
  'jwt',
  'auth',
  'authorization',
  'sig',
  'passphrase',
  'mnemonic',
  'seed',
  'private_key',
  'secret_key',
  'wallet_secret',
  'reset',
  'reset_token',
  'verification_token',
  'invite',
  'session',
  'cookie',
];

const REDACTED = '[REDACTED]';

function isSensitiveParam(name) {
  const lower = String(name).toLowerCase();
  return SENSITIVE_QUERY_PARAMS.some((param) => lower === param || lower.endsWith(`_${param}`) || lower.startsWith(`${param}_`));
}

// Values that are secrets wherever they appear: Stellar secret seeds (S + 55
// base32 chars), JWTs, CrowdPay API keys and long hex/base64url tokens such as
// password-reset and email-verification tokens.
const SECRET_VALUE_PATTERNS = [
  /\bS[A-Z2-7]{55}\b/g,
  /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,
  /\bcp_live_[\w-]+/g,
  /\b[a-f0-9]{32,}\b/gi,
  /\b[A-Za-z0-9_-]{40,}\b/g,
];

// Public account and contract addresses are not secrets and help debugging.
const PUBLIC_STELLAR_ADDRESS = /^[GC][A-Z2-7]{55}$/;

function redactSecretValues(text) {
  let out = String(text);
  for (const pattern of SECRET_VALUE_PATTERNS) {
    out = out.replace(pattern, (match) => (PUBLIC_STELLAR_ADDRESS.test(match) ? match : REDACTED));
  }
  return out;
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

/** Path with token-like segments (reset tokens, invite tokens, keys) redacted. */
function redactPath(path) {
  if (!path) return path;
  return path
    .split('/')
    .map((segment) => {
      if (!segment) return segment;
      const decoded = safeDecode(segment);
      return redactSecretValues(decoded) === decoded ? segment : REDACTED;
    })
    .join('/');
}

function redactQueryString(queryString) {
  if (!queryString) return queryString;

  return queryString
    .split('&')
    .map((pair) => {
      if (!pair) return pair;
      const eqIndex = pair.indexOf('=');
      if (eqIndex === -1) {
        return pair;
      }
      const rawName = pair.slice(0, eqIndex);
      const name = safeDecode(rawName);
      if (isSensitiveParam(name)) {
        return `${rawName}=${encodeURIComponent(REDACTED)}`;
      }
      // A secret under an innocent name (e.g. ?next=/reset?token=..., or a
      // pasted seed) is still redacted by value.
      const value = safeDecode(pair.slice(eqIndex + 1));
      if (redactSecretValues(value) !== value || /[?&](token|secret|key|password)=/i.test(value)) {
        return `${rawName}=${encodeURIComponent(REDACTED)}`;
      }
      return pair;
    })
    .join('&');
}

function redactUrl(url) {
  if (!url) return url;
  const queryIndex = url.indexOf('?');
  if (queryIndex === -1) return redactPath(url);
  const base = url.slice(0, queryIndex);
  const query = url.slice(queryIndex + 1);
  return `${redactPath(base)}?${redactQueryString(query)}`;
}

function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
    const duration_ms = Math.round(elapsedMs * 100) / 100;

    const rawPath = req.originalUrl || req.url || req.path;
    const path = redactUrl(rawPath);
    const method = req.method;
    const status = res.statusCode;

    const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
    logger[level]('request', { method, path, status, duration_ms });
  });

  next();
}

module.exports = { requestLogger, redactUrl, redactQueryString, redactPath, redactSecretValues, REDACTED };