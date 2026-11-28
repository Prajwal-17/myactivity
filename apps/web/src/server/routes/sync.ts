import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '../_lib/api';
import { ApiError } from '../_lib/http';
import { cleanTaskFiles } from '../_lib/file-cleanup';
import { workspaceDelta } from '../_lib/resources';
import { Hono } from 'hono';

/** Incremental workspace read. Without `since` this is the initial full
 *  snapshot a device needs to build its local store; with `since` it returns
 *  only the change-log rows beyond that cursor, so a device that syncs after
 *  any small edit no longer downloads its entire workspace. */
export const syncRoutes = new Hono<{ Bindings: Cloudflare.Env }>().get(
  '/',
  (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const params = new URL(c.req.raw.url).searchParams;
      const raw = params.get('since');
      let since: number | null = null;
      if (raw !== null) {
        const parsed = Number(raw);
        if (!Number.isSafeInteger(parsed) || parsed < 0)
          throw new ApiError(400, 'Invalid sync cursor.');
        since = parsed;
      }
      c.executionCtx.waitUntil(cleanTaskFiles(env.DB, env.FILES, user.id));
      return Response.json(
        await workspaceDelta(
          db,
          user.id,
          since,
          params.get('include') === 'notes',
        ),
      );
    }),
);
