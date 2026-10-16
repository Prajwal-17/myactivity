import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError } from '@/src/app/api/_lib/http';
import { attachmentDisposition } from '@/src/app/api/_lib/uploads';
import { findAttachment } from '@/src/app/api/_lib/resources';
import { isPreviewableImageType } from '@myactivity/shared/domain/constants';
import type { AttachmentParams } from '@/src/app/api/_lib/route-types';

export const GET = (request: Request, { params }: AttachmentParams) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const { id } = await params;
    const attachment = await findAttachment(db, user.id, id);
    if (!attachment) throw new ApiError(404, 'Attachment not found.');
    const object = await env.FILES.get(attachment.objectKey);
    if (!object?.body) throw new ApiError(404, 'Attachment file not found.');
    const inline =
      new URL(request.url).searchParams.get('inline') === '1' &&
      isPreviewableImageType(attachment.contentType);

    const headers = new Headers({
      'Content-Type': attachment.contentType,
      'Content-Disposition': attachmentDisposition(attachment.fileName, inline),
      'Content-Length': String(attachment.size),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'",
    });
    if (object.httpEtag) headers.set('ETag', object.httpEtag);
    return new Response(object.body, { headers });
  });
