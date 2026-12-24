import { describe, it, expect } from 'vitest';
import {
  parseUtcDate,
  formatUtcDate,
  formatUtcDateTime,
  isDatePastUtc,
} from './dates';

describe('dates helpers (UTC timezone-safe)', () => {
  it('parses YYYY-MM-DD strings at UTC midnight without shifting the day', () => {
    const d = parseUtcDate('2026-03-15');
    expect(d.toISOString()).toBe('2026-03-15T00:00:00.000Z');
  });

  it('returns null for empty or invalid inputs', () => {
    expect(parseUtcDate(null)).toBeNull();
    expect(parseUtcDate('')).toBeNull();
    expect(parseUtcDate('not-a-date')).toBeNull();
  });

  it('formats dates and timestamps in UTC', () => {
    expect(formatUtcDate('2026-03-15')).toBe('Mar 15, 2026');
    expect(formatUtcDate(null)).toBe('—');
    expect(formatUtcDateTime('2026-03-15T14:30:00Z')).toContain('UTC');
  });

  it('compares dates accurately against a reference UTC instant', () => {
    const ref = new Date('2026-06-01T00:00:00Z');
    expect(isDatePastUtc('2026-05-31', ref)).toBe(true);
    expect(isDatePastUtc('2026-06-02', ref)).toBe(false);
    expect(isDatePastUtc('invalid', ref)).toBe(false);
  });
});
