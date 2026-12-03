import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { auth } from './features/auth/handler';
import { isDevClientOrigin } from './features/auth/dev-origins';
import { files } from './features/attachments/routes';
import { workspace } from './features/workspace/routes';
import { authenticate, route } from './request';

export { WorkspaceObject } from './features/workspace/object';

const app = new Hono<{ Bindings: Cloudflare.Env }>();
app.use('/api/*', async (c, next) => {
  const origin = c.req.header('Origin');
  // Leave upgrade responses untouched so their WebSocket can pass through.
  if (!origin || !isDevClientOrigin(origin) || c.req.header('Upgrade'))
    return next();
  return cors({
    origin,
    credentials: true,
    allowMethods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-MyActivity-Account'],
  })(c, next);
});
app.on(['GET', 'POST'], '/api/auth/*', (c) => auth(c.req.raw, c.env));
app.get('/api/me', (c) =>
  route(c.req.raw, async () => {
    const { user } = await authenticate(c.req.raw, c.env);
    return Response.json({ user });
  }),
);
app.route('/api', workspace);
app.route('/api', files);
app.get('/', (c) => c.redirect('/health'));
app.get('/health', (c) =>
  c.json({ status: 'ok' }, 200, { 'Cache-Control': 'no-store' }),
);
app.notFound((c) =>
  c.json({ error: 'Not found.' }, 404, { 'Cache-Control': 'no-store' }),
);

export default app;
