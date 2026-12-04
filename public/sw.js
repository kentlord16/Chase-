/* Chase service worker: keeps the app opening with no signal (you're outside, after all).
   - pages: network first, cached copy as fallback
   - hashed build assets: cache first (they never change)
   - everything else same-origin: cached copy now, refreshed in the background */
const CACHE = 'chase-v2';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

// The page tells us what it loaded on the first visit, so that visit is enough to go offline.
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'precache' && Array.isArray(e.data.urls)) {
    e.waitUntil(caches.open(CACHE).then((c) => Promise.all(e.data.urls.map((u) => c.add(u).catch(() => {})))));
  }
});

const store = (req, res) => {
  if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => store(req, res)).catch(() => caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((m) => m || caches.match('./', { ignoreVary: true }))));
    return;
  }
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.match(req, { ignoreVary: true }).then((m) => m || fetch(req).then((res) => store(req, res))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreVary: true }).then((m) => {
    const fresh = fetch(req).then((res) => store(req, res)).catch(() => m);
    return m || fresh;
  }));
});
