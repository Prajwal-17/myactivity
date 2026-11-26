import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '../_lib/api';
import { ApiError, readJson } from '../_lib/http';
import { notifyWorkspaceChanged } from '../realtime';
import {
  createWriting,
  deleteWriting,
  findWriting,
  listWriting,
  updateWriting,
} from '../_lib/writing';
import {
  writingCreateSchema,
  writingPatchSchema,
} from '@myactivity/shared/domain';
import { Hono } from 'hono';

export const writingRoutes = new Hono<{ Bindings: Cloudflare.Env }>()
  .get('/', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      return Response.json({
        writing: await listWriting(getDb(env.DB), user.id),
      });
    }),
  )
  .post('/', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const parsed = writingCreateSchema.safeParse(await readJson(c.req.raw));
      if (!parsed.success)
        throw new ApiError(400, 'Write between 1 and 10,000 characters.');
      const writing = await createWriting(getDb(env.DB), user.id, parsed.data);
      notifyWorkspaceChanged(c, user.id);
      return Response.json({ writing }, { status: 201 });
    }),
  )
  .get('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const writing = await findWriting(
        getDb(env.DB),
        user.id,
        c.req.param('id'),
      );
      if (!writing) throw new ApiError(404, 'Writing entry not found.');
      return Response.json({ writing });
    }),
  )
  .patch('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const parsed = writingPatchSchema.safeParse(await readJson(c.req.raw));
      if (!parsed.success)
        throw new ApiError(400, 'Write between 1 and 10,000 characters.');
      const writing = await updateWriting(
        getDb(env.DB),
        user.id,
        c.req.param('id'),
        parsed.data.content,
        parsed.data.date,
        parsed.data.time,
      );
      notifyWorkspaceChanged(c, user.id);
      return Response.json({ writing });
    }),
  )
  .delete('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      await deleteWriting(getDb(env.DB), user.id, c.req.param('id'));
      notifyWorkspaceChanged(c, user.id);
      return Response.json({ ok: true });
    }),
  );
