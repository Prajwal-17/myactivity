import type { Attachment } from '@myactivity/shared/domain';
const extensionTypes: Record<string, string> = {
  avif: 'image/avif',
  csv: 'text/csv',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  pdf: 'application/pdf',
  png: 'image/png',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  webp: 'image/webp',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  zip: 'application/zip',
};

export function previewUrl(attachmentId: string) {
  return (
    '/api/attachments/' +
    encodeURIComponent(attachmentId) +
    '/download?inline=1'
  );
}

export function fileSize(size: number) {
  if (size < 1024 * 1024) return Math.max(1, Math.round(size / 1024)) + ' KB';
  return (size / (1024 * 1024)).toFixed(1) + ' MB';
}

export function fileKind(attachment: Attachment) {
  const extension = attachment.fileName.split('.').at(-1)?.toLowerCase();
  if (extension) return extension.toUpperCase();
  return attachment.contentType.split('/').at(-1) || 'File';
}

export function downloadUrl(attachmentId: string) {
  return '/api/attachments/' + encodeURIComponent(attachmentId) + '/download';
}

export function contentType(file: File) {
  if (file.type) return file.type;
  const extension = file.name.split('.').at(-1)?.toLowerCase() ?? '';
  return extensionTypes[extension] ?? 'application/octet-stream';
}
