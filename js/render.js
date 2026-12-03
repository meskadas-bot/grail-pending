// Grail Pending: canvas map, animation, drag and drop.
(function (root) {
  const GP = (root.GP = root.GP || {});
  const W = 960, H = 640, SKY = 96;
  const { GRID, BUILDINGS, TYPES } = GP;

  const COL = {
    ink: '#3a2a1e', quiet: '#7a6650', parchment: '#f6ecd2', seal: '#b3262e', gold: '#e0b02a', blue: '#2f4f8f',
    grass: '#86a95a', grass2: '#789c4e', grass3: '#9dbd6a', dirt: '#a5825a', done: '#4f8a3a', warn: '#c9801e', bad: '#b3262e',
  };
  const FAMILY = { goldsmith: '#e0b02a', smelter: '#e0b02a', engraver: '#e0b02a', handlery: '#e0b02a', setter: '#c0392b', questboard: '#c0392b', forge: '#c0392b', chancery: '#3b62b5', dragonoffice: '#3b62b5', weaver: '#3b62b5', altar: '#f3e9c8' };

  const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

  class Renderer {
    constructor(canvas, ui) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.ui = ui;
      this.drag = null;       // dragging a person
      this.buildDrag = null;  // dragging a building card { key, cell }
      this.flyers = [];
      this.floaters = [];
      this.t = 0;
      this.mouse = null;
      this.bindInput();
      // Static meadow decoration, seeded.
      let s = 7;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      this.tufts = Array.from({ length: 260 }, () => ({ x: r() * W, y: SKY + 6 + r() * (H - SKY - 6), k: Math.floor(r() * 4) }));
      this.clouds = Array.from({ length: 6 }, () => ({ x: r() * W, y: 10 + r() * 50, w: 40 + r() * 60, v: 4 + r() * 6 }));
    }

    setGame(g) { this.g = g; this.flyers = []; this.floaters = []; this.drag = null; }

    // ---------- input ----------
    toLocal(e) {
      const r = this.cv.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, over: e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom };
    }

    cellAt(p) {
      const col = Math.floor((p.x - GRID.x0) / GRID.cell), row = Math.floor((p.y - GRID.y0) / GRID.cell);
      if (col < 0 || row < 0 || col >= GRID.cols || row >= GRID.rows) return null;
      return { col, row };
    }

    personAt(p) {
      const list = this.g.people.slice().sort((a, b) => b.y - a.y);
      for (const q of list) {
        const s = this.g.isChild(q) ? 0.7 : 1;
        if (p.x >= q.x - 12 * s && p.x <= q.x + 12 * s && p.y >= q.y - 32 * s && p.y <= q.y + 2) return q;
      }
      return null;
    }

    buildingAt(p) {
      for (const b of this.g.buildings) if (Math.abs(p.x - b.x) <= 30 && Math.abs(p.y - b.y) <= 30) return b;
      return null;
    }

    startBuildDrag(key) { this.buildDrag = { key, cell: null }; }

    bindInput() {
      const cv = this.cv;
      cv.addEventListener('pointerdown', (e) => {
        if (!this.g || this.g.state !== 'playing') return;
        const p = this.toLocal(e);
        if (this.ui.armedBuild) { // click-to-place mode; clicking something that is already there cancels it
          const c = this.cellAt(p);
          if (c && this.g.cellFree(c.col, c.row) && !this.personAt(p)) { this.tryPlace(this.ui.armedBuild, c); return; }
          this.ui.arm(null);
        }
        const q = this.personAt(p);
        if (q) {
          this.drag = { id: q.id, start: p, moved: false };
          cv.setPointerCapture(e.pointerId);
          e.preventDefault();
          return;
        }
        const b = this.buildingAt(p);
        if (b) this.ui.select({ kind: 'building', id: b.id });
        else this.ui.select(null);
      });
      document.addEventListener('pointermove', (e) => {
        if (!this.g) return;
        const p = this.toLocal(e);
        this.mouse = p;
        if (this.buildDrag) { this.buildDrag.cell = p.over ? this.cellAt(p) : null; this.buildDrag.pos = p; return; }
        if (this.drag) {
          if (Math.hypot(p.x - this.drag.start.x, p.y - this.drag.start.y) > 5) this.drag.moved = true;
          this.drag.pos = p;
          return;
        }
        if (p.over) cv.style.cursor = this.ui.armedBuild ? 'copy' : this.personAt(p) ? 'grab' : this.buildingAt(p) ? 'pointer' : 'default';
      });
      document.addEventListener('pointerup', (e) => {
        if (!this.g) return;
        const p = this.toLocal(e);
        if (this.buildDrag) {
          const bd = this.buildDrag;
          this.buildDrag = null;
          if (p.over) { const c = this.cellAt(p); if (c) this.tryPlace(bd.key, c); }
          else if (!bd.moved) this.ui.arm(bd.key); // a click on the card arms click-to-place
          return;
        }
        if (!this.drag) return;
        const d = this.drag;
        this.drag = null;
        if (!d.moved) { this.ui.select({ kind: 'person', id: d.id }); return; }
        const b = p.over ? this.buildingAt(p) : null;
        this.g.nudge(d.id, b ? b.id : null);
        this.ui.select({ kind: 'person', id: d.id }, true);
      });
      document.addEventListener('pointermove', (e) => { if (this.buildDrag && e.buttons) this.buildDrag.moved = true; });
    }

    tryPlace(key, c) {
      const why = this.g.canPlace(key, c.col, c.row);
      if (why) { const cc = GP.cellCenter(c.col, c.row); this.floaters.push({ x: cc.x, y: cc.y - 30, text: why, color: COL.bad, t: 0 }); GP.sfx && GP.sfx('reject'); return; }
      const b = this.g.place(key, c.col, c.row);
      if (b) { this.ui.arm(null); this.ui.select({ kind: 'building', id: b.id }, true); GP.sfx && GP.sfx('stamp'); }
    }

    // ---------- events ----------
    consumeEvents() {
      const g = this.g;
      while (g.events.length) {
        const e = g.events.shift();
        const b = e.b && g.building(e.b);
        if (e.type === 'made' && b) {
          const to = e.to && g.building(e.to);
          if (to) this.flyers.push({ x0: b.x, y0: b.y - 20, x1: to.x, y1: to.y - 10, t: 0 });
          this.floaters.push({ x: b.x, y: b.y - 40, text: 'MADE!', color: COL.done, t: 0 });
          GP.sfx && GP.sfx('stamp');
        } else if (e.type === 'reject' && b) { this.floaters.push({ x: b.x, y: b.y - 40, text: 'REJECTED', color: COL.bad, t: 0 }); GP.sfx && GP.sfx('reject'); }
        else if (e.type === 'spawn') { if (b) this.floaters.push({ x: b.x, y: b.y - 40, text: '+PAPERWORK', color: COL.warn, t: 0 }); GP.sfx && GP.sfx('spawn'); }
        else if (e.type === 'abolish' && b) { this.floaters.push({ x: b.x, y: b.y - 40, text: 'ABOLISHED', color: COL.blue, t: 0 }); GP.sfx && GP.sfx('abolish'); }
        else if (e.type === 'built' && b) { this.floaters.push({ x: b.x, y: b.y - 40, text: 'BUILT!', color: COL.done, t: 0 }); GP.sfx && GP.sfx('promote'); }
        else if (GP.sfx && ['promote', 'fall', 'decree', 'win', 'lose', 'birth', 'death', 'arrive'].includes(e.type)) GP.sfx(e.type);
      }
    }

    // ---------- drawing ----------
    frame(dt) {
      const ctx = this.ctx;
      this.t += dt;
      this.consumeEvents();
      ctx.imageSmoothingEnabled = false;
      this.drawSky(dt);
      this.drawGround();
      if (this.buildDrag || this.ui.armedBuild) this.drawGridHint();
      const items = [];
      for (const b of this.g.buildings) items.push({ y: b.y + 26, draw: () => this.drawBuilding(b) });
      items.push({ y: this.g.campfire.y + 10, draw: () => this.drawCampfire() });
      for (const p of this.g.people) items.push({ y: p.y, draw: () => this.drawPerson(p) });
      items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());
      this.drawFlyers(dt);
      this.drawBuildGhost();
      this.drawDragPerson();
      for (const p of this.g.people) if (p.bark) this.drawBubble(p.bark.text, p.x, p.y - (this.g.isChild(p) ? 26 : 36));
      this.drawFloaters(dt);
    }

    label(text, x, y, color, align, size, maxW) {
      const ctx = this.ctx;
      ctx.font = `${size || 16}px VT323, monospace`;
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      if (maxW) ctx.fillText(text, x, y, maxW); else ctx.fillText(text, x, y);
    }

    outlined(text, x, y, color, size) {
      const ctx = this.ctx;
      ctx.font = `${size || 16}px VT323, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(30,20,10,0.8)'; ctx.strokeText(text, x, y);
      ctx.fillStyle = color; ctx.fillText(text, x, y);
    }

    grailProgress() {
      const g = this.g;
      const total = Object.keys(GP.ITEMS).reduce((a, k) => (k === 'handles' && !g.extraNeeds.handles ? a : a + g.required(k)), 0);
      const made = Object.entries(g.made).reduce((a, [k, n]) => a + Math.min(n, g.required(k)), 0);
      return total ? made / total : 0;
    }

    drawSky(dt) {
      const ctx = this.ctx, g = this.g;
      const grd = ctx.createLinearGradient(0, 0, 0, SKY);
      grd.addColorStop(0, '#5b78b8'); grd.addColorStop(1, '#bcd3e6');
      ctx.fillStyle = grd; ctx.fillRect(0, 0, W, SKY);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const c of this.clouds) {
        c.x += c.v * dt; if (c.x > W + 60) c.x = -c.w - 20;
        ctx.fillRect(c.x, c.y, c.w, 8); ctx.fillRect(c.x + 8, c.y - 6, c.w - 20, 6); ctx.fillRect(c.x + 4, c.y + 8, c.w - 10, 4);
      }
      // The Grail: a vision that grows more solid as it gets built.
      const prog = this.grailProgress();
      const done = g.state === 'won';
      const alpha = done ? 1 : 0.22 + (g.chartered ? 0.25 : 0) + prog * 0.5;
      const cx = 480, cy = 44 + Math.sin(this.t * 1.3) * 3, s = 4;
      ctx.save();
      ctx.globalAlpha = alpha * (0.85 + Math.sin(this.t * 2.1) * 0.15);
      ctx.fillStyle = 'rgba(255,236,150,0.35)';
      ctx.beginPath(); ctx.arc(cx, cy, 42 + Math.sin(this.t * 2) * 3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = alpha;
      const cup = [
        '..GGGGGGGGGGGG..', '.GYYYYYYYYYYYYG.', '.GYYYYYYYYYYYYG.', '..GYYYYYYYYYYG..', '..GYYYRYYBYYYG..', '...GYYYYYYYYG...',
        '....GGYYYYGG....', '......GYYG......', '......GYYG......', '......GRYG......', '......GYYG......', '....GGYYYYGG....', '...GYYYYYYYYG...', '...GGGGGGGGGG...'];
      const pal = { G: '#b8860b', Y: '#f5cf3a', R: '#c0392b', B: '#3b62b5' };
      cup.forEach((row, y) => row.split('').forEach((ch, x) => { if (ch !== '.') { ctx.fillStyle = pal[ch]; ctx.fillRect(cx - 32 + x * s, cy - 28 + y * s, s, s); } }));
      // sparkles
      for (let i = 0; i < 6; i++) {
        const a = this.t * 0.8 + i * 1.05, r = 50 + Math.sin(this.t * 1.7 + i) * 6;
        ctx.fillStyle = '#fff6c8';
        ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.5, 2, 2);
      }
      ctx.restore();
      const caption = done ? 'The Holy Grail. Real at last.' : g.chartered ? `The Grail: commissioned by the King (${Math.round(prog * 100)}% built)` : 'The Grail: a vision only Mad Wat can see';
      this.outlined(caption, cx + 200, 20, '#fff6d8', 18);
    }

    drawGround() {
      const ctx = this.ctx;
      ctx.fillStyle = COL.grass; ctx.fillRect(0, SKY, W, H - SKY);
      ctx.fillStyle = '#6f8f47'; ctx.fillRect(0, SKY, W, 3);
      const cols = [COL.grass2, COL.grass3, '#e9e2a0', '#d98fa6'];
      for (const t of this.tufts) {
        ctx.fillStyle = cols[t.k];
        if (t.k < 2) { ctx.fillRect(t.x, t.y, 2, 4); ctx.fillRect(t.x + 3, t.y + 1, 2, 3); }
        else ctx.fillRect(t.x, t.y, 3, 3);
      }
      // a worn path to the campfire
      const cf = this.g.campfire;
      ctx.fillStyle = 'rgba(165,130,90,0.35)';
      ctx.beginPath(); ctx.ellipse(cf.x, cf.y + 14, 58, 24, 0, 0, Math.PI * 2); ctx.fill();
    }

    drawGridHint() {
      const ctx = this.ctx, g = this.g;
      for (let r = 0; r < GRID.rows; r++) for (let c = 0; c < GRID.cols; c++) {
        const x = GRID.x0 + c * GRID.cell, y = GRID.y0 + r * GRID.cell;
        ctx.strokeStyle = g.cellFree(c, r) ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.0)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 3.5, y + 3.5, GRID.cell - 7, GRID.cell - 7);
      }
    }

    drawBuildGhost() {
      const key = this.buildDrag ? this.buildDrag.key : this.ui.armedBuild;
      if (!key || !this.mouse || !this.mouse.over) return;
      const c = this.cellAt(this.mouse);
      const ctx = this.ctx;
      if (!c) return;
      const cc = GP.cellCenter(c.col, c.row);
      const ok = !this.g.canPlace(key, c.col, c.row);
      ctx.save();
      ctx.globalAlpha = 0.6;
      this.drawArt(key, cc.x, cc.y, true);
      ctx.restore();
      ctx.strokeStyle = ok ? '#c8f7a0' : COL.bad; ctx.lineWidth = 3;
      ctx.strokeRect(cc.x - 30, cc.y - 30, 60, 60);
      this.outlined(ok ? BUILDINGS[key].name : this.g.canPlace(key, c.col, c.row), cc.x, cc.y - 38, ok ? '#fff6d8' : '#ffb3b3', 15);
    }

    drawCampfire() {
      const ctx = this.ctx, cf = this.g.campfire, t = this.t;
      // food sacks pile up with the food store
      const sacks = Math.min(8, Math.floor(this.g.res.food / 8));
      for (let i = 0; i < sacks; i++) {
        const x = cf.x + 22 + (i % 4) * 7, y = cf.y + 6 - Math.floor(i / 4) * 6;
        ctx.fillStyle = '#c9a66b'; ctx.fillRect(x, y, 7, 7); ctx.fillStyle = '#9b7a45'; ctx.fillRect(x + 2, y, 3, 2);
      }
      ctx.fillStyle = '#6b4a2e'; ctx.fillRect(cf.x - 12, cf.y + 6, 24, 5); ctx.fillRect(cf.x - 8, cf.y + 2, 16, 4);
      const f = Math.sin(t * 12) > 0 ? 1 : 0;
      ctx.fillStyle = '#e8641f'; ctx.fillRect(cf.x - 7, cf.y - 6 + f, 14, 9);
      ctx.fillStyle = '#f5b83a'; ctx.fillRect(cf.x - 4, cf.y - 11 - f, 8, 9);
      ctx.fillStyle = '#fff1a8'; ctx.fillRect(cf.x - 2, cf.y - 5, 4, 5);
      ctx.fillStyle = 'rgba(200,200,200,0.4)'; ctx.fillRect(cf.x - 2 + Math.sin(t * 2) * 3, cf.y - 22 - (t * 10) % 10, 4, 4);
    }

    // Pixel-art buildings, all drawn from rectangles.
    drawArt(key, x, y, ghost) {
      const ctx = this.ctx, t = this.t;
      const R = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a), Math.round(y + b), w, h); };
      const roof = (c, c2, top, half, h) => { for (let i = 0; i < h; i++) { const w = Math.round((half * 2 * (i + 1)) / h); R(i % 2 ? c2 : c, -w / 2, top + i, w, 1); } };
      const house = (wall, roofC, roofC2, w = 40, h = 20, top = -12) => {
        R('rgba(0,0,0,0.2)', -w / 2 + 3, top + 14 + h, w, 4);
        R(wall, -w / 2, top + 14, w, h);
        roof(roofC, roofC2, top - 6, w / 2 + 4, 20);
        R('#4a321f', -5, top + 14 + h - 12, 10, 12);
      };
      switch (key) {
        case 'woodcutter':
          house('#8a5a33', '#6b3f1f', '#5a341a', 34, 18);
          for (let i = 0; i < 3; i++) R('#a8743f', 18, 6 + i * 5, 10, 4), R('#d9b07a', 26, 6 + i * 5, 2, 4);
          R('#6b4a2e', -28, 12, 8, 6); R('#9aa0a8', -26, 6, 2, 6);
          break;
        case 'field':
          R('#7a5a36', -28, -22, 56, 48);
          for (let i = 0; i < 6; i++) {
            R('#6a4b2c', -28, -20 + i * 8, 56, 2);
            for (let j = 0; j < 7; j++) { const sway = Math.sin(t * 2 + i + j) > 0.6 ? 1 : 0; R(i % 2 ? '#d9c24a' : '#8fbf4a', -25 + j * 8 + sway, -18 + i * 8, 3, 5); }
          }
          break;
        case 'hut':
          house('#c9ab7a', '#d8b552', '#bf9a3c', 36, 18);
          R('#6b4a2e', 10, -4, 6, 6);
          break;
        case 'quarry':
          R('#8d8478', -26, -6, 52, 30); R('#a59c90', -20, -14, 28, 12); R('#b8b0a4', -8, -20, 18, 10);
          R('#6e665c', -26, 20, 52, 4);
          R('#c9c2b6', 10, 6, 10, 8); R('#c9c2b6', -18, 8, 8, 6);
          break;
        case 'mine':
          for (let i = 0; i < 14; i++) R('#7c6a4f', -28 + i * 2, -10 + Math.abs(7 - i) * 2 - 4, 56 - i * 4, 2);
          R('#6e5b40', -28, -6, 56, 30);
          R('#2a2018', -9, 0, 18, 24); R('#8a5a33', -11, -2, 22, 3); R('#8a5a33', -11, -2, 3, 26); R('#8a5a33', 8, -2, 3, 26);
          R('#5a4a3a', 14, 16, 12, 6); R('#e0b02a', 16, 12, 8, 4);
          break;
        case 'workshop':
          house('#b0835a', '#8b3a2a', '#7a2f22', 42, 20);
          R('#5a5a62', 16, 14, 12, 4); R('#5a5a62', 20, 18, 4, 6);
          if (!ghost) R('rgba(200,200,200,0.5)', -14 + Math.sin(t * 2) * 2, -26 - (t * 8) % 8, 4, 4);
          break;
        case 'yard':
          for (let i = 0; i < 7; i++) { R('#8a5a33', -28 + i * 9, -14, 3, 38); }
          R('#a8743f', -28, -8, 58, 2); R('#a8743f', -28, 12, 58, 2);
          R('#d8b552', -6, -10, 10, 20); R('#c0302b', -4, -6, 6, 4); R('#8a5a33', -2, 10, 2, 10);
          R('#f6ecd2', 14, -6, 10, 10); R('#c0302b', 16, -4, 6, 6); R('#f6ecd2', 18, -2, 2, 2);
          break;
        case 'townhall':
          R('rgba(0,0,0,0.2)', -26, 26, 54, 4);
          R('#b9ad97', -26, -6, 52, 32); R('#a3967e', -26, -6, 52, 3);
          roof('#3b62b5', '#2f4f8f', -24, 30, 18);
          R('#f6ecd2', -4, -18, 8, 8); R(COL.ink, 0, -16, 1, 4); R(COL.ink, 0, -14, 3, 1);
          R('#4a321f', -6, 12, 12, 14);
          R('#6b4a2e', 22, -34, 2, 16); R(Math.sin(t * 4) > 0 ? '#c0302b' : '#a8262b', 24, -34, 10, 6);
          for (const wx of [-20, 12]) R('#5a7fae', wx, 2, 6, 6);
          break;
        case 'altar':
          R('rgba(255,236,150,0.35)', -28, -28, 56, 56);
          R('#e8e0cc', -22, 4, 44, 20); R('#cfc5ad', -22, 20, 44, 4); R('#e8e0cc', -16, -2, 32, 6);
          R('#b3262e', -16, 4, 32, 4);
          for (const cx of [-18, 16]) { R('#f6ecd2', cx, -14, 3, 10); R(Math.sin(t * 9 + cx) > 0 ? '#f5b83a' : '#e8641f', cx, -18, 3, 4); }
          break;
        default: {
          // Grail workshops: stone house with a banner in their family colour.
          const fam = FAMILY[key] || '#999';
          house('#b9ad97', '#7a6e62', '#6e6258', 42, 20);
          R('#6b4a2e', 22, -30, 2, 30); R(fam, 24, -30, 8, 14); R('#000', 24, -16, 8, 1);
          const icon = { goldsmith: 'cup', smelter: 'bar', engraver: 'ring', handlery: 'ring', setter: 'cup', questboard: 'gem', forge: 'bar', chancery: 'scroll', dragonoffice: 'scroll', weaver: 'cloth' }[key];
          R('#f6ecd2', -9, -2, 18, 12);
          if (icon === 'cup') { R(fam, -5, 0, 10, 3); R(fam, -1, 3, 2, 4); R(fam, -4, 7, 8, 2); }
          if (icon === 'bar') R(fam === '#e0b02a' ? fam : '#8d949c', -6, 3, 12, 4);
          if (icon === 'ring') { R(fam, -4, 1, 8, 2); R(fam, -4, 7, 8, 2); R(fam, -5, 2, 2, 6); R(fam, 3, 2, 2, 6); }
          if (icon === 'gem') { R('#c0392b', -3, 1, 6, 2); R('#c0392b', -4, 3, 8, 3); R('#c0392b', -2, 6, 4, 2); }
          if (icon === 'scroll') { R('#d6c39a', -6, 1, 12, 8); R('#b3262e', 0, 6, 3, 3); }
          if (icon === 'cloth') { R('#6c3b8f', -6, 2, 12, 7); R('#f2c230', -6, 2, 12, 1); }
        }
      }
    }

    drawBuilding(b) {
      const ctx = this.ctx, g = this.g;
      const sel = this.ui.selected && this.ui.selected.kind === 'building' && this.ui.selected.id === b.id;
      const hover = this.drag && this.drag.moved && this.drag.pos && Math.abs(this.drag.pos.x - b.x) <= 30 && Math.abs(this.drag.pos.y - b.y) <= 30;
      if (sel || hover) {
        let ok = true;
        if (hover) { const p = g.person(this.drag.id); ok = p && g.canWork(p, b); }
        ctx.fillStyle = hover ? (ok ? 'rgba(200,255,160,0.35)' : 'rgba(255,120,120,0.35)') : 'rgba(255,246,216,0.3)';
        ctx.fillRect(b.x - 31, b.y - 31, 62, 62);
      }
      if (!b.built) {
        ctx.save(); ctx.globalAlpha = 0.35; this.drawArt(b.key, b.x, b.y, true); ctx.restore();
        // scaffolding
        ctx.fillStyle = '#a8743f';
        for (const sx of [-24, -8, 8, 22]) ctx.fillRect(b.x + sx, b.y - 22, 2, 46);
        ctx.fillRect(b.x - 26, b.y - 6, 52, 2); ctx.fillRect(b.x - 26, b.y + 10, 52, 2);
        const f = b.buildProgress / b.def.work;
        ctx.fillStyle = '#3d2817'; ctx.fillRect(b.x - 24, b.y + 26, 48, 5);
        ctx.fillStyle = COL.gold; ctx.fillRect(b.x - 24, b.y + 26, 48 * f, 5);
        this.outlined(g.assignedTo(b).length ? 'building…' : 'waiting for builders', b.x, b.y - 30, '#fff6d8', 14);
        return;
      }
      this.drawArt(b.key, b.x, b.y);
      // paperwork stacks on the building, one scroll per process
      b.processes.forEach((p, i) => {
        const px = b.x - 28 + i * 7, py = b.y - 30;
        ctx.fillStyle = COL.parchment; ctx.fillRect(px, py, 6, 8);
        ctx.fillStyle = p.audited ? (p.loadBearing ? COL.seal : '#8d8d8d') : '#d6c39a'; ctx.fillRect(px + 1, py + 3, 4, 2);
      });
      if (b.rejecting) this.outlined('REJECTED', b.x, b.y - 2, '#ff8080', 16);
      if (b.def.kind === 'grail') {
        const d = b.def;
        if (b.reserved) {
          ctx.fillStyle = '#3d2817'; ctx.fillRect(b.x - 24, b.y + 26, 48, 5);
          ctx.fillStyle = COL.gold; ctx.fillRect(b.x - 24, b.y + 26, 48 * Math.min(1, b.progress / d.unitWork), 5);
        } else if (g.need(b) <= 0) this.outlined('✔ done', b.x, b.y + 30, '#c8f7a0', 14);
      }
      if (sel || (this.mouse && this.mouse.over && Math.abs(this.mouse.x - b.x) < 30 && Math.abs(this.mouse.y - b.y) < 30)) this.outlined(b.def.name, b.x, b.y - 40, '#fff6d8', 16);
    }

    drawPerson(p) {
      const ctx = this.ctx, g = this.g;
      if (this.drag && this.drag.moved && this.drag.id === p.id) return;
      const child = g.isChild(p);
      const sprite = GP.sprite(child ? 'child' : p.mad ? 'mad' : p.type, 2);
      const s = child ? 0.7 : 1;
      const w = 24 * s, h = 32 * s;
      const walking = p.state === 'walk';
      const working = p.state === 'work';
      const bob = walking ? (Math.sin(this.t * 14 + p.id) > 0 ? -1 : 0) : working ? (Math.sin(this.t * 9 + p.id) > 0.3 ? -2 : 0) : 0;
      const wob = p.type === 'drunkard' ? Math.sin(this.t * 3 + p.id) * 2 : 0;
      const x = Math.round(p.x - w / 2 + wob), y = Math.round(p.y - h + bob);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(Math.round(p.x - 7 * s), Math.round(p.y - 2), Math.round(14 * s), 3);
      if (p.state === 'sleep') {
        ctx.save(); ctx.translate(p.x, p.y - 6); ctx.rotate(-Math.PI / 2); ctx.drawImage(sprite, -h / 2, -w / 2, h, w); ctx.restore();
        this.outlined('z'.repeat(1 + (Math.floor(this.t * 2) % 3)), p.x + 10, p.y - 22, '#ffffff', 14);
      } else ctx.drawImage(sprite, x, y, w, h);
      if (p.age > GP.CONFIG.elderFrom && !child) { ctx.fillStyle = '#e8e8e8'; ctx.fillRect(x + 6, y + 4, 12, 2); }
      const sel = this.ui.selected && this.ui.selected.kind === 'person' && this.ui.selected.id === p.id;
      if (sel) { ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 2; ctx.strokeRect(x - 2, y - 2, w + 4, h + 6); }
      if (p.state === 'gamble') { ctx.fillStyle = '#fff'; ctx.fillRect(x + w, y + h - 8, 5, 5); ctx.fillStyle = '#000'; ctx.fillRect(x + w + 2, y + h - 6, 1, 1); }
      if (p.state === 'preach') this.outlined('!', x + w / 2, y - 6, '#ffe36e', 18);
      if (p.strike > 0) this.outlined('ON STRIKE', p.x, y - 6, '#ff8080', 13);
      if (p.starve > 0) this.outlined('hungry', p.x, y - 6, '#ffb3b3', 13);
      if (p.nudge && !child) { ctx.fillStyle = COL.gold; ctx.fillRect(x + w - 3, y - 1, 4, 4); }
      const vb = Math.min(1, p.vice / 100);
      if (vb > 0.4 && p.type !== 'clerk') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x + 2, y + h + 1, w - 4, 3);
        ctx.fillStyle = vb > 0.75 ? COL.bad : COL.warn; ctx.fillRect(x + 2, y + h + 1, (w - 4) * vb, 3);
      }
    }

    drawDragPerson() {
      if (!this.drag || !this.drag.moved || !this.drag.pos) return;
      const p = this.g.person(this.drag.id);
      if (!p) return;
      const sp = GP.sprite(this.g.isChild(p) ? 'child' : p.mad ? 'mad' : p.type, 2);
      this.ctx.drawImage(sp, this.drag.pos.x - 12, this.drag.pos.y - 28, 24, 32);
      const b = this.buildingAt(this.drag.pos);
      this.outlined(b ? `Nudge to ${b.def.name}` : 'Let them decide', this.drag.pos.x, this.drag.pos.y - 36, '#fff6d8', 15);
    }

    drawBubble(text, x, y) {
      const ctx = this.ctx;
      ctx.font = '15px VT323, monospace';
      const w = Math.min(230, ctx.measureText(text).width + 12);
      const bx = Math.max(4, Math.min(W - w - 4, x - w / 2)), by = Math.max(2, y - 18);
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(bx, by, w, 18);
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.strokeRect(bx + 0.5, by + 0.5, w - 1, 17);
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(x - 3, by + 17, 6, 4);
      ctx.fillStyle = COL.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + 6, by + 9, w - 12);
    }

    drawFlyers(dt) {
      const ctx = this.ctx;
      this.flyers = this.flyers.filter((f) => (f.t += dt) < 1.1);
      for (const f of this.flyers) {
        const k = f.t / 1.1;
        const x = f.x0 + (f.x1 - f.x0) * k, y = f.y0 + (f.y1 - f.y0) * k - Math.sin(k * Math.PI) * 50;
        ctx.fillStyle = COL.parchment; ctx.fillRect(x - 6, y - 5, 12, 10);
        ctx.fillStyle = COL.seal; ctx.fillRect(x - 2, y - 1, 4, 4);
      }
    }

    drawFloaters(dt) {
      this.floaters = this.floaters.filter((f) => (f.t += dt) < 1.8);
      for (const f of this.floaters) {
        this.ctx.globalAlpha = Math.max(0, 1 - f.t / 1.8);
        this.outlined(f.text, f.x, f.y - f.t * 20, f.color, 18);
      }
      this.ctx.globalAlpha = 1;
    }
  }

  GP.Renderer = Renderer;
  GP.CANVAS = { W, H };
})(typeof window !== 'undefined' ? window : globalThis);
