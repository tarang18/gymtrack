const CACHE_NAME = 'tribe-ota-cache-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event?.data;
  if (!data || data.type !== 'PRUNE_ASSETS' || !Array.isArray(data.validAssets)) return;
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        const validSet = new Set(
          data.validAssets.map((rel) => new URL(rel, self.registration.scope).href)
        );
        const requests = await cache.keys();
        await Promise.all(
          requests.map((req) => {
            if (req.url.includes('/assets/') && !validSet.has(req.url)) {
              return cache.delete(req);
            }
            return Promise.resolve();
          })
        );
      } catch {
        // Ignore pruning errors
      }
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.includes('/api/') ||
    url.pathname.endsWith('/ota-manifest.json') ||
    url.pathname.endsWith('/app-version.json') ||
    url.pathname.endsWith('/sw.js')
  ) {
    return;
  }

  const isHtmlNav =
    req.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/gymtrack') ||
    url.pathname.endsWith('/gymtrack/');

  if (isHtmlNav) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const fresh = await fetch(new Request(req.url, { cache: 'no-store' }));
          if (fresh && fresh.ok) {
            await cache.put(new URL('./index.html', self.registration.scope).href, fresh.clone());
          }
          return fresh;
        } catch {
          const fallback =
            (await cache.match(new URL('./index.html', self.registration.scope).href)) ||
            (await cache.match(req));
          if (fallback) return fallback;
          throw new Error('Offline and no cached shell');
        }
      })()
    );
    return;
  }

  const isHashedAsset =
    url.pathname.includes('/assets/') &&
    /-[A-Za-z0-9_-]{6,}\.(js|css|svg|png|webp|woff2?|json)$/i.test(url.pathname);

  if (isHashedAsset) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req);
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          await cache.put(req, fresh.clone());
        }
        return fresh;
      })()
    );
  }
});
