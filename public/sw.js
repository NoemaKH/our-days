// Shows cribbage turn notices. It keeps nothing offline and never touches the app's requests.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  // every push must show something, or the phone may stop delivering them
  e.waitUntil(Promise.all([
    self.registration.showNotification(String(d.title || 'Our days'), { body: String(d.body || 'Something is waiting at the cribbage table.'), tag: 'cribbage', renotify: true, icon: '/icon-192.png' }),
    self.navigator.setAppBadge ? self.navigator.setAppBadge(1).catch(() => {}) : null
  ]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (!open) return self.clients.openWindow('/#play');
    open.postMessage({ go: 'play' });
    return open.focus();
  })());
});
