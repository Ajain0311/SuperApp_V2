/* global self, caches */
const offlineCache = "superapp-public-offline-v3";
const staticCache = "superapp-public-static-v1";
const offlinePath = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(offlineCache).then((cache) => cache.add(offlinePath)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) =>
            (key.startsWith("superapp-public-offline-") && key !== offlineCache) ||
            (key.startsWith("superapp-public-static-") && key !== staticCache),
          )
          .map((key) => caches.delete(key)),
      ),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Cache public immutable build assets and icons only (never private HTML/API responses)
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/manifest.webmanifest") {
    event.respondWith(
      caches.open(staticCache).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        const response = await fetch(event.request);
        if (response.ok) void cache.put(event.request, response.clone());
        return response;
      }),
    );
    return;
  }

  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request, { cache: "no-store" }).catch(async () =>
      (await caches.match(offlinePath, { cacheName: offlineCache })) ?? Response.error(),
    ),
  );
});
