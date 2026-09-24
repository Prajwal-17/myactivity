import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { ApiError } from '../_lib/http';
import { identity, readBody, readWorkspace, route } from '../_lib/workspace';

const patchSchema = z
  .object({
    sidebarCollapsed: z.boolean().optional(),
    layout: z.enum(['list', 'board']).optional(),
  })
  .strict();
export const PATCH = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    const parsed = patchSchema.safeParse(await readBody(request));
    if (!parsed.success) throw new ApiError(400, 'Invalid preferences.');
    await readWorkspace(user.id);
    const { sidebarCollapsed, layout } = parsed.data;
    if (sidebarCollapsed !== undefined || layout !== undefined)
      await env.DB.prepare(
        'UPDATE thread_workspaces SET sidebar_collapsed = COALESCE(?, sidebar_collapsed), layout = COALESCE(?, layout) WHERE user_id = ?',
      )
        .bind(
          sidebarCollapsed === undefined ? null : Number(sidebarCollapsed),
          layout ?? null,
          user.id,
        )
        .run();
    return Response.json({ ok: true });
  });
