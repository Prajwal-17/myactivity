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
      cookie: 'myactivity-local-session=forged',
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
  it('rejects production runtime, missing flags and unapproved hosts before accessing storage', async () => {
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
      'https://myactivity.prajwal.sh/api/auth/local',
      'http://evil.test/api/auth/local',
      'https://localhost/api/auth/local',
      'https://myactivity-dev-tunnel.prajwal.sh.evil.test/api/auth/local',
      'https://myactivity-dev-tunnel.prajwal.sh:444/api/auth/local',
    ]) {
      await expect(localSignIn(env, request(url))).rejects.toMatchObject({
        status: 404,
      });
    }
  });
  it('permits the exact dev tunnel only with the isolated runtime and compile-time gate', () => {
    vi.stubGlobal('__LOCAL_DEV__', true);
    for (const scheme of ['https', 'http']) {
      const tunnel = request(
        `${scheme}://myactivity-dev-tunnel.prajwal.sh/api/auth/local`,
      );
      expect(localDevEnabled(env, tunnel)).toBe(true);
      expect(localDevEnabled({ ...env, NODE_ENV: 'production' }, tunnel)).toBe(
        false,
      );
      expect(
        localDevEnabled({ ...env, LOCAL_DEV_MODE: undefined }, tunnel),
      ).toBe(false);
      vi.stubGlobal('__LOCAL_DEV__', false);
      expect(localDevEnabled(env, tunnel)).toBe(false);
      vi.stubGlobal('__LOCAL_DEV__', true);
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
  it('accepts only explicitly configured Metro origins for local email entry', async () => {
    vi.stubGlobal('__LOCAL_DEV__', true);
    vi.stubGlobal('__DEV_CLIENT_ORIGINS__', ['http://localhost:8081']);
    const invalidEmail = (origin: string) =>
      new Request('http://localhost:3000/api/auth/local', {
        method: 'POST',
        headers: { origin, 'Content-Type': 'application/json' },
        body: '{"email":"invalid"}',
      });
    await expect(
      localSignIn(env, invalidEmail('http://localhost:8081')),
    ).rejects.toMatchObject({ status: 400 });
    for (const origin of [
      'http://localhost:8082',
      'http://evil.test:8081',
      'null',
    ])
      await expect(
        localSignIn(env, invalidEmail(origin)),
      ).rejects.toMatchObject({ status: 403 });
  });
  it('cannot use a local bearer session when the production gate is closed', async () => {
    vi.stubGlobal('__LOCAL_DEV__', false);
    const bearer = new Request('https://myactivity.prajwal.sh/api/me', {
      headers: { Authorization: 'Bearer forged' },
    });
    await expect(localIdentity(env, bearer)).rejects.toMatchObject({
      status: 404,
    });
  });
});
