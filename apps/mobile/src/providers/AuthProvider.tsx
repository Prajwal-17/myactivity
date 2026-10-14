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
import { AppState } from 'react-native';
import { ApiError, createApiClient, type ApiClient } from '@todo/api-client';
import type { User } from '@todo/domain';
import { backend } from '@/lib/config';
import { authClient } from '@/lib/auth';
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
  signOut: () => Promise<void>;
};
const Context = createContext<AuthContextValue | null>(null);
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
  const account = useRef<string | null>(null);
  const generation = useRef(0);
  const sessionApi = useMemo(
    () =>
      createApiClient({
        baseURL: backend.origin + '/api',
        credentials: 'omit',
        headers: async () => ({ Cookie: await authClient.getCookie() }),
      }),
    [],
  );
  const accountId = state.user?.id ?? null;
  const session = useMemo(
    () =>
      accountId
        ? createAccountSession(
            accountId,
            authClient.getCookie,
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
        credentials: 'omit',
        headers: async () => {
          if (!session) throw new Error('Please sign in.');
          return session.headers();
        },
        onUnauthorized: async (headers) => {
          if (!session) return;
          let currentHeaders: { Cookie: string };
          try {
            currentHeaders = await session.headers();
          } catch {
            return;
          }
          if (headers.get('Cookie') !== currentHeaders.Cookie) return;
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
      // Better Auth's client rotates and securely stores cookies before /me enforces the account allowlist.
      const result = await authClient.getSession({
        query: { disableCookieCache: true },
      });
      if (result.error)
        throw new ApiError(
          result.error.status,
          result.error.message ?? 'Could not restore your session.',
        );
      const { user } = await sessionApi.session();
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
          error: null,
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
  useEffect(() => {
    void restore();
    const subscription = AppState.addEventListener('change', (value) => {
      if (value === 'active') void restore();
    });
    return () => {
      subscription.remove();
      epoch.current++;
      account.current = null;
      generation.current++;
    };
  }, [restore]);
  async function signIn() {
    set((previous) => ({ ...previous, error: null }));
    const result = await authClient.signIn.social({
      provider: 'google',
      callbackURL: 'prajwal-todo://auth-callback',
    });
    if (result.error)
      throw new Error(result.error.message ?? 'Sign-in failed. Please retry.');
    await restore();
  }
  async function signOut() {
    const result = await authClient.signOut();
    if (result.error)
      throw new Error(
        result.error.message ?? 'Could not sign out. Reconnect and retry.',
      );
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
      value={{ ...state, api, session, restore, signIn, signOut }}
    >
      {children}
    </Context.Provider>
  );
}
