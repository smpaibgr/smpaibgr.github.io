const CACHE_NAME = 'sipakde-static-v2';
const PRECACHE_URLS = ['/offline.html', '/app-icon.png'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event?.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Hanya tangani same-origin; jangan pernah mencegat Firebase, Google Drive, atau Cloudflare
  if (url.origin !== self.location.origin) return;

  // Navigasi halaman: Network-First dengan fallback offline.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/offline.html'))
    );
    return;
  }

  // Aset ter-hash Vite (/assets/*): Cache-First (jangan pernah cache respons HTML fallback 404)
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            const contentType = res?.headers?.get('content-type') || '';
            const isHtmlFallback = contentType.includes('text/html');
            if (res && res.status === 200 && res.type === 'basic' && !isHtmlFallback) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return res;
          })
      )
    );
  }
});
