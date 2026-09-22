export function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const d = new Date(value + 'T12:00:00Z');
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === value;
}
export const dateNumber = (date: string) => +new Date(date + 'T12:00:00Z');
export const addDays = (date: string, n: number) =>
  new Date(dateNumber(date) + n * 86400000).toISOString().slice(0, 10);
export const dayOffset = (from: string, to: string) =>
  Math.round((dateNumber(to) - dateNumber(from)) / 86400000);
export function today(timezone = 'Asia/Kolkata', now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
export function weekStart(date: string, start = 1) {
  return addDays(
    date,
    -((new Date(date + 'T12:00:00Z').getUTCDay() - start + 7) % 7),
  );
}
export function dateLabel(date: string | null, current: string) {
  if (!date) return 'No date';
  if (date === current) return 'Today';
  if (date === addDays(current, 1)) return 'Tomorrow';
  if (date === addDays(current, -1)) return 'Yesterday';
  return new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(date + 'T12:00:00Z'));
}
export function validTimezone(zone: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
// Calendar arithmetic is intentionally independent of UTC offset. Resolve local wall
// time only at the boundary; DST changes never move a date-only value to another day.
export function zonedInstant(
  date: string,
  time: string,
  timezone: string,
): Date {
  const wall = Date.parse(`${date}T${time}:00Z`);
  let instant = wall;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  for (let i = 0; i < 4; i++) {
    const p = Object.fromEntries(
      formatter.formatToParts(new Date(instant)).map((p) => [p.type, p.value]),
    );
    const represented = Date.parse(
      `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`,
    );
    const next = instant + wall - represented;
    if (next === instant) break;
    instant = next;
  }
  return new Date(instant);
}
