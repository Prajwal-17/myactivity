import { describe, expect, test } from 'vitest';
import {
  goToDateLabel,
  parseGoToDate,
} from '../src/features/workspace/go-to-date';

// The palette's clock is pinned to Monday, 2026-10-12 (Asia/Kolkata).
const today = '2026-10-12';

describe('parseGoToDate', () => {
  test('absolute day keys validate strictly', () => {
    expect(parseGoToDate('2026-11-27', today)).toBe('2026-11-27');
    expect(parseGoToDate(' 2026-01-02 ', today)).toBe('2026-01-02');
    expect(parseGoToDate('2026-13-01', today)).toBeNull();
    expect(parseGoToDate('2026-02-30', today)).toBeNull();
    expect(parseGoToDate('2026-1-2', today)).toBeNull();
    expect(parseGoToDate('week 42', today)).toBeNull();
    expect(parseGoToDate('', today)).toBeNull();
  });

  test('relative words resolve from today', () => {
    expect(parseGoToDate('Today', today)).toBe('2026-10-12');
    expect(parseGoToDate('tomorrow', today)).toBe('2026-10-13');
    expect(parseGoToDate('yesterday', today)).toBe('2026-10-11');
    expect(parseGoToDate('next week', today)).toBe('2026-10-19');
  });

  test('weekday names resolve to the next occurrence including today', () => {
    expect(parseGoToDate('monday', today)).toBe('2026-10-12');
    expect(parseGoToDate('friday', today)).toBe('2026-10-16');
    expect(parseGoToDate('fri', today)).toBe('2026-10-16');
    expect(parseGoToDate('sunday', today)).toBe('2026-10-18');
    expect(parseGoToDate('saturday', today)).toBe('2026-10-17');
  });

  test('ambiguous fragments never guess', () => {
    expect(parseGoToDate('t', today)).toBeNull();
    expect(parseGoToDate('s', today)).toBeNull();
  });

  test('labels stay short', () => {
    expect(goToDateLabel('2026-10-12', today)).toBe('today');
    expect(goToDateLabel('2026-10-13', today)).toBe('tomorrow');
    expect(goToDateLabel('2026-11-27', today)).toBe('Fri, Nov 27');
  });
});
