import { children, descendants, monday, parseDate, type Task } from './tasks';
export type OutlineRow = { task: Task; depth: number };
export function outlineRows(
  tasks: Task[],
  parentId: string | null = null,
  depth = 0,
): OutlineRow[] {
  return children(tasks, parentId).flatMap((task) => [
    { task, depth },
    ...outlineRows(tasks, task.id, depth + 1),
  ]);
}
export type DropPlan = {
  week: string;
  assignedDate?: string | null;
  parentId: string | null;
  parentTitle: string | null;
  depth: number;
  position: number;
  beforeId: string | null;
};
export function projectDrop(
  tasks: Task[],
  activeId: string,
  overId: string,
  after: boolean,
  horizontalOffset: number,
  indent: number,
  excludedIds?: Set<string>,
): DropPlan | null {
  const active = tasks.find((t) => t.id === activeId);
  if (!active) return null;
  const excluded =
    excludedIds || new Set(descendants(tasks, activeId).map((t) => t.id));
  if (excluded.has(overId)) return null;
  const target = tasks.find((t) => t.id === overId);
  const week = overId.startsWith('section:') ? overId.slice(8) : target?.week;
  if (!week) return null;
  const rows = outlineRows(
    tasks.filter((t) => t.week === week && !excluded.has(t.id)),
  );
  const origin = outlineRows(tasks.filter((t) => t.week === active.week)).find(
    (r) => r.task.id === activeId,
  );
  let index = target
    ? rows.findIndex((r) => r.task.id === target.id) + (after ? 1 : 0)
    : rows.length;
  if (index < 0) return null;
  const desired = target
    ? Math.max(0, (origin?.depth ?? 0) + Math.round(horizontalOffset / indent))
    : 0;
  const depth = Math.min(desired, (rows[index - 1]?.depth ?? -1) + 1);
  // A root drop after a parent belongs after its entire subtree, never in it.
  while (index < rows.length && rows[index].depth > depth) index++;
  const before = rows.slice(0, index);
  const parent = depth
    ? before.findLast((r) => r.depth === depth - 1)?.task
    : undefined;
  const parentId = parent?.id ?? null;
  const previous = before.findLast((r) => r.task.parentId === parentId)?.task;
  const next = rows
    .slice(index)
    .find((r) => r.task.parentId === parentId)?.task;
  const position =
    previous && next
      ? (previous.position + next.position) / 2
      : previous
        ? previous.position + 1024
        : next
          ? next.position - 1024
          : 1024;
  return {
    week,
    parentId,
    parentTitle: parent?.title || null,
    depth,
    position,
    beforeId: rows[index]?.task.id ?? null,
  };
}

// A selected parent carries its subtree once, even when children are also selected.
export function selectionRoots(tasks: Task[], ids: string[]) {
  const selected = new Set(ids);
  const weeks = [...new Set(tasks.map((t) => t.week))].sort((a, b) =>
    a === b
      ? 0
      : a === 'someday'
        ? 1
        : b === 'someday'
          ? -1
          : a.localeCompare(b),
  );
  return weeks
    .flatMap((week) => outlineRows(tasks.filter((t) => t.week === week)))
    .map((r) => r.task)
    .filter((task) => {
      if (!selected.has(task.id)) return false;
      let parent = task.parentId;
      const seen = new Set<string>();
      while (parent && !seen.has(parent)) {
        if (selected.has(parent)) return false;
        seen.add(parent);
        parent = tasks.find((t) => t.id === parent)?.parentId ?? null;
      }
      return true;
    });
}
export function selectionSubtree(tasks: Task[], ids: string[]) {
  return new Set(
    selectionRoots(tasks, ids).flatMap((task) =>
      descendants(tasks, task.id).map((t) => t.id),
    ),
  );
}
export function groupPositions(tasks: Task[], roots: Task[], plan: DropPlan) {
  const excluded = selectionSubtree(
    tasks,
    roots.map((t) => t.id),
  );
  const next = tasks
    .filter(
      (t) =>
        t.week === plan.week &&
        t.parentId === plan.parentId &&
        !excluded.has(t.id) &&
        t.position > plan.position,
    )
    .sort((a, b) => a.position - b.position)[0];
  const step = next ? (next.position - plan.position) / roots.length : 1024;
  return roots.map((task, index) => ({
    task,
    position: plan.position + index * step,
  }));
}

/** Reorder peers within a day or move the whole task group to another day. */
export function projectDayDrop(
  tasks: Task[],
  activeId: string,
  overId: string,
  after: boolean,
  excluded = new Set([activeId]),
): DropPlan | null {
  const active = tasks.find((t) => t.id === activeId);
  const target = tasks.find((t) => t.id === overId);
  if (!active || excluded.has(overId)) return null;
  const section = overId.startsWith('section:') ? overId.slice(8) : null;
  const date =
    section === 'someday' ? null : (section ?? target?.assignedDate ?? null);
  const week =
    section === 'someday'
      ? 'someday'
      : section
        ? monday(parseDate(section))
        : target?.week;
  if (!week) return null;
  const rows = children(tasks, null).filter(
    (t) =>
      t.week === week &&
      (t.assignedDate ?? null) === date &&
      !excluded.has(t.id),
  );
  const targetIndex = target ? rows.findIndex((t) => t.id === target.id) : -1;
  if (target && targetIndex < 0) return null;
  const index = target ? targetIndex + (after ? 1 : 0) : rows.length;
  const previous = rows[index - 1],
    next = rows[index];
  return {
    week,
    assignedDate: date,
    parentId: null,
    parentTitle: null,
    depth: 0,
    position:
      previous && next
        ? (previous.position + next.position) / 2
        : previous
          ? previous.position + 1024
          : next
            ? next.position - 1024
            : 1024,
    beforeId: next?.id ?? null,
  };
}
