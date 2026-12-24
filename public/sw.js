/*
 * ONE PLUSH service worker. Deliberately tiny: it caches ONLY the offline page
 * and its logo, and shows that page when a page can't load without a connection.
 * Nothing else is cached, so prices, stock and sign-in are always fresh.
 */
const CACHE = "op-offline-v1";
const OFFLINE = "/offline.html";
const ASSETS = [OFFLINE, "/brand/oneplush-logo-dark.webp", "/brand/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }
  const url = new URL(req.url);
  if (url.origin === self.location.origin && ASSETS.includes(url.pathname)) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});
