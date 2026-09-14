export const colors = [
  'none',
  'lavender',
  'yellow',
  'mint',
  'blue',
  'rose',
] as const;
export type Color = (typeof colors)[number];
export interface Task {
  id: string;
  week: string;
  parentId: string | null;
  title: string;
  notes: string;
  color: Color;
  position: number;
  collapsed: number;
  completedAt: string | null;
  completedDate: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
}
export type TaskPatch = Partial<
  Pick<
    Task,
    'title' | 'notes' | 'week' | 'parentId' | 'color' | 'position' | 'collapsed'
  >
> & { completed?: boolean; completedDate?: string };
export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function parseDate(value: string): Date {
  return new Date(value + 'T12:00:00');
}
export function monday(date = new Date()): string {
  const d = new Date(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dateKey(d);
}
export function shiftWeek(week: string, amount: number): string {
  const d = parseDate(week);
  d.setDate(d.getDate() + amount * 7);
  return dateKey(d);
}
export function isDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(parseDate(value).valueOf()) &&
    dateKey(parseDate(value)) === value
  );
}
export function isWeek(value: unknown): value is string {
  return isDate(value) && parseDate(value).getDay() === 1;
}
export function completionLabel(date: string): string {
  const d = parseDate(date);
  return `${d.getDate()} ${d.toLocaleDateString('en-US', { weekday: 'short' })}`;
}
export function descendants(tasks: Task[], id: string): Task[] {
  const seen = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const t of tasks) {
      if (t.parentId && seen.has(t.parentId) && !seen.has(t.id)) {
        seen.add(t.id);
        changed = true;
      }
    }
  }
  return tasks.filter((t) => seen.has(t.id));
}
export function children(tasks: Task[], parentId: string | null): Task[] {
  return tasks
    .filter((t) => t.parentId === parentId)
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}
export function flatten(
  tasks: Task[],
  parentId: string | null = null,
  depth = 0,
): { task: Task; depth: number }[] {
  return children(tasks, parentId).flatMap((task) => [
    { task, depth },
    ...(task.collapsed ? [] : flatten(tasks, task.id, depth + 1)),
  ]);
}
export function nextPosition(
  tasks: Task[],
  parentId: string | null,
  afterId?: string,
): number {
  const siblings = children(tasks, parentId);
  if (!afterId) return (siblings.at(-1)?.position ?? 0) + 1024;
  const i = siblings.findIndex((t) => t.id === afterId);
  return (
    (siblings[i]?.position ?? 0) +
    ((siblings[i + 1]?.position ?? (siblings[i]?.position ?? 0) + 2048) -
      (siblings[i]?.position ?? 0)) /
      2
  );
}
