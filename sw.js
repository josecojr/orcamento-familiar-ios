// ============================================================
// sw.js — service worker do Orçamento Familiar (PWA offline)
// ============================================================
const CACHE = 'of-2.10.0';
const SHELL = [
  './',
  './index.html',
  './css/app.css',
  './manifest.webmanifest',
  './js/app.js',
  './js/ui.js',
  './js/data.js',
  './js/store.js',
  './js/charts.js',
  './js/ocr.js',
  './js/voz.js',
  './vendor/tesseract/tesseract.min.js',
  './vendor/tesseract/worker.min.js',
  './vendor/tesseract/tesseract-core.wasm',
  './vendor/tesseract/tesseract-core-simd.wasm',
  './assets/icon.svg',
  './assets/icon-180.png',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // Arquivos grandes do OCR (wasm + traineddata): usa o cache se existir,
  // senão baixa e guarda — assim o OCR funciona offline após o primeiro uso.
  if (url.pathname.indexOf('/vendor/tesseract/') !== -1) {
    e.respondWith(
      caches.match(e.request).then((hit) => {
        if (hit) return hit;
        return fetch(e.request).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, clone));
          }
          return res;
        }).catch(() => caches.match(e.request));
      })
    );
    return;
  }

  // App shell (mesma origem): cache-first com atualização em segundo plano.
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(e.request).then((hit) => {
        const rede = fetch(e.request).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, clone));
          }
          return res;
        });
        return hit || rede;
      })
    );
  }
});