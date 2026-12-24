/** Soft-delete filtering helper for every campaign-related query (#520). */
function withSoftDelete(where = '', alias = 'c') {
  const clause = `${alias}.deleted_at IS NULL`;
  return where.trim() ? `${where} AND ${clause}` : `WHERE ${clause}`;
}

const QUERY_SURFACES = [
  'contributions', 'webhooks', 'stats', 'seo', 'dashboard', 'public',
];

function buildQuery(baseSql, alias) {
  // Appends the guard to the WHERE clause of a campaign-related query.
  return baseSql.includes(' WHERE ')
    ? baseSql.replace(' WHERE ', ` WHERE ${alias}.deleted_at IS NULL AND `)
    : `${baseSql} WHERE ${alias}.deleted_at IS NULL`;
}

module.exports = { withSoftDelete, buildQuery, QUERY_SURFACES };
