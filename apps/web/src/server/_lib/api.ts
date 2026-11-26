import { localDevEnabled, localIdentity } from './local-dev';
import { env } from 'cloudflare:workers';
import { isAllowedUser } from '@/lib/owner';
import { getAuth } from './auth';
import { ApiError, verifyAccount, verifyRequest } from './http';

export type Identity = { id: string; email: string };

export async function route(
  request: Request,
  action: () => Promise<Response>,
  options: { patchHeaders?: boolean } = {},
) {
  try {
    verifyRequest(request);
    const response = await action();
    // The WebSocket upgrade returns a 101 with immutable headers; everything
    // else is a JSON response that must never be cached.
    if (options.patchHeaders !== false)
      response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    if (!(error instanceof ApiError)) {
      console.error('MyActivity API error', {
        method: request.method,
        path: new URL(request.url).pathname,
        message:
          error instanceof Error
            ? error.message.split('\n')[0]
            : 'Unknown error',
      });
    }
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
  if (
    typeof __LOCAL_DEV__ !== 'undefined' &&
    __LOCAL_DEV__ &&
    localDevEnabled(env, request)
  )
    return verifyAccount(request, await localIdentity(env, request));
  const session = await getAuth(env, request).api.getSession({
    headers: request.headers,
  });
  if (isAllowedUser(session?.user, env.OWNER_EMAILS) && session)
    return verifyAccount(request, {
      id: session.user.id,
      email: session.user.email,
    });
  throw new ApiError(401, 'Please sign in to continue.');
}
