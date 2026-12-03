import { MAX_ATTACHMENT_SIZE } from '@myactivity/shared/domain/constants';
import { ApiError } from '@/src/http';

const allowedContentTypes = new Set([
  'image/avif',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
  'text/csv',
  'text/plain',
]);

export function normalizeContentType(value: string | null) {
  const contentType = value?.split(';', 1)[0]?.trim().toLowerCase() ?? '';
  return allowedContentTypes.has(contentType) ? contentType : null;
}

export function safeFileName(value: string | null) {
  const baseName = (value ?? '')
    .replace(/\\/g, '/')
    .split('/')
    .at(-1)
    ?.split('')
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join('')
    .trim()
    .slice(0, 255);
  if (!baseName) throw new ApiError(400, 'Choose a file with a valid name.');
  return baseName;
}

export function attachmentDisposition(fileName: string, inline = false) {
  const asciiName = fileName.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const encodedName = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (character) => '%' + character.charCodeAt(0).toString(16).toUpperCase(),
  );
  return (
    (inline ? 'inline' : 'attachment') +
    '; filename="' +
    asciiName +
    "\"; filename*=UTF-8''" +
    encodedName
  );
}

export function limitUploadStream(
  source: ReadableStream<Uint8Array>,
  maximum = MAX_ATTACHMENT_SIZE,
) {
  let size = 0;
  const stream = source.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        size += chunk.byteLength;
        if (size > maximum) {
          controller.error(new ApiError(413, 'Files may not exceed 30 MB.'));
          return;
        }
        controller.enqueue(chunk);
      },
    }),
  );
  return { stream, size: () => size };
}

export function fixedLengthUploadStream(
  source: ReadableStream<Uint8Array>,
  length: number,
) {
  return source.pipeThrough(new FixedLengthStream(length));
}

export function assertUploadLength(value: string | null) {
  if (value === null) return null;
  if (!/^\d+$/.test(value))
    throw new ApiError(400, 'The uploaded file size could not be verified.');

  const size = Number(value);
  if (!Number.isSafeInteger(size))
    throw new ApiError(400, 'The uploaded file size could not be verified.');
  if (size > MAX_ATTACHMENT_SIZE)
    throw new ApiError(413, 'Files may not exceed 30 MB.');
  if (size === 0) throw new ApiError(400, 'Empty files are not supported.');
  return size;
}
