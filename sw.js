/* Zuerst das Netz, ohne Internet der zuletzt geladene Stand. Eigener Cache-Name. */
const C = 'preisblick-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(C).then(async c => {
    try { const r = await fetch(e.request); if (r.ok) e.waitUntil(c.put(e.request.url.split('?')[0], r.clone()).catch(() => {})); return r; }
    catch (f) { const h = await c.match(e.request.url.split('?')[0]); if (h) return h; throw f; }
  }));
});
