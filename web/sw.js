// Hors ligne : réseau d'abord, cache en secours.
var CACHE = 'phenix-4.0';
var F = ['./', 'index.html', 'styles.css', 'config.js', 'cle.js', 'data.js', 'historique.js', 'core.js', 'observations.js', 'collecte.js', 'licence.js', 'vue.js', 'partage.js', 'app.js', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(F); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== CACHE; }).map(function (x) { return caches.delete(x); })); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('data.json')) return;
  e.respondWith(fetch(e.request).then(function (r) { if (r.ok) { var c = r.clone(); caches.open(CACHE).then(function (k) { k.put(e.request, c); }); } return r; })
    .catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
