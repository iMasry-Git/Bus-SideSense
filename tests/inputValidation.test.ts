import { describe, expect, it } from 'vitest';
import {
  isPlainObject,
  isValidCalendarDate,
  isValidClockTime,
  MAX_MAP_LINK_LENGTH,
  MAX_REQUEST_BODY_BYTES,
} from '@/lib/inputValidation';

describe('API input validation', () => {
  it('accepts real calendar dates and rejects impossible dates', () => {
    expect(isValidCalendarDate('2026-12-16')).toBe(true);
    expect(isValidCalendarDate('2024-02-29')).toBe(true);
    expect(isValidCalendarDate('2025-02-29')).toBe(false);
    expect(isValidCalendarDate('2026-04-31')).toBe(false);
    expect(isValidCalendarDate('2026-13-01')).toBe(false);
    expect(isValidCalendarDate('1899-12-31')).toBe(false);
    expect(isValidCalendarDate('2101-01-01')).toBe(false);
    expect(isValidCalendarDate('2026-2-01')).toBe(false);
  });

  it('accepts valid 24-hour times and rejects out-of-range values', () => {
    expect(isValidClockTime('00:00')).toBe(true);
    expect(isValidClockTime('23:59')).toBe(true);
    expect(isValidClockTime('12:30')).toBe(true);
    expect(isValidClockTime('24:00')).toBe(false);
    expect(isValidClockTime('99:99')).toBe(false);
    expect(isValidClockTime('12:60')).toBe(false);
    expect(isValidClockTime('1:05')).toBe(false);
  });

  it('accepts only plain JSON objects', () => {
    expect(isPlainObject({ originLink: 'x' })).toBe(true);
    expect(isPlainObject(null)).toBe(false);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject('json')).toBe(false);
  });

  it('defines conservative request size limits', () => {
    expect(MAX_MAP_LINK_LENGTH).toBe(2048);
    expect(MAX_REQUEST_BODY_BYTES).toBe(8192);
  });
});
