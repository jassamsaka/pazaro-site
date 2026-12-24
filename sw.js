// Sayfa ve fotoğraflar telefonda saklanır; internet yokken de açılır.
// Veri değiştiğinde SURUM'ü artırın.
const SURUM = 'sezon-103';
// Fotoğraflar sürümden bağımsız saklanır; güncellemede silinmez, internet yokken de görünür.
const FOTO = 'pazaro-foto';
const fotoMu = url => new URL(url).pathname.includes('/img/');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(['./', 'index.html', 'manifest.webmanifest'])));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const foto = await caches.open(FOTO);
    for (const ad of (await caches.keys()).filter(k => k !== SURUM && k !== FOTO)) {
      // Eski sürümde saklanmış fotoğraflar silinmeden önce taşınır.
      const eski = await caches.open(ad);
      for (const req of await eski.keys()) if (fotoMu(req.url)) await foto.put(req, await eski.match(req));
      await caches.delete(ad);
    }
  })());
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate' || req.url.endsWith('.html')) {
    // Sayfa: önce internetten en yenisi, yoksa saklanan.
    e.respondWith(fetch(req).then(r => {
      // Giriş dönüşünün tek kullanımlık kodu taşıyan adresi saklanmaz.
      if (r.ok && !new URL(req.url).search) { const copy = r.clone(); caches.open(SURUM).then(c => c.put(req, copy)); }
      return r;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }
  if (fotoMu(req.url)) {
    // Fotoğraf: saklanan hemen gösterilir, arkada yenisi varsa alınır (aynı adla değiştirilmiş olabilir).
    const depo = caches.open(FOTO), sakli = depo.then(c => c.match(req));
    const yeni = fetch(req, { cache: 'no-cache' }).then(async r => {
      if (r.ok) await (await depo).put(req, r.clone());
      return r;
    });
    e.waitUntil(yeni.catch(() => {}));
    e.respondWith(sakli.then(hit => hit || yeni));
    return;
  }
  // Diğer dosyalar: önce saklanan, yoksa internetten alıp sakla.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(SURUM).then(c => c.put(req, copy)); }
    return r;
  })));
});

// Telefon bildirimi (src/bildirim.js). iPhone'da her gelen iletinin bir bildirim göstermesi zorunludur.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (h) {}
  e.waitUntil(self.registration.showNotification(d.baslik || 'Pazaro', { body: d.metin || '', icon: 'icons/pazaro-192.png', badge: 'icons/pazaro-192.png' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(L => L.length ? L[0].focus() : clients.openWindow('./')));
});
