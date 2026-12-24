/* gyou.in service worker: makes the site installable, keeps a copy of pages for
   when the network drops, and shows push notifications sent by the server.
   Live bet data never comes from this cache: pages read it from Firebase. */
const CACHE = 'gayi-v66';
const SHELL = ['index.html', 'drinks.html', 'offline.html', 'site.css', 'scale.js', 'site.js', 'events.js', 'intro.js', 'people.js', 'golf-history.js', 'bbqc-core.js', 'manifest.webmanifest', 'icons/icon-192.png?v=2', 'icons/badge-72.png', 'icons/giesener.svg', 'fonts/fraunces-latin-600-italic.woff2', 'fonts/barlow-condensed-latin-800-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Speed and freshness, both:
//  • Pages, CSS, JS, icons: shown from the saved copy at once, then quietly
//    re-checked with the server (the bet data itself always comes live from
//    Firebase, never from here). First visit or nothing saved: the network.
//  • Either way, if the re-check finds a newer file, open tabs are told, and
//    site.js reloads at the next good moment. Nobody stays on an old version.
const STATIC = /\.(css|js|png|jpg|svg|woff2|webmanifest)$/;
const sig = r => r && [r.headers.get('etag'), r.headers.get('last-modified'), r.headers.get('content-length')].join('|');
async function refresh(req, key, old) {
  const res = await fetch(req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' }));
  if (res.ok) {
    const c = await caches.open(CACHE);
    await c.put(key, res.clone());
    if (old && sig(old) !== sig(res)) {
      const wins = await self.clients.matchAll({ type: 'window' });
      wins.forEach(w => w.postMessage({ type: 'gayi-updated', url: req.url }));
    }
  }
  return res;
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;          // ESPN, Firebase, fonts: straight to the network
  const nav = req.mode === 'navigate';
  if (!nav && !STATIC.test(url.pathname)) return;      // anything else: plain network
  e.respondWith((async () => {
    const key = nav ? new Request(url.origin + url.pathname) : req;
    const old = await caches.match(key, { ignoreSearch: nav });
    const net = refresh(req, key, old);
    e.waitUntil(net.catch(() => {}));
    if (old) return old;
    return nav ? net.catch(async () => (await caches.match('offline.html')) || Response.error()) : net;
  })());
});

// ── Push ──
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Giesener, Are You In?', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Giesener, Are You In?', {
    body: d.body || '',
    icon: 'icons/icon-192.png?v=2',
    badge: 'icons/badge-72.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || 'index.html' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL(e.notification.data && e.notification.data.url || 'index.html', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = wins.find(w => w.url.split('#')[0] === target);
    if (same) return same.focus();
    if (wins[0] && 'navigate' in wins[0]) { await wins[0].navigate(target); return wins[0].focus(); }
    return self.clients.openWindow(target);
  })());
});
