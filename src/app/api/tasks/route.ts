import { env } from 'cloudflare:workers';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError, readJson } from '@/src/app/api/_lib/http';
import { createTask, listTasks } from '@/src/app/api/_lib/resources';
import { taskWriteSchema } from '@/src/types';

export const GET = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    const projectId = new URL(request.url).searchParams.get('projectId');
    return Response.json({
      tasks: await listTasks(env.DB, user.id, projectId),
    });
  });

export const POST = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    const parsed = taskWriteSchema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError(400, 'Invalid task.');
    return Response.json(
      { task: await createTask(env.DB, user.id, parsed.data) },
      { status: 201 },
    );
  });
