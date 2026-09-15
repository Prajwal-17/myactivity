import { authOrigins } from './auth-origins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  // Browsers always use the address they opened. During SSR, normalize our list
  // before Better Auth's client can interpret the runtime variable as one URL.
  baseURL:
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.BETTER_AUTH_URL
        ? authOrigins(process.env.BETTER_AUTH_URL)[0]
        : undefined,
});
