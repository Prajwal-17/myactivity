import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createNativeAuthStore } from '@/features/auth/session/native-auth-store';
const mocks = vi.hoisted(() => ({
  storage: new Map<string, string>(),
  signIn: vi.fn(),
  configure: vi.fn(),
  play: vi.fn(),
  state: 'attempt-one',
}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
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
vi.mock('@/lib/config', () => ({
  backend: { origin: 'https://myactivity.prajwal.sh', error: null },
}));
vi.mock('react-native-nitro-google-signin', () => ({
  GoogleOneTapSignIn: {
    configure: mocks.configure,
    checkPlayServices: mocks.play,
    presentExplicitSignIn: mocks.signIn,
  },
  isSuccessResponse: (value: { type: string }) => value.type === 'success',
}));
beforeEach(() => {
  vi.resetModules();
  mocks.storage.clear();
  mocks.configure.mockReset();
  mocks.signIn.mockReset();
  mocks.play.mockReset();
  vi.stubEnv(
    'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
    'web.apps.googleusercontent.com',
  );
  mocks.signIn.mockResolvedValue({
    type: 'success',
    data: { idToken: 'google-id-token' },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const verified = () =>
  Response.json(
    { user: { id: 'owner' } },
    { headers: { 'set-auth-token': 'signed-session.signature' } },
  );

test('native sign-in exchanges the Google token once and stores only a signed app session', async () => {
  const fetch = vi.fn().mockResolvedValue(verified());
  vi.stubGlobal('fetch', fetch);
  const { signInNativeGoogle } =
    await import('@/features/auth/session/native-google');
  await signInNativeGoogle();
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch.mock.calls[0][0]).toBe(
    'https://myactivity.prajwal.sh/api/auth/sign-in/social',
  );
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    provider: 'google',
    idToken: { token: 'google-id-token' },
  });
  const { nativeAuthStore } =
    await import('@/features/auth/session/native-session');
  expect(await nativeAuthStore.session()).toEqual({
    token: 'signed-session.signature',
    userId: 'owner',
  });
  expect(await nativeAuthStore.pending()).toBeNull();
  expect([...mocks.storage.values()].join('')).not.toContain('google-id-token');
});

test('cancelled native sign-in never contacts the server or creates a session', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  mocks.signIn.mockResolvedValue({ type: 'cancelled' });
  const { signInNativeGoogle } =
    await import('@/features/auth/session/native-google');
  await expect(signInNativeGoogle()).rejects.toThrow('cancelled');
  expect(fetch).not.toHaveBeenCalled();
  expect(mocks.storage.size).toBe(0);
});

test('missing configuration and unsigned or rejected exchanges cannot authenticate', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(Response.json({ user: { id: 'owner' } }));
  vi.stubGlobal('fetch', fetch);
  const { signInNativeGoogle } =
    await import('@/features/auth/session/native-google');
  vi.stubEnv('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', '');
  await expect(signInNativeGoogle()).rejects.toThrow('not configured');
  expect(fetch).not.toHaveBeenCalled();
  vi.stubEnv(
    'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
    'web.apps.googleusercontent.com',
  );
  await expect(signInNativeGoogle()).rejects.toThrow('could not be completed');
  const { nativeAuthStore } =
    await import('@/features/auth/session/native-session');
  expect(await nativeAuthStore.session()).toBeNull();
});

test('cancelling an in-flight native exchange prevents its late response restoring an account', async () => {
  let finish!: (value: Response) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    ),
  );
  const { signInNativeGoogle } =
    await import('@/features/auth/session/native-google');
  const starting = signInNativeGoogle();
  const rejected = expect(starting).rejects.toThrow('attempt changed');
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
  const { nativeAuthStore } =
    await import('@/features/auth/session/native-session');
  await nativeAuthStore.cancel();
  finish(verified());
  await rejected;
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
    returnTo: 'native-google',
    createdAt: Date.now(),
  });
  await store.commit('new', { token: 'new-token', userId: 'new-user' });
  await store.clear('old-token');
  expect((await store.session())?.userId).toBe('new-user');
});

test('production clients cannot enable development email entry', async () => {
  vi.stubGlobal('__DEV__', false);
  vi.doMock('expo-constants', () => ({
    default: { expoConfig: { extra: { developmentBuild: false } } },
  }));
  expect((await import('@/lib/development-client')).developmentClient).toBe(
    false,
  );
  vi.doUnmock('expo-constants');
});
