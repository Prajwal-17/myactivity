import { env } from 'cloudflare:workers';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError, readJson } from '@/src/app/api/_lib/http';
import { createProject, listProjects } from '@/src/app/api/_lib/resources';
import { projectWriteSchema } from '@/src/types';

export const GET = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    return Response.json({ projects: await listProjects(env.DB, user.id) });
  });

export const POST = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    const parsed = projectWriteSchema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError(400, 'Invalid project.');
    return Response.json(
      { project: await createProject(env.DB, user.id, parsed.data) },
      { status: 201 },
    );
  });
