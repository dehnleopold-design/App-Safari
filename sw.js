// Offline-Cache: App-Shell wird beim Installieren gecacht, Updates beim nächsten Start.
const CACHE = 'verde-vintage-v1';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/styles.css', './icons/icon.svg',
  './js/app.js', './js/db.js', './js/color.js', './js/quiz.js', './js/scoring.js',
  './js/garments.js', './js/image.js', './js/demo.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network-first, damit Updates sofort ankommen; offline aus dem Cache.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
