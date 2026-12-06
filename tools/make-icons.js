// Draw the app icons (the pixel Grail on a parchment seal) with the game's own renderer.
// Usage: node tools/make-icons.js   (needs Playwright + Chromium)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForFunction(() => window.GP && GP.drawGrail);
  const sizes = { 'icon-192.png': [192, false], 'icon-512.png': [512, false], 'icon-maskable-512.png': [512, true], 'apple-touch-icon.png': [180, true] };
  for (const [name, [size, full]] of Object.entries(sizes)) {
    const data = await page.evaluate(([size, full]) => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      const s = size / 64;
      // background: full bleed for maskable / iOS, a round seal otherwise
      const bg = x.createRadialGradient(size * .45, size * .38, size * .05, size / 2, size / 2, size * .7);
      bg.addColorStop(0, '#5a3a1e'); bg.addColorStop(1, '#1e1209');
      x.fillStyle = bg;
      if (full) x.fillRect(0, 0, size, size);
      else { x.beginPath(); x.arc(size / 2, size / 2, size / 2 - s, 0, Math.PI * 2); x.fill(); x.lineWidth = 2.5 * s; x.strokeStyle = '#d4a548'; x.stroke(); }
      // halo
      const h = x.createRadialGradient(size / 2, size * .46, 0, size / 2, size * .46, size * .32);
      h.addColorStop(0, 'rgba(255,230,150,.75)'); h.addColorStop(1, 'rgba(255,230,150,0)');
      x.fillStyle = h; x.fillRect(0, 0, size, size);
      const u = size * (full ? .034 : .03); // the Grail is about 16u tall; centre it
      GP.drawGrail(x, size / 2, size / 2 + 8.4 * u, u, []);
      return c.toDataURL('image/png');
    }, [size, full]);
    fs.writeFileSync(path.join(root, 'icons', name), Buffer.from(data.split(',')[1], 'base64'));
    console.log('icons/' + name);
  }
  await browser.close();
})();
