import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '../_lib/api';
import { ApiError, readJson } from '../_lib/http';
import { createWriting, listWriting } from '../_lib/writing';
import { writingCreateSchema } from '@myactivity/shared/domain';

export const GET = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    return Response.json({
      writing: await listWriting(getDb(env.DB), user.id),
    });
  });
export const POST = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    const parsed = writingCreateSchema.safeParse(await readJson(request));
    if (!parsed.success)
      throw new ApiError(400, 'Write between 1 and 10,000 characters.');
    return Response.json(
      { writing: await createWriting(getDb(env.DB), user.id, parsed.data) },
      { status: 201 },
    );
  });
