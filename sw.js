/* Service worker : fonctionnement hors ligne.
   - Fichiers de l'appli : on sert le cache tout de suite et on le met à jour en arrière-plan.
   - Fichiers lourds (moteur vocal vosk.js + modèle français) : cache d'abord, jamais re-téléchargés
     tant que le fichier ne change pas de nom ; ils survivent aux mises à jour de l'appli. */
const V = 'mes-tirs-v19';
const HEAVY = 'mes-tirs-lourds-v1';
const HEAVY_RX = /\/(vosk\.js|vosk-fr-\d+\.bin)$/;
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== V && k !== HEAVY).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin && HEAVY_RX.test(url.pathname)) {
    e.respondWith(
      caches.open(HEAVY).then(c =>
        c.match(url.pathname, { ignoreSearch: true }).then(hit => hit ||
          fetch(req).then(res => {
            if (res && res.status === 200) c.put(url.pathname, res.clone());
            return res;
          })
        )
      )
    );
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req)
        .then(res => {
          if (res && res.ok && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(V).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit || caches.match('./index.html'));
      return hit || net;
    })
  );
});
