import { getDb } from '@/db';
import { session, user } from '@/db/schema';
import { and, eq, gt } from 'drizzle-orm';
import { ApiError, readJson } from './http';

// Vite replaces this with false for EVERY build, irrespective of env flags.
// It is true only for the explicitly selected local development server.
export function localDevEnabled(
  env: { LOCAL_DEV_MODE?: string; NODE_ENV?: string },
  request: Request,
) {
  const url = new URL(request.url);
  return (
    typeof __LOCAL_DEV__ !== 'undefined' &&
    __LOCAL_DEV__ &&
    env.LOCAL_DEV_MODE === 'isolated-local' &&
    env.NODE_ENV === 'development' &&
    url.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  );
}

const cookieName = 'todo-local-session';
function token(request: Request) {
  return request.headers
    .get('cookie')
    ?.split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1);
}
function requireLocal(env: Cloudflare.Env, request: Request) {
  if (!localDevEnabled(env, request)) throw new ApiError(404, 'Not found.');
}
export async function localIdentity(env: Cloudflare.Env, request: Request) {
  requireLocal(env, request);
  const value = token(request);
  if (!value) throw new ApiError(401, 'Please sign in to continue.');
  const result = await getDb(env.DB)
    .select({ id: user.id, email: user.email })
    .from(session)
    .innerJoin(user, eq(session.userId, user.id))
    .where(and(eq(session.token, value), gt(session.expiresAt, new Date())))
    .get();
  if (!result) throw new ApiError(401, 'Please sign in to continue.');
  return result;
}
export async function localSignIn(env: Cloudflare.Env, request: Request) {
  requireLocal(env, request);
  // Require an explicit same-origin header, even for direct requests.
  if (request.headers.get('origin') !== new URL(request.url).origin)
    throw new ApiError(403, 'This request came from another site.');
  const data = await readJson(request);
  const email =
    typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new ApiError(400, 'Enter a valid email address.');
  const db = getDb(env.DB);
  const now = new Date();
  await db
    .insert(user)
    .values({
      id: crypto.randomUUID(),
      email,
      name: email,
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: user.email });
  const account = await db
    .select()
    .from(user)
    .where(eq(user.email, email))
    .get();
  if (!account) throw new Error('Local account creation failed.');
  const value = crypto.randomUUID() + crypto.randomUUID();
  const old = token(request);
  if (old) await db.delete(session).where(eq(session.token, old));
  await db.insert(session).values({
    id: crypto.randomUUID(),
    token: value,
    userId: account.id,
    createdAt: now,
    updatedAt: now,
    expiresAt: new Date(now.getTime() + 86400000),
  });
  return Response.json(
    { user: { id: account.id, email } },
    {
      headers: {
        'Set-Cookie': `${cookieName}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400`,
      },
    },
  );
}
export async function localSignOut(env: Cloudflare.Env, request: Request) {
  requireLocal(env, request);
  if (request.headers.get('origin') !== new URL(request.url).origin)
    throw new ApiError(403, 'This request came from another site.');
  const value = token(request);
  if (value)
    await getDb(env.DB).delete(session).where(eq(session.token, value));
  return Response.json(
    { success: true },
    {
      headers: {
        'Set-Cookie': `${cookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`,
      },
    },
  );
}
