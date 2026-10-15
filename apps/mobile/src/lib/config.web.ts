import { validateApiOrigin, webApiOrigin } from './api-origin';
export { validateApiOrigin } from './api-origin';

// Keep local browser cookies on the local site when third-party cookies are
// blocked. Metro resolves config.ts for native and this file for Expo web.
export const backend = validateApiOrigin(
  webApiOrigin(
    process.env.EXPO_PUBLIC_API_URL,
    typeof window !== 'undefined' ? window.location.hostname : undefined,
    __DEV__,
  ),
);
