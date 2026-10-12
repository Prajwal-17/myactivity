import { describe, expect, it } from 'vitest';
import {
  commandWeeks,
  isoWeekDate,
  isoWeekYear,
} from '@/src/features/workspace/command-weeks';

describe('command palette weeks', () => {
  it('uses the ISO year at calendar-year boundaries', () => {
    expect(isoWeekYear('2027-01-01')).toBe(2026);
    expect(isoWeekYear('2024-12-30')).toBe(2025);
    expect(commandWeeks('1', '2024-12-30')[0]?.date).toBe('2024-12-30');
  });

  it('accepts numbers, week prefixes, and explicit years', () => {
    for (const query of ['42', 'week 42', 'w42', 'week 42 2026', '2026-W42']) {
      expect(commandWeeks(query, '2026-10-12')[0]?.date).toBe('2026-10-12');
    }
    expect(commandWeeks('week 1 2027')[0]?.date).toBe('2027-01-04');
    expect(commandWeeks('2027-w04')[0]?.date).toBe('2027-01-25');
  });

  it('only offers week 53 in ISO years that contain it', () => {
    expect(isoWeekDate(2026, 53)).toBe('2026-12-28');
    expect(isoWeekDate(2027, 53)).toBeNull();
    expect(commandWeeks('week 2026')).toHaveLength(53);
    expect(commandWeeks('weeks 2027')).toHaveLength(52);
  });

  it('rejects invalid weeks and unrelated searches', () => {
    for (const query of [
      '',
      '0',
      '54',
      'week 99',
      'week 53 2027',
      'Work',
      'add task',
    ]) {
      expect(commandWeeks(query, '2026-10-12')).toEqual([]);
    }
  });
});
