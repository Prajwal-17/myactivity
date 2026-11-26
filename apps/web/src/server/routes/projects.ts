import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '../_lib/api';
import { ApiError, readJson } from '../_lib/http';
import { notifyWorkspaceChanged } from '../realtime';
import {
  createProject,
  deleteProject,
  findProject,
  listProjects,
  updateProject,
} from '../_lib/resources';
import { projectWriteSchema } from '@myactivity/shared/domain';
import { Hono } from 'hono';

const projectPatchSchema = projectWriteSchema
  .omit({ id: true })
  .partial()
  .strict();

export const projectRoutes = new Hono<{ Bindings: Cloudflare.Env }>()
  .get('/', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      return Response.json({ projects: await listProjects(db, user.id) });
    }),
  )
  .post('/', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const parsed = projectWriteSchema.safeParse(await readJson(c.req.raw));
      if (!parsed.success) throw new ApiError(400, 'Invalid project.');
      const project = await createProject(db, user.id, parsed.data);
      notifyWorkspaceChanged(c, user.id);
      return Response.json({ project }, { status: 201 });
    }),
  )
  .get('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const project = await findProject(db, user.id, c.req.param('id'));
      if (!project) throw new ApiError(404, 'Project not found.');
      return Response.json({ project });
    }),
  )
  .patch('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const id = c.req.param('id');
      const current = await findProject(db, user.id, id);
      if (!current) throw new ApiError(404, 'Project not found.');
      const parsed = projectPatchSchema.safeParse(await readJson(c.req.raw));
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
      notifyWorkspaceChanged(c, user.id);
      return Response.json({
        project: saved,
      });
    }),
  )
  .delete('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      if (!(await deleteProject(db, user.id, c.req.param('id'))))
        throw new ApiError(404, 'Project not found.');
      notifyWorkspaceChanged(c, user.id);
      return Response.json({ ok: true });
    }),
  );
