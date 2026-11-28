import { describe, expect, it } from 'vitest';
import { formatDisplayTime } from '../src/lib/display-time';

describe('formatDisplayTime', () => {
  it('always shows minutes with the meridiem', () => {
    expect(formatDisplayTime('00:00')).toBe('12:00 AM');
    expect(formatDisplayTime('13:00')).toBe('1:00 PM');
    expect(formatDisplayTime('13:30')).toBe('1:30 PM');
    expect(formatDisplayTime('23:05')).toBe('11:05 PM');
  });
});
