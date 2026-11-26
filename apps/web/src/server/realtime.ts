import { env } from 'cloudflare:workers';
import type { Context } from 'hono';
import { Hono } from 'hono';
import { identity, route } from './_lib/api';
import { ApiError } from './_lib/http';
import type { WorkspaceRoom } from './workspace-room';

// The Worker cannot upgrade a WebSocket itself; it validates the session and
// hands the Upgrade request to the user's room (plans/07 §1).
export const realtimeRoutes = new Hono<{ Bindings: Cloudflare.Env }>().get(
  '/',
  (c) =>
    route(
      c.req.raw,
      async () => {
        const user = await identity(c.req.raw);
        const stub = workspaceRoom(user.id);
        return stub.fetch(c.req.raw);
      },
      // A 101 upgrade response has immutable headers; skip the no-store patch.
      { patchHeaders: false },
    ),
);

/** The room stub for one user's workspace; `idFromName` keeps it per-account. */
export function workspaceRoom(userId: string) {
  // The generated bindings type keeps the namespace non-generic; narrow it so
  // the RPC method is typed.
  const rooms = env
    .WORKSPACE_ROOMS as unknown as DurableObjectNamespace<WorkspaceRoom>;
  return rooms.getByName(userId);
}

/**
 * Notify the user's other devices after a REST mutation committed to D1.
 * Best-effort: realtime is only an accelerator, so a missing execution
 * context or binding must never fail an already-committed write.
 */
export function notifyWorkspaceChanged(c: Context, userId: string) {
  try {
    c.executionCtx.waitUntil(workspaceRoom(userId).broadcastChanged());
  } catch {
    // Focus/online/minute-timer sync still covers the change.
  }
}
