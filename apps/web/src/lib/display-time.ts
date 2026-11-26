import { formatTime } from '@myactivity/shared/domain/dates';

/** Omit zero minutes from display while retaining full minute precision in data. */
export function formatDisplayTime(value: string): string {
  return formatTime(value).replace(/:00 (?=AM|PM$)/, ' ');
}
