// Offline support: the newest version when there is internet, the saved copy when there isn't.
const CACHE = 'life-1';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'css/app.css',
  'fonts/baloo2-latin-ext.woff2',
  'fonts/baloo2-latin.woff2',
  'js/account.js',
  'js/app.js',
  'js/art.js',
  'js/bigmap.js',
  'js/bonds.js',
  'js/buddy.js',
  'js/chat.js',
  'js/clean.js',
  'js/data.js',
  'js/deals.js',
  'js/duel.js',
  'js/duels.js',
  'js/find.js',
  'js/fire.js',
  'js/firebase-config.js',
  'js/friends.js',
  'js/intro.js',
  'js/kin.js',
  'js/lib.js',
  'js/login.js',
  'js/map.js',
  'js/media.js',
  'js/menu.js',
  'js/model.js',
  'js/moments.js',
  'js/nearby.js',
  'js/new.js',
  'js/notify.js',
  'js/pins.js',
  'js/plan.js',
  'js/play.js',
  'js/prices.js',
  'js/seek.js',
  'js/server.js',
  'js/settings.js',
  'js/store.js',
  'js/topics.js',
  'vendor/firebase.js',
  'vendor/hooks.js',
  'vendor/htm.js',
  'vendor/preact.js',
  'vendor/qr.js',
  'vendor/video.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('life-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || /\/(api|_blob)(\/|$)/.test(url.pathname)) return; // never the live data
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const saved = await cache.match(e.request, { ignoreSearch: true });
      const fresh = fetch(e.request).then((r) => {
        if (r.ok) cache.put(e.request, r.clone());
        return r;
      });
      if (!saved) return fresh;
      // slow internet should not keep anyone waiting: after 2 seconds use the saved copy
      return Promise.race([fresh, new Promise((_, no) => setTimeout(no, 2000))]).catch(() => saved);
    })(),
  );
});

// ---------- a friend needs you. Only with server.mjs, see push.mjs
self.addEventListener('push', (e) => {
  let n = {};
  try {
    n = e.data.json();
  } catch {}
  e.waitUntil(
    self.registration.showNotification(n.title || 'Life', {
      body: n.body || '',
      tag: n.tag || 'life',
      renotify: !!n.now,
      icon: 'icons/icon-192.png',
      badge: 'icons/badge.png',
      data: { go: n.go || [] },
    }),
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const go = e.notification.data?.go || [];
  e.waitUntil(
    (async () => {
      const [w] = await self.clients.matchAll({ type: 'window' });
      if (!w) return self.clients.openWindow('./#go-' + go.join('-'));
      w.postMessage({ go });
      return w.focus();
    })(),
  );
});
