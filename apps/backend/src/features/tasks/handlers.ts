import {
  createTask,
  emptyTaskTrash,
  findTask,
  listProjects,
  listTasks,
  listTrashedTasks,
  permanentlyDeleteTasks,
  restoreTask,
  trashTask,
  updateTask,
} from '@/src/data/resources';
import { ApiError } from '@/src/http';
import { attachments } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db';
import { taskPatchSchema, taskWriteSchema } from '@myactivity/shared/domain';
import { taskPurgeSchema } from '@myactivity/shared/api/workspace-protocol';
import { trashListDestinations } from '@myactivity/shared/domain/constants';
import { dayKey } from '@myactivity/shared/domain/dates';
import {
  matchesTaskList,
  orderTaskList,
  upcomingRange,
} from '@myactivity/shared/domain/task-lists';
import { nestTasks } from '@myactivity/shared/domain/task-resources';
import type { FeatureHandler } from '@/src/feature-handler';

export const taskList: FeatureHandler = async ({ env, user, params }) => {
  const db = getDb(env.MYACTIVITY_DB);
  const { projectId, view, date } = params;
  if (date && view !== 'upcoming')
    throw new ApiError(400, 'The date filter requires the Upcoming list.');
  const [rows, attachmentRows, projects] = await Promise.all([
    view === 'trash'
      ? listTrashedTasks(db, user.id, projectId)
      : listTasks(db, user.id, projectId ?? null),
    db
      .select({ taskId: attachments.taskId })
      .from(attachments)
      .where(eq(attachments.userId, user.id))
      .groupBy(attachments.taskId),
    view && view !== 'logbook' && view !== 'trash'
      ? listProjects(db, user.id)
      : [],
  ]);
  let selectedRows = rows;
  if (view && view !== 'trash') {
    const today = dayKey();
    const { start, end } = upcomingRange(today, date);
    const archived = new Set(
      projects
        .filter((project) => project.archived)
        .map((project) => project.id),
    );
    const filtered = nestTasks(rows).filter(
      (task) =>
        (!task.projectId || !archived.has(task.projectId)) &&
        matchesTaskList(task, view, today, start, end),
    );
    orderTaskList(filtered, view);
    const byId = new Map(rows.map((row) => [row.id, row]));
    const ids = filtered.flatMap((task) => [
      task.id,
      ...task.subtasks.map((subtask) => subtask.id),
    ]);
    selectedRows = ids.map((id) => byId.get(id)!);
  }
  const included = view ? new Set(selectedRows.map((row) => row.id)) : null;
  return Response.json({
    tasks: selectedRows,
    hasAttachments: Object.fromEntries(
      attachmentRows
        .filter(({ taskId }) => !included || included.has(taskId))
        .map(({ taskId }) => [taskId, true]),
    ),
  });
};

export const taskCreate: FeatureHandler = async ({ env, user, body }) => {
  const db = getDb(env.MYACTIVITY_DB);
  const parsed = taskWriteSchema.safeParse(body);
  if (!parsed.success) throw new ApiError(400, 'Invalid task.');
  return Response.json(
    { task: await createTask(db, user.id, parsed.data) },
    { status: 201 },
  );
};

export const taskGet: FeatureHandler = async ({
  env,
  user,
  params: { id },
}) => {
  const db = getDb(env.MYACTIVITY_DB);
  const task = await findTask(db, user.id, id);
  if (!task) throw new ApiError(404, 'Task not found.');
  return Response.json({ task });
};

export const taskUpdate: FeatureHandler = async ({
  env,
  user,
  params: { id },
  body,
}) => {
  const db = getDb(env.MYACTIVITY_DB);
  const current = await findTask(db, user.id, id);
  if (!current) throw new ApiError(404, 'Task not found.');
  const parsed = taskPatchSchema.safeParse(body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0)
    throw new ApiError(400, 'Invalid task update.');
  const projectChanged =
    parsed.data.projectId !== undefined &&
    parsed.data.projectId !== current.projectId;
  const merged = taskWriteSchema.safeParse({
    id,
    title: current.title,
    notes: current.notes,
    projectId: current.projectId,
    parentId: current.parentId,
    headingId:
      projectChanged || parsed.data.parentId ? null : current.headingId,
    date: current.date,
    undatedList: current.undatedList,
    time: current.time,
    completedAt: current.completedAt,
    position: current.position,
    ...parsed.data,
  });
  if (!merged.success) throw new ApiError(400, 'Invalid task update.');
  const task = merged.data;
  const saved = await updateTask(db, user.id, id, task, {
    current,
    fields: Object.keys(parsed.data),
  });
  if (!saved) throw new ApiError(500, 'Task could not be saved.');
  return Response.json({ task: saved });
};

export const taskDelete: FeatureHandler = async ({
  env,
  user,
  params: { id },
}) => {
  const db = getDb(env.MYACTIVITY_DB);
  if (!(await trashTask(db, user.id, id)))
    throw new ApiError(404, 'Task not found.');
  return Response.json({ ok: true });
};

const restoreSchema = z.union([
  z.strictObject({
    destination: z.literal('original'),
    deletedAt: z.iso.datetime().optional(),
  }),
  z.strictObject({
    destination: z.enum(trashListDestinations),
    deletedAt: z.iso.datetime(),
  }),
  z.strictObject({
    destination: z.literal('project'),
    projectId: taskWriteSchema.shape.projectId.unwrap(),
    deletedAt: z.iso.datetime(),
  }),
]);

export const taskRestore: FeatureHandler = async ({
  env,
  user,
  params: { id },
  body,
}) => {
  const parsed = restoreSchema.safeParse(body);
  if (!parsed.success)
    throw new ApiError(400, 'Choose a destination to restore this task.');
  await restoreTask(
    getDb(env.MYACTIVITY_DB),
    user.id,
    id,
    parsed.data.destination === 'original' && !parsed.data.deletedAt
      ? 'original'
      : parsed.data,
  );
  return Response.json({ ok: true });
};

export const taskTrashEmpty: FeatureHandler = async ({ env, user }) => {
  await emptyTaskTrash(getDb(env.MYACTIVITY_DB), user.id);
  return Response.json({ ok: true });
};

export const taskPurge: FeatureHandler = async ({ env, user, body }) => {
  const parsed = taskPurgeSchema.safeParse(body);
  if (!parsed.success)
    throw new ApiError(400, 'Choose tasks to delete permanently.');
  await permanentlyDeleteTasks(getDb(env.MYACTIVITY_DB), user.id, parsed.data);
  return Response.json({ ok: true });
};
