import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  platform: { OS: 'android' },
  get: vi.fn(),
  origin: 'https://todo-dev-tunnel.prajwal.sh',
}));
vi.mock('react-native', () => ({ Platform: mocks.platform }));
vi.mock('expo-web-browser', () => ({ maybeCompleteAuthSession() {} }));
vi.mock('expo-secure-store', () => ({
  getItemAsync: mocks.get,
  setItemAsync: vi.fn(),
  deleteItemAsync: vi.fn(),
}));
vi.mock('../src/lib/config', () => ({
  backend: { origin: mocks.origin, error: null },
}));
beforeEach(() => {
  vi.resetModules();
  mocks.platform.OS = 'android';
  mocks.get.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

test('native session restoration and sign-out send the persisted signed bearer credential', async () => {
  mocks.get.mockResolvedValue(
    JSON.stringify({ token: 'signed-session.signature', userId: 'owner-id' }),
  );
  const requests: {
    url: string;
    headers: Headers;
    credentials?: RequestCredentials;
  }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL, options: RequestInit) => {
      const url = String(input);
      requests.push({
        url,
        headers: new Headers(options.headers),
        credentials: options.credentials,
      });
      return Response.json(
        url.includes('sign-out')
          ? { success: true }
          : { user: { id: 'owner-id' }, session: { id: 'test-session' } },
      );
    }),
  );
  const { authClient } = await import('../src/lib/auth');
  expect(
    (await authClient.getSession({ query: { disableCookieCache: true } })).data
      ?.user.id,
  ).toBe('owner-id');
  await authClient.signOut();
  expect(requests).toHaveLength(2);
  for (const request of requests) {
    expect(request.url.startsWith(mocks.origin + '/api/auth/')).toBe(true);
    expect(request.headers.get('Authorization')).toBe(
      'Bearer signed-session.signature',
    );
    expect(request.headers.get('Origin')).toBe(mocks.origin);
    expect(request.credentials).toBe('omit');
  }
});

test('web authentication keeps browser credentials and does not read native secure storage', async () => {
  mocks.platform.OS = 'web';
  const fetch = vi.fn().mockResolvedValue(Response.json(null));
  vi.stubGlobal('fetch', fetch);
  const { authClient } = await import('../src/lib/auth');
  await authClient.getSession();
  const options = fetch.mock.calls[0][1] as RequestInit;
  expect(options.credentials).toBe('include');
  expect(new Headers(options.headers).has('Authorization')).toBe(false);
  expect(mocks.get).not.toHaveBeenCalled();
});
