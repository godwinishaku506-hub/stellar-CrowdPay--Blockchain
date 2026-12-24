/** Per-route JSON body limits for write endpoints (#524). */
const DEFAULT_LIMIT = '50kb';
const ROUTE_LIMITS = {
  'POST /api/campaigns': '50kb',
  'POST /api/contributions': '50kb',
  'POST /api/webhooks': '1mb',
  'POST /api/admin/bulk': '5mb',
  'POST /api/uploads': '10mb',
};
function limitFor(method, path) {
  const key = `${method.toUpperCase()} ${path}`;
  return ROUTE_LIMITS[key] ?? DEFAULT_LIMIT;
}
module.exports = { DEFAULT_LIMIT, ROUTE_LIMITS, limitFor };
