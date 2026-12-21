// Sayfa ve fotoğraflar telefonda saklanır; internet yokken de açılır.
// Veri değiştiğinde SURUM'ü artırın.
const SURUM = 'sezon-2';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(['./', 'index.html', 'manifest.webmanifest'])));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SURUM).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate' || req.url.endsWith('.html')) {
    // Sayfa: önce internetten en yenisi, yoksa saklanan.
    e.respondWith(fetch(req).then(r => {
      const copy = r.clone();
      caches.open(SURUM).then(c => c.put(req, copy));
      return r;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }
  // Fotoğraflar ve diğer dosyalar: önce saklanan, yoksa internetten alıp sakla.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(SURUM).then(c => c.put(req, copy)); }
    return r;
  })));
});
