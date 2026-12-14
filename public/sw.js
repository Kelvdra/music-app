/* Service worker Deck: cache cangkang aplikasi (HTML/CSS/JS/ikon) agar terbuka cepat dan tetap tampil saat offline.
   Request /api/* (termasuk audio) TIDAK PERNAH di-cache atau dicegat. Naikkan VERSION setiap rilis. */
const VERSION = 'deck-v6';
const SHELL = [
  '/', '/style.css', '/manifest.json',
  '/js/main.js', '/js/api.js', '/js/store.js', '/js/router.js', '/js/overlay.js', '/js/ui.js', '/js/modals.js', '/js/player.js',
  '/js/views/auth.js', '/js/views/home.js', '/js/views/search.js', '/js/views/library.js',
  '/js/views/playlist.js', '/js/views/profile.js', '/js/views/settings.js', '/js/views/tracklist.js',
  '/icons/logo.svg', '/icons/icon-192.png', '/icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  // Navigasi: jaringan dulu (agar meta & versi terbaru), cadangan cangkang '/' saat offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/')));
    return;
  }
  // Aset statis: tampilkan dari cache, perbarui di latar belakang.
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const cached = await cache.match(req);
    const refresh = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => cached);
    return cached || refresh;
  }));
});
