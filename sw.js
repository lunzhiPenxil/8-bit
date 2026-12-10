/* 8-Bit Chiptune — Service Worker
 * 预缓存全部静态资源，cache-first；部署新版本时修改 CACHE_VERSION。
 */
var CACHE_VERSION = 'chip8-v2.1.1';

var ASSETS = [
  './',
  './index.html',
  './series.html',
  './custom.html',
  './about.html',
  './journey.html',
  './publish.html',
  './css/base.css',
  './css/playlist.css',
  './css/composer.css',
  './css/about.css',
  './css/journey.css',
  './css/publish.css',
  './js/config.js',
  './js/storage.js',
  './js/i18n.js',
  './js/series.js',
  './js/tracks.js',
  './js/tracks/tracks-classic.js',
  './js/tracks/tracks-deep-space.js',
  './js/tracks/tracks-arcade.js',
  './js/tracks/tracks-neon-city.js',
  './js/covers.js',
  './js/engine.js',
  './js/pixel-viz.js',
  './js/ui.js',
  './js/pwa.js',
  './js/home.js',
  './js/playlist.js',
  './js/grid.js',
  './js/generate.js',
  './js/codec.js',
  './js/wav.js',
  './js/share.js',
  './js/composer.js',
  './js/journey.js',
  './js/publish.js',
  './vendor/qrcodegen.js',
  './assets/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './manifest.webmanifest'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_VERSION).then(function (cache) {
      return cache.addAll(ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k !== CACHE_VERSION;
      }).map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  e.respondWith(
    caches.match(e.request).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE_VERSION).then(function (cache) {
          cache.put(e.request, copy);
        });
        return res;
      }).catch(function () {
        return caches.match('./index.html');
      });
    })
  );
});
