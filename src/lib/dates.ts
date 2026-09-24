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

export function weekStart(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return shiftDay(key, -((weekday + 6) % 7));
}

export function dateLabel(key: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: APP_TIME_ZONE,
    month: 'short',
    day: 'numeric',
  }).format(dateObject(key));
}

export function scheduledInstant(date: string, time = '00:00') {
  return new Date(date + 'T' + time + ':00' + INDIA_OFFSET);
}
