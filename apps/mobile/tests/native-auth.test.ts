import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createNativeAuthStore } from '@/features/auth/session/native-auth-store';

const mocks = vi.hoisted(() => ({
  storage: new Map<string, string>(),
  open: vi.fn(),
  origin: 'https://todo-dev-tunnel.prajwal.sh',
  state: 'bd53439d-d661-43cb-9a9b-fc72419bac40',
  returnTo: 'exp://example-prajwal-17-8081.exp.direct/--/auth-callback',
}));
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mocks.storage.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    mocks.storage.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    mocks.storage.delete(key);
  },
}));
vi.mock('expo-crypto', () => ({ randomUUID: () => mocks.state }));
vi.mock('expo-web-browser', () => ({ openAuthSessionAsync: mocks.open }));
vi.mock('../src/lib/config', () => ({
  backend: { origin: mocks.origin, error: null },
}));
vi.mock('@/features/auth/session/auth-redirect', () => ({
  nativeAuthCallback: () => mocks.returnTo,
}));

const callback = (state = mocks.state, token = 'one-time-grant') =>
  `${mocks.returnTo}?${new URLSearchParams({ state, token })}`;
const verified = () =>
  Response.json(
    { user: { id: 'owner-id' } },
    { headers: { 'set-auth-token': 'signed-session.signature' } },
  );
beforeEach(() => {
  vi.resetModules();
  mocks.storage.clear();
  mocks.open.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test('normal browser return uses the existing tunnel and persists a signed native session', async () => {
  const fetch = vi.fn().mockResolvedValue(verified());
  vi.stubGlobal('fetch', fetch);
  mocks.open.mockResolvedValue({ type: 'success', url: callback() });
  const auth = await import('@/features/auth/session/native-auth');
  await auth.startNativeSignIn();
  const url = new URL(mocks.open.mock.calls[0][0]);
  expect(url.origin + url.pathname).toBe(
    `${mocks.origin}/api/mobile-auth/start`,
  );
  expect(url.searchParams.get('returnTo')).toBe(mocks.returnTo);
  expect(fetch).toHaveBeenCalledOnce();
  const { nativeAuthStore, nativeSessionHeaders } =
    await import('@/features/auth/session/native-session');
  expect(await nativeSessionHeaders('owner-id')).toEqual({
    Authorization: 'Bearer signed-session.signature',
  });
  expect(await nativeAuthStore.pending()).toBeNull();
  // A late callback screen sees the same completion, without reusing the grant.
  await auth.completeNativeAuth(mocks.state, 'one-time-grant');
  expect(fetch).toHaveBeenCalledOnce();
});

test('standalone production clients cannot enable development email entry', async () => {
  vi.stubGlobal('__DEV__', false);
  vi.doMock('expo-constants', () => ({
    default: { expoConfig: { extra: { developmentBuild: false } } },
  }));
  try {
    const production = await import('@/lib/development-client');
    expect(production.developmentClient).toBe(false);
    vi.resetModules();
    vi.doMock('expo-constants', () => ({
      default: { expoConfig: { extra: { developmentBuild: true } } },
    }));
    const development = await import('@/lib/development-client');
    expect(development.developmentClient).toBe(true);
  } finally {
    vi.doUnmock('expo-constants');
  }
});

test('Android dismiss followed by a late route and URL listener completes one exchange', async () => {
  vi.useFakeTimers();
  const fetch = vi.fn().mockResolvedValue(verified());
  vi.stubGlobal('fetch', fetch);
  mocks.open.mockResolvedValue({ type: 'dismiss' });
  const auth = await import('@/features/auth/session/native-auth');
  const starting = auth.startNativeSignIn();
  await vi.advanceTimersByTimeAsync(100);
  await Promise.all([
    auth.completeNativeAuthURL(callback()),
    auth.completeNativeAuth(mocks.state, 'one-time-grant'),
  ]);
  await starting;
  expect(fetch).toHaveBeenCalledOnce();
  expect(auth.nativeAuthBusy()).toBe(false);
});

test('a fresh runtime completes a cold-start callback from persisted sign-in state', async () => {
  const { nativeAuthStore } =
    await import('@/features/auth/session/native-session');
  await nativeAuthStore.begin({
    state: mocks.state,
    returnTo: mocks.returnTo,
    createdAt: Date.now(),
  });
  vi.resetModules();
  const fetch = vi.fn().mockResolvedValue(verified());
  vi.stubGlobal('fetch', fetch);
  const auth = await import('@/features/auth/session/native-auth');
  expect(await auth.completeNativeAuthURL(callback())).toBe(true);
  expect(fetch).toHaveBeenCalledOnce();
  const restored = await import('@/features/auth/session/native-session');
  expect((await restored.nativeAuthStore.session())?.userId).toBe('owner-id');
  expect(mocks.open).not.toHaveBeenCalled();
});

test('wrong state, wrong return address, and Google denial cannot create a native session', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const { nativeAuthStore } =
    await import('@/features/auth/session/native-session');
  await nativeAuthStore.begin({
    state: mocks.state,
    returnTo: mocks.returnTo,
    createdAt: Date.now(),
  });
  const auth = await import('@/features/auth/session/native-auth');
  expect(
    await auth.completeNativeAuthURL(
      callback().replace('example-prajwal-17', 'another'),
    ),
  ).toBe(false);
  await expect(auth.completeNativeAuthURL(callback('wrong'))).rejects.toThrow(
    'verified',
  );
  await expect(
    auth.completeNativeAuth(mocks.state, undefined, 'access_denied'),
  ).rejects.toThrow('cancelled');
  expect(fetch).not.toHaveBeenCalled();
  expect(await nativeAuthStore.session()).toBeNull();
});

test('browser cancellation ends with an error instead of a successful-looking sign-in', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn());
  mocks.open.mockResolvedValue({ type: 'dismiss' });
  const auth = await import('@/features/auth/session/native-auth');
  const starting = expect(auth.startNativeSignIn()).rejects.toThrow(
    'not completed',
  );
  await vi.advanceTimersByTimeAsync(2100);
  await starting;
  expect(auth.nativeAuthBusy()).toBe(false);
  const { nativeAuthStore } =
    await import('@/features/auth/session/native-session');
  expect(await nativeAuthStore.pending()).toBeNull();
});

