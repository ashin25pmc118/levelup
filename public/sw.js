const CACHE_NAME = 'wakesharp-cache-v1';
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      let extraAssets = [];
      try {
        const manifestRes = await fetch('/precache-manifest.json', { cache: 'no-cache' });
        if (manifestRes.ok) {
          const parsed = await manifestRes.json();
          if (Array.isArray(parsed.assets)) {
            extraAssets = parsed.assets;
          }
        }
      } catch {
        // Offline or dev server without emitted manifest
      }

      const allAssets = Array.from(new Set([...PRECACHE_ASSETS, ...extraAssets]));
      return Promise.allSettled(
        allAssets.map(url =>
          fetch(url, { cache: 'no-cache' })
            .then(res => {
              if (res.ok) return cache.put(url, res);
            })
            .catch(() => {})
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.action === 'skipWaiting') {
    self.skipWaiting();
  }
  if (event.data && event.data.action === 'clearCache') {
    caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k))));
  }
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isNavigation =
    event.request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('/index.html') ||
    (event.request.headers.get('accept') || '').includes('text/html');

  // Navigation requests: Network-first with offline fallback to cached shell
  if (isNavigation) {
    event.respondWith(
      fetch(event.request)
        .then(networkResponse => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, responseClone);
              cache.put('/index.html', networkResponse.clone());
            });
          }
          return networkResponse;
        })
        .catch(() =>
          caches.match(event.request, { ignoreVary: true })
            .then(
              cached =>
                cached ||
                caches.match('/index.html', { ignoreVary: true }) ||
                caches.match('/', { ignoreVary: true })
            )
        )
    );
    return;
  }

  // Immutable hashed bundle assets: Cache-first
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request, { ignoreVary: true }).then(cachedResponse => {
        if (cachedResponse) return cachedResponse;
        return caches.match(url.pathname, { ignoreVary: true }).then(pathCached => {
          if (pathCached) return pathCached;
          return fetch(event.request).then(networkResponse => {
            if (networkResponse && networkResponse.status === 200) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
            }
            return networkResponse;
          });
        });
      })
    );
    return;
  }

  // Static files: Stale-while-revalidate
  event.respondWith(
    caches.match(event.request, { ignoreVary: true }).then(cachedResponse => {
      const fetchPromise = fetch(event.request)
        .then(networkResponse => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
          }
          return networkResponse;
        })
        .catch(() => null);

      return cachedResponse || fetchPromise;
    })
  );
});
