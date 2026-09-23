import { env } from 'cloudflare:workers';
import { getAuth } from './auth';
import { ApiError, readBytes, verifyRequest } from './http';
import { isOwner } from '@/lib/owner';
import { demoWorkspace } from '@/src/demo';
import { workspaceSchema, type Workspace } from '@/src/types';

export type Identity = { id: string; email: string; isDemo: boolean };
const maxDemoAge = 30 * 86400;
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
      { error: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.' },
      { status: error instanceof ApiError ? error.status : 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}

async function digest(token: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function demoCookie(request: Request) {
  return request.headers.get('cookie')?.split(';').map(part => part.trim()).find(part => part.startsWith('thread_demo='))?.slice('thread_demo='.length);
}

export async function identity(request: Request): Promise<Identity> {
  const session = await getAuth(env, request).api.getSession({ headers: request.headers });
  if (session && isOwner(session.user, env.OWNER_EMAIL))
    return { id: session.user.id, email: session.user.email, isDemo: false };
  const token = demoCookie(request);
  if (token) {
    const demo = await env.DB.prepare('SELECT user_id FROM thread_demo_sessions WHERE token_hash = ? AND expires_at > ?')
      .bind(await digest(token), Date.now()).first<{ user_id: string }>();
    if (demo) return { id: demo.user_id, email: '', isDemo: true };
  }
  throw new ApiError(401, 'Please sign in to continue.');
}

export async function readBody(request: Request) {
  const bytes = await readBytes(request, 2_000_000);
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new ApiError(400, 'Invalid request body.'); }
}

export async function ensureWorkspace(userId: string) {
  await env.DB.prepare('INSERT OR IGNORE INTO thread_workspaces (user_id, body) VALUES (?, ?)')
    .bind(userId, JSON.stringify(emptyWorkspace)).run();
}

export async function readWorkspace(userId: string) {
  await ensureWorkspace(userId);
  const row = await env.DB.prepare('SELECT body, revision, sidebar_collapsed, layout FROM thread_workspaces WHERE user_id = ?')
    .bind(userId).first<{ body: string; revision: number; sidebar_collapsed: number; layout: 'list' | 'board' }>();
  if (!row) throw new ApiError(500, 'Workspace is unavailable.');
  return {
    workspace: workspaceSchema.parse(JSON.parse(row.body)),
    revision: row.revision,
    preferences: { sidebarCollapsed: !!row.sidebar_collapsed, layout: row.layout },
  };
}

export async function createDemo(request: Request) {
  const body = await readBody(request);
  const workspace = workspaceSchema.safeParse(body?.workspace ?? structuredClone(demoWorkspace));
  if (!workspace.success) throw new ApiError(400, 'Invalid demo data.');
  const id = crypto.randomUUID();
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  await env.DB.batch([
    env.DB.prepare('INSERT INTO thread_workspaces (user_id, body) VALUES (?, ?)').bind(id, JSON.stringify(workspace.data)),
    env.DB.prepare('INSERT INTO thread_demo_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
      .bind(await digest(token), id, Date.now() + maxDemoAge * 1000),
  ]);
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return Response.json({ ok: true }, {
    status: 201,
    headers: { 'Set-Cookie': `thread_demo=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxDemoAge}${secure}` },
  });
}

export async function endDemo(request: Request) {
  const token = demoCookie(request);
  if (token) await env.DB.prepare('DELETE FROM thread_demo_sessions WHERE token_hash = ?').bind(await digest(token)).run();
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': 'thread_demo=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' } });
}
