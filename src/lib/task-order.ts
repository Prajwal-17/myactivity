import type { Task } from '../types';
/** Reorder only visible task slots, preserving the order of hidden projects/history. */
export function reorderVisibleTasks(
  tasks: Task[],
  visibleIds: string[],
  activeId: string,
  overId: string,
): Task[] {
  const from = visibleIds.indexOf(activeId),
    to = visibleIds.indexOf(overId);
  if (from < 0 || to < 0 || from === to) return tasks;
  const order = [...visibleIds];
  order.splice(to, 0, ...order.splice(from, 1));
  const byId = new Map(tasks.map((task) => [task.id, task]));
  if (order.some((id) => !byId.has(id))) return tasks;
  const visible = new Set(visibleIds);
  let index = 0;
  return tasks.map((task) =>
    visible.has(task.id) ? byId.get(order[index++])! : task,
  );
}
