import { env } from 'cloudflare:workers';
import { getAuth } from './auth';
import { ApiError, readBytes, verifyRequest } from './http';
import { isOwner } from '@/lib/owner';
import { workspaceSchema, type Workspace } from '@/src/types';

export type Identity = { id: string; email: string };
const emptyWorkspace: Workspace = { projects: [], tasks: [] };

export async function route(request: Request, action: () => Promise<Response>) {
  try {
    verifyRequest(request);
    const response = await action();
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    if (!(error instanceof ApiError)) console.error('Thread API error', error);
    return Response.json(
      {
        error:
          error instanceof ApiError
            ? error.message
            : 'Something went wrong. Please try again.',
      },
      {
        status: error instanceof ApiError ? error.status : 500,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }
}

export async function identity(request: Request): Promise<Identity> {
  const session = await getAuth(env, request).api.getSession({
    headers: request.headers,
  });
  if (session && isOwner(session.user, env.OWNER_EMAIL))
    return { id: session.user.id, email: session.user.email };
  throw new ApiError(401, 'Please sign in to continue.');
}

export async function readBody(request: Request) {
  const bytes = await readBytes(request, 2_000_000);
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ApiError(400, 'Invalid request body.');
  }
}

export async function ensureWorkspace(userId: string) {
  await env.DB.prepare(
    'INSERT OR IGNORE INTO thread_workspaces (user_id, body) VALUES (?, ?)',
  )
    .bind(userId, JSON.stringify(emptyWorkspace))
    .run();
}

export async function readWorkspace(userId: string) {
  await ensureWorkspace(userId);
  const row = await env.DB.prepare(
    'SELECT body, revision, sidebar_collapsed, layout FROM thread_workspaces WHERE user_id = ?',
  )
    .bind(userId)
    .first<{
      body: string;
      revision: number;
      sidebar_collapsed: number;
      layout: 'list' | 'board';
    }>();
  if (!row) throw new ApiError(500, 'Workspace is unavailable.');
  return {
    workspace: workspaceSchema.parse(JSON.parse(row.body)),
    revision: row.revision,
    preferences: {
      sidebarCollapsed: !!row.sidebar_collapsed,
      layout: row.layout,
    },
  };
}
