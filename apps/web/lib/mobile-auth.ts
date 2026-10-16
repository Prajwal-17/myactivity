import type { getAuth } from '../src/app/api/_lib/auth';
import { ApiError } from '../src/app/api/_lib/http';
import { devClientOrigins } from './dev-origins';
import { isAllowedUser } from './owner';

type Auth = {
  api: Pick<
    ReturnType<typeof getAuth>['api'],
    'signInSocial' | 'getSession' | 'generateOneTimeToken'
  >;
};

export function mobileAuthReturn(value: string | null): string {
  if (
    value === 'prajwal-myactivity://auth-callback' ||
    value === 'prajwal-myactivity-dev://auth-callback' ||
    // Keep installed ToDo clients working while users move to MyActivity.
    value === 'prajwal-todo://auth-callback' ||
    value === 'prajwal-todo-dev://auth-callback'
  )
    return value;
  let url: URL;
  try {
    url = new URL(value ?? '');
  } catch {
    throw new ApiError(400, 'Invalid app return address.');
  }
  const localMetro = devClientOrigins().some(
    (origin) => new URL(origin).host === url.host,
  );
  const expoTunnel =
    /^[a-z0-9-]+-prajwal-17-8081\.exp\.direct$/.test(url.hostname) && !url.port;
  if (
    devClientOrigins().length === 0 ||
    url.protocol !== 'exp:' ||
    (!localMetro && !expoTunnel) ||
    url.username ||
    url.password ||
    url.pathname !== '/--/auth-callback' ||
    url.search ||
    url.hash
  )
    throw new ApiError(400, 'Invalid app return address.');
  return url.toString();
}

export function mobileAuthQuery(request: Request) {
  const query = new URL(request.url).searchParams;
  const state = query.get('state');
  if (
    !state ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      state,
    )
  )
    throw new ApiError(400, 'Invalid sign-in state.');
  return { state, returnTo: mobileAuthReturn(query.get('returnTo')) };
}

/** Start OAuth in the browser, so its state cookie stays in that browser. */
export async function startMobileSignIn(
  auth: Auth,
  request: Request,
): Promise<Response> {
  const { state, returnTo } = mobileAuthQuery(request);
  const callback = new URL('/api/mobile-auth/callback', request.url);
  callback.search = new URLSearchParams({ state, returnTo }).toString();
  const response = await auth.api.signInSocial({
    headers: request.headers,
    body: {
      provider: 'google',
      callbackURL: callback.toString(),
      errorCallbackURL: callback.toString(),
      disableRedirect: true,
    },
    asResponse: true,
  });
  const body = (await response.json()) as { url?: string };
  if (!response.ok || !body.url)
    throw new ApiError(502, 'Google sign-in could not be started.');
  const headers = new Headers(response.headers);
  headers.set('Location', body.url);
  headers.set('Cache-Control', 'no-store');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.delete('Content-Type');
  headers.delete('Content-Length');
  return new Response(null, { status: 302, headers });
}

/** Only a short-lived, single-use grant reaches the app, never the session token. */
export async function finishMobileSignIn(
  auth: Auth,
  request: Request,
  ownerEmails: string,
): Promise<Response> {
  const { state, returnTo } = mobileAuthQuery(request);
  const callback = new URL(returnTo);
  callback.searchParams.set('state', state);
  const oauthError = new URL(request.url).searchParams.get('error');
  if (oauthError)
    callback.searchParams.set(
      'error',
      oauthError === 'access_denied' ? 'access_denied' : 'sign_in_failed',
    );
  else {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session || !isAllowedUser(session.user, ownerEmails))
      callback.searchParams.set('error', 'account_not_allowed');
    else {
      const { token } = await auth.api.generateOneTimeToken({
        headers: request.headers,
      });
      callback.searchParams.set('token', token);
    }
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: callback.toString(),
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
