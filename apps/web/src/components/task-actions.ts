import type { Task } from '@myactivity/shared/domain';
import { taskClipboardText } from '@myactivity/shared/domain/task-copy';
import { workspaceTaskHref } from '@/src/features/workspace/routes';
import { useStore } from '@/src/store';
import { toast } from 'sonner';

export async function duplicateTask(task: Task) {
  return duplicateTasks([task]);
}

export async function duplicateTasks(tasks: Task[]) {
  const copies = tasks.map((task) => ({
    title: `${task.title.slice(0, 293)} (copy)`,
    notes: task.notes,
    projectId: task.projectId,
    date: task.date,
    time: task.time,
    subtasks: task.subtasks.map((item) => ({
      ...item,
      id: crypto.randomUUID(),
    })),
  }));
  const saved = await useStore.getState().addTasks(copies);
  if (saved)
    toast.success(
      tasks.length === 1
        ? 'Task duplicated'
        : `${tasks.length} tasks duplicated`,
    );
  return saved;
}

export function copyTask(task: Task, format: 'text' | 'link') {
  return copyTasks([task], format);
}

export async function copyTasks(tasks: Task[], format: 'text' | 'link') {
  const text =
    format === 'link'
      ? tasks
          .map(
            ({ id }) =>
              new URL(workspaceTaskHref(id), window.location.origin).href,
          )
          .join('\n')
      : taskClipboardText(tasks);
  try {
    await navigator.clipboard.writeText(text);
    toast.success(
      format === 'link'
        ? tasks.length === 1
          ? 'Task link copied'
          : 'Task links copied'
        : tasks.length === 1
          ? 'Task copied'
          : 'Tasks copied',
    );
  } catch {
    toast.error('Could not copy. Allow clipboard access and try again.');
  }
}

export function updateTasks(
  ids: ReadonlySet<string>,
  update: (task: Task) => Task,
) {
  const { projects, tasks, commit } = useStore.getState();
  return commit({
    projects,
    tasks: tasks.map((task) => (ids.has(task.id) ? update(task) : task)),
  });
}
