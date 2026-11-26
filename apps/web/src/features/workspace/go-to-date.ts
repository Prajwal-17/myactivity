import {
  dateObject,
  dayKey,
  shiftDay,
  weekStart,
} from '@myactivity/shared/domain/dates';

/** "Go to date" parsing for the ⌘K palette (plans/03 §9): absolute day keys,
 *  today/tomorrow/next-week, and weekday names resolved to their next
 *  occurrence on or after today. Returns null for anything else so other
 *  palette groups keep the query. */

const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const weekdayNames = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

export function parseGoToDate(raw: string, today = dayKey()): string | null {
  const text = raw.trim().toLowerCase();
  if (!text) return null;
  if (text === 'today') return today;
  if (text === 'tomorrow') return shiftDay(today, 1);
  if (text === 'yesterday') return shiftDay(today, -1);
  if (text === 'next week') return shiftDay(weekStart(today), 7);
  const match = datePattern.exec(text);
  if (match) {
    const [year, month, day] = text.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === text
      ? text
      : null;
  }
  // Weekday names and unambiguous abbreviations ("friday", "fri").
  if (text.length >= 3) {
    const weekday = weekdayNames.findIndex((name) => name.startsWith(text));
    if (weekday >= 0) {
      const current = dateObject(today).getUTCDay();
      return shiftDay(today, (weekday - current + 7) % 7);
    }
  }
  return null;
}

/** Short human label for the command row. */
export function goToDateLabel(date: string, today = dayKey()): string {
  if (date === today) return 'today';
  if (date === shiftDay(today, 1)) return 'tomorrow';
  return dateObject(date).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
