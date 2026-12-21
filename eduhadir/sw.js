const CACHE_NAME = "eduhadir-app-cache-v2.84";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./laporan.html",
  "./kartuqrcode.html",
  "./manifest.json",
  "./icon-sekolah.png",
  "./pandu.png",
  "./css/styles.css",
  "./js/config.js",
  "./js/utils.js",
  "./js/db.js",
  "./js/auth.js",
  "./js/sync.js",
  "./js/scanner.js",
  "./js/monitoring.js",
  "./js/app.js",
  "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css",
  "https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js",
  "https://cdn.jsdelivr.net/npm/chart.js",
  "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.all(
        STATIC_ASSETS.map((url) => {
          const isExternal = url.startsWith("http://") || url.startsWith("https://");
          const req = isExternal ? new Request(url, { mode: "no-cors" }) : url;
          return fetch(req)
            .then((res) => {
              if (res && (res.ok || res.type === "opaque")) {
                return cache.put(url, res);
              }
            })
            .catch((err) => console.log("Gagal cache aset:", url, err));
        })
      );
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = event.request.url;
  if (url.includes("supabase.co") || url.includes("script.google.com")) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          if (
            event.request.method === "GET" &&
            networkResponse &&
            networkResponse.status === 200
          ) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          if (event.request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return new Response("", { status: 504, statusText: "Offline" });
        });
    })
  );
});
