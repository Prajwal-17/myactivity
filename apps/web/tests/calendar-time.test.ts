import { describe, expect, it } from 'vitest';
import {
  blockSpan,
  keyFromMinutes,
  minutesFromGridPoint,
  minutesFromKey,
  resizeSpanEnd,
  shiftSpan,
  snapMinutes,
} from '../src/features/calendar/time-grid';
import { pairEndTime, isValidSpan, addMinutes } from '../src/lib/end-time';

describe('grid minute math', () => {
  it('round-trips HH:MM keys through minutes', () => {
    expect(minutesFromKey('09:30')).toBe(570);
    expect(keyFromMinutes(570)).toBe('09:30');
    expect(keyFromMinutes(0)).toBe('00:00');
    // Stored keys never reach midnight — same-day spans only.
    expect(keyFromMinutes(24 * 60)).toBe('23:59');
  });

  it('snaps to the 15-minute lattice', () => {
    expect(snapMinutes(567)).toBe(570);
    expect(snapMinutes(577)).toBe(570);
    expect(snapMinutes(586)).toBe(585);
  });

  it('maps pointer Y to snapped minutes relative to the grid top', () => {
    // 56px per hour → 42px = 45 minutes.
    expect(minutesFromGridPoint(98, 56)).toBe(45);
    expect(minutesFromGridPoint(0, 0)).toBe(0);
  });

  it('clamps drops inside the day', () => {
    expect(minutesFromGridPoint(10_000, 0)).toBe(24 * 60 - 15);
    expect(minutesFromGridPoint(-50, 0)).toBe(0);
  });
});

describe('block spans', () => {
  it('defaults untimed spans to the 30-minute stub', () => {
    expect(blockSpan({ time: '14:00', end_time: null })).toEqual({
      start: 840,
      end: 870,
    });
  });

  it('uses the stored span when present', () => {
    expect(blockSpan({ time: '09:00', end_time: '10:45' })).toEqual({
      start: 540,
      end: 645,
    });
  });

  it('ignores end times that do not follow the start', () => {
    expect(blockSpan({ time: '09:00', end_time: '08:00' })).toEqual({
      start: 540,
      end: 570,
    });
  });

  it('renders untimed tasks as nothing', () => {
    expect(blockSpan({ time: null, end_time: null })).toBeNull();
  });

  it('shifts a span within the day, keeping its length', () => {
    expect(shiftSpan({ start: 23 * 60, end: 23 * 60 + 60 }, 90)).toEqual({
      start: 23 * 60,
      end: 24 * 60,
    });
    expect(shiftSpan({ start: 540, end: 600 }, 15)).toEqual({
      start: 555,
      end: 615,
    });
  });

  it('resizes the end with snapping and a floor at the start', () => {
    expect(resizeSpanEnd({ start: 540, end: 600 }, 627)).toEqual({
      start: 540,
      end: 630,
    });
    expect(resizeSpanEnd({ start: 540, end: 600 }, 530)).toEqual({
      start: 540,
      end: 541,
    });
  });
});

describe('end-time pairing', () => {
  it('pairs 30 minutes after the start by default', () => {
    expect(addMinutes('14:00', 30)).toBe('14:30');
  });

  it('keeps same-day spans from crossing midnight', () => {
    expect(addMinutes('23:45', 30)).toBe('23:59');
    expect(pairEndTime('23:45', '')).toBe('23:59');
  });

  it('keeps a valid stored end when the start moves', () => {
    expect(pairEndTime('10:00', '11:30')).toBe('11:30');
    expect(pairEndTime('13:00', '11:30')).toBe('13:30');
  });

  it('never stores an end at or before the start', () => {
    expect(isValidSpan('09:30', '09:30')).toBe(false);
    expect(isValidSpan('09:30', '09:00')).toBe(false);
    expect(isValidSpan('09:30', '10:15')).toBe(true);
  });
});
