export const MAX_ATTACHMENT_SIZE = 30 * 1024 * 1024;
export const MAX_PROJECT_NAME_LENGTH = 60;
export const projectDescriptionLimit = 10000;
export const MAX_TASK_TITLE_LENGTH = 300;
export const MAX_TASK_NOTES_LENGTH = 10000;
export const MAX_SUBTASKS = 100;

export const colors = ['violet', 'blue', 'green', 'orange', 'rose'] as const;

export const trashListDestinations = [
  'inbox',
  'today',
  'upcoming',
  'anytime',
  'someday',
] as const;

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
