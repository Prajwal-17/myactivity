import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '../_lib/api';
import { ApiError } from '../_lib/http';
import { deleteAttachment, findAttachment } from '../_lib/resources';
import { attachmentDisposition } from '../_lib/uploads';
import { isPreviewableImageType } from '@myactivity/shared/domain/constants';
import { Hono } from 'hono';

export const attachmentRoutes = new Hono<{ Bindings: Cloudflare.Env }>()
  .delete('/:id', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const id = c.req.param('id');
      const attachment = await findAttachment(db, user.id, id);
      if (!attachment) throw new ApiError(404, 'Attachment not found.');
      await env.FILES.delete(attachment.objectKey);
      if (!(await deleteAttachment(db, user.id, id)))
        throw new ApiError(404, 'Attachment not found.');
      return Response.json({ ok: true });
    }),
  )
  .get('/:id/download', (c) =>
    route(c.req.raw, async () => {
      const user = await identity(c.req.raw);
      const db = getDb(env.DB);
      const id = c.req.param('id');
      const attachment = await findAttachment(db, user.id, id);
      if (!attachment) throw new ApiError(404, 'Attachment not found.');
      const object = await env.FILES.get(attachment.objectKey);
      if (!object?.body) throw new ApiError(404, 'Attachment file not found.');
      const inline =
        new URL(c.req.raw.url).searchParams.get('inline') === '1' &&
        isPreviewableImageType(attachment.contentType);

      const headers = new Headers({
        'Content-Type': attachment.contentType,
        'Content-Disposition': attachmentDisposition(
          attachment.fileName,
          inline,
        ),
        'Content-Length': String(attachment.size),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "sandbox; default-src 'none'",
      });
      if (object.httpEtag) headers.set('ETag', object.httpEtag);
      return new Response(object.body, { headers });
    }),
  );
