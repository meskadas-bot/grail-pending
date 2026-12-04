// Grail Pending on phones: fullscreen + landscape on first touch, the "turn sideways" notice,
// and the offline service worker so it can be installed to the home screen.
(function () {
  const root = document.documentElement;
  const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
  root.classList.toggle('standalone', !!standalone);

  // Android Chrome and friends: go fullscreen and lock landscape on the first touch.
  // (iPhone Safari can't do either for a page; installing to the home screen gives fullscreen there.)
  let tried = false;
  document.addEventListener('pointerdown', (e) => {
    if (tried || e.pointerType !== 'touch' || standalone) return;
    tried = true;
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!req) return;
    try {
      const p = req.call(root, { navigationUI: 'hide' });
      if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
    } catch (err) { /* not allowed here; play windowed */ }
  }, true);

  // "Play anyway" in portrait
  const rot = document.getElementById('rotate');
  if (rot) rot.querySelector('button').addEventListener('click', () => { root.classList.add('portrait-ok'); window.dispatchEvent(new Event('resize')); });

  // Offline + installable. Only over http(s); file:// and the single-file preview skip this.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && document.querySelector('link[rel="manifest"]')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
