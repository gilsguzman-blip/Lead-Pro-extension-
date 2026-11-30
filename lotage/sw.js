/* Lead Pro Lot Age service worker v1.2.
 * Caches the app shell so the app opens with no signal on the lot. Network first, so a new
 * build shows up on the next open. Inventory requests go to the proxy (another origin) and are
 * never touched here: the page keeps its own last-good copy. */
const CACHE = 'lotage-v1.2';
const SHELL = ['./', 'index.html', 'check.html', 'app.css', 'lot-core.js', 'lot-data.js', 'check.webmanifest', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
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
