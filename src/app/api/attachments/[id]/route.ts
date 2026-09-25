import { env } from 'cloudflare:workers';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError } from '@/src/app/api/_lib/http';
import { deleteAttachment, findAttachment } from '@/src/app/api/_lib/resources';
import type { AttachmentParams } from '@/src/app/api/_lib/route-types';

export const DELETE = (request: Request, { params }: AttachmentParams) =>
  route(request, async () => {
    const user = await identity(request);
    const { id } = await params;
    const attachment = await findAttachment(env.DB, user.id, id);
    if (!attachment) throw new ApiError(404, 'Attachment not found.');
    await env.FILES.delete(attachment.objectKey);
    if (!(await deleteAttachment(env.DB, user.id, id)))
      throw new ApiError(404, 'Attachment not found.');
    return Response.json({ ok: true });
  });
