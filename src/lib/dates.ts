export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function dateObject(key: string) {
  return new Date(`${key}T12:00:00`);
}
export function shiftDay(key: string, amount: number) {
  const d = dateObject(key);
  d.setDate(d.getDate() + amount);
  return dayKey(d);
}
export function weekStart(key: string) {
  const weekday = dateObject(key).getDay();
  return shiftDay(key, -((weekday + 6) % 7));
}
export function dateLabel(key: string) {
  return dateObject(key).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}
