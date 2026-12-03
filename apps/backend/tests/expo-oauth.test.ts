import { afterEach, expect, test, vi } from 'vitest';
import { betterAuth } from 'better-auth';
import { mobileAuthPlugins } from '../src/features/auth/mobile-auth-plugins';

afterEach(() => vi.unstubAllGlobals());

test('existing Expo web OAuth keeps browser cookies and its HTTP return address', async () => {
  vi.stubGlobal('__DEV_CLIENT_ORIGINS__', ['http://192.168.31.224:8081']);
  const origin = 'https://myactivity-dev-tunnel.prajwal.sh';
  // Isolated in-memory auth instance: no real account, credentials, or server.
  const auth = betterAuth({
    baseURL: origin,
    secret: 'test-only-secret-for-expo-oauth-flow-123456789',
    trustedOrigins: ['http://localhost:8081'],
    plugins: mobileAuthPlugins(),
    socialProviders: {
      google: { clientId: 'test-client', clientSecret: 'test-secret' },
    },
  });
  const response = await auth.handler(
    new Request(`${origin}/api/auth/sign-in/social`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:8081',
      },
      body: JSON.stringify({
        provider: 'google',
        callbackURL: 'http://localhost:8081/auth-callback',
      }),
    }),
  );
  expect(response.status).toBe(200);
  const body = (await response.json()) as { url: string };
  const google = new URL(body.url);
  expect(google.hostname).toBe('accounts.google.com');
  expect(google.searchParams.get('redirect_uri')).toBe(
    `${origin}/api/auth/callback/google`,
  );
  expect(google.searchParams.get('state')).toBeTruthy();
  expect(response.headers.get('set-cookie')).toBeTruthy();

  const context = await auth.$context;
  expect(context.isTrustedOrigin('http://localhost:8081/auth-callback')).toBe(
    true,
  );
  expect(
    context.isTrustedOrigin('exp://192.168.31.224:8081/--/auth-callback'),
  ).toBe(false);
});

test('a native sign-in cannot replace Google verification with a client-supplied profile', async () => {
  const origin = 'https://myactivity.prajwal.sh';
  const auth = betterAuth({
    baseURL: origin,
    secret: 'test-only-secret-for-native-google-validation',
    plugins: mobileAuthPlugins(),
    socialProviders: {
      google: { clientId: 'test-client', clientSecret: 'test-secret' },
    },
  });
  const response = await auth.handler(
    new Request(origin + '/api/auth/sign-in/social', {
      method: 'POST',
      headers: { origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'google',
        idToken: {
          token: 'forged-id-token',
          user: { email: 'owner@example.test', emailVerified: true },
        },
      }),
    }),
  );
  expect(response.status).toBe(401);
  expect(response.headers.get('set-auth-token')).toBeNull();
});
