const SHELL_CACHE = 'myactivity-shell-v2';
const ASSET_CACHE = 'myactivity-assets-v2';
const SHELL_URLS = [
  '/',
  '/notes',
  '/manifest.webmanifest',
  '/favicon.svg?v=3',
  '/favicon.ico?v=3',
  '/apple-touch-icon.png?v=3',
  '/icon-192.png?v=3',
  '/icon-512.png?v=3',
  '/icon-maskable.png?v=3',
];
const CACHE_PREFIXES = ['myactivity-', 'todo-'];
const STATIC_DESTINATIONS = new Set([
  'font',
  'image',
  'manifest',
  'script',
  'style',
]);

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
                CACHE_PREFIXES.some((prefix) => key.startsWith(prefix)) &&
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
    const cache = caches.open(SHELL_CACHE);
    const cached = cache.then((value) => value.match(url.pathname));
    const fresh = fetch(request).then(async (response) => {
      // Only the SPA document is cached here. Account data comes from the
      // account-scoped client store.
      if (response.ok) await (await cache).put(url.pathname, response.clone());
      return response;
    });
    event.waitUntil(fresh.then(() => undefined).catch(() => undefined));
    event.respondWith(
      cached.then(
        (response) =>
          response ??
          fresh.catch(async (error) => {
            if (url.pathname.startsWith('/notes/')) {
              const notesShell = await (await cache).match('/notes');
              if (notesShell) return notesShell;
            }
            throw error;
          }),
      ),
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
        // Production script/style URLs are content hashed. A cached shell can
        // start immediately while its next version downloads in the background.
        if (cached) return cached;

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
