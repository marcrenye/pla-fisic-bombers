// Service worker: fa que l'app s'instal·li i funcioni sense connexió.
// Estratègia: xarxa primer (sempre la versió nova si hi ha connexió) i, si no n'hi ha, la còpia desada.
// Canvia CACHE en cada versió.
const CACHE = 'pla-fisic-v2.10';
const BASE = [
  './', './index.html', './manifest.webmanifest',
  './css/app.css?v=2.10', './js/app.js?v=2.10', './js/store.js', './js/drive.js', './js/config.js', './js/strava.js', './js/apnea.js', './js/exercicis.js', './js/arrossega.js', './js/forca.js',
  './data/pla.json?v=2.10', './img/logo.svg', './img/icon-192.png', './img/favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((claus) => Promise.all(claus.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (e.request.method !== 'GET' || (url.origin !== self.location.origin && !fonts)) return;   // Google i Drive: directe
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok || r.type === 'opaque') { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
        return r;
      })
      .catch(() => caches.match(e.request).then((r) => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))),
  );
});
