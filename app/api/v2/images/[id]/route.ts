import { resolveImage } from "@/lib/core/images";
import { resolveTask } from "@/lib/core/recurrence";
import { handle } from "../../../_lib/handler";
import { ApiError, readBytes } from "../../../_lib/http";
import { imageMime } from "../../../_lib/images";
import { readSnapshot } from "../../../_lib/store";
type Params = { params: Promise<{ id: string }> };
export const PUT = (request: Request, { params }: Params) =>
  handle(request, async ({ env }) => {
    const { id } = await params;
    const image = (await readSnapshot(env.DB)).images.find((v) => v.id === id);
    if (!image)
      throw new ApiError(404, "Image metadata is not synchronized yet.");
    const bytes = await readBytes(request, 5 * 1024 * 1024);
    const mime = imageMime(bytes);
    if (!mime || mime !== image.mime || bytes.length !== image.size)
      throw new ApiError(400, "Image content does not match its metadata.");
    const key = `v2/${id}`;
    if (image.objectKey !== key)
      throw new ApiError(400, "Invalid storage prefix.");
    // Deterministic key makes upload retry safe; metadata is committed first.
    await env.IMAGES.put(key, bytes, { httpMetadata: { contentType: mime } });
    return Response.json({ id });
  });
export const GET = (request: Request, { params }: Params) =>
  handle(request, async ({ env }) => {
    const { id } = await params;
    const s = await readSnapshot(env.DB);
    const image = resolveImage(s, id);
    const task = image && resolveTask(s, image.taskId);
    if (!image || !task || task.deletedAt)
      throw new ApiError(404, "Image not found.");
    const object = await env.IMAGES.get(image.objectKey);
    if (!object) throw new ApiError(404, "Image upload is still pending.");
    return new Response(object.body, {
      headers: {
        "Content-Type": image.mime,
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
      },
    });
  });
