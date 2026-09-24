const SHELL_CACHE = 'todo-shell-v2';
const ASSET_CACHE = 'todo-assets-v2';
const SHELL_URLS = [
  '/',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/apple-touch-icon.png',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable.png',
];
const CACHE_PREFIX = 'todo-';
const STATIC_DESTINATIONS = new Set([
  'font',
  'image',
  'manifest',
  'script',
  'style',
]);
const NETWORK_FIRST_DESTINATIONS = new Set(['script', 'style']);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith(CACHE_PREFIX) &&
                key !== SHELL_CACHE &&
                key !== ASSET_CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname === '/api' ||
    url.pathname.startsWith('/api/')
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        try {
          const response = await fetch(request);
          if (response.ok) await cache.put('/', response.clone());
          return response;
        } catch {
          return (await cache.match('/')) ?? Response.error();
        }
      })(),
    );
    return;
  }

  if (!STATIC_DESTINATIONS.has(request.destination)) return;

  event.respondWith(
    (async () => {
      let cache;
      try {
        const [shellCache, assetCache] = await Promise.all([
          caches.open(SHELL_CACHE),
          caches.open(ASSET_CACHE),
        ]);
        cache = assetCache;
        const precached = await shellCache.match(request);
        if (precached) return precached;

        const cached = await assetCache.match(request);
        if (cached && !NETWORK_FIRST_DESTINATIONS.has(request.destination))
          return cached;

        const response = await fetch(request);
        if (response.ok && response.type === 'basic') {
          await assetCache
            .put(request, response.clone())
            .catch(() => undefined);
        }
        return response;
      } catch (error) {
        const cached = await cache?.match(request).catch(() => undefined);
        if (cached) return cached;
        throw error;
      }
    })(),
  );
});
