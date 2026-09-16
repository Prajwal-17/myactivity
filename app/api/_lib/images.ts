import { inArray, notInArray } from 'drizzle-orm';
import type { Database } from '@/db';
import { taskImages, tasks } from '@/db/schema';
export function imageMime(bytes: Uint8Array) {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
    return 'image/jpeg';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v))
    return 'image/png';
  if (
    new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp';
  return null;
}
export async function purgeOrphanImages(db: Database, bucket: R2Bucket) {
  const rows = await db
    .select({ id: taskImages.id })
    .from(taskImages)
    .where(
      notInArray(taskImages.taskId, db.select({ id: tasks.id }).from(tasks)),
    )
    .limit(100)
    .all();
  if (!rows.length) return;
  await bucket.delete(rows.map((i) => i.id));
  await db
    .delete(taskImages)
    .where(
      inArray(
        taskImages.id,
        rows.map((i) => i.id),
      ),
    )
    .run();
}
