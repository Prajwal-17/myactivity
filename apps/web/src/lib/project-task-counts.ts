import type { Task } from '@myactivity/shared/domain';

type TaskCounts = { total: number; open: number };

const countsByTasks = new WeakMap<
  readonly Task[],
  ReadonlyMap<string, TaskCounts>
>();

export function projectTaskCounts(tasks: readonly Task[]) {
  const cached = countsByTasks.get(tasks);
  if (cached) return cached;

  const counts = new Map<string, TaskCounts>();
  for (const { projectId, done } of tasks) {
    if (!projectId) continue;
    const count = counts.get(projectId) ?? { total: 0, open: 0 };
    count.total++;
    if (!done) count.open++;
    counts.set(projectId, count);
  }
  countsByTasks.set(tasks, counts);
  return counts;
}
