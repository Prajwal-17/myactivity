/// <reference lib="webworker" />
import { readOffline, syncOffline } from '../lib/offline';
declare const self: ServiceWorkerGlobalScope;
declare const __ASSETS__: string[];
declare const __BUILD__: string;
const cacheName = `todo-v2-shell-${__BUILD__}`;
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      // Complete the whole shell before activation. An interrupted update keeps the old worker.
      await cache.addAll(__ASSETS__);
      const response = await fetch('/', { cache: 'reload' });
      if (
        !response.ok ||
        !response.headers.get('content-type')?.includes('text/html')
      )
        throw new Error('Could not download the offline shell.');
      await cache.put('/', response);
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (
          (key.startsWith('todo-v2-shell-') ||
            key.startsWith('todo-shell-') ||
            key.startsWith('arc-shell-')) &&
          key !== cacheName
        )
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    request.method !== 'GET' ||
    url.pathname.startsWith('/api/')
  )
    return;
  if (request.mode === 'navigate' && url.pathname === '/') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request, {
            signal: AbortSignal.timeout(5000),
          });
          if (response.status < 500) return response;
        } catch {
          /* Open the installed shell. */
        }
        return (
          (await (await caches.open(cacheName)).match('/')) || Response.error()
        );
      })(),
    );
  } else if (__ASSETS__.includes(url.pathname)) {
    event.respondWith(
      (async () =>
        (await (await caches.open(cacheName)).match(url.pathname)) ||
        fetch(request))(),
    );
  }
});
self.addEventListener('sync', ((event: ExtendableEvent & { tag: string }) => {
  if (event.tag === 'todo-v2-outbox')
    event.waitUntil(
      (async () => {
        await syncOffline();
        const state = await readOffline();
        if (state.operations.length && !state.error)
          throw new Error('Connection unavailable; retry later.');
      })(),
    );
}) as EventListener);
