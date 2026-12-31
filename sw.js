/* Service worker : fonctionnement hors ligne.
   Stratégie : on sert le cache tout de suite et on le met à jour en arrière-plan. */
const V = 'mes-tirs-v67';
const KEEP = 'mes-tirs-lourds-v1'; /* moteur vocal + modèle téléchargés : conservés d'une version à l'autre */
const MOTEUR = 'mes-tirs-moteur-v1';
const VOSK = './vosk-moteur-1.js'; /* gros fichier : téléchargé une seule fois */
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => caches.open(MOTEUR)).then(async c => { if (!(await c.match(VOSK))) await c.add(VOSK); }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== V && k !== KEEP && k !== MOTEUR).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  /* Autres sites (météo, etc.) : on ne s'en mêle pas. */
  if (new URL(req.url).origin !== self.location.origin) return;
  if (req.url.endsWith('/vosk-moteur-1.js')) { e.respondWith(caches.match(req).then(hit => hit || fetch(req))); return; }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req)
        .then(res => {
          if (res && res.ok && new URL(req.url).origin === self.location.origin) {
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
