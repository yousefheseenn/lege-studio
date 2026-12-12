/* LEGE STUDIO — offline shell + auto-update */
const BUILD = '47';
const CACHE = 'lege-samples-' + BUILD;
const SAMPLES = ['./samples-a.js', './samples-b.js', './samples-c.js', './samples-d.js', './jsqr.js'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SAMPLES)).catch(() => { }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((cs) => cs.forEach((c) => c.postMessage({ type: 'BUILD_READY', build: BUILD })))
  );
});
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data && e.data.type === 'PING') {
    const ch = e.ports && e.ports[0];
    if (ch) ch.postMessage({ build: BUILD });
  }
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'gleitz.github.io' && url.pathname.indexOf('acoustic_grand_piano') >= 0) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => { });
      return res;
    }).catch(() => caches.match(req))));
    return;
  }
  if (url.origin !== location.origin) return;
  const isSample = SAMPLES.some((s) => url.pathname.endsWith(s.replace('./', '/')));
  if (isSample) {
    // big immutable audio payloads: cache-first, refreshed in background
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => { });
      return res;
    })));
    return;
  }
  // code and documents: always network-first so a new build shows up immediately
  e.respondWith(fetch(req, { cache: 'no-store' }).then((res) => res).catch(() => caches.match(req)));
});
