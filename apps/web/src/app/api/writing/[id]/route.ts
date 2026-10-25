import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '../../_lib/api';
import { ApiError, readJson } from '../../_lib/http';
import { deleteWriting, findWriting, updateWriting } from '../../_lib/writing';
import { writingPatchSchema } from '@myactivity/shared/domain';

type Context = { params: Promise<{ id: string }> };
export const GET = (request: Request, { params }: Context) =>
  route(request, async () => {
    const user = await identity(request);
    const { id } = await params;
    const writing = await findWriting(getDb(env.DB), user.id, id);
    if (!writing) throw new ApiError(404, 'Writing entry not found.');
    return Response.json({ writing });
  });
export const PATCH = (request: Request, { params }: Context) =>
  route(request, async () => {
    const user = await identity(request);
    const { id } = await params;
    const parsed = writingPatchSchema.safeParse(await readJson(request));
    if (!parsed.success)
      throw new ApiError(400, 'Write between 1 and 10,000 characters.');
    return Response.json({
      writing: await updateWriting(
        getDb(env.DB),
        user.id,
        id,
        parsed.data.content,
        parsed.data.date,
        parsed.data.time,
      ),
    });
  });
export const DELETE = (request: Request, { params }: Context) =>
  route(request, async () => {
    const user = await identity(request);
    const { id } = await params;
    await deleteWriting(getDb(env.DB), user.id, id);
    return Response.json({ ok: true });
  });
