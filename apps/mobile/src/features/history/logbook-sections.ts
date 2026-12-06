import type { Task } from '@myactivity/shared/domain';
import { dayKey } from '@myactivity/shared/domain/dates';
import {
  matchesTaskList,
  orderTaskList,
} from '@myactivity/shared/domain/task-lists';

/** Use the same top-level task selector and calendar day as the web Logbook. */
export function logbookSections(tasks: Task[]) {
  const today = dayKey();
  const completed = tasks.filter((task) =>
    matchesTaskList(task, 'logbook', today, today),
  );
  orderTaskList(completed, 'logbook');
  const groups = new Map<string, Task[]>();
  for (const task of completed) {
    const key =
      task.completedAt === null ? '' : dayKey(new Date(task.completedAt));
    const rows = groups.get(key);
    if (rows) rows.push(task);
    else groups.set(key, [task]);
  }
  return Array.from(groups, ([date, data]) => ({ date, data }));
}
