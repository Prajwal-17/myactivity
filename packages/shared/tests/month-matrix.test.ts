import { describe, expect, test } from 'vitest';
import { monthMatrix } from '../src/domain/dates';

describe('monthMatrix', () => {
  test('always returns a full 6×7 Monday-first grid', () => {
    for (const key of [
      '2026-01-15',
      '2026-02-27',
      '2026-11-01',
      '2026-12-31',
      '2027-03-09',
    ]) {
      const matrix = monthMatrix(key);
      expect(matrix).toHaveLength(6);
      for (const week of matrix) {
        expect(week).toHaveLength(7);
        // Monday-first: the first cell of every week is a Monday.
        const [year, month, day] = week[0].split('-').map(Number);
        expect(new Date(Date.UTC(year, month - 1, day)).getUTCDay()).toBe(1);
      }
    }
  });

  test('covers the whole month with every day exactly once', () => {
    // November 2026 starts on a Sunday, so the grid opens the last week of
    // October and closes in December.
    const matrix = monthMatrix('2026-11-01');
    expect(matrix[0][0]).toBe('2026-10-26');
    expect(matrix[5][6]).toBe('2026-12-06');
    const flat = matrix.flat();
    for (let day = 1; day <= 30; day++) {
      expect(
        flat.filter((key) => key === `2026-11-${String(day).padStart(2, '0')}`),
      ).toHaveLength(1);
    }
  });

  test('a mid-month key lands inside its own month grid', () => {
    const matrix = monthMatrix('2026-11-26');
    expect(matrix.flat()).toContain('2026-11-26');
  });
});
