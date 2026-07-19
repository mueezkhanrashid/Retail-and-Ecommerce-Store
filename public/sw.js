/* OmniRetail service worker — offline-capable storefront PWA.
 * Strategy:
 *  - Navigations (HTML): network-first, fall back to cache, then /offline.
 *  - Static assets (_next/static, images, fonts, icons): stale-while-revalidate.
 *  - API GETs: network-first with a short-lived cache fallback so recently
 *    viewed data (e.g. the shop feed) is still available offline.
 *  - Never caches auth / mutating requests.
 */
const VERSION = "omniretail-v1";
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;
const API_CACHE = `${VERSION}-api`;
const OFFLINE_URL = "/offline";
const PRECACHE = ["/offline", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((c) => c.addAll(PRECACHE)).catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function isStatic(url) {
  return url.pathname.startsWith("/_next/static") ||
    /\.(?:js|css|woff2?|ttf|otf|png|jpg|jpeg|webp|avif|gif|svg|ico)$/.test(url.pathname) ||
    url.pathname === "/icon.svg" || url.pathname === "/manifest.webmanifest";
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // never cache mutations
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // only same-origin

  // Don't touch auth/session endpoints.
  if (url.pathname.startsWith("/api/auth")) return;

  // HTML navigations → network-first, offline fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(PAGE_CACHE).then((c) => c.put(request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match(OFFLINE_URL)))
    );
    return;
  }

  // Static assets → stale-while-revalidate.
  if (isStatic(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          const network = fetch(request).then((res) => { cache.put(request, res.clone()).catch(() => {}); return res; }).catch(() => cached);
          return cached || network;
        })
      )
    );
    return;
  }

  // API GETs → network-first with cache fallback (read-only data only).
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(API_CACHE).then((c) => c.put(request, copy)).catch(() => {}); }
          return res;
        })
        .catch(() => caches.match(request))
    );
  }
});
