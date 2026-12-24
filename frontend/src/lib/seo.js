/**
 * Share metadata and canonical URLs (#570, #571).
 *
 * - `canonicalUrl` gives one URL per page: the origin plus the path, without
 *   a trailing slash, with tracking and UI-state query parameters removed.
 *   Only parameters that change what the page shows (`ALLOWED_PARAMS`) are
 *   kept, in sorted order.
 * - `campaignMeta` builds Open Graph and Twitter tags from a campaign. Text is
 *   reduced to plain text and truncated, and the image must be an absolute
 *   http(s) URL.
 * - `applyHeadTags` writes the tags and the `<link rel="canonical">`.
 */

export const SITE_NAME = 'CrowdPay';
export const DESCRIPTION_LIMIT = 200;

/** Query parameters that select different content; all others are dropped. */
const ALLOWED_PARAMS = {
  '/': ['category', 'q', 'sort', 'status'],
  '/dashboard': ['tab'],
};

export function canonicalUrl(pathname, search = '', origin = window.location.origin) {
  let path = (pathname || '/').replace(/\/{2,}/g, '/');
  if (path.length > 1) path = path.replace(/\/+$/, '');
  const allowed = ALLOWED_PARAMS[path] || [];
  const params = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of [...allowed].sort()) {
    const value = params.get(key);
    if (value) kept.set(key, value);
  }
  const query = kept.toString();
  return `${origin}${path}${query ? `?${query}` : ''}`;
}

/** Plain text from markdown/HTML, whitespace collapsed, truncated on a word. */
export function plainText(value, limit = DESCRIPTION_LIMIT) {
  const text = String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/[*_`#>~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > limit / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** The URL if it is an absolute http(s) URL, else null. */
export function safeImageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function campaignMeta(campaign, url) {
  const title = plainText(campaign && campaign.title, 90) || SITE_NAME;
  const description = plainText(campaign && campaign.description);
  const image = safeImageUrl(campaign && campaign.cover_image_url);
  const tags = [
    ['name', 'description', description],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', SITE_NAME],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:image', image],
    ['name', 'twitter:card', image ? 'summary_large_image' : 'summary'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
  ];
  return { title: `${title} | ${SITE_NAME}`, tags };
}

/** Writes meta tags (removing those with no value) and the canonical link. */
export function applyHeadTags({ title, tags = [], canonical }, doc = document) {
  if (title) doc.title = title;
  for (const [attr, key, content] of tags) {
    let el = doc.head.querySelector(`meta[${attr}="${key}"]`);
    if (!content) {
      if (el) el.remove();
      continue;
    }
    if (!el) {
      el = doc.createElement('meta');
      el.setAttribute(attr, key);
      doc.head.appendChild(el);
    }
    el.setAttribute('content', content);
  }
  if (canonical) {
    let link = doc.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      doc.head.appendChild(link);
    }
    link.setAttribute('href', canonical);
  }
}
