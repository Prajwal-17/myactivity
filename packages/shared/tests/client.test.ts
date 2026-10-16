import { describe, expect, test, vi } from 'vitest';
import { ApiError, createApiClient, resourceQueries } from '../src/api/index';

describe('authenticated transport', () => {
  test('resolves current cookies per request and never stores them in query keys', async () => {
    let cookie = 'session=first';
    const send = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}'));
    const api = createApiClient({
      baseURL: 'https://myactivity.test/api',
      fetch: send,
      credentials: 'omit',
      headers: () => ({ Cookie: cookie }),
    });
    await api.request('/me');
    cookie = 'session=second';
    send.mockResolvedValueOnce(new Response('{}'));
    await api.request('/me');
    expect(new Headers(send.mock.calls[0][1]?.headers).get('Cookie')).toBe(
      'session=first',
    );
    expect(new Headers(send.mock.calls[1][1]?.headers).get('Cookie')).toBe(
      'session=second',
    );
    expect(send.mock.calls[0][1]?.credentials).toBe('omit');
    expect(resourceQueries(api, 'one').workspace().queryKey).not.toEqual(
      resourceQueries(api, 'two').workspace().queryKey,
    );
    expect(
      JSON.stringify(resourceQueries(api, 'one').workspace().queryKey),
    ).not.toContain('session=');
  });
  test('401 expires the account boundary but network failure does not', async () => {
    const expire = vi.fn();
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('{"error":"Sign in"}', { status: 401 }));
    const api = createApiClient({
      baseURL: '/api',
      fetch: send,
      onUnauthorized: expire,
    });
    await expect(api.request('/me')).rejects.toMatchObject({
      status: 401,
      message: 'Sign in',
    });
    expect(expire).toHaveBeenCalledTimes(1);
    send.mockRejectedValueOnce(new TypeError('Network unavailable'));
    await expect(api.request('/me')).rejects.toThrow('Network unavailable');
    expect(expire).toHaveBeenCalledTimes(1);
  });
  test('private transport stays on the configured backend', async () => {
    const send = vi.fn<typeof fetch>();
    const api = createApiClient({
      baseURL: 'https://myactivity.test/api',
      fetch: send,
    });
    for (const path of ['https://elsewhere.test', '//elsewhere.test'])
      await expect(api.request(path)).rejects.toThrow('Invalid API path');
    expect(send).not.toHaveBeenCalled();
  });
  test('preserves explicit cancellation and actionable server errors', async () => {
    const controller = new AbortController();
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('bad gateway', { status: 502 }));
    const api = createApiClient({ baseURL: '/api', fetch: send });
    await expect(
      api.request('/tasks', { signal: controller.signal }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(send.mock.calls[0][1]?.signal).toBe(controller.signal);
    expect(send.mock.calls[0][1]?.cache).toBe('no-store');
  });
});
