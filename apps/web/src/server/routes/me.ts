import { Hono } from 'hono';
import { identity, route } from '../_lib/api';

export const meRoutes = new Hono<{ Bindings: Cloudflare.Env }>().get(
  '/',
  (c) =>
    route(c.req.raw, async () =>
      Response.json({ user: await identity(c.req.raw) }),
    ),
);
