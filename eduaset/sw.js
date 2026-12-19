// sw.js - Service Worker PWA EduAset (Scope: /eduaset/)
const CACHE_NAME = 'eduaset-cache-v1';

// Daftar file inti di dalam folder /eduaset/
const ASSETS_TO_CACHE = [
  '/eduaset/',
  '/eduaset/index.html',
  '/eduaset/style.css',
  '/eduaset/config.js',
  '/eduaset/db.js',
  '/eduaset/print-label.js',
  '/eduaset/print-dokumen.js',
  '/eduaset/peminjaman.js',
  '/eduaset/pengaturan.js',
  '/eduaset/scanner.js',
  '/eduaset/cetak.js',
  '/eduaset/app.js',
  '/eduaset/manifest.json'
];

// 1. Install: Simpan file inti ke cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch((err) => {
        console.warn('Sebagian file gagal di-cache saat install:', err);
      });
    })
  );
  self.skipWaiting();
});

// 2. Activate: Hapus cache versi lama milik EduAset saja
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key.startsWith('eduaset-cache-') && key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      );
    })
  );
  self.clients.claim();
});

// 3. Fetch: Network-First untuk API Supabase, Cache-First untuk aset statis lokal
self.addEventListener('fetch', (event) => {
  const url = event.request.url;

  // Abaikan non-GET dan seluruh request ke Supabase / Storage agar data selalu terbaru
  if (event.request.method !== 'GET' || url.includes('supabase.co')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      });
    })
  );
});
