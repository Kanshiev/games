// Заходинск: работает только внутри папки zahodinsk, соседние игры не трогает.
// Сначала берём свежее из сети, без сети из сохранённой копии. Город хранится в базе, сюда не попадает.
const CACHE = 'zahodinsk-v6';
const FILES = ['./', 'game.js', 'core.js', 'art.js', 'sound.js', 'music.js', 'people.js', 'talk.js', 'words.js', 'holidays.js', 'places.js', 'net.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'fonts/handjet-cyrillic-700-normal.woff2', 'fonts/handjet-latin-700-normal.woff2',
  'fonts/golos-text-cyrillic-400-normal.woff2', 'fonts/golos-text-cyrillic-600-normal.woff2', 'fonts/golos-text-latin-400-normal.woff2', 'fonts/golos-text-latin-600-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('zahodinsk-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const keep = (req, res) => { if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(x => keep('./', x)).catch(() => caches.match('./')));
  if (e.request.headers.has('range')) return;
  // no-cache: спросить у сайта, не вышла ли новая версия, чтобы обновления не ждали десять минут
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(x => keep(e.request, x)).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
