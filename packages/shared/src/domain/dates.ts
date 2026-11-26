export const APP_TIME_ZONE = 'Asia/Kolkata';
const INDIA_OFFSET = '+05:30';

const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function dayKey(date = new Date()) {
  const parts = dateKeyFormatter.formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return year + '-' + month + '-' + day;
}

export function timeKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function dateObject(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

export function calendarDate(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function calendarDayKey(date: Date) {
  return (
    date.getFullYear() +
    '-' +
    String(date.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(date.getDate()).padStart(2, '0')
  );
}

export function shiftDay(key: string, amount: number) {
  const date = dateObject(key);
  date.setUTCDate(date.getUTCDate() + amount);
  return dayKey(date);
}

export function startOfMonthKey(key: string) {
  return key.slice(0, 7) + '-01';
}

export function shiftMonth(key: string, amount: number) {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + amount, 1, 12));
  return (
    date.getUTCFullYear() +
    '-' +
    String(date.getUTCMonth() + 1).padStart(2, '0') +
    '-01'
  );
}

export function endOfMonthKey(key: string) {
  return shiftDay(shiftMonth(key, 1), -1);
}

/** The month's calendar matrix (plans/04 §1.1): six Monday-first week rows of
 *  day keys covering the whole month, out-of-month days included, so every
 *  month view renders a complete 6×7 grid. */
export function monthMatrix(key: string): string[][] {
  const gridStart = weekStart(startOfMonthKey(key));
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => shiftDay(gridStart, week * 7 + day)),
  );
}

export function weekStart(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return shiftDay(key, -((weekday + 6) % 7));
}

export function weekNumber(key: string) {
  const date = dateObject(key);
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1, 12));

  return Math.ceil(
    ((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
}

export function dateLabel(key: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: APP_TIME_ZONE,
    month: 'short',
    day: 'numeric',
  }).format(dateObject(key));
}

export function taskDateLabel(key: string, today = dayKey()) {
  const date = dateObject(key);
  const day = Number(key.slice(-2));
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIME_ZONE,
    weekday: 'short',
  }).format(date);
  if (key.slice(0, 7) === today.slice(0, 7)) return day + ' ' + weekday;
  const month = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIME_ZONE,
    month: 'short',
  }).format(date);
  return day + ' ' + month + ' ' + weekday;
}

export function formatTime(value: string) {
  const [rawHour, rawMinute] = value.split(':').map(Number);
  if (
    !Number.isInteger(rawHour) ||
    !Number.isInteger(rawMinute) ||
    rawHour < 0 ||
    rawHour > 23 ||
    rawMinute < 0 ||
    rawMinute > 59
  )
    return value;
  const period = rawHour >= 12 ? 'PM' : 'AM';
  const hour = rawHour % 12 || 12;
  return `${hour}:${String(rawMinute).padStart(2, '0')} ${period}`;
}

export function scheduledInstant(date: string, time = '00:00') {
  return new Date(date + 'T' + time + ':00' + INDIA_OFFSET);
}

const completionFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIME_ZONE,
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});
export function compactCompletionTime(completedAt: number) {
  const parts = Object.fromEntries(
    completionFormatter
      .formatToParts(new Date(completedAt))
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  );
  return `${Number(parts.day)}/${Number(parts.month)} ${Number(parts.hour)}:${parts.minute} ${parts.dayPeriod.toLowerCase()}`;
}
