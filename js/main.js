// Grail Pending: boot and animation loop. The rules are turn-based; only the scene animates.
(function () {
  const GP = window.GP;
  const app = {
    game: null,
    newGame(seed) {
      this.game = new GP.Saga(seed);
      this.renderer.setGame(this.game);
      this.ui.armed = null;
      this.ui.lastLog = -1;
      this.ui.modalKey = null;
      this.ui.refresh();
    },
  };
  window.app = app;
  app.ui = new GP.UI(app);
  app.renderer = new GP.Renderer(document.getElementById('scene'));
  const seed = new URLSearchParams(location.search).get('seed');
  app.newGame(seed ? +seed : undefined);
  app.ui.showIntro();

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    app.renderer.frame(dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
