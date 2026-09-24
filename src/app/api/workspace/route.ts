import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { workspaceSchema } from '@/src/types';
import { ApiError } from '../_lib/http';
import { identity, readBody, readWorkspace, route } from '../_lib/workspace';

const saveSchema = z.object({
  workspace: workspaceSchema,
  revision: z.number().int().nonnegative(),
});
export const GET = (request: Request) =>
  route(request, async () =>
    Response.json(await readWorkspace((await identity(request)).id)),
  );
export const PUT = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    const parsed = saveSchema.safeParse(await readBody(request));
    if (!parsed.success)
      throw new ApiError(400, 'The workspace contains invalid data.');
    await readWorkspace(user.id);
    const { workspace, revision } = parsed.data;
    const saved = await env.DB.prepare(
      'UPDATE thread_workspaces SET body = ?, revision = revision + 1 WHERE user_id = ? AND revision = ?',
    )
      .bind(JSON.stringify(workspace), user.id, revision)
      .run();
    if (saved.meta.changes !== 1)
      throw new ApiError(
        409,
        'Your workspace changed in another tab. Reload to use the latest version.',
      );
    return Response.json({ revision: revision + 1 });
  });
