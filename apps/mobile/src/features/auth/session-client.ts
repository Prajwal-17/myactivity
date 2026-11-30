import { Platform } from 'react-native';
import {
  ApiError,
  createApiClient,
  type ApiClient,
} from '@myactivity/shared/api';
import { WorkspaceChannel } from '@myactivity/shared/api/workspace-channel';
import { isDevelopmentApiOrigin } from '@myactivity/shared/api/development';
import { backend } from '@/lib/config';
import { developmentClient } from '@/lib/development-client';
import { authClient } from '@/features/auth/session/auth';
import {
  nativeAuthStore,
  nativeSessionHeaders,
} from '@/features/auth/session/native-session';
import {
  signInNativeGoogle,
  signOutNativeGoogle,
} from '@/features/auth/session/native-google';
import type { AccountSession } from '@/features/auth/session/account-session';

export function webCallbackError() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const code = new URLSearchParams(window.location.search).get('error');
  if (!code) return null;
  if (code === 'access_denied')
    return 'Google sign-in was cancelled. Please try again.';
  if (code === 'state_mismatch')
    return 'This sign-in attempt expired or its browser cookie was blocked. Start a new sign-in.';
  return 'Google sign-in could not finish. Please try again.';
}

export function createSessionClient() {
  return createApiClient({
    baseURL: backend.origin + '/api',
    credentials: Platform.OS === 'web' ? 'include' : 'omit',
    headers: async (): Promise<HeadersInit> =>
      Platform.OS === 'web' ? {} : nativeSessionHeaders(),
  });
}

export function createAccountClient(
  session: AccountSession | null,
  onExpired: () => void,
) {
  const channel =
    session &&
    new WorkspaceChannel({
      origin: backend.origin,
      account: session.userId,
      open: async (url) => {
        if (Platform.OS === 'web') {
          session.assertActive();
          return new WebSocket(url);
        }
        // React Native exposes request headers on its WebSocket constructor.
        const NativeSocket = WebSocket as typeof WebSocket & {
          new (
            url: string,
            protocols: string[],
            options: { headers: Record<string, string> },
          ): WebSocket;
        };
        return new NativeSocket(url, [], {
          headers: { ...(await session.headers()), Origin: backend.origin },
        });
      },
    });
  return createApiClient({
    channel: channel ?? undefined,
    baseURL: backend.origin + '/api',
    credentials: Platform.OS === 'web' ? 'include' : 'omit',
    headers: async (): Promise<HeadersInit> => {
      if (!session) throw new Error('Please sign in.');
      session.assertActive();
      return {
        ...(Platform.OS === 'web' ? {} : await session.headers()),
        'X-MyActivity-Account': session.userId,
      };
    },
    onUnauthorized: async (headers) => {
      if (!session) return;
      let currentHeaders: Record<string, string>;
      try {
        currentHeaders = await session.headers();
      } catch {
        return;
      }
      if (
        Platform.OS !== 'web' &&
        headers.get('Authorization') !== currentHeaders.Authorization
      )
        return;
      if (Platform.OS !== 'web') {
        const token = currentHeaders.Authorization?.replace(/^Bearer /, '');
        if (token && !(await nativeAuthStore.clear(token))) return;
      }
      try {
        session.assertActive();
      } catch {
        return;
      }
      onExpired();
    },
  });
}

export async function detectLocalWorkspace(
  signal: AbortSignal,
): Promise<boolean> {
  if (!developmentClient || !isDevelopmentApiOrigin(backend.origin))
    return false;
  const response = await fetch(backend.origin + '/api/auth/local', {
    signal,
    credentials: 'include',
  });
  if (response.status >= 500)
    throw new ApiError(
      response.status,
      'Could not connect to the local workspace. Please retry.',
    );
  return response.ok && (await response.json()).enabled === true;
}

export async function restoreUser(api: ApiClient, signal: AbortSignal) {
  return (await api.session(signal)).user;
}

export async function signInGoogle() {
  if (Platform.OS !== 'web') {
    await signInNativeGoogle();
    return;
  }
  const callbackURL = `${window.location.origin}/auth-callback`;
  const result = await authClient.signIn.social({
    provider: 'google',
    callbackURL,
    errorCallbackURL: callbackURL,
  });
  if (result.error)
    throw new Error(result.error.message ?? 'Sign-in failed. Please retry.');
}

export async function signInLocalWorkspace(email: string) {
  const response = await fetch(backend.origin + '/api/auth/local', {
    method: 'POST',
    credentials: Platform.OS === 'web' ? 'include' : 'omit',
    headers: {
      'Content-Type': 'application/json',
      ...(Platform.OS !== 'web' ? { Origin: backend.origin } : {}),
    },
    body: JSON.stringify({ email, native: Platform.OS !== 'web' }),
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error ?? 'Could not open the local workspace.');
  if (Platform.OS !== 'web') {
    if (
      typeof result.token !== 'string' ||
      !result.token ||
      typeof result.user?.id !== 'string'
    )
      throw new Error('Local sign-in did not return a session.');
    const state = 'local-' + Date.now();
    await nativeAuthStore.begin({
      state,
      returnTo: 'local',
      createdAt: Date.now(),
    });
    await nativeAuthStore.commit(state, {
      token: result.token,
      userId: result.user.id,
    });
  }
}

export async function signOutSession() {
  const nativeSession =
    Platform.OS !== 'web' ? await nativeAuthStore.session() : null;
  if (Platform.OS !== 'web') await nativeAuthStore.cancel();
  const result = await authClient.signOut();
  if (result.error)
    throw new Error(
      result.error.message ?? 'Could not sign out. Reconnect and retry.',
    );
  if (nativeSession) await nativeAuthStore.clear(nativeSession.token);
  if (Platform.OS !== 'web') await signOutNativeGoogle().catch(() => {});
}
