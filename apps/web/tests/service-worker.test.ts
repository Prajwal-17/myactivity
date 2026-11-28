import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, test, vi } from 'vitest';
const source = readFileSync(
  new URL('../public/sw.js', import.meta.url),
  'utf8',
);
function fixture() {
  const handlers = new Map<string, (event: unknown) => void>();
  const entries = new Map<string, Response>();
  const key = (value: string | { url: string }) =>
    typeof value === 'string' ? value : value.url;
  const cache = {
    match: async (value: string | { url: string }) =>
      entries.get(key(value))?.clone(),
    put: async (value: string | { url: string }, response: Response) => {
      entries.set(key(value), response);
    },
  };
  const fetch = vi.fn();
  runInNewContext(source, {
    Response,
    URL,
    fetch,
    caches: { open: async () => cache },
    self: {
      location: { origin: 'https://myactivity.test' },
      addEventListener: (type: string, handler: (event: unknown) => void) =>
        handlers.set(type, handler),
    },
  });
  function request(path: string, mode = 'navigate', destination = 'document') {
    let response: Promise<Response> | undefined;
    let background: Promise<unknown> | undefined;
    handlers.get('fetch')!({
      request: {
        url: 'https://myactivity.test' + path,
        method: 'GET',
        mode,
        destination,
      },
      respondWith: (value: Promise<Response>) => {
        response = value;
      },
      waitUntil: (value: Promise<unknown>) => {
        background = value;
      },
    });
    return { response, background };
  }
  return { request, entries, fetch };
}
test('a cached visited page opens before the server response and refreshes its next-launch shell', async () => {
  const { request, entries, fetch } = fixture();
  entries.set('/week', new Response('cached shell'));
  let finish!: (response: Response) => void;
  fetch.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const result = request('/week');
  expect(await (await result.response!).text()).toBe('cached shell');
  finish(new Response('new shell'));
  await result.background;
  expect(await entries.get('/week')!.text()).toBe('new shell');
});
test('cached hashed assets load without contacting the network', async () => {
  const { request, entries, fetch } = fixture();
  entries.set(
    'https://myactivity.test/assets/app-123.js',
    new Response('cached app'),
  );
  expect(
    await (
      await request('/assets/app-123.js', 'cors', 'script').response!
    ).text(),
  ).toBe('cached app');
  expect(fetch).not.toHaveBeenCalled();
});
test('the worker never serves private API data or uses an unrelated shell fallback', async () => {
  const { request, entries, fetch } = fixture();
  entries.set('/', new Response('root shell'));
  expect(request('/api/tasks').response).toBeUndefined();
  fetch.mockRejectedValue(new Error('offline'));
  await expect(request('/projects/unknown').response).rejects.toThrow(
    'offline',
  );
});

test('an unvisited note route can reload offline using the Notes shell', async () => {
  const { request, entries, fetch } = fixture();
  entries.set('/notes', new Response('notes app shell'));
  fetch.mockRejectedValue(new Error('offline'));
  expect(await (await request('/notes/saved-note').response!).text()).toBe(
    'notes app shell',
  );
});
