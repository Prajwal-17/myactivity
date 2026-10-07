import { attachments } from '@/db/schema';
import { count, eq } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError, readJson } from '@/src/app/api/_lib/http';
import { createTask, listTasks } from '@/src/app/api/_lib/resources';
import { taskWriteSchema } from '@/src/types';

export const GET = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const projectId = new URL(request.url).searchParams.get('projectId');
    const [rows, counts] = await Promise.all([
      listTasks(db, user.id, projectId),
      db
        .select({ taskId: attachments.taskId, count: count() })
        .from(attachments)
        .where(eq(attachments.userId, user.id))
        .groupBy(attachments.taskId),
    ]);
    return Response.json({
      tasks: rows,
      attachmentCounts: Object.fromEntries(
        counts.map((item) => [item.taskId, item.count]),
      ),
    });
  });

export const POST = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const parsed = taskWriteSchema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError(400, 'Invalid task.');
    return Response.json(
      { task: await createTask(db, user.id, parsed.data) },
      { status: 201 },
    );
  });