test('sign-out while a grant is exchanging prevents a late response from restoring the account', async () => {
  let finish!: (response: Response) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    ),
  );
  const { nativeAuthStore } =
    await import('@/features/auth/session/native-session');
  await nativeAuthStore.begin({
    state: mocks.state,
    returnTo: mocks.returnTo,
    createdAt: Date.now(),
  });
  const auth = await import('@/features/auth/session/native-auth');
  const exchanging = auth.completeNativeAuth(mocks.state, 'one-time-grant');
  const rejected = expect(exchanging).rejects.toThrow('attempt changed');
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
  await auth.cancelNativeSignIn();
  finish(verified());
  await rejected;
  expect(await nativeAuthStore.session()).toBeNull();
});

test('expired pending state and failed token exchange leave storage unauthenticated', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json({ error: 'Invalid token' }, { status: 400 }),
    );
  vi.stubGlobal('fetch', fetch);
  const { nativeAuthStore } =
    await import('@/features/auth/session/native-session');
  await nativeAuthStore.begin({
    state: mocks.state,
    returnTo: mocks.returnTo,
    createdAt: Date.now() - 601_000,
  });
  const auth = await import('@/features/auth/session/native-auth');
  await expect(
    auth.completeNativeAuth(mocks.state, 'old-grant'),
  ).rejects.toThrow('verified');
  expect(fetch).not.toHaveBeenCalled();
  await nativeAuthStore.begin({
    state: mocks.state,
    returnTo: mocks.returnTo,
    createdAt: Date.now(),
  });
  await expect(
    auth.completeNativeAuth(mocks.state, 'new-grant'),
  ).rejects.toThrow('expired');
  expect(await nativeAuthStore.session()).toBeNull();
});

test('clearing an old credential cannot clear a replacement account', async () => {
  const storage = new Map<string, string>();
  const store = createNativeAuthStore(
    {
      getItemAsync: async (key) => storage.get(key) ?? null,
      setItemAsync: async (key, value) => {
        storage.set(key, value);
      },
      deleteItemAsync: async (key) => {
        storage.delete(key);
      },
    },
    'test',
  );
  await store.begin({
    state: 'new',
    returnTo: mocks.returnTo,
    createdAt: Date.now(),
  });
  await store.commit('new', { token: 'new-token', userId: 'new-user' });
  await store.clear('old-token');
  expect((await store.session())?.userId).toBe('new-user');
});

test('an exchange without a signed session header is a visible failure', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ user: { id: 'owner-id' } })),
  );
  const { nativeAuthStore } =
    await import('@/features/auth/session/native-session');
  await nativeAuthStore.begin({
    state: mocks.state,
    returnTo: mocks.returnTo,
    createdAt: Date.now(),
  });
  const auth = await import('@/features/auth/session/native-auth');
  await expect(
    auth.completeNativeAuth(mocks.state, 'one-time-grant'),
  ).rejects.toThrow('could not be exchanged');
  expect(await nativeAuthStore.session()).toBeNull();
});

test('a stalled exchange times out instead of leaving the callback loading forever', async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_url: string, options: RequestInit) =>
        new Promise((_resolve, reject) => {
          options.signal?.addEventListener('abort', () =>
            reject(new Error('aborted')),
          );
        }),
    ),
  );
  const { nativeAuthStore } =
    await import('@/features/auth/session/native-session');
  await nativeAuthStore.begin({
    state: mocks.state,
    returnTo: mocks.returnTo,
    createdAt: Date.now(),
  });
  const auth = await import('@/features/auth/session/native-auth');
  const failed = expect(
    auth.completeNativeAuth(mocks.state, 'one-time-grant'),
  ).rejects.toThrow('timed out');
  await vi.advanceTimersByTimeAsync(20_001);
  await failed;
  expect(auth.nativeAuthBusy()).toBe(false);
  expect(await nativeAuthStore.session()).toBeNull();
});
