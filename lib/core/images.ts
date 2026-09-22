import { resolveTask } from './recurrence';
import type { Snapshot, TaskImage } from './types';

// Template images share immutable R2 objects. Each occurrence has its own
// metadata identity so removing an image affects only that occurrence.
export function taskImages(snapshot: Snapshot, taskId: string): TaskImage[] {
  const task = resolveTask(snapshot, taskId);
  const series = snapshot.series.find((s) => s.id === task?.seriesId);
  const templateId =
    task?.parentId === series?.template.parentId
      ? series?.template.id
      : series?.children.find((c) => taskId.endsWith(`~${c.id}`))?.id;
  const images = new Map<string, TaskImage>();
  for (const image of series?.images ?? []) {
    if (image.taskId !== templateId || image.deletedAt) continue;
    const id = `${taskId}~image~${image.id}`;
    images.set(id, { ...image, id, taskId, revision: 0 });
  }
  for (const image of snapshot.images)
    if (image.taskId === taskId) images.set(image.id, image);
  return [...images.values()].filter((i) => !i.deletedAt);
}

export function resolveImage(snapshot: Snapshot, id: string) {
  const existing = snapshot.images.find((i) => i.id === id);
  if (existing) return existing.deletedAt ? undefined : existing;
  const [taskId] = id.split('~image~');
  return taskImages(snapshot, taskId).find((i) => i.id === id);
}
