import { formatTime } from '@myactivity/shared/domain/dates';

/** Full clock time with minutes, e.g. "10:00 AM". */
export function formatDisplayTime(value: string): string {
  return formatTime(value);
}
