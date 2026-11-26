import { Hono } from 'hono';
import { route } from '../_lib/api';
import { readBytes, ApiError } from '../_lib/http';
import { getAuth } from '../_lib/auth';
import {
  localDevEnabled,
  localSignIn,
  localSignOut,
} from '../_lib/local-dev';
import { env } from 'cloudflare:workers';

// The request URL keeps the full /api/auth/... path, so Better Auth and the
// local dev gates see exactly the paths they did under the former route.ts.
const handle = (c: { req: { raw: Request } }) =>
  route(c.req.raw, async () => {
    const request = c.req.raw;
    const path = new URL(request.url).pathname;
    if (path === '/api/auth/local') {
      if (typeof __LOCAL_DEV__ === 'undefined' || !__LOCAL_DEV__)
        throw new ApiError(404, 'Not found.');
      if (!localDevEnabled(env, request)) throw new ApiError(404, 'Not found.');
      if (request.method === 'GET') return Response.json({ enabled: true });
      return localSignIn(env, request);
    }
    if (
      typeof __LOCAL_DEV__ !== 'undefined' &&
      __LOCAL_DEV__ &&
      localDevEnabled(env, request)
    ) {
      if (path === '/api/auth/sign-out' && request.method === 'POST')
        return localSignOut(env, request);
      throw new ApiError(
        404,
        'OAuth is disabled in the isolated local workspace.',
      );
    }
    if (['/api/auth/sign-up/email', '/api/auth/sign-in/email'].includes(path))
      return Response.json(
        { message: 'Use Google to sign in.' },
        { status: 404 },
      );
    if (
      path === '/api/auth/sign-in/social' &&
      (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET)
    )
      return Response.json(
        { message: 'Google sign-in is not configured yet.' },
        { status: 503 },
      );

    const bounded =
      request.method === 'POST'
        ? new Request(request.url, {
            method: request.method,
            headers: request.headers,
            body: await readBytes(request),
          })
        : request;
    try {
      return await getAuth(env, bounded).handler(bounded);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      console.error('MyActivity auth error', {
        method: bounded.method,
        path: new URL(bounded.url).pathname,
        message:
          error instanceof Error
            ? error.message.split('\n')[0]
            : 'Unknown error',
      });
      throw new ApiError(500, 'Google sign-in could not be completed.');
    }
  });

export const authRoutes = new Hono<{ Bindings: Cloudflare.Env }>().all(
  '/{*}',
  handle,
);
