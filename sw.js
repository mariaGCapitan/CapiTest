// Permite abrir CapiTest sin conexión. Primero intenta la red (para tener siempre la última versión)
// y, si no hay, usa la copia guardada.

const CACHE = 'capitest-v77';
const SLOW_MS = 4000; // lo que se espera al servidor antes de abrir con la copia guardada
const FILES = [
  './', 'index.html', 'manual.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/db.js', 'js/sync.js', 'js/seudonimo.js', 'js/util.js', 'js/layout.js', 'js/import.js', 'js/grading.js',
  'js/pdf.js', 'js/omr.js', 'js/scan.js', 'js/excel.js',
  'vendor/jspdf.umd.min.js', 'vendor/jsQR.js', 'vendor/qrcode.js', 'vendor/xlsx.full.min.js',
  'img/logo_gc.png', 'img/logo_junta.png', 'icons/logo-capitest.png', 'icons/favicon-32.png', 'icons/favicon-64.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Los datos del servidor nunca se guardan en la caché.
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  // no-cache: pregunta siempre al servidor si hay versión nueva, en vez de fiarse de la caché del navegador.
  const fresh = e.request.mode === 'navigate'
    ? fetch(e.request.url, { cache: 'no-cache' })
    : fetch(new Request(e.request, { cache: 'no-cache' }));
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  const network = fresh.then(r => {
    if (r.ok) {
      const copy = r.clone();
      e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)));
    }
    return r;
  });
  e.waitUntil(network.catch(() => {}));
  // Si el servidor no contesta en unos segundos (una red que no llega bien), se abre con la copia guardada
  // en vez de dejar el logo de arranque esperando. La versión nueva llega en cuanto contesta.
  e.respondWith(new Promise(resolve => {
    let done = false;
    const give = r => { if (!done && r) { done = true; resolve(r); } };
    network.then(give, () => saved().then(r => give(r || Response.error())));
    setTimeout(() => saved().then(give), SLOW_MS);
  }));
});
