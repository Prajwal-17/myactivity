import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError, readJson } from '@/src/app/api/_lib/http';
import {
  attachmentKeysForTaskTree,
  deleteTask,
  findTask,
  updateTask,
} from '@/src/app/api/_lib/resources';
import { taskPatchSchema, taskWriteSchema } from '@myactivity/shared/domain';
import type { TaskParams } from '@/src/app/api/_lib/route-types';

export const GET = (request: Request, { params }: TaskParams) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const { id } = await params;
    const task = await findTask(db, user.id, id);
    if (!task) throw new ApiError(404, 'Task not found.');
    return Response.json({ task });
  });

export const PATCH = (request: Request, { params }: TaskParams) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const { id } = await params;
    const current = await findTask(db, user.id, id);
    if (!current) throw new ApiError(404, 'Task not found.');
    const parsed = taskPatchSchema.safeParse(await readJson(request));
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
  });

export const DELETE = (request: Request, { params }: TaskParams) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const { id } = await params;
    const current = await findTask(db, user.id, id);
    if (!current) throw new ApiError(404, 'Task not found.');
    const objectKeys = await attachmentKeysForTaskTree(db, user.id, id);
    if (objectKeys.length) await env.FILES.delete(objectKeys);
    if (!(await deleteTask(db, user.id, id)))
      throw new ApiError(404, 'Task not found.');
    return Response.json({ ok: true });
  });
