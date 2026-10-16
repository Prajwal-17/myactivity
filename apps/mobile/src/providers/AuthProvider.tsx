import type { ReactNode } from 'react';
import { AuthContext } from '@/features/auth/auth-context';
import { useAuthSession } from '@/features/auth/use-auth-session';

export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useAuthSession();
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}
