const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parse a date-only (`YYYY-MM-DD`) string or ISO timestamp in UTC so that
 * calendar dates never shift backward or forward based on local timezone.
 */
export function parseUtcDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string') {
    const match = value.trim().match(DATE_ONLY_PATTERN);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      return new Date(Date.UTC(year, month - 1, day));
    }
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Format a date value deterministically in UTC (no local-timezone day shifts).
 */
export function formatUtcDate(value, locale = 'en-US', options = {}) {
  const date = parseUtcDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options,
    timeZone: 'UTC',
  }).format(date);
}

/**
 * Format a timestamp deterministically in UTC with hours and minutes.
 */
export function formatUtcDateTime(value, locale = 'en-US') {
  const date = parseUtcDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  }).format(date);
}

/**
 * Return true if the given UTC date/timestamp is strictly before `now`.
 */
export function isDatePastUtc(value, now = new Date()) {
  const date = parseUtcDate(value);
  if (!date) return false;
  return date.getTime() < now.getTime();
}
