import { Hono } from 'hono';
import { authenticate, route } from '@/src/request';
import { attachmentDownload, attachmentUpload } from './handlers';

export const files = new Hono<{ Bindings: Cloudflare.Env }>()
  .post('/tasks/:id/attachments', (c) =>
    route(c.req.raw, async () => {
      const { user } = await authenticate(c.req.raw, c.env);
      const response = await attachmentUpload({
        env: c.env,
        user,
        params: { id: c.req.param('id') },
        request: c.req.raw,
      });
      if (response.ok)
        c.executionCtx.waitUntil(
          c.env.WORKSPACE_SESSIONS.getByName(user.id)
            .notify()
            .catch((error: unknown) => {
              console.error('MyActivity attachment notification failed', error);
            }),
        );
      return response;
    }),
  )
  .get('/attachments/:id/download', (c) =>
    route(c.req.raw, async () => {
      const { user } = await authenticate(c.req.raw, c.env);
      return attachmentDownload({
        env: c.env,
        user,
        params: { id: c.req.param('id') },
        request: c.req.raw,
      });
    }),
  );
