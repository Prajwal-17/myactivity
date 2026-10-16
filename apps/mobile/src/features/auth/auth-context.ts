import { createContext, useContext } from 'react';
import type { ApiClient } from '@myactivity/shared/api';
import type { User } from '@myactivity/shared/domain';
import type { AccountSession } from '@/features/auth/session/account-session';

export type AuthState = {
  generation: number;
  user: User | null;
  status: 'checking' | 'signed-out' | 'ready' | 'error';
  error: string | null;
};
export type AuthContextValue = AuthState & {
  api: ApiClient;
  session: AccountSession | null;
  restore: () => Promise<void>;
  signIn: () => Promise<void>;
  localDev: boolean;
  signInLocal: (email: string) => Promise<void>;
  completeSignIn: (
    state?: string,
    token?: string,
    error?: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
};
export const AuthContext = createContext<AuthContextValue | null>(null);
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider is missing');
  return context;
}
