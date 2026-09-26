const appTimeZone = 'Asia/Kolkata';

const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: appTimeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function dayKey(date = new Date()) {
  const parts = dateKeyFormatter.formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

export function shiftDay(key, amount) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  date.setUTCDate(date.getUTCDate() + amount);
  return dayKey(date);
}

export function dateLabel(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, {
    timeZone: appTimeZone,
    month: 'short',
    day: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function dueLabel(date, today = dayKey()) {
  if (!date) return 'No date';
  if (date < today) return 'Overdue';
  if (date === today) return 'Today';
  if (date === shiftDay(today, 1)) return 'Tomorrow';
  return dateLabel(date);
}

export function taskPriority(task, today = dayKey()) {
  if (!task.date) return 2;
  if (task.date < today) return 0;
  if (task.date === today) return 1;
  return 3;
}
