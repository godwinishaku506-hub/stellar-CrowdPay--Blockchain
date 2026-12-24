/** Abuse protection and cache headers for public high-read endpoints (#525). */
const PUBLIC_READ_ROUTES = ['/api/campaigns', '/api/seo', '/api/embed', '/api/stats/public'];

function cacheHeaders(path) {
  return path.startsWith('/api/campaigns') || path.includes('stats')
    ? { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=60' }
    : { 'Cache-Control': 'public, max-age=60' };
}

function rateLimitKey(ip, path) { return `public-read:${path}:${ip}`; }

module.exports = { PUBLIC_READ_ROUTES, cacheHeaders, rateLimitKey };
