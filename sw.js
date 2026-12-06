// Grail Pending service worker: lets the installed game start offline.
// Game files: network first (so a new version shows up straight away), cache as the fallback.
// Google Fonts: cache first, they never change.
const CACHE = 'grail-pending-v0.11';
const SHELL = [
  './', 'index.html', 'style.css?v=0.11', 'manifest.webmanifest',
  'js/data.js?v=0.11', 'js/sim.js?v=0.11', 'js/sprites.js?v=0.11', 'js/backdrop.js?v=0.11', 'js/render.js?v=0.11', 'js/ui.js?v=0.11', 'js/main.js?v=0.11', 'js/mobile.js?v=0.11', 'js/sfx.js?v=0.11', 'js/music.js?v=0.11',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => { c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html')))
  );
});
