const SHELL_CACHE = 'todo-shell-v1';
const ASSET_CACHE = 'todo-assets-v1';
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)),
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
    const refreshShell = fetch(request)
      .then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(SHELL_CACHE);
          await cache.put('/', response.clone());
        }
        return response;
      })
      .catch(() => null);

    event.waitUntil(refreshShell.then(() => undefined));
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match('/');
        if (cached) return cached;
        return (await refreshShell) ?? Response.error();
      }),
    );
    return;
  }

  if (!STATIC_DESTINATIONS.has(request.destination)) return;

  let finishCacheWork;
  const cacheWork = new Promise((resolve) => {
    finishCacheWork = resolve;
  });
  event.waitUntil(cacheWork);

  event.respondWith(
    (async () => {
      try {
        const [shellCache, cache] = await Promise.all([
          caches.open(SHELL_CACHE),
          caches.open(ASSET_CACHE),
        ]);
        const precached = await shellCache.match(request);
        if (precached) {
          finishCacheWork();
          return precached;
        }

        const cached = await cache.match(request);
        if (cached) {
          finishCacheWork();
          return cached;
        }

        const response = await fetch(request);
        if (response.ok && response.type === 'basic') {
          void cache
            .put(request, response.clone())
            .catch(() => undefined)
            .then(() => finishCacheWork());
        } else {
          finishCacheWork();
        }
        return response;
      } catch (error) {
        finishCacheWork();
        throw error;
      }
    })(),
  );
});
