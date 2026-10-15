import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState, Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { ApiError, createApiClient, type ApiClient } from '@todo/api-client';
import type { User } from '@todo/domain';
import { backend } from '@/lib/config';
import { sessionDeadline } from '@/lib/session-deadline';
import { authClient } from '@/lib/auth';
import { nativeAuthStore, nativeSessionHeaders } from '@/lib/native-session';
import {
  cancelNativeSignIn,
  completeNativeAuth,
  completeNativeAuthURL,
  nativeAuthBusy,
  startNativeSignIn,
} from '@/lib/native-auth';
import {
  createAccountSession,
  type AccountSession,
} from '@/lib/account-session';

type AuthState = {
  generation: number;
  user: User | null;
  status: 'checking' | 'signed-out' | 'ready' | 'error';
  error: string | null;
};
type AuthContextValue = AuthState & {
  api: ApiClient;
  session: AccountSession | null;
  restore: () => Promise<void>;
  signIn: () => Promise<void>;
  completeSignIn: (
    state?: string,
    token?: string,
    error?: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
};
const Context = createContext<AuthContextValue | null>(null);
function webCallbackError() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const code = new URLSearchParams(window.location.search).get('error');
  if (!code) return null;
  if (code === 'access_denied')
    return 'Google sign-in was cancelled. Please try again.';
  if (code === 'state_mismatch')
    return 'This sign-in attempt expired or its browser cookie was blocked. Start a new sign-in.';
  return 'Google sign-in could not finish. Please try again.';
}
export function useAuth() {
  const context = useContext(Context);
  if (!context) throw new Error('AuthProvider is missing');
  return context;
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, set] = useState<AuthState>({
    generation: 0,
    user: null,
    status: 'checking',
    error: null,
  });
  const epoch = useRef(0);
  const callbackError = useRef(webCallbackError());
  const account = useRef<string | null>(null);
  const generation = useRef(0);
  const sessionApi = useMemo(
    () =>
      createApiClient({
        baseURL: backend.origin + '/api',
        credentials: Platform.OS === 'web' ? 'include' : 'omit',
        headers: async (): Promise<HeadersInit> =>
          Platform.OS === 'web' ? {} : nativeSessionHeaders(),
      }),
    [],
  );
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
  const api = useMemo(
    () =>
      createApiClient({
        baseURL: backend.origin + '/api',
        credentials: Platform.OS === 'web' ? 'include' : 'omit',
        headers: async (): Promise<HeadersInit> => {
          if (!session) throw new Error('Please sign in.');
          session.assertActive();
          return Platform.OS === 'web' ? {} : session.headers();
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
          epoch.current++;
          account.current = null;
          generation.current++;
          set({
            generation: generation.current,
            user: null,
            status: 'signed-out',
            error: null,
          });
        },
      }),
    [session],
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
      const user = await sessionDeadline(async (signal) => {
        const result = await authClient.getSession({
          query: { disableCookieCache: true },
          fetchOptions: { signal },
        });
        if (result.error)
          throw new ApiError(
            result.error.status,
            result.error.message ?? 'Could not restore your session.',
          );
        if (!result.data?.user) throw new ApiError(401, 'Please sign in.');
        return (await sessionApi.session(signal)).user;
      });
      if (current === epoch.current) {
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
  const completeSignIn = useCallback(
    async (state?: string, token?: string, error?: string) => {
      try {
        await completeNativeAuth(state, token, error);
        callbackError.current = null;
        await restore();
      } catch (failure) {
        callbackError.current =
          failure instanceof Error
            ? failure.message
            : 'Google sign-in could not finish.';
        throw failure;
      }
    },
    [restore],
  );
  useEffect(() => {
    let mounted = true;
    let initializing = true;
    async function acceptURL(url: string) {
      try {
        const accepted = await completeNativeAuthURL(url);
        if (!mounted) return true;
        if (accepted) {
          callbackError.current = null;
          await restore();
        }
        return accepted;
      } catch (error) {
        if (!mounted) return true;
        callbackError.current =
          error instanceof Error
            ? error.message
            : 'Google sign-in could not finish.';
        await restore();
        return true;
      }
    }
    const links =
      Platform.OS !== 'web'
        ? Linking.addEventListener('url', ({ url }) => {
            void acceptURL(url);
          })
        : null;
    void (async () => {
      try {
        const url =
          Platform.OS !== 'web' ? await Linking.getInitialURL() : null;
        if (mounted && (!url || !(await acceptURL(url)))) await restore();
      } catch (error) {
        if (mounted)
          set((previous) => ({
            ...previous,
            status: 'error',
            error:
              error instanceof Error
                ? error.message
                : 'Could not restore sign-in. Please retry.',
          }));
      } finally {
        initializing = false;
      }
    })();
    const subscription = AppState.addEventListener('change', (value) => {
      if (
        value === 'active' &&
        !initializing &&
        (Platform.OS === 'web' || !nativeAuthBusy())
      )
        void restore();
    });
    return () => {
      subscription.remove();
      links?.remove();
      mounted = false;
      epoch.current++;
      account.current = null;
      generation.current++;
    };
  }, [restore]);
  async function signIn() {
    epoch.current++;
    set((previous) => ({ ...previous, error: null }));
    callbackError.current = null;
    if (Platform.OS !== 'web') {
      await startNativeSignIn();
      await restore();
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
    await restore();
  }
  async function signOut() {
    const nativeSession =
      Platform.OS !== 'web' ? await nativeAuthStore.session() : null;
    if (Platform.OS !== 'web') await cancelNativeSignIn();
    const result = await authClient.signOut();
    if (result.error)
      throw new Error(
        result.error.message ?? 'Could not sign out. Reconnect and retry.',
      );
    if (nativeSession) await nativeAuthStore.clear(nativeSession.token);
    epoch.current++;
    account.current = null;
    generation.current++;
    set({
      generation: generation.current,
      user: null,
      status: 'signed-out',
      error: null,
    });
  }
  return (
    <Context.Provider
      value={{
        ...state,
        api,
        session,
        restore,
        signIn,
        completeSignIn,
        signOut,
      }}
    >
      {children}
    </Context.Provider>
  );
}
