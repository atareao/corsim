/* Corsim app-shell service worker (offline).
 * - Cachea el app-shell: documento `/`, `/index.html`, manifest e iconos.
 * - Assets con hash (`/assets/*`): cache-first (inmutables).
 * - Navegaciones: network-first con fallback al `index.html` cacheado.
 *
 * Nota (tradeoff): `skipWaiting` + `clients.claim` activan la versión nueva de
 * inmediato. Esto es deseable en una SPA pequeña para evitar mezclar assets
 * antiguos/nuevos, pero puede hacer que una pestaña abierta adopte la nueva
 * versión en caliente (posible inconsistencia breve durante una actualización).
 * La lógica de fetch/cache se prueba en `src/pwa/swHelpers.ts`; aquí se mantiene
 * una copia autocontenida compatible con SW clásico (sin módulos ES).
 */
const CACHE_NAME = 'corsim-shell-v1';
const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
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
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match('/index.html', { ignoreSearch: true }),
      ),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/') || SHELL_URLS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request, { ignoreSearch: true }).then((cached) => {
        if (cached) {
          return cached;
        }
        return fetch(request).then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => {});
          }
          return response;
        });
      }),
    );
    return;
  }
});
