const CACHE = 'forge-v6';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './css/app.css',
  './js/app.js', './js/nav.js', './js/motion.js', './js/store.js', './js/engine.js', './js/exercises.js', './js/ui.js', './js/charts.js', './js/stats.js', './js/library.js', './js/paste.js', './js/running.js', './js/riding.js',
  './js/screens/onboarding.js', './js/screens/home.js', './js/screens/plan.js', './js/screens/log.js', './js/screens/paste.js', './js/screens/progress.js',
  './js/screens/explore.js', './js/screens/coach.js', './js/screens/test.js', './js/screens/profile.js', './js/screens/dumbbells.js', './js/screens/running.js', './js/screens/riding.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('forge-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first, fall back to cache so updates show up when online.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    // no-cache: always revalidate with the server so new releases show immediately
    fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then(res => {
        if (!res.ok) throw new Error(res.status);
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(list => list[0] ? list[0].focus() : clients.openWindow('./')));
});
