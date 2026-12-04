import type { Task, TaskSubtask } from '@myactivity/shared/domain';
import { createAutosave } from '@/src/lib/autosave';
import { useStore } from '@/src/store';

export type TaskDraft = Pick<
  Task,
  | 'title'
  | 'notes'
  | 'date'
  | 'undatedList'
  | 'projectId'
  | 'headingId'
  | 'subtasks'
  | 'done'
>;

function updateSubtasks(
  before: TaskSubtask[],
  next: TaskSubtask[],
  current: TaskSubtask[],
) {
  const previous = new Map(before.map((item) => [item.id, item]));
  const edited = new Map(next.map((item) => [item.id, item]));
  const retained = current.flatMap((item) => {
    const old = previous.get(item.id);
    const edit = edited.get(item.id);
    if (!old) return [item];
    if (!edit) return [];
    if (old.title === edit.title && old.done === edit.done) return [item];
    return [
      {
        ...item,
        ...(old.title !== edit.title && { title: edit.title }),
        ...(old.done !== edit.done && { done: edit.done }),
      },
    ];
  });
  const order = before.filter((item) => edited.has(item.id));
  if (order.every((item, index) => item.id === next[index]?.id))
    return [...retained, ...next.filter((item) => !previous.has(item.id))];

  const byId = new Map(retained.map((item) => [item.id, item]));
  return [
    ...next.flatMap((item) => {
      const latest = previous.has(item.id) ? byId.get(item.id) : item;
      return latest ? [latest] : [];
    }),
    ...retained.filter((item) => !edited.has(item.id)),
  ];
}

export function createTaskAutosave(
  id: string,
  task: Task | undefined,
  onResult: (saved: boolean, retry: () => Promise<boolean>) => void,
) {
  const accountId = useStore.getState().user?.id;
  let before: TaskDraft | undefined = task;

  return createAutosave(async (draft: TaskDraft) => {
    const store = useStore.getState();
    if (!accountId || store.user?.id !== accountId) return true;
    if (store.mode !== 'account') return false;
    const current = store.tasks.find((item) => item.id === id);
    // A delayed edit must never bring a deleted task back.
    if (before && !current) return true;
    const title = draft.title.trim() || current?.title;
    if (!title) return true;
    const next = {
      ...draft,
      title,
      notes: draft.notes.trim(),
      subtasks: draft.subtasks.map((item) => ({
        ...item,
        title: item.title.trim(),
      })),
    };

    if (before && current) {
      const patch: Partial<Task> = {
        ...(next.title !== before.title && { title: next.title }),
        ...(next.notes !== before.notes && { notes: next.notes }),
        ...(next.date !== before.date && {
          date: next.date,
          time: next.date ? current.time : null,
        }),
        ...(next.undatedList !== before.undatedList && {
          undatedList: next.undatedList,
        }),
        ...(next.projectId !== before.projectId && {
          projectId: next.projectId,
        }),
        ...(next.headingId !== (before.headingId ?? null) && {
          headingId: next.headingId,
        }),
        ...(next.done !== before.done && {
          done: next.done,
          completedAt: next.done ? Date.now() : null,
        }),
      };
      if (
        next.subtasks.length !== before.subtasks.length ||
        next.subtasks.some((item, index) => {
          const old = before?.subtasks[index];
          return (
            item.id !== old?.id ||
            item.title !== old.title ||
            item.done !== old.done
          );
        })
      ) {
        patch.subtasks = updateSubtasks(
          before.subtasks,
          next.subtasks,
          current.subtasks,
        );
      }
      if (Object.keys(patch).length && !(await store.updateTask(id, patch)))
        return false;
    } else if (!(await store.addTask({ id, ...next }))) return false;

    before = next;
    return true;
  }, onResult);
}
