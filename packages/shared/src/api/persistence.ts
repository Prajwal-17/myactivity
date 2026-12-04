import type { Task, TaskSubtask, TaskResource } from '../domain/index';
import type { SyncWriter, WorkspaceChange } from '../domain/workspace-sync';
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
    headingId: task.headingId ?? null,
    date: task.date ?? null,
    undatedList: task.undatedList ?? null,
    time: task.date ? (task.time ?? null) : null,
    completedAt,
    position,
  };
}

export const persistWorkspaceChange = async (
  change: WorkspaceChange,
  saved: Parameters<SyncWriter>[1],
  request: (path: string, options: RequestInit) => Promise<unknown>,
) => {
  // A process can close after the server deletes a row but before its local ack.
  const send = async (path: string, options: RequestInit) => {
    try {
      return await request(path, options);
    } catch (error) {
      if (
        options.method === 'DELETE' &&
        error &&
        typeof error === 'object' &&
        'status' in error &&
        error.status === 404
      )
        return;
      throw error;
    }
  };
  async function create(
    path: '/tasks' | '/projects',
    payload: object & { id: string },
  ) {
    try {
      await send(path, { method: 'POST', body: JSON.stringify(payload) });
    } catch (error) {
      const status =
        error && typeof error === 'object' && 'status' in error
          ? Number(error.status)
          : 0;
      if (status >= 400 && status < 500 && status !== 409) throw error;
      // The write may have committed before the connection failed. Reconcile
      // through the same owner-authorized read; never overwrite a conflicting row.
      try {
        const response = await send(
          `${path}/${encodeURIComponent(payload.id)}`,
          { method: 'GET' },
        );
        const key = path === '/tasks' ? 'task' : 'project';
        const row =
          response && typeof response === 'object' && key in response
            ? (response as Record<string, unknown>)[key]
            : null;
        if (
          row &&
          typeof row === 'object' &&
          Object.entries(payload).every(
            ([field, value]) =>
              JSON.stringify((row as Record<string, unknown>)[field]) ===
              JSON.stringify(value),
          )
        )
          return;
      } catch {
        /* Preserve the original failure and its retry information. */
      }
      throw error;
    }
  }
  const deferred = new Map<string, WorkspaceChange['tasks']>();
  const saveProject = async (edit: WorkspaceChange['projects'][number]) => {
    const path =
      '/projects' + (edit.before ? '/' + encodeURIComponent(edit.id) : '');
    const full = edit.after
      ? {
          name: edit.after.name.trim(),
          description: edit.after.description?.trim() ?? '',
          color: edit.after.color,
          archived: edit.after.archived ?? false,
          position: edit.after.position ?? 0,
          ...(edit.after.headings !== undefined && {
            headings: edit.after.headings,
          }),
          ...(!edit.before ? { id: edit.id } : {}),
        }
      : undefined;
    const payload =
      edit.before && full
        ? Object.fromEntries(
            Object.entries(full).filter(([key]) => key in (edit.patch ?? {})),
          )
        : full;
    if (!edit.before && full) {
      const { description, headings, ...fields } = full;
      await create('/projects', {
        ...fields,
        id: edit.id,
        ...(description && { description }),
        ...(headings?.length && { headings }),
      });
    } else
      await send(path, {
        method: !edit.after ? 'DELETE' : 'PATCH',
        ...(payload ? { body: JSON.stringify(payload) } : {}),
      });
    saved({ tasks: deferred.get(edit.id) ?? [], projects: [edit] });
  };
  for (const edit of change.projects.filter((x) => x.after))
    await saveProject(edit);
  const saveTask = async (edit: WorkspaceChange['tasks'][number]) => {
    const row = edit.after!;
    if (edit.restore) {
      await send('/tasks/' + encodeURIComponent(edit.id) + '/restore', {
        method: 'POST',
        body: JSON.stringify({ destination: 'original' }),
      });
      saved({ tasks: [edit], projects: [] });
      return;
    }
    if (
      !edit.before &&
      change.tasks.some(
        (parent) => parent.restore && parent.id === row.parentId,
      )
    ) {
      // Restoring the parent brings back its retained child rows in the same write.
      saved({ tasks: [edit], projects: [] });
      return;
    }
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
      fields.includes('projectId') &&
      fields.every((field) => field === 'projectId' || field === 'headingId') &&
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
    if (
      fields.length === 1 &&
      fields[0] === 'headingId' &&
      row.headingId === null &&
      change.projects.some(
        (project) =>
          project.id === previous?.projectId &&
          project.before?.headings?.some(
            ({ id }) => id === previous?.headingId,
          ) &&
          project.after &&
          !project.after.headings?.some(({ id }) => id === previous?.headingId),
      )
    ) {
      saved({ tasks: [edit], projects: [] });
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
    if (!edit.before) {
      const { undatedList, headingId, ...fields } = next;
      await create('/tasks', {
        ...fields,
        ...(undatedList && { undatedList }),
        ...(headingId && { headingId }),
      });
    } else if (Object.keys(payload).length)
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
