self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      await Promise.all(
        keys
          .filter(function (k) { return /gymtrack/i.test(k) && !/tribe/i.test(k); })
          .map(function (k) { return caches.delete(k); })
      );
    } catch (_) {}
    try {
      await self.registration.unregister();
    } catch (_) {}
    try {
      var clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (var i = 0; i < clients.length; i++) {
        if (clients[i].url && clients[i].url.indexOf('https://tarang18.github.io/gymtrack') === 0) {
          clients[i].navigate('https://tarang18.github.io/tribe/');
        }
      }
    } catch (_) {}
  })());
});
