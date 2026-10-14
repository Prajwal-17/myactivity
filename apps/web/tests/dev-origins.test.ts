import { afterEach, describe, expect, it, vi } from 'vitest';
import { devClientOrigins, isDevClientOrigin } from '../lib/dev-origins';
import { verifyRequest } from '../src/app/api/_lib/http';

const expoOrigin = 'http://192.168.31.224:8081';
const request = (origin: string) =>
  new Request('https://todo-dev-tunnel.prajwal.sh/api/auth/sign-in/social', {
    method: 'POST',
    headers: { origin },
  });

afterEach(() => vi.unstubAllGlobals());

describe('Expo development origin boundary', () => {
  it('keeps production and unconfigured runtimes same-origin only', () => {
    for (const configured of [undefined, []]) {
      vi.stubGlobal('__DEV_CLIENT_ORIGINS__', configured);
      expect(devClientOrigins()).toEqual([]);
      expect(() => verifyRequest(request(expoOrigin))).toThrow('another site');
    }
    expect(() =>
      verifyRequest(request('https://todo-dev-tunnel.prajwal.sh')),
    ).not.toThrow();
  });

  it('accepts only the exact configured Metro origin', () => {
    vi.stubGlobal('__DEV_CLIENT_ORIGINS__', [expoOrigin]);
    expect(() => verifyRequest(request(expoOrigin))).not.toThrow();
    for (const origin of [
      'http://192.168.31.225:8081',
      'http://192.168.31.224:8082',
      'https://192.168.31.224:8081',
      'https://evil.test',
      'null',
    ]) {
      expect(isDevClientOrigin(origin)).toBe(false);
      expect(() => verifyRequest(request(origin))).toThrow('another site');
    }
    expect(isDevClientOrigin(null)).toBe(false);
  });
});
