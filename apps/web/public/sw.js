const CACHE_NAME = 'dhoblio-shell-v1';
const SHELL_ASSETS = ['/offline.html', '/manifest.webmanifest', '/icons/icon.svg'];
const PRIVATE_PATHS = ['/admin', '/shop', '/rider', '/orders', '/cart', '/checkout', '/profile', '/login'];

function publicPathname(pathname) {
  return pathname.replace(/^\/(en|ur)(?=\/|$)/, '') || '/';
}

function isPrivate(pathname) {
  const path = publicPathname(pathname);
  return PRIVATE_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

function isCacheableAsset(pathname) {
  return pathname.startsWith('/_next/static/') || SHELL_ASSETS.includes(pathname);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_next/data')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !isPrivate(url.pathname)) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match(url.pathname)) ?? (await cache.match('/offline.html')) ?? Response.error();
        }),
    );
    return;
  }

  if (isCacheableAsset(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      }),
    );
  }
});
