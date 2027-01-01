// Кубарем: игра без интернета. Работает только внутри папки kubarem, соседние игры не трогает.
// Обновления приходят сами: сначала берём игру из сети, а без сети из сохранённой копии.
const CACHE = 'kubarem-v2';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kubarem-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const keep = (req, res) => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') return e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(x => keep(e.request, x))));
  if (u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).then(x => keep('./', x)).catch(() => caches.match('./')));
  e.respondWith(fetch(e.request).then(x => keep(e.request, x)).catch(() => caches.match(e.request)));
});
