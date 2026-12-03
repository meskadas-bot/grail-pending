// Grail Pending: boot and main loop.
(function () {
  const GP = window.GP;
  const app = {
    game: null,
    speed: 1,
    paused: true,
    setSpeed(v) { this.speed = v; this.paused = false; },
    togglePause() { this.paused = !this.paused; },
    newGame(seed) {
      this.game = new GP.Game(seed);
      this.renderer.setGame(this.game);
      this.ui.selected = null;
      this.ui.lastLogLen = -1;
      this.ui.render(true);
      this.paused = false;
    },
  };
  window.app = app;

  const canvas = document.getElementById('map');
  app.ui = new GP.UI(app);
  app.renderer = new GP.Renderer(canvas, app.ui);
  const seed = new URLSearchParams(location.search).get('seed');
  app.newGame(seed ? +seed : undefined);
  app.paused = true;
  app.ui.showIntro();

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !app.ui.modalOpen && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); app.togglePause(); app.ui.render(true); }
  });

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const g = app.game;
    if (!app.paused && !app.ui.modalOpen) {
      // fixed small steps keep the sim stable at 4x
      let t = dt * app.speed;
      while (t > 0) { const s = Math.min(0.05, t); g.tick(s); t -= s; }
    }
    app.renderer.frame(dt);
    app.ui.render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
