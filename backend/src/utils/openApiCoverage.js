const ROUTE_ROW = /^\|\s*`(GET|POST|PUT|PATCH|DELETE)`\s*\|\s*`([^`]+)`\s*\|\s*([^|]+)\|\s*([^|]*)\|$/;
const AUTHENTICATED = new Set(['User', 'Owner', 'Admin', 'Super admin', 'Platform']);
const UUID_PARAMS = new Set(['id', 'campaignId', 'userId', 'updateId']);

const TAG_NAMES = {
  'api-keys': 'API Keys',
  anchor: 'Anchor',
  auth: 'Auth',
  campaigns: 'Campaigns',
  config: 'Config',
  contributions: 'Contributions',
  disputes: 'Disputes',
  health: 'Health',
  milestones: 'Milestones',
  notifications: 'Notifications',
  seo: 'SEO',
  stats: 'Stats',
  stellar: 'Stellar',
  users: 'Users',
  webhooks: 'Webhooks',
  withdrawals: 'Withdrawals',
  admin: 'Admin',
};

function openApiPath(routePath) {
  return routePath.replace(/:([A-Za-z][A-Za-z0-9]*)/g, '{$1}');
}

function createCoverageOperation(method, routePath, auth, notes) {
  const path = openApiPath(routePath);
  const tagPath = routePath.replace(/^\/api\/?/, '').split('/')[0] || 'health';
  const operation = {
    tags: [TAG_NAMES[tagPath] || tagPath.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())],
    summary: `${method} ${path}`,
    description: notes || 'Route behavior and response fields are defined by the endpoint implementation.',
    parameters: [...routePath.matchAll(/:([A-Za-z][A-Za-z0-9]*)/g)].map(([, name]) => ({
      in: 'path',
      name,
      required: true,
      schema: {
        type: 'string',
        ...(UUID_PARAMS.has(name) ? { format: 'uuid' } : {}),
      },
    })),
    responses: {
      '2XX': { description: 'Successful response; the response shape is endpoint-specific.' },
      default: { description: 'Error response; status and details depend on validation and authorization.' },
    },
    'x-route-coverage': true,
  };

  if (AUTHENTICATED.has(auth)) operation.security = [{ bearerAuth: [] }];
  if (auth === 'Token') operation.security = [{ emailWebhookToken: [] }];
  if (auth === 'Signed') {
    operation.description = `${operation.description} Authentication uses the provider signature.`;
  }
  return operation;
}

function completeOpenApiCoverage(spec, apiMarkdown) {
  for (const line of apiMarkdown.split(/\r?\n/)) {
    const match = ROUTE_ROW.exec(line);
    if (!match) continue;

    const [, method, routePath, rawAuth, rawNotes] = match;
    const path = openApiPath(routePath);
    const methodName = method.toLowerCase();
    if (spec.paths?.[path]?.[methodName]) continue;

    spec.paths ||= {};
    spec.paths[path] ||= {};
    spec.paths[path][methodName] = createCoverageOperation(
      method,
      routePath,
      rawAuth.trim(),
      rawNotes.trim()
    );
  }
  return spec;
}

module.exports = { completeOpenApiCoverage };
