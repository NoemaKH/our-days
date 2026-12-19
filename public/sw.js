// Shows the notices this phone asked for: cribbage turns, and answers to the day's question. It keeps nothing offline and never touches the app's requests.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  const q = d.tag === 'question';
  // every push must show something, or the phone may stop delivering them
  e.waitUntil(Promise.all([
    self.registration.showNotification(String(d.title || 'Our days'), { body: String(d.body || 'Something is waiting for you.'), tag: q ? 'question' : 'cribbage', data: { go: q ? 'day' : 'play' }, renotify: true, icon: '/icon-192.png' }),
    self.navigator.setAppBadge ? self.navigator.setAppBadge(1).catch(() => {}) : null
  ]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const go = e.notification.data && e.notification.data.go === 'day' ? 'day' : 'play';
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (!open) return self.clients.openWindow(go === 'day' ? '/' : '/#play');
    open.postMessage({ go });
    return open.focus();
  })());
});
