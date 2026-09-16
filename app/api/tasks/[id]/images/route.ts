import { asc, count, eq } from 'drizzle-orm';
import { taskImages, tasks } from '@/db/schema';
import { handle, type TaskParams } from '../../../_lib/handler';
import { ApiError, readBytes } from '../../../_lib/http';
import { imageMime, purgeOrphanImages } from '../../../_lib/images';
export function GET(request: Request, context: TaskParams) {
  return handle(request, async ({ db }) => {
    const { id } = await context.params;
    const images = await db
      .select({
        id: taskImages.id,
        name: taskImages.name,
        mime: taskImages.mime,
        size: taskImages.size,
      })
      .from(taskImages)
      .where(eq(taskImages.taskId, id))
      .orderBy(asc(taskImages.createdAt), asc(taskImages.id))
      .all();
    return Response.json({ images });
  });
}
export function POST(request: Request, context: TaskParams) {
  return handle(request, async ({ db, env }) => {
    const { id: taskId } = await context.params;
    const exists = () =>
      db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, taskId)).get();
    if (!(await exists()))
      throw new ApiError(409, 'Task is still saving. Try uploading again.');
    const query = new URL(request.url).searchParams,
      suppliedId = query.get('id');
    if (suppliedId && !/^[a-zA-Z0-9-]{1,80}$/.test(suppliedId))
      throw new ApiError(400, 'Invalid image ID.');
    if (suppliedId) {
      const existing = await db
        .select()
        .from(taskImages)
        .where(eq(taskImages.id, suppliedId))
        .get();
      if (existing) {
        if (existing.taskId !== taskId)
          throw new ApiError(409, 'Image ID already exists.');
        return Response.json({ image: existing });
      }
    }
    const total = await db
      .select({ total: count() })
      .from(taskImages)
      .where(eq(taskImages.taskId, taskId))
      .get();
    if ((total?.total ?? 0) >= 12)
      throw new ApiError(400, 'Keep up to 12 images per task.');
    const bytes = await readBytes(request, 5 * 1024 * 1024);
    if (!bytes.length) throw new ApiError(413, 'Images must be under 5 MB.');
    const mime = imageMime(bytes);
    if (!mime || mime !== request.headers.get('content-type'))
      throw new ApiError(415, 'Choose a JPEG, PNG, or WebP image.');
    const id = suppliedId || crypto.randomUUID(),
      name = (query.get('name') || 'Image').slice(0, 160);
    await purgeOrphanImages(db, env.IMAGES);
    await env.IMAGES.put(id, bytes, { httpMetadata: { contentType: mime } });
    try {
      await db
        .insert(taskImages)
        .values({
          id,
          taskId,
          name,
          mime,
          size: bytes.length,
          createdAt: new Date().toISOString(),
        })
        .run();
    } catch (error) {
      await env.IMAGES.delete(id);
      throw error;
    }
    if (!(await exists())) {
      await purgeOrphanImages(db, env.IMAGES);
      throw new ApiError(409, 'This task was deleted.');
    }
    return Response.json(
      { image: { id, name, mime, size: bytes.length } },
      { status: 201 },
    );
  });
}
