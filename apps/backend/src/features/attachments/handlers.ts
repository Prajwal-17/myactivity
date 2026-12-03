import {
  assertUploadLength,
  fixedLengthUploadStream,
  limitUploadStream,
  normalizeContentType,
  safeFileName,
} from './uploads';
import {
  createAttachment,
  findTask,
  listTaskAttachments,
  nowIso,
} from '@/src/data/resources';
import { ApiError } from '@/src/http';
import { MAX_ATTACHMENT_SIZE } from '@myactivity/shared/domain/constants';
import { attachmentDisposition } from './uploads';
import { deleteAttachment, findAttachment } from '@/src/data/resources';
import { getDb } from '@/db';
import { isPreviewableImageType } from '@myactivity/shared/domain/constants';
import type { FeatureHandler, FileHandler } from '@/src/feature-handler';

export const attachmentList: FeatureHandler = async ({
  env,
  user,
  params: { id: taskId },
}) => {
  const db = getDb(env.MYACTIVITY_DB);
  if (!(await findTask(db, user.id, taskId)))
    throw new ApiError(404, 'Task not found.');
  return Response.json({
    attachments: await listTaskAttachments(db, user.id, taskId),
  });
};

export const attachmentUpload: FileHandler = async ({
  env,
  user,
  params: { id: taskId },
  request,
}) => {
  const db = getDb(env.MYACTIVITY_DB);
  if (!(await findTask(db, user.id, taskId)))
    throw new ApiError(404, 'Task not found.');
  const contentLength = assertUploadLength(
    request.headers.get('content-length'),
  );
  const fileName = safeFileName(
    new URL(request.url).searchParams.get('filename'),
  );
  const contentType = normalizeContentType(request.headers.get('content-type'));
  if (!contentType) throw new ApiError(415, 'This file type is not supported.');
  if (!request.body) throw new ApiError(400, 'Choose a file to upload.');

  const id = crypto.randomUUID();
  const objectKey = 'attachments/' + id;
  const limited = limitUploadStream(request.body, MAX_ATTACHMENT_SIZE);
  const body =
    contentLength === null
      ? await new Response(limited.stream).arrayBuffer()
      : fixedLengthUploadStream(limited.stream, contentLength);

  const stored = await env.TASK_ATTACHMENTS.put(objectKey, body, {
    httpMetadata: {
      contentType,
      contentDisposition: 'attachment',
      cacheControl: 'private, no-store',
    },
  });
  if (!stored) throw new ApiError(500, 'The file could not be stored.');
  if (stored.size === 0) {
    await env.TASK_ATTACHMENTS.delete(objectKey);
    throw new ApiError(400, 'Empty files are not supported.');
  }
  if (limited.size() !== stored.size) {
    await env.TASK_ATTACHMENTS.delete(objectKey);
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
    await createAttachment(db, user.id, taskId, attachment);
  } catch (error) {
    await env.TASK_ATTACHMENTS.delete(objectKey);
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
};

export const attachmentDelete: FeatureHandler = async ({
  env,
  user,
  params: { id },
}) => {
  const db = getDb(env.MYACTIVITY_DB);
  const attachment = await findAttachment(db, user.id, id);
  if (!attachment || !(await findTask(db, user.id, attachment.taskId)))
    throw new ApiError(404, 'Attachment not found.');
  await env.TASK_ATTACHMENTS.delete(attachment.objectKey);
  if (!(await deleteAttachment(db, user.id, id)))
    throw new ApiError(404, 'Attachment not found.');
  return Response.json({ ok: true });
};

export const attachmentDownload: FileHandler = async ({
  env,
  user,
  params: { id },
  request,
}) => {
  const db = getDb(env.MYACTIVITY_DB);
  const attachment = await findAttachment(db, user.id, id);
  if (!attachment) throw new ApiError(404, 'Attachment not found.');
  const object = await env.TASK_ATTACHMENTS.get(attachment.objectKey);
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
};
