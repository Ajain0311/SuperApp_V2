/* global self, caches */
const offlineCache = "superapp-public-offline-v2";
const offlinePath = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(offlineCache).then((cache) => cache.add(offlinePath)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("superapp-public-offline-") && key !== offlineCache)
        .map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || event.request.mode !== "navigate") return;
  if (new URL(event.request.url).origin !== self.location.origin) return;

  event.respondWith(fetch(event.request, { cache: "no-store" }).catch(async () =>
    (await caches.match(offlinePath, { cacheName: offlineCache })) ?? Response.error(),
  ));
});
