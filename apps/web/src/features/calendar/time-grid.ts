import { formatDisplayTime } from '@/src/lib/display-time';
/** Grid math for the Day time grid (plans/03 §2): minutes ↔ pixels with a
 *  fixed hour height, 15-minute snapping, and block spans derived from the
 *  `time`/`end_time` schedule. A task without `end_time` renders as a fixed
 *  30-minute stub — the default lives with the pairing rules in
 *  `src/lib/end-time.ts`. */
import { DEFAULT_BLOCK_MINUTES, parseTimeKey } from '@/src/lib/end-time';

export const HOUR_HEIGHT = 56;
export const MINUTE_HEIGHT = HOUR_HEIGHT / 60;
export const MINUTES_PER_DAY = 24 * 60;
/** The grid opens on 7:00 AM when there is nothing to scroll to (GCal). */
export const DEFAULT_SCROLL_MINUTES = 7 * 60;
export const SNAP_MINUTES = 15;
export const BLOCK_MIN_HEIGHT_MINUTES = 1;
export const BLOCK_MIN_HEIGHT_PX = 22;
export const BLOCK_GAP_PX = 2;

export function minutesFromKey(value: string): number | null {
  const parsed = parseTimeKey(value);
  return parsed;
}

export function keyFromMinutes(minutes: number): string {
  // Stored keys never reach midnight: spans are same-day only.
  const clamped = Math.max(
    0,
    Math.min(MINUTES_PER_DAY - 1, Math.round(minutes)),
  );
  const hour = Math.floor(clamped / 60) % 24;
  return (
    String(hour).padStart(2, '0') + ':' + String(clamped % 60).padStart(2, '0')
  );
}

/** Snap a raw minute value onto the grid's slot lattice. */
export function snapMinutes(minutes: number, slot = SNAP_MINUTES): number {
  return Math.round(minutes / slot) * slot;
}

export function clampMinutes(minutes: number): number {
  return Math.max(0, Math.min(MINUTES_PER_DAY - SNAP_MINUTES, minutes));
}

export type GridSpan = { start: number; end: number };

/** Include the minimum visible height when assigning lanes to short tasks. */
export function visibleBlockEnd(span: GridSpan): number {
  return Math.max(
    span.end,
    span.start + (BLOCK_MIN_HEIGHT_PX + BLOCK_GAP_PX) / MINUTE_HEIGHT,
  );
}

/** The rendered span of a timed task: `time → end_time`, or a 30-minute stub
 *  without one. Zero-length spans stay a visible 1px block. */
export function blockSpan(task: {
  time: string | null;
  end_time?: string | null;
}): GridSpan | null {
  if (!task.time) return null;
  const start = minutesFromKey(task.time);
  if (start === null) return null;
  const endKey = task.end_time ? minutesFromKey(task.end_time) : null;
  const end =
    endKey !== null && endKey > start
      ? endKey
      : Math.min(MINUTES_PER_DAY, start + DEFAULT_BLOCK_MINUTES);
  return {
    start,
    end: Math.max(start + BLOCK_MIN_HEIGHT_MINUTES, end),
  };
}

/** Pointer Y over the grid content → snapped start minutes. */
export function minutesFromGridPoint(
  pointerY: number,
  contentTop: number,
): number {
  return clampMinutes(snapMinutes((pointerY - contentTop) / MINUTE_HEIGHT));
}

export function gridYFromMinutes(minutes: number): number {
  return minutes * MINUTE_HEIGHT;
}

/** "1:00 PM – 2:30 PM" for tooltips and live announcements. */
export function formatSpanLabel(span: GridSpan): string {
  return `${formatDisplayTime(keyFromMinutes(span.start))} – ${formatDisplayTime(keyFromMinutes(span.end))}`;
}

export function spanMinutes(span: GridSpan): number {
  return Math.max(BLOCK_MIN_HEIGHT_MINUTES, span.end - span.start);
}

export function shiftSpan(span: GridSpan, minutes: number): GridSpan {
  const delta = snapMinutes(minutes);
  const start = Math.max(
    0,
    Math.min(MINUTES_PER_DAY - spanMinutes(span), span.start + delta),
  );
  return { ...span, start, end: start + spanMinutes(span) };
}

/** Resizing keeps the start; spans shorter than the stub fall back to it. */
export function resizeSpanEnd(span: GridSpan, endMinutes: number): GridSpan {
  const snapped = clampMinutes(snapMinutes(endMinutes));
  const end = Math.max(
    span.start + BLOCK_MIN_HEIGHT_MINUTES,
    Math.max(snapped, span.start + BLOCK_MIN_HEIGHT_MINUTES),
  );
  return { ...span, end };
}
