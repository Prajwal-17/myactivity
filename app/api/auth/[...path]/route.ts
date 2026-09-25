import { handle } from '../../_lib/handler';
import { getAuth } from '../../_lib/auth';
import { readBytes } from '../../_lib/http';
const auth = (request: Request) =>
  handle(
    request,
    async ({ env }) => {
      const bounded =
        request.method === 'POST'
          ? new Request(request.url, {
              method: request.method,
              headers: request.headers,
              body: await readBytes(request),
            })
          : request;
      const path = new URL(request.url).pathname;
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
      return getAuth(env, bounded).handler(bounded);
    },
    false,
  );
export const GET = auth;
export const POST = auth;
