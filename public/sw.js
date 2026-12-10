// Service worker Tersa : cache hors ligne + notifications.
const CACHE = 'tersa-v2';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Supabase, polices : réseau direct
  e.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('./')))
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((list) => {
    const url = (e.notification.data && e.notification.data.url) || './';
    if (list.length) { list[0].focus(); return list[0].navigate ? list[0].navigate(url).catch(() => {}) : null; }
    return self.clients.openWindow(url);
  }));
});

// Notifications envoyées par le serveur Tersa (même application fermée)
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Tersa', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Tersa', {
    body: d.body || '', tag: d.tag, renotify: true, requireInteraction: true,
    icon: './icon-192.png', badge: './icon-192.png', vibrate: [300, 150, 300, 150, 600],
    data: { url: d.url || './' }
  }));
});
