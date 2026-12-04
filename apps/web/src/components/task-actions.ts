import type { Task } from '@myactivity/shared/domain';
import {
  readTaskFile,
  taskFiles,
  uploadTaskAttachment,
  waitForTaskSync,
} from '@/src/features/attachments/attachment-transfer';
import { useStore } from '@/src/store';
import { toast } from 'sonner';

export async function duplicateTask(task: Task) {
  return duplicateTasks([task]);
}

export async function duplicateTasks(tasks: Task[]) {
  const state = useStore.getState();
  const copies = tasks.map((task) => ({
    id: crypto.randomUUID(),
    title: `${task.title.slice(0, 293)} (copy)`,
    notes: task.notes,
    projectId: task.projectId,
    headingId: task.headingId,
    date: task.date,
    undatedList: task.undatedList,
    time: task.time,
    subtasks: task.subtasks.map((item) => ({
      ...item,
      id: crypto.randomUUID(),
    })),
  }));
  const saved = await state.addTasks(copies);
  if (!saved || !state.user) return saved;
  const account = state.user.id;
  for (const [index, task] of tasks.entries()) {
    if (!state.hasAttachments[task.id]) continue;
    try {
      const copyId = copies[index].id;
      await waitForTaskSync(copyId, account);
      for (const attachment of await taskFiles(task.id)) {
        const blob = await readTaskFile(attachment, account);
        if (useStore.getState().user?.id !== account)
          throw new Error('The account changed. This operation was stopped.');
        await uploadTaskAttachment(
          copyId,
          new File([blob], attachment.fileName, {
            type: attachment.contentType,
          }),
        );
      }
    } catch {
      toast.error('Task duplicated. Some attachments could not be copied.');
    }
  }
  return saved;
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
