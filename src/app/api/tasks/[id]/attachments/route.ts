import { env } from 'cloudflare:workers';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError } from '@/src/app/api/_lib/http';
import {
  createAttachment,
  findTask,
  listTaskAttachments,
  nowIso,
} from '@/src/app/api/_lib/resources';
import { MAX_ATTACHMENT_SIZE } from '@/src/lib/constants';
import {
  assertUploadLength,
  fixedLengthUploadStream,
  limitUploadStream,
  normalizeContentType,
  safeFileName,
} from '@/src/app/api/_lib/uploads';

export const GET = (
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) =>
  route(request, async () => {
    const user = await identity(request);
    const { id: taskId } = await params;
    if (!(await findTask(env.DB, user.id, taskId)))
      throw new ApiError(404, 'Task not found.');
    return Response.json({
      attachments: await listTaskAttachments(env.DB, user.id, taskId),
    });
  });

export const POST = (
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) =>
  route(request, async () => {
    const user = await identity(request);
    const { id: taskId } = await params;
    if (!(await findTask(env.DB, user.id, taskId)))
      throw new ApiError(404, 'Task not found.');
    const contentLength = assertUploadLength(
      request.headers.get('content-length'),
    );
    const fileName = safeFileName(
      new URL(request.url).searchParams.get('filename'),
    );
    const contentType = normalizeContentType(
      request.headers.get('content-type'),
    );
    if (!contentType)
      throw new ApiError(415, 'This file type is not supported.');
    if (!request.body) throw new ApiError(400, 'Choose a file to upload.');

    const id = crypto.randomUUID();
    const objectKey = 'attachments/' + id;
    const limited = limitUploadStream(request.body, MAX_ATTACHMENT_SIZE);
    const body =
      contentLength === null
        ? await new Response(limited.stream).arrayBuffer()
        : fixedLengthUploadStream(limited.stream, contentLength);
    if (limited.size() === 0)
      throw new ApiError(400, 'Empty files are not supported.');

    const stored = await env.FILES.put(objectKey, body, {
      httpMetadata: {
        contentType,
        contentDisposition: 'attachment',
        cacheControl: 'private, no-store',
      },
    });
    if (!stored) throw new ApiError(500, 'The file could not be stored.');
    if (stored.size === 0) {
      await env.FILES.delete(objectKey);
      throw new ApiError(400, 'Empty files are not supported.');
    }
    if (limited.size() !== stored.size) {
      await env.FILES.delete(objectKey);
      throw new ApiError(400, 'The uploaded file could not be verified.');
    }

    const createdAt = nowIso();
    const attachment = {
      id,
      objectKey,
      fileName,
      contentType,
      size: stored.size,
      createdAt,
    };
    try {
      await createAttachment(env.DB, user.id, taskId, attachment);
    } catch (error) {
      await env.FILES.delete(objectKey);
      throw error;
    }
    return Response.json(
      {
        attachment: {
          id,
          fileName,
          contentType,
          size: stored.size,
          createdAt,
        },
      },
      { status: 201 },
    );
  });
