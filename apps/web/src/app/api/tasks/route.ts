import { attachments } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError, readJson } from '@/src/app/api/_lib/http';
import { createTask, listTasks } from '@/src/app/api/_lib/resources';
import { taskWriteSchema } from '@myactivity/shared/domain';

export const GET = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const projectId = new URL(request.url).searchParams.get('projectId');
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
