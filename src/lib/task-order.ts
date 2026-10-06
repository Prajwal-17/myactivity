import type { Task } from '../types';
/** Move one visible task; keep all other tasks and their relative order intact. */
export function reorderVisibleTasks(
  tasks: Task[],
  visibleIds: string[],
  activeId: string,
  overId: string,
): Task[] {
  const from = visibleIds.indexOf(activeId),
    to = visibleIds.indexOf(overId);
  if (from < 0 || to < 0 || from === to) return tasks;
  const active = tasks.find((task) => task.id === activeId);
  if (!active || !tasks.some((task) => task.id === overId)) return tasks;
  const next = tasks.filter((task) => task.id !== activeId);
  const at = next.findIndex((task) => task.id === overId);
  next.splice(at + Number(from < to), 0, active);
  return next;
}
