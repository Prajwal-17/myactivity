import { Hono } from 'hono';
import { route } from '../_lib/api';

export const healthRoutes = new Hono<{ Bindings: Cloudflare.Env }>().get(
  '/',
  (c) =>
    route(c.req.raw, async () =>
      Response.json(
        { status: 'ok' },
        { headers: { 'Cache-Control': 'no-store' } },
      ),
    ),
);
