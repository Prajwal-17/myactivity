import { attachments } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { cleanTaskFiles } from '../_lib/file-cleanup';
import { identity, route } from '../_lib/api';
import { notifyWorkspaceChanged } from '../realtime';
import { ApiError, readJson } from '../_lib/http';
import {
  createAttachment,
  createTask,
  deleteTask,
  findTask,
  listTaskAttachments,
  listTasks,
  nowIso,
  updateTask,
} from '../_lib/resources';
import {
  assertUploadLength,
  fixedLengthUploadStream,
  limitUploadStream,
  normalizeContentType,
  safeFileName,
} from '../_lib/uploads';
import { MAX_ATTACHMENT_SIZE } from '@myactivity/shared/domain/constants';
import { taskPatchSchema, taskWriteSchema } from '@myactivity/shared/domain';
import { Hono } from 'hono';

export const taskRoutes = new Hono<{ Bindings: Cloudflare.Env }>()
  .get('/', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const projectId = new URL(c.req.raw.url).searchParams.get('projectId');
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
    }),
  )
  .post('/', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const parsed = taskWriteSchema.safeParse(await readJson(c.req.raw));
      if (!parsed.success) throw new ApiError(400, 'Invalid task.');
      const task = await createTask(db, user.id, {
        ...parsed.data,
        end_time: parsed.data.end_time ?? null,
      });
      notifyWorkspaceChanged(c, user.id);
      return Response.json({ task }, { status: 201 });
    }),
  )
  .get('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const id = c.req.param('id');
      const task = await findTask(db, user.id, id);
      if (!task) throw new ApiError(404, 'Task not found.');
      return Response.json({ task });
    }),
  )
  .patch('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const id = c.req.param('id');
      const current = await findTask(db, user.id, id);
      if (!current) throw new ApiError(404, 'Task not found.');
      const parsed = taskPatchSchema.safeParse(await readJson(c.req.raw));
      if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0)
        throw new ApiError(400, 'Invalid task update.');
      const { dayPart, time, end_time, ...patch } = parsed.data;
      const clearsDate = patch.date === null;
      const merged = taskWriteSchema.safeParse({
        id,
        title: current.title,
        notes: current.notes,
        projectId: current.projectId,
        parentId: current.parentId,
        date: current.date,
        completedAt: current.completedAt,
        position: current.position,
        ...patch,
        dayPart:
          dayPart !== undefined
            ? dayPart
            : clearsDate
              ? null
              : (current.dayPart ?? null),
        time: time !== undefined ? time : clearsDate ? null : current.time,
        end_time:
          end_time !== undefined
            ? end_time
            : clearsDate || time === null
              ? null
              : (current.end_time ?? null),
      });
      if (!merged.success) throw new ApiError(400, 'Invalid task update.');
      const saved = await updateTask(
        db,
        user.id,
        id,
        {
          ...merged.data,
          end_time: merged.data.end_time ?? null,
        },
        {
          current,
          fields: Object.keys(parsed.data),
        },
      );
      if (!saved) throw new ApiError(500, 'Task could not be saved.');
      notifyWorkspaceChanged(c, user.id);
      return Response.json({ task: saved });
    }),
  )
  .delete('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const id = c.req.param('id');
      const deleted = await deleteTask(db, user.id, id);
      c.executionCtx.waitUntil(cleanTaskFiles(env.DB, env.FILES, user.id));
      if (!deleted) throw new ApiError(404, 'Task not found.');
      notifyWorkspaceChanged(c, user.id);
      return Response.json({ ok: true });
    }),
  )
  .get('/:id/attachments', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const taskId = c.req.param('id');
      if (!(await findTask(db, user.id, taskId)))
        throw new ApiError(404, 'Task not found.');
      return Response.json({
        attachments: await listTaskAttachments(db, user.id, taskId),
      });
    }),
  )
  .post('/:id/attachments', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const taskId = c.req.param('id');
      if (!(await findTask(db, user.id, taskId)))
        throw new ApiError(404, 'Task not found.');
      const contentLength = assertUploadLength(
        c.req.raw.headers.get('content-length'),
      );
      const fileName = safeFileName(
        new URL(c.req.raw.url).searchParams.get('filename'),
      );
      const contentType = normalizeContentType(
        c.req.raw.headers.get('content-type'),
      );
      if (!contentType)
        throw new ApiError(415, 'This file type is not supported.');
      if (!c.req.raw.body) throw new ApiError(400, 'Choose a file to upload.');

      const id = crypto.randomUUID();
      const objectKey = 'attachments/' + id;
      const limited = limitUploadStream(c.req.raw.body, MAX_ATTACHMENT_SIZE);
      const body =
        contentLength === null
          ? await new Response(limited.stream).arrayBuffer()
          : fixedLengthUploadStream(limited.stream, contentLength);

      const stored = await env.FILES.put(objectKey, body, {
        httpMetadata: {
          contentType,
          contentDisposition: 'attachment',
          cacheControl: 'private, no-store',
        },
      });
      if (!stored) throw new ApiError(500, 'The file could not be stored.');
      if (stored.size === 0) {
        await env.FILES.delete(objectKey);
        throw new ApiError(400, 'Empty files are not supported.');
      }
      if (limited.size() !== stored.size) {
        await env.FILES.delete(objectKey);
        throw new ApiError(400, 'The uploaded file could not be verified.');
      }

      const createdAt = nowIso();
      const attachment = {
        id,
        objectKey,
        fileName,
        contentType,
        size: stored.size,
        createdAt,
      };
      try {
        await createAttachment(db, user.id, taskId, attachment);
      } catch (error) {
        await env.FILES.delete(objectKey);
        throw error;
      }
      notifyWorkspaceChanged(c, user.id);
      return Response.json(
        {
          attachment: {
            id,
            fileName,
            contentType,
            size: stored.size,
            createdAt,
          },
        },
        { status: 201 },
      );
    }),
  );
