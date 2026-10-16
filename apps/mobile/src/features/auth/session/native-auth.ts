import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { backend } from '@/lib/config';
import { nativeAuthCallback } from '@/features/auth/session/auth-redirect';
import { createAuthCompletion } from '@/features/auth/session/auth-completion';
import { nativeAuthStore } from '@/features/auth/session/native-session';
import type { PendingAuth } from '@/features/auth/session/native-auth-store';

let attempt: PendingAuth | null = null;
let busy = 0;

async function exchangeGrant(token: string, state: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(
      `${backend.origin}/api/auth/one-time-token/verify`,
      {
        method: 'POST',
        signal: controller.signal,
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json', Origin: backend.origin },
        body: JSON.stringify({ token }),
      },
    );
    const bearer = response.headers.get('set-auth-token');
    if (!response.ok || !bearer)
      throw new Error(
        'The sign-in link expired or could not be exchanged. Start a new sign-in.',
      );
    const data = (await response.json()) as { user?: { id?: string } };
    if (!data.user?.id)
      throw new Error('The server did not return a signed-in account.');
    await nativeAuthStore.commit(state, {
      token: bearer,
      userId: data.user.id,
    });
    return data.user.id;
  } catch (error) {
    if (controller.signal.aborted)
      throw new Error(
        'The sign-in exchange timed out. Check your connection and start again.',
      );
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

const completion = createAuthCompletion({
  pendingState: async () => (await nativeAuthStore.pending())?.state ?? null,
  exchange: exchangeGrant,
});

export const nativeAuthBusy = () => busy > 0;
export async function completeNativeAuth(
  state?: string,
  token?: string,
  error?: string,
) {
  busy++;
  try {
    return await completion.complete(state, token, error);
  } finally {
    busy--;
  }
}

/** Ignore unrelated links and require this attempt's exact app return address. */
export async function completeNativeAuthURL(value: string): Promise<boolean> {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  const pending = (await nativeAuthStore.pending()) ?? attempt;
  if (!pending) return false;
  const expected = new URL(pending.returnTo);
  if (
    url.protocol !== expected.protocol ||
    url.host !== expected.host ||
    url.pathname !== expected.pathname ||
    url.username ||
    url.password
  )
    return false;
  attempt = pending;
  await completeNativeAuth(
    url.searchParams.get('state') ?? undefined,
    url.searchParams.get('token') ?? undefined,
    url.searchParams.get('error') ?? undefined,
  );
  return true;
}

export async function startNativeSignIn() {
  if (nativeAuthBusy()) throw new Error('A sign-in is already in progress.');
  if (backend.error) throw new Error(backend.error);
  busy++;
  const next = {
    state: Crypto.randomUUID(),
    returnTo: nativeAuthCallback(),
    createdAt: Date.now(),
  };
  try {
    completion.reset();
    await nativeAuthStore.begin(next);
    attempt = next;
    const query = new URLSearchParams({
      state: next.state,
      returnTo: next.returnTo,
    });
    const result = await WebBrowser.openAuthSessionAsync(
      `${backend.origin}/api/mobile-auth/start?${query}`,
      next.returnTo,
    );
    if (result.type === 'success') {
      if (!(await completeNativeAuthURL(result.url)))
        throw new Error('Sign-in returned to an unexpected address.');
      return;
    }
    // Android may resume the app before delivering the same link to Expo Router.
    const completed = await completion.waitForResult(next.state, 2000);
    if (completed) return;
    await nativeAuthStore.cancel(next.state);
    attempt = null;
    throw new Error('Google sign-in was not completed. Please try again.');
  } finally {
    busy--;
  }
}

export async function cancelNativeSignIn() {
  completion.reset();
  attempt = null;
  await nativeAuthStore.cancel();
}
