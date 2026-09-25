export const MAX_ATTACHMENT_SIZE = 30 * 1024 * 1024;

const previewableImageTypes = new Set([
  'image/avif',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function isPreviewableImageType(contentType: string) {
  return previewableImageTypes.has(contentType);
}
