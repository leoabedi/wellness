// Offline shell: network-first for the app's own files (so updates arrive), cache as the offline fallback. Cross-origin requests
// (Open Food Facts, Anthropic) always go to the network and are never cached here.
const VERSION = 'wellness-v8';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'fonts/archivo-latin.woff2', 'fonts/archivo-latin-ext.woff2',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'js/app.js', 'js/util.js', 'js/icons.js', 'js/store.js', 'js/exercises.js', 'js/training.js', 'js/nutrition.js',
  'js/ui.js', 'js/charts.js', 'js/food-api.js', 'js/foods-db.js', 'js/scan.js', 'js/photo.js', 'js/food-flow.js', 'js/routines.js',
  'js/views/today.js', 'js/views/train.js', 'js/views/food.js', 'js/views/progress.js', 'js/views/more.js', 'js/views/onboarding.js',
  'vendor/zxing.js', 'vendor/anthropic.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    // no-cache: always ask GitHub whether the file changed, instead of trusting the browser's 10-minute cache.
    fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html'))),
  );
});
