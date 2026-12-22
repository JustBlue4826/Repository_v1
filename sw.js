// sw.js — lets the app open with no internet. Bump VERSION after changing files.
const VERSION = 'v1';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.json', 'icon.svg',
  'src/main.js', 'src/core.js', 'src/store.js', 'src/rules.js',
  'src/sensors/activity.js', 'src/sensors/camera.js', 'src/sync/gist.js',
];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES))));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
));
// network first (so updates show up), cache when offline
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request))
  );
});
