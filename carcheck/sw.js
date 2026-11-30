/* Lead Pro Car Check service worker v1.0. Its own cache, separate from Lot Age.
 * Caches the app so it opens with no signal; network first, so a new build shows up on the next
 * open. Inventory and sold-log requests go to the proxy (another origin) and are not touched here. */
const CACHE = 'carcheck-v1.0';
const SHELL = ['./', 'index.html', 'lot-core.js', 'lot-data.js', 'manifest.webmanifest', 'logo48.png', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then(m => m || caches.match('index.html')))
  );
});
