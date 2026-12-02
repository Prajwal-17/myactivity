import { describe, expect, it } from 'vitest';
import { overdueLabel } from '../src/domain/dates';

describe('overdue labels', () => {
  it('counts calendar days across month, leap year, and year boundaries', () => {
    expect(overdueLabel('2026-12-02', '2026-12-03')).toBe('1 day overdue');
    expect(overdueLabel('2024-02-28', '2024-03-01')).toBe('2 days overdue');
    expect(overdueLabel('2025-12-31', '2026-01-03')).toBe('3 days overdue');
  });
});
