// Keeps the form usable when the signal drops. Newest version first, the kept copy when offline. Photos never change, so they come from the copy.
var KEEP = "tea-study-1";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(KEEP).then(function (c) {
    return c.match(e.request, { ignoreSearch: true }).then(function (kept) {
      if (kept && /\/photos\//.test(e.request.url)) return kept;
      return fetch(e.request).then(function (r) { if (r.ok) c.put(e.request, r.clone()); return r; }, function (err) { if (kept) return kept; throw err; });
    });
  }));
});
