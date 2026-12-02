import { localDevEnabled, localIdentity } from './features/auth/local-dev';
import { isAllowedUser } from './features/auth/owner';
import { getAuth } from './features/auth/auth';
import { ApiError, verifyAccount, verifyRequest } from './http';

export type Identity = { id: string; email: string };
export type WorkspaceSession = {
  account: string;
  sessionId: string;
  local: boolean;
};

export function apiFailure(error: unknown, context: Record<string, string>) {
  if (!(error instanceof ApiError))
    console.error('MyActivity API error', {
      ...context,
      message:
        error instanceof Error ? error.message.split('\n')[0] : 'Unknown error',
    });
  return {
    status: error instanceof ApiError ? error.status : 500,
    data: {
      error:
        error instanceof ApiError
          ? error.message
          : 'Something went wrong. Please try again.',
    },
  };
}

export async function route(request: Request, action: () => Promise<Response>) {
  try {
    verifyRequest(request);
    const response = await action();
    if (response.status === 101) return response;
    const headers = new Headers(response.headers);
    if (!headers.has('Cache-Control')) headers.set('Cache-Control', 'no-store');
    return new Response(response.body, { status: response.status, headers });
  } catch (error) {
    const { status, data } = apiFailure(error, {
      method: request.method,
      path: new URL(request.url).pathname,
    });
    return Response.json(data, {
      status,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}

export async function authenticate(request: Request, env: Cloudflare.Env) {
  if (__LOCAL_DEV__ && localDevEnabled(env, request)) {
    const { id, email, sessionId } = await localIdentity(env, request);
    return {
      user: verifyAccount(request, { id, email }),
      session: { account: id, sessionId, local: true },
    };
  }
  const result = await getAuth(env, request).api.getSession({
    headers: request.headers,
    query: { disableRefresh: true },
  });
  if (result && isAllowedUser(result.user, env.OWNER_EMAILS)) {
    const { id, email } = result.user;
    return {
      user: verifyAccount(request, { id, email }),
      session: { account: id, sessionId: result.session.id, local: false },
    };
  }
  throw new ApiError(401, 'Please sign in to continue.');
}
