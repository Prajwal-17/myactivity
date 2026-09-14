import { children, descendants, type Task } from './tasks';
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
): DropPlan | null {
  const active = tasks.find((t) => t.id === activeId);
  if (!active) return null;
  const excluded = new Set(descendants(tasks, activeId).map((t) => t.id));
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
