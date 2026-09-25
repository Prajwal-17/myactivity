import { and, eq } from 'drizzle-orm';
import { taskImages, tasks } from '@/db/schema';
import { handle, type ImageParams } from '../../../../_lib/handler';
import { ApiError } from '../../../../_lib/http';
export function GET(request: Request, context: ImageParams) {
  return handle(request, async ({ db, env }) => {
    const { id, imageId } = await context.params;
    const image = await db
      .select({ id: taskImages.id })
      .from(taskImages)
      .innerJoin(tasks, eq(taskImages.taskId, tasks.id))
      .where(and(eq(taskImages.id, imageId), eq(taskImages.taskId, id)))
      .get();
    if (!image) throw new ApiError(404, 'Image not found.');
    const object = await env.IMAGES.get(image.id);
    if (!object) throw new ApiError(404, 'Image not found.');
    const headers = new Headers({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    object.writeHttpMetadata(headers);
    return new Response(object.body, { headers });
  });
}
export function DELETE(request: Request, context: ImageParams) {
  return handle(request, async ({ db, env }) => {
    const { id, imageId } = await context.params;
    const where = and(eq(taskImages.id, imageId), eq(taskImages.taskId, id));
    const image = await db
      .select({ id: taskImages.id })
      .from(taskImages)
      .where(where)
      .get();
    if (image) {
      await env.IMAGES.delete(image.id);
      await db.delete(taskImages).where(where).run();
    }
    return Response.json({ deleted: imageId });
  });
}
