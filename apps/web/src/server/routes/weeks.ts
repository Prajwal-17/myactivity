import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '../_lib/api';
import { ApiError, readJson } from '../_lib/http';
import { findWeeklyNote, updateWeeklyNote } from '../_lib/resources';
import { notifyWorkspaceChanged } from '../realtime';
import { weekStart as startOfWeek } from '@myactivity/shared/domain/dates';
import { weeklyNotePatchSchema } from '@myactivity/shared/domain';
import { Hono } from 'hono';

function validWeekStart(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && startOfWeek(value) === value;
}

export const weekRoutes = new Hono<{ Bindings: Cloudflare.Env }>()
  .get('/:weekStart', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const weekStart = c.req.param('weekStart');
      if (!validWeekStart(weekStart))
        throw new ApiError(400, 'Choose a valid Monday for this week.');
      return Response.json({
        weeklyNote: await findWeeklyNote(db, user.id, weekStart),
      });
    }),
  )
  .patch('/:weekStart', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const weekStart = c.req.param('weekStart');
      if (!validWeekStart(weekStart))
        throw new ApiError(400, 'Choose a valid Monday for this week.');
      const parsed = weeklyNotePatchSchema.safeParse(await readJson(c.req.raw));
      if (!parsed.success || Object.keys(parsed.data).length !== 1)
        throw new ApiError(400, 'Update either the weekly plan or review.');
      const weeklyNote = await updateWeeklyNote(
        db,
        user.id,
        weekStart,
        parsed.data,
      );
      notifyWorkspaceChanged(c, user.id);
      return Response.json({ weeklyNote });
    }),
  );
