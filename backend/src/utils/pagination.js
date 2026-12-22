const DEFAULT_LIMIT = 20;
const DEFAULT_MAX_LIMIT = 100;

function parsePositiveInteger(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (!/^\d+$/.test(String(value).trim())) return fallback;
  const parsed = Number.parseInt(String(value), 10);
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

function getPagination(query = {}, { defaultLimit = DEFAULT_LIMIT, maxLimit = DEFAULT_MAX_LIMIT } = {}) {
  const requestedLimit = parsePositiveInteger(query.limit, defaultLimit);
  const limit = Math.min(Math.max(requestedLimit, 1), maxLimit);
  const offset = parsePositiveInteger(query.offset, 0);
  return { limit, offset };
}

function getPaginationMetadata({ limit, offset, total }) {
  const normalizedTotal = Number.isFinite(Number(total)) ? Math.max(0, Number(total)) : 0;
  const nextOffset = offset + limit < normalizedTotal ? offset + limit : null;
  return {
    limit,
    offset,
    total: normalizedTotal,
    has_more: nextOffset !== null,
    next_offset: nextOffset,
  };
}

module.exports = {
  DEFAULT_LIMIT,
  DEFAULT_MAX_LIMIT,
  getPagination,
  getPaginationMetadata,
};
