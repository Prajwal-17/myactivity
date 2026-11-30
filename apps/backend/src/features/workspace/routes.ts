import { Hono } from 'hono';
import {
  needsBody,
  taskListQuerySchema,
  workspaceOperationNames,
  workspaceOperations,
  workspaceSocketPath,
} from '@myactivity/shared/api/workspace-protocol';
import { ApiError, readJson } from '@/src/http';
import { authenticate, route } from '@/src/request';
import { isDevClientOrigin } from '../auth/dev-origins';

export const workspace = new Hono<{ Bindings: Cloudflare.Env }>();

workspace.get(workspaceSocketPath, (c) =>
  route(c.req.raw, async () => {
    const request = c.req.raw;
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      throw new ApiError(426, 'A WebSocket upgrade is required.');
    const origin = request.headers.get('Origin');
    const sameOrigin =
      origin === new URL(request.url).origin || isDevClientOrigin(origin);
    if (!sameOrigin && (origin || !request.headers.get('Authorization')))
      throw new ApiError(403, 'This request came from another site.');
    const { session } = await authenticate(request, c.env);
    if (c.req.query('account') !== session.account)
      throw new ApiError(401, 'The account changed. Please sign in again.');
    return c.env.WORKSPACE_SESSIONS.getByName(session.account).fetch(
      new Request(request.url, {
        headers: {
          Upgrade: 'websocket',
          'X-Workspace-Account': session.account,
          'X-Workspace-Session': session.sessionId,
          'X-Workspace-Local': session.local ? '1' : '0',
        },
      }),
    );
  }),
);

// Keep the resource API usable by previously released native clients.
for (const operation of workspaceOperationNames) {
  const { method, path } = workspaceOperations[operation];
  workspace.on(method, path, (c) =>
    route(c.req.raw, async () => {
      const { session } = await authenticate(c.req.raw, c.env);
      const filters =
        operation === 'taskList'
          ? taskListQuerySchema.safeParse(c.req.query())
          : undefined;
      if (filters && !filters.success)
        throw new ApiError(400, 'Invalid task list filters.');
      return c.env.WORKSPACE_SESSIONS.getByName(session.account).execute(
        session,
        {
          operation,
          params: {
            id: c.req.param('id'),
            ...filters?.data,
          },
          body: needsBody(method) ? await readJson(c.req.raw) : undefined,
        },
      );
    }),
  );
}
