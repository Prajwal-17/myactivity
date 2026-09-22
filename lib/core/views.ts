import { addDays, dateLabel } from './dates';
import { project } from './recurrence';
import type { Snapshot, Sort, Task } from './types';
export function visibleTasks(
  s: Snapshot,
  view: string,
  current: string,
  start = current,
  end = addDays(current, 6),
) {
  const projected = project(
    s,
    view === 'today'
      ? s.series.reduce(
          (earliest, series) =>
            series.deletedAt ? earliest : [earliest, series.startsOn].sort()[0],
          current,
        )
      : start,
    end,
  );
  const activeLists = new Set(
    s.lists.filter((l) => !l.archived && !l.deletedAt).map((l) => l.id),
  );
  const filtered = projected.filter((t) => {
    if (t.deletedAt) return false;
    if (view === 'completed')
      return t.status !== 'open' && activeLists.has(t.listId);
    if (!['all', 'today', 'next7', 'calendar', 'inbox'].includes(view))
      return t.listId === view && !t.parentId;
    if (!activeLists.has(t.listId)) return false;
    if (view === 'today')
      return !!t.plannedDate && t.plannedDate <= current && t.status === 'open';
    if (view === 'next7')
      return (
        !!t.plannedDate &&
        t.plannedDate >= current &&
        t.plannedDate <= addDays(current, 6) &&
        t.status === 'open'
      );
    if (view === 'calendar')
      return (
        t.status === 'open' &&
        (t.plannedDate
          ? t.plannedDate >= start && t.plannedDate <= end
          : !t.parentId)
      );
    if (view === 'inbox') return t.listId === 'inbox' && !t.parentId;
    return !t.parentId;
  });
  // Stable IDs guarantee a scheduled child appears once even when its parent
  // is scheduled in the same smart view.
  return [...new Map(filtered.map((t) => [t.id, t])).values()];
}
export function sortTasks(tasks: Task[], sort: Sort): Task[] {
  return [...tasks].sort((a, b) =>
    sort === 'title'
      ? a.title.localeCompare(b.title)
      : sort === 'date'
        ? (a.plannedDate ?? '9999').localeCompare(b.plannedDate ?? '9999') ||
          (a.plannedTime ?? '').localeCompare(b.plannedTime ?? '')
        : sort === 'created'
          ? a.createdAt.localeCompare(b.createdAt)
          : a.position - b.position || a.id.localeCompare(b.id),
  );
}
export function groupTasks(
  s: Snapshot,
  tasks: Task[],
  view: string,
  current: string,
  groupBy: 'date' | 'list',
) {
  const groups = new Map<string, Task[]>();
  for (const task of tasks) {
    let key = 'Tasks';
    if (task.status !== 'open') key = 'Completed';
    else if (view === 'today')
      key = task.plannedDate! < current ? 'Earlier' : 'Today';
    else if (['all', 'next7', 'calendar'].includes(view))
      key =
        groupBy === 'list'
          ? (s.lists.find((l) => l.id === task.listId)?.name ?? 'Inbox')
          : dateLabel(task.plannedDate, current);
    else if (task.sectionId)
      key =
        s.sections.find((section) => section.id === task.sectionId)?.name ??
        'Tasks';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(task);
  }
  if (view === 'today')
    return ['Earlier', 'Today']
      .filter((k) => groups.has(k))
      .map((k) => [k, groups.get(k)!] as const);
  if (!['all', 'today', 'next7', 'calendar', 'completed'].includes(view)) {
    const sectionOrder = (name: string) =>
      s.sections.find(
        (section) => section.listId === view && section.name === name,
      )?.position ?? (name === 'Completed' ? Infinity : -Infinity);
    return [...groups].sort(([a], [b]) => sectionOrder(a) - sectionOrder(b));
  }
  return [...groups].sort(([a], [b]) =>
    a === 'Completed'
      ? 1
      : b === 'Completed'
        ? -1
        : a === 'No date'
          ? 1
          : b === 'No date'
            ? -1
            : 0,
  );
}
export function hasDescription(t: Task) {
  return (
    t.description.content?.some(
      (n) => (n.content?.length ?? 0) > 0 || n.type !== 'paragraph',
    ) ?? false
  );
}
