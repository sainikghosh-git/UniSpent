const name = 'unispent-shell-v2';
self.addEventListener('install', (e) =>
  e.waitUntil(caches.open(name).then((c) => c.addAll(['/offline.html', '/192.png']))),
);
self.addEventListener('activate', (e) => e.waitUntil(Promise.all([caches.delete('unispent-shell-v1'),self.clients.claim()])));
self.addEventListener('fetch', (e) => {
  if (
    e.request.mode === 'navigate' &&
    e.request.method === 'GET' &&
    new URL(e.request.url).origin === self.location.origin
  )
    e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')));
});
