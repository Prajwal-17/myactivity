import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  localDevEnabled,
  localIdentity,
  localSignIn,
  localSignOut,
} from '../src/app/api/_lib/local-dev';
import { verifyRequest } from '../src/app/api/_lib/http';

const env = {
  LOCAL_DEV_MODE: 'isolated-local',
  NODE_ENV: 'development',
} as Cloudflare.Env;
const request = (
  url = 'http://127.0.0.1:3000/api/auth/local',
  origin = 'http://127.0.0.1:3000',
) =>
  new Request(url, {
    method: 'POST',
    headers: {
      origin,
      'Content-Type': 'application/json',
      cookie: 'todo-local-session=forged',
    },
    body: JSON.stringify({
      email: 'fixture@example.test',
      LOCAL_DEV_MODE: 'isolated-local',
      __LOCAL_DEV__: true,
    }),
  });
afterEach(() => vi.unstubAllGlobals());
describe('local sign-in fail-closed boundaries', () => {
  it('is unavailable without the development compile-time gate', async () => {
    for (const gate of [undefined, false]) {
      vi.stubGlobal('__LOCAL_DEV__', gate);
      expect(localDevEnabled(env, request())).toBe(false);
      for (const action of [localSignIn, localIdentity, localSignOut])
        await expect(action(env, request())).rejects.toMatchObject({
          status: 404,
        });
    }
  });
  it('rejects production runtime, missing flags, public hosts and HTTPS before accessing storage', async () => {
    vi.stubGlobal('__LOCAL_DEV__', true);
    for (const runtime of [undefined, 'production', 'test']) {
      const production = { ...env, NODE_ENV: runtime };
      expect(localDevEnabled(production, request())).toBe(false);
      await expect(localSignIn(production, request())).rejects.toMatchObject({
        status: 404,
      });
    }
    expect(
      localDevEnabled({ ...env, LOCAL_DEV_MODE: undefined }, request()),
    ).toBe(false);
    for (const url of [
      'https://todo.prajwal.sh/api/auth/local',
      'http://evil.test/api/auth/local',
      'https://localhost/api/auth/local',
    ]) {
      await expect(localSignIn(env, request(url))).rejects.toMatchObject({
        status: 404,
      });
    }
  });
  it('requires same origin and validates email before accessing storage', async () => {
    vi.stubGlobal('__LOCAL_DEV__', true);
    expect(localDevEnabled(env, request())).toBe(true);
    await expect(
      localSignIn(env, request(undefined, 'http://evil.test')),
    ).rejects.toMatchObject({ status: 403 });
    const missingOrigin = request();
    missingOrigin.headers.delete('origin');
    await expect(localSignIn(env, missingOrigin)).rejects.toMatchObject({
      status: 403,
    });
    const invalid = new Request('http://localhost/api/auth/local', {
      method: 'POST',
      headers: {
        origin: 'http://localhost',
        'Content-Type': 'application/json',
      },
      body: '{"email":"invalid"}',
    });
    await expect(localSignIn(env, invalid)).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      localIdentity(env, new Request('http://localhost/api/me')),
    ).rejects.toMatchObject({ status: 401 });
  });
  it('rejects every extension origin after extension removal', () => {
    for (const origin of [
      'chrome-extension://hhnnnlneephnomgdpchdpfafcciigcom',
      'chrome-extension://another-extension',
    ])
      expect(() => verifyRequest(request(undefined, origin))).toThrow(
        'another site',
      );
    expect(() => verifyRequest(request())).not.toThrow();
  });
});
