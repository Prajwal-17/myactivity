import { env } from 'cloudflare:workers';
import { Hono } from 'hono';
import { getDb } from '@/db';
import {
  noteCreate,
  noteDelete,
  noteId,
  noteUpdate,
  type NoteMutation,
} from '@myactivity/shared/domain';
import { identity, route } from '../_lib/api';
import { ApiError, readJson } from '../_lib/http';
import { listNotes, mutateNote } from '../_lib/notes';
import { notifyWorkspaceChanged } from '../realtime';

export const noteRoutes = new Hono<{ Bindings: Cloudflare.Env }>()
  .get('/', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      return Response.json({ notes: await listNotes(getDb(env.DB), user.id) });
    }),
  )
  .get('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const [note] = await listNotes(getDb(env.DB), user.id, [
        c.req.param('id'),
      ]);
      if (!note) throw new ApiError(404, 'Note not found.');
      return Response.json({ note });
    }),
  )
  .on(['POST', 'PATCH', 'DELETE'], ['/', '/:id'], (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const raw = await readJson(c.req.raw);
      const method = c.req.method;
      let mutation: NoteMutation;
      if (method === 'POST' && !c.req.param('id')) {
        const parsed = noteCreate.safeParse(raw);
        if (!parsed.success) throw new ApiError(400, 'Invalid note.');
        mutation = { method: 'POST', payload: parsed.data };
      } else if (method === 'PATCH') {
        const parsed = noteUpdate.safeParse(raw);
        if (!parsed.success) throw new ApiError(400, 'Invalid note update.');
        mutation = { method: 'PATCH', payload: parsed.data };
      } else if (method === 'DELETE') {
        const parsed = noteDelete.safeParse(raw);
        if (!parsed.success) throw new ApiError(400, 'Invalid note deletion.');
        mutation = { method: 'DELETE', payload: parsed.data };
      } else throw new ApiError(404, 'Note not found.');
      const id = noteId.safeParse(
        mutation.method === 'POST' ? mutation.payload.id : c.req.param('id'),
      );
      if (!id.success) throw new ApiError(404, 'Note not found.');
      const result = await mutateNote(env.DB, user.id, id.data, mutation);
      if ('missing' in result) throw new ApiError(404, 'Note not found.');
      if ('reused' in result)
        throw new ApiError(
          409,
          'This mutation ID already belongs to another change.',
        );
      if ('conflict' in result)
        return Response.json(
          {
            error: 'This note changed on another device.',
            current: result.conflict,
          },
          { status: 409 },
        );
      notifyWorkspaceChanged(c, user.id);
      return Response.json(result, { status: method === 'POST' ? 201 : 200 });
    }),
  );
