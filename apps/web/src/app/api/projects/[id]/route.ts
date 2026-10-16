import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError, readJson } from '@/src/app/api/_lib/http';
import {
  deleteProject,
  findProject,
  updateProject,
} from '@/src/app/api/_lib/resources';
import { projectWriteSchema } from '@myactivity/shared/domain';
import type { ProjectParams } from '@/src/app/api/_lib/route-types';

const projectPatchSchema = projectWriteSchema
  .omit({ id: true })
  .partial()
  .strict();

export const GET = (request: Request, { params }: ProjectParams) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const { id } = await params;
    const project = await findProject(db, user.id, id);
    if (!project) throw new ApiError(404, 'Project not found.');
    return Response.json({ project });
  });

export const PATCH = (request: Request, { params }: ProjectParams) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const { id } = await params;
    const current = await findProject(db, user.id, id);
    if (!current) throw new ApiError(404, 'Project not found.');
    const parsed = projectPatchSchema.safeParse(await readJson(request));
    if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0)
      throw new ApiError(400, 'Invalid project update.');
    const merged = projectWriteSchema.safeParse({
      id,
      name: current.name,
      color: current.color,
      archived: current.archived,
      position: current.position,
      ...parsed.data,
    });
    if (!merged.success) throw new ApiError(400, 'Invalid project update.');
    const project = merged.data;
    const saved = await updateProject(
      db,
      user.id,
      id,
      {
        name: project.name,
        color: project.color,
        archived: project.archived,
        position: project.position ?? current.position,
      },
      Object.keys(parsed.data),
    );
    if (!saved) throw new ApiError(500, 'Project could not be saved.');
    return Response.json({
      project: saved,
    });
  });

export const DELETE = (request: Request, { params }: ProjectParams) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const { id } = await params;
    if (!(await deleteProject(db, user.id, id)))
      throw new ApiError(404, 'Project not found.');
    return Response.json({ ok: true });
  });
