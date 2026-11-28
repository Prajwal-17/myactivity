import type { Task } from '@myactivity/shared/domain';
import { taskClipboardText } from '@myactivity/shared/domain/task-copy';
import { workspaceTaskHref } from '@/src/features/workspace/routes';
import { useStore } from '@/src/store';
import { toast } from 'sonner';

export async function duplicateTask(task: Task) {
  const saved = await useStore.getState().addTask({
    title: `${task.title.slice(0, 293)} (copy)`,
    notes: task.notes,
    projectId: task.projectId,
    date: task.date,
    time: task.time,
    subtasks: task.subtasks.map((item) => ({
      ...item,
      id: crypto.randomUUID(),
    })),
  });
  if (saved) toast.success('Task duplicated');
  return saved;
}

export async function copyTask(task: Task, format: 'text' | 'link') {
  const text =
    format === 'link'
      ? new URL(workspaceTaskHref(task.id), window.location.origin).href
      : taskClipboardText([task]);
  try {
    await navigator.clipboard.writeText(text);
    toast.success(format === 'link' ? 'Task link copied' : 'Task copied');
  } catch {
    toast.error('Could not copy. Allow clipboard access and try again.');
  }
}
