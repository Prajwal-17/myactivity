import { useCallback, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { ApiError } from '@myactivity/shared/api';
import { backend } from '@/lib/config';
import { developmentClient } from '@/lib/development-client';
import { sessionDeadline } from '@/features/auth/session/session-deadline';
import { createAccountSession } from '@/features/auth/session/account-session';
import { nativeSessionHeaders } from '@/features/auth/session/native-session';
import type { AuthContextValue, AuthState } from './auth-context';
import {
  createAccountClient,
  createSessionClient,
  detectLocalWorkspace,
  restoreUser,
  signInGoogle,
  signInLocalWorkspace,
  signOutSession,
  webCallbackError,
} from './session-client';
import { useAuthEvents } from './use-auth-events';
import { cachedUser, rememberUser } from './session/cached-user';

export function useAuthSession(): AuthContextValue {
  const [state, set] = useState<AuthState>({
    generation: 0,
    user: null,
    status: 'checking',
    error: null,
  });
  const epoch = useRef(0);
  const [localDev, setLocalDev] = useState(false);
  const localChecked = useRef<boolean | null>(null);
  const callbackError = useRef(webCallbackError());
  const account = useRef<string | null>(null);
  const generation = useRef(0);
  const sessionApi = useMemo(createSessionClient, []);
  const accountId = state.user?.id ?? null;
  const session = useMemo(
    () =>
      accountId
        ? createAccountSession(
            accountId,
            Platform.OS === 'web'
              ? async () => ({})
              : () => nativeSessionHeaders(accountId),
            () =>
              account.current === accountId &&
              generation.current === state.generation,
          )
        : null,
    [accountId, state.generation],
  );
  const invalidate = useCallback(() => {
    epoch.current++;
    account.current = null;
    generation.current++;
  }, []);
  const clearAccount = useCallback(() => {
    void rememberUser(null).catch(() => {});
    invalidate();
    set({
      generation: generation.current,
      user: null,
      status: 'signed-out',
      error: null,
    });
  }, [invalidate]);
  const api = useMemo(
    () => createAccountClient(session, clearAccount),
    [session, clearAccount],
  );
  const restore = useCallback(async () => {
    const current = ++epoch.current;
    if (backend.error) {
      set({
        generation: generation.current,
        user: null,
        status: 'error',
        error: backend.error,
      });
      return;
    }
    try {
      if (!account.current) {
        const cached = await cachedUser();
        if (current !== epoch.current) return;
        if (cached) {
          account.current = cached.id;
          generation.current++;
          set({
            generation: generation.current,
            user: cached,
            status: 'ready',
            error: null,
          });
        }
      }
      const user = await sessionDeadline(async (signal) => {
        if (localChecked.current === null) {
          localChecked.current = await detectLocalWorkspace(signal);
          setLocalDev(localChecked.current);
        }
        return restoreUser(sessionApi, signal);
      });
      if (current === epoch.current) {
        await rememberUser(user);
        if (current !== epoch.current) return;
        if (account.current !== user.id) generation.current++;
        account.current = user.id;
        set({
          generation: generation.current,
          user,
          status: 'ready',
          error: null,
        });
      }
    } catch (error) {
      if (current !== epoch.current) return;
      if (error instanceof ApiError && error.status === 401) {
        account.current = null;
        generation.current++;
        set({
          generation: generation.current,
          user: null,
          status: 'signed-out',
          error: callbackError.current,
        });
        await rememberUser(null).catch(() => {});
      } else
        set((previous) => ({
          ...previous,
          status: previous.user ? 'ready' : 'error',
          error:
            error instanceof Error
              ? error.message
              : 'Could not connect. Please retry.',
        }));
    }
  }, [sessionApi]);
  useAuthEvents(restore, invalidate);
  async function signIn() {
    epoch.current++;
    set((previous) => ({ ...previous, error: null }));
    callbackError.current = null;
    await signInGoogle();
    await restore();
  }
  async function signInLocal(email: string) {
    if (!developmentClient || !localChecked.current)
      throw new Error('Local sign-in is unavailable.');
    await signInLocalWorkspace(email);
    await restore();
  }
  async function signOut() {
    await signOutSession();
    clearAccount();
  }
  return {
    ...state,
    api,
    session,
    restore,
    signIn,
    localDev,
    signInLocal,
    signOut,
  };
}
