/* Service worker d'Isara.
   À chaque nouvelle version d'Isara, change VERSION : les téléphones proposeront la mise à jour. */
const VERSION = '0.4.1';
const CACHE = 'isara-' + VERSION;
const COQUILLE = [
  './',
  'index.html',
  'css/style.css',
  'js/app.js',
  'data/apps.json',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/favicon-32.png',
  'icons/isara-nom.png',
  'icons/isara-nom-clair.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(COQUILLE)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('isara-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Les APK et EXE ne sont jamais mis en cache (trop lourds) : réseau direct.
  if (url.origin === location.origin && url.pathname.includes('/telechargements/')) return;

  // Données et pages : réseau d'abord, pour toujours voir les dernières notes ; cache si hors ligne.
  if (url.origin === location.origin && (req.mode === 'navigate' || url.pathname.endsWith('/data/apps.json') || url.pathname.includes('/icons/apps/'))) {
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) { const copie = res.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? 'index.html' : req, copie)); }
          return res;
        })
        .catch(() => caches.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true }))
    );
    return;
  }

  // Reste du site et polices : cache d'abord.
  if (url.origin === location.origin || url.host.endsWith('fonts.googleapis.com') || url.host.endsWith('fonts.gstatic.com')) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copie = res.clone(); caches.open(CACHE).then(c => c.put(req, copie)); }
        return res;
      }))
    );
  }
});
