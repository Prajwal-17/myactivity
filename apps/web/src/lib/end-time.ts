/** End-time pairing rules (plans/03 §1.1, §2.3): a timed block spans
 *  `time → end_time` on the same day. Without an end time a block renders as
 *  a fixed 30-minute stub — that default lives here so the editor, quick
 *  create and the grid agree on it. */

export const DEFAULT_BLOCK_MINUTES = 30;

export function parseTimeKey(value: string): number | null {
  const [hour, minute] = value.split(':').map(Number);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  )
    return null;
  return hour * 60 + minute;
}

export function formatTimeKey(minutes: number): string {
  // Spans are same-day only, so a stored key can never reach midnight.
  const clamped = Math.max(0, Math.min(24 * 60 - 1, minutes));
  return (
    String(Math.floor(clamped / 60) % 24).padStart(2, '0') +
    ':' +
    String(clamped % 60).padStart(2, '0')
  );
}

export function addMinutes(time: string, minutes: number): string | null {
  const start = parseTimeKey(time);
  if (start === null) return null;
  return formatTimeKey(start + minutes);
}

/** Keeps a valid span; otherwise pairs the default 30-minute stub after the
 *  start. An end at or before the start is never stored. */
export function pairEndTime(startTime: string, endTime: string): string | null {
  const start = parseTimeKey(startTime);
  if (start === null) return null;
  const end = endTime ? parseTimeKey(endTime) : null;
  if (end !== null && end > start) return formatTimeKey(end);
  const fallback = addMinutes(startTime, DEFAULT_BLOCK_MINUTES);
  return fallback;
}

/** An end time only counts when it strictly follows the start. */
export function isValidSpan(startTime: string, endTime: string): boolean {
  const start = parseTimeKey(startTime);
  const end = parseTimeKey(endTime);
  return start !== null && end !== null && end > start;
}
