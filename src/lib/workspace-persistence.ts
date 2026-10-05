import { request } from './query';
import type { Task, TaskSubtask, TaskResource } from '../types';
import type { SyncWriter, WorkspaceChange } from './workspace-sync';
type TaskWrite = Omit<TaskResource, 'createdAt' | 'updatedAt'>;

function taskWrite(
  task: Task | TaskSubtask,
  parentId: string | null,
  projectId: string | null,
  position: number,
): TaskWrite {
  const done = task.done;
  const completedAt = done
    ? task.completedAt
      ? new Date(task.completedAt).toISOString()
      : new Date().toISOString()
    : null;
  return {
    id: task.id,
    title: task.title.trim(),
    notes: task.notes ?? '',
    projectId,
    parentId,
    date: task.date ?? null,
    time: task.date ? (task.time ?? null) : null,
    completedAt,
    position,
  };
}

export const persistWorkspaceChange = async (
  change: WorkspaceChange,
  saved: Parameters<SyncWriter>[1],
  send: (path: string, options: RequestInit) => Promise<unknown> = request,
) => {
  const deferred = new Map<string, WorkspaceChange['tasks']>();
  const saveProject = async (edit: WorkspaceChange['projects'][number]) => {
    const path =
      '/projects' + (edit.before ? '/' + encodeURIComponent(edit.id) : '');
    const full = edit.after
      ? {
          name: edit.after.name.trim(),
          color: edit.after.color,
          archived: edit.after.archived ?? false,
          position: edit.after.position ?? 0,
          ...(!edit.before ? { id: edit.id } : {}),
        }
      : undefined;
    const payload =
      edit.before && full
        ? Object.fromEntries(
            Object.entries(full).filter(([key]) => key in (edit.patch ?? {})),
          )
        : full;
    await send(path, {
      method: !edit.after ? 'DELETE' : edit.before ? 'PATCH' : 'POST',
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    saved({ tasks: deferred.get(edit.id) ?? [], projects: [edit] });
  };
  for (const edit of change.projects.filter((x) => x.after))
    await saveProject(edit);
  const saveTask = async (edit: WorkspaceChange['tasks'][number]) => {
    const row = edit.after!;
    const next = taskWrite(row, row.parentId, row.projectId, row.position);
    const previous =
      edit.before &&
      taskWrite(
        edit.before,
        edit.before.parentId,
        edit.before.projectId,
        edit.before.position,
      );
    const payload = previous
      ? Object.fromEntries(
          Object.entries(next).filter(
            ([key, value]) =>
              key !== 'id' &&
              JSON.stringify(previous[key as keyof TaskWrite]) !==
                JSON.stringify(value),
          ),
        )
      : next;
    const fields = Object.keys(payload);
    const deletedProject =
      previous &&
      fields.length === 1 &&
      fields[0] === 'projectId' &&
      row.projectId === null &&
      change.projects.find(
        (project) => project.id === previous.projectId && !project.after,
      );
    if (deletedProject) {
      deferred.set(deletedProject.id, [
        ...(deferred.get(deletedProject.id) ?? []),
        edit,
      ]);
      return;
    }
    const cascade =
      previous?.parentId &&
      fields.every((field) => field === 'projectId' || field === 'parentId') &&
      change.tasks.some(
        (parent) =>
          parent.id === previous.parentId &&
          parent.before?.parentId === null &&
          parent.after &&
          row.parentId === (parent.after.parentId ?? parent.id) &&
          row.projectId === parent.after.projectId,
      );
    if (cascade) {
      saved({ tasks: [edit], projects: [] });
      return;
    }
    if (Object.keys(payload).length)
      await send(
        '/tasks' + (edit.before ? '/' + encodeURIComponent(edit.id) : ''),
        {
          method: edit.before ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        },
      );
    saved({ tasks: [edit], projects: [] });
  };
  const updates = change.tasks.filter((x) => x.after);
  const positionsOnly = updates.every(
    (edit) =>
      edit.before &&
      edit.patch &&
      Object.keys(edit.patch).every((key) => key === 'position'),
  );
  if (positionsOnly) {
    // Rank-only writes have no relationship dependencies; settle each bounded batch
    // before reporting failure so late responses cannot escape the rollback model.
    for (let i = 0; i < updates.length; i += 4) {
      const results = await Promise.allSettled(
        updates.slice(i, i + 4).map(saveTask),
      );
      const failed = results.find((result) => result.status === 'rejected');
      if (failed?.status === 'rejected') throw failed.reason;
    }
  } else {
    for (const edit of updates) await saveTask(edit);
  }
  const deleted = change.tasks.filter((x) => !x.after);
  for (const edit of deleted) {
    if (
      edit.before?.parentId &&
      deleted.some((x) => x.id === edit.before!.parentId)
    )
      continue;
    await send('/tasks/' + encodeURIComponent(edit.id), { method: 'DELETE' });
    saved({
      tasks: [edit, ...deleted.filter((x) => x.before?.parentId === edit.id)],
      projects: [],
    });
  }
  for (const edit of change.projects.filter((x) => !x.after))
    await saveProject(edit);
};
