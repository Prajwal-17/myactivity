import {
  attachmentKeysForTaskTree,
  deleteTask,
  findTask,
  updateTask,
} from '@/src/data/resources';
import { ApiError } from '@/src/http';
import { attachments } from '@/db/schema';
import { createTask, listTasks } from '@/src/data/resources';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { taskPatchSchema, taskWriteSchema } from '@myactivity/shared/domain';
import type { FeatureHandler } from '@/src/feature-handler';

export const taskList: FeatureHandler = async ({ env, user, params }) => {
  const db = getDb(env.DB);
  const projectId = params.projectId ?? null;
  const [rows, attachmentRows] = await Promise.all([
    listTasks(db, user.id, projectId),
    db
      .select({ taskId: attachments.taskId })
      .from(attachments)
      .where(eq(attachments.userId, user.id))
      .groupBy(attachments.taskId),
  ]);
  return Response.json({
    tasks: rows,
    hasAttachments: Object.fromEntries(
      attachmentRows.map((item) => [item.taskId, true]),
    ),
  });
};

export const taskCreate: FeatureHandler = async ({ env, user, body }) => {
  const db = getDb(env.DB);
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
  const db = getDb(env.DB);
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
  const db = getDb(env.DB);
  const current = await findTask(db, user.id, id);
  if (!current) throw new ApiError(404, 'Task not found.');
  const parsed = taskPatchSchema.safeParse(body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0)
    throw new ApiError(400, 'Invalid task update.');
  const merged = taskWriteSchema.safeParse({
    id,
    title: current.title,
    notes: current.notes,
    projectId: current.projectId,
    parentId: current.parentId,
    date: current.date,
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
  const db = getDb(env.DB);
  const current = await findTask(db, user.id, id);
  if (!current) throw new ApiError(404, 'Task not found.');
  const objectKeys = await attachmentKeysForTaskTree(db, user.id, id);
  if (objectKeys.length) await env.FILES.delete(objectKeys);
  if (!(await deleteTask(db, user.id, id)))
    throw new ApiError(404, 'Task not found.');
  return Response.json({ ok: true });
};
