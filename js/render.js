// Grail Pending v0.3: the living scene (exile hut → village → office) and the Grail drawing.
(function (root) {
  const GP = (root.GP = root.GP || {});
  const W = 960, H = 400;

  // ---------- the Grail, drawn from its change list ----------
  // Grid units: x -12..12 around the centre, y up to -22 (top) and 0 at the base line.
  GP.drawGrail = function (ctx, cx, cy, u, muts, opts) {
    opts = opts || {};
    const has = (k) => muts.some((m) => m.key === k);
    const wood = has('wood'), bucket = has('bucket');
    const body = wood ? '#a8743f' : has('nojewels') ? '#e2c043' : '#f2c230';
    const shade = wood ? '#7a5030' : '#c8931a';
    const light = wood ? '#c99560' : '#fff3a0';
    const dark = '#3a2a1e';
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(cx + x * u), Math.round(cy + y * u), Math.ceil(w * u), Math.ceil(h * u)); };
    ctx.save();
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    const rows = []; // [y, halfWidth] of the vessel body
    if (bucket) for (let y = -16; y < -2; y++) rows.push([y, 8 - (y + 16) / 14]);
    else for (let y = -16; y < -8; y++) rows.push([y, y < -11 ? 8 : 8 - (y + 11) * 0.9]);
    const left = -8, right = 8;
    // horse tail and neck sit behind the body
    if (has('horse')) {
      R(right - 1, -12, 2, 2, '#5a3a22');
      for (let i = 0; i < 8; i++) R(right + 1 + i * 0.4, -11 + i, 1.2, 1, '#5a3a22');
      R(left - 4, -22, 4, 9, body); R(left - 4, -22, 1, 9, shade);
      for (let i = 0; i < 9; i++) R(left - 1 + (i % 2) * 0.5, -22 + i, 1.5, 1, '#5a3a22');
      R(left - 10, -23, 8, 5, body); R(left - 10, -19, 8, 1, shade);
      R(left - 4, -25, 1.5, 2, body); R(left - 2.5, -25, 1.5, 2, body);
      R(left - 7, -22, 1, 1, dark); R(left - 10, -20, 1, 1, dark);
    }
    // vessel
    for (const [y, hw] of rows) { R(-hw, y, hw * 2, 1, body); R(hw - 1.5, y, 1.5, 1, shade); R(-hw, y, 1, 1, light); }
    R(-8, -16, 16, 1, light);
    R(-7, -17, 14, 1, shade);
    if (wood) for (const gx of [-5, -1, 3]) R(gx, -15, 0.6, bucket ? 12 : 4, '#8a5a32');
    if (bucket) { R(-8, -13, 16, 1, '#5a5a62'); R(-7.6, -5, 15.2, 1, '#5a5a62'); }
    // stem and foot (cups only)
    if (!bucket) { R(-1.5, -8, 3, 6, body); R(0.5, -8, 1, 6, shade); R(-5, -2, 10, 2, body); R(-5, -1, 10, 1, shade); }
    else { R(-7, -2, 14, 2, shade); }
    // jewels
    if (!has('nojewels')) { R(-5, -13, 2, 2, '#d23b3b'); R(-1, -13, 2, 2, '#3b6fd2'); R(3, -13, 2, 2, '#3bd27a'); }
    // royal crest
    if (has('crest')) { R(-2, -14, 4, 5, '#b3262e'); R(-1.5, -9, 3, 1, '#b3262e'); R(-0.5, -13.5, 1, 4, '#f2c230'); R(-1.5, -12, 3, 1, '#f2c230'); }
    // handle
    if (has('handle')) { R(right, -15, 4, 1.5, body); R(right + 3, -15, 1.5, 7, body); R(right, -9.5, 4, 1.5, body); R(right + 3.6, -14, 0.9, 5, shade); }
    // spout
    if (has('spout') && !has('horse')) for (let i = 0; i < 6; i++) R(left - 1 - i, -12 - i, 2, 2, i % 2 ? shade : body);
    // lid
    if (has('lid')) { R(-7, -19, 14, 2, shade); R(-5, -21, 10, 2, body); R(-1, -23, 2, 2, light); }
    // legs
    if (has('legs')) for (const lx of [-6, -2.5, 1.5, 5]) { R(lx, 0, 1.5, 6, has('horse') ? body : '#8a5a32'); R(lx - 0.3, 6, 2.1, 1.2, dark); }
    // spare parts from the cupboard
    if (has('spare')) { R(-6, -7, 4, 3, '#8a8f98'); R(2, -15, 3, 2, '#8a8f98'); R(-5.5, -6.5, 0.8, 0.8, dark); R(-3, -6.5, 0.8, 0.8, dark); R(3, -14.5, 0.8, 0.8, dark); }
    ctx.restore();
  };

  const ANCHOR = {
    forest: [830, 270], road: [70, 300], sky: [480, 120], vision: [480, 120], center: [480, 250],
    boss: [760, 230], village: [300, 280], field: [600, 330], workshop: [700, 250], table: [480, 270], throne: [870, 230], hut: [250, 270],
  };

  class Renderer {
    constructor(canvas) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.t = 0;
      this.actors = new Map();
      this.floats = [];
      this.flash = 0;
      this.pop = {};
      this.herald = null;
      this.lastTurn = -1;
      this.barkUntil = 0;
      this.stars = Array.from({ length: 60 }, (_, i) => [(i * 157) % W, (i * 89) % 200, (i % 3) + 1]);
    }
    setGame(g) { this.g = g; this.actors.clear(); this.floats = []; this.herald = null; this.lastTurn = -1; this.lastAct = g.act; }

    rand(a, b) { return a + Math.random() * (b - a); }
    area() { return this.g.act === 1 ? [140, 280, 700, 380] : [120, 280, 800, 385]; }
    actor(id, type, spawnAtRoad) {
      let a = this.actors.get(id);
      if (!a) {
        const [x0, y0, x1, y1] = this.area();
        a = { id, type, x: spawnAtRoad ? -20 : this.rand(x0, x1), y: spawnAtRoad ? 320 : this.rand(y0, y1), tx: 0, ty: 0, wait: Math.random() * 2, bark: '', flip: false };
        a.tx = a.x; a.ty = a.y;
        this.actors.set(id, a);
      }
      a.type = type;
      return a;
    }

    consumeFx() {
      const g = this.g;
      for (const e of g.fx.splice(0)) {
        if (e.type === 'float') { const [x, y] = ANCHOR[e.at] || ANCHOR.center; const n = this.floats.filter((f) => f.at === e.at && f.t < 1).length; this.floats.push({ at: e.at, text: e.text, x: x + this.rand(-14, 14), y: y + n * 18, t: -n * 0.25, color: e.color || '#fff' }); }
        else if (e.type === 'join') { const a = this.actor(e.id, 'peasant', true); a.tx = this.rand(160, 500); a.ty = this.rand(290, 370); a.wait = 0; }
        else if (e.type === 'leave') { const a = this.actors.get(e.id); if (a) { a.leaving = true; a.tx = -40; a.ty = 320; a.wait = 0; } }
        else if (e.type === 'build') this.pop[e.key] = 1;
        else if (e.type === 'mutate' || e.type === 'vision') this.flash = 1;
        else if (e.type === 'herald') this.herald = { x: -30 };
        else if (e.type === 'act') { this.actors.clear(); this.flash = 1; }
        else if (e.type === 'play' && GP.sfx) GP.sfx('play');
        else if (e.type === 'hit') this.shake = 0.35;
        else if (e.type === 'hurt') { this.hurtFlash = 0.5; if (GP.sfx) GP.sfx('bad'); }
        else if (e.type === 'curse') this.curseFlash = 0.6;
      }
    }

    syncActors() {
      const g = this.g;
      if (g.act === 3) {
        if (!this.actors.has('heir')) { this.actors.clear(); }
        return;
      }
      this.actor('founder', 'mad');
      const ids = new Set(['founder']);
      for (const f of g.followers) { ids.add(f.id); this.actor(f.id, f.type === 'craftsman' ? 'craftsman' : 'peasant'); }
      for (const [id, a] of this.actors) if (!ids.has(id) && !a.leaving) { a.leaving = true; a.tx = -40; }
      if (g.turn !== this.lastTurn) {
        if (this.lastTurn >= 0) {
          for (const f of g.followers) { const a = this.actors.get(f.id); if (a) a.bark = { farm: 'farming', chop: 'chopping', nap: 'Zzz', gamble: 'dice!', drink: '*hic*', sing: '♪ Grail, Grail ♪', goose: 'GOOSE!', stare: '...a cup?', 'work on the Grail': 'clang!', 'fix things': 'fixing' }[f.doing] || ''; }
          this.barkUntil = this.t + 3.5;
        }
        this.lastTurn = g.turn;
      }
    }

    stepActors(dt) {
      const [x0, y0, x1, y1] = this.area();
      for (const [id, a] of this.actors) {
        const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
        if (d > 2) { const s = Math.min(d, 55 * dt); a.x += (dx / d) * s; a.y += (dy / d) * s; a.flip = dx < 0; a.walking = true; }
        else {
          a.walking = false;
          if (a.leaving) { this.actors.delete(id); continue; }
          a.wait -= dt;
          if (a.wait <= 0) { a.tx = this.rand(x0, x1); a.ty = this.rand(y0, y1); a.wait = this.rand(1.5, 5); }
        }
      }
    }

    frame(dt) {
      const g = this.g;
      if (!g) return;
      this.t += dt;
      this.dt = dt;
      if (g.act !== this.lastAct) { this.actors.clear(); this.lastAct = g.act; }
      this.consumeFx();
      this.syncActors();
      this.stepActors(dt);
      for (const k in this.pop) this.pop[k] = Math.max(0, this.pop[k] - dt * 1.5);
      this.flash = Math.max(0, this.flash - dt * 0.8);
      this.shake = Math.max(0, (this.shake || 0) - dt);
      this.hurtFlash = Math.max(0, (this.hurtFlash || 0) - dt);
      this.curseFlash = Math.max(0, (this.curseFlash || 0) - dt);
      const ctx = this.ctx;
      ctx.clearRect(0, 0, W, H);
      if (g.act === 3) this.drawOffice(); else this.drawOutdoors();
      if (g.fight) this.drawBoss();
      if (this.hurtFlash > 0) { ctx.fillStyle = `rgba(200,30,30,${this.hurtFlash * 0.4})`; ctx.fillRect(0, 0, W, H); }
      if (this.curseFlash > 0) { ctx.fillStyle = `rgba(110,40,150,${this.curseFlash * 0.35})`; ctx.fillRect(0, 0, W, H); }
      // floating texts
      ctx.font = 'bold 17px Alegreya, Georgia, serif';
      ctx.textAlign = 'center';
      this.floats = this.floats.filter((f) => (f.t += dt) < 2.2);
      for (const f of this.floats) {
        if (f.t < 0) continue;
        ctx.globalAlpha = Math.min(1, 2.2 - f.t);
        ctx.fillStyle = '#000'; ctx.fillText(f.text, f.x + 1, f.y - f.t * 30 + 1);
        ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y - f.t * 30);
      }
      ctx.globalAlpha = 1;
    }

    visionAlpha() {
      const g = this.g;
      if (g.act === 1) return Math.min(0.75, 0.12 + 0.13 * g.vision);
      return Math.min(0.95, 0.45 + 0.06 * g.progress);
    }

    drawVisionInSky(x, y, u) {
      const ctx = this.ctx, g = this.g;
      const a = this.visionAlpha();
      const bob = Math.sin(this.t * 1.2) * 4;
      const glow = ctx.createRadialGradient(x, y - 40 + bob, 4, x, y - 40 + bob, 110);
      glow.addColorStop(0, `rgba(255,240,170,${0.55 * a})`);
      glow.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = glow; ctx.fillRect(x - 120, y - 160, 240, 240);
      // rays
      ctx.save(); ctx.globalAlpha = 0.18 * a; ctx.fillStyle = '#fff6c8';
      for (let i = 0; i < 8; i++) { const ang = this.t * 0.2 + (i * Math.PI) / 4; ctx.beginPath(); ctx.moveTo(x, y - 40 + bob); ctx.lineTo(x + Math.cos(ang) * 140, y - 40 + bob + Math.sin(ang) * 140); ctx.lineTo(x + Math.cos(ang + 0.08) * 140, y - 40 + bob + Math.sin(ang + 0.08) * 140); ctx.fill(); }
      ctx.restore();
      GP.drawGrail(ctx, x, y + bob, u, g.muts, { alpha: a });
      if (this.flash > 0) { ctx.save(); ctx.globalAlpha = this.flash * 0.6; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y - 40 + bob, 90 * this.flash + 20, 0, 7); ctx.fill(); ctx.restore(); }
    }

    drawOutdoors() {
      const ctx = this.ctx, g = this.g, act1 = g.act === 1;
      // painted backdrop: the sky drifts slowly, the land stays put
      const season = (g.season ? g.season() : 'Summer').toLowerCase();
      const bd = GP.backdrop((act1 ? 'dusk' : 'day') + ':' + season);
      ctx.imageSmoothingEnabled = false;
      const off = (this.t * 3) % W;
      ctx.drawImage(bd.sky, -off, 0, W, H);
      ctx.drawImage(bd.sky, W - off, 0, W, H);
      this.drawVisionInSky(480, 150, act1 ? 3 : 3.4);
      ctx.drawImage(bd.land, 0, 0, W, H);
      if (act1) this.drawExile(); else this.drawVillage();
      this.drawActors();
      this.drawWeather(season, act1);
      if (this.herald) this.drawHerald();
    }

    // Seasonal life in the scene: snow, falling leaves, blossom, fireflies and passing birds.
    drawWeather(season, night) {
      const ctx = this.ctx, t = this.t;
      const n = { winter: 90, autumn: 34, spring: 30, summer: night ? 24 : 10 }[season];
      for (let i = 0; i < n; i++) {
        const h1 = Math.sin(i * 91.7) * 43758.5453, r1 = h1 - Math.floor(h1);
        const h2 = Math.sin(i * 17.3) * 12345.678, r2 = h2 - Math.floor(h2);
        if (season === 'winter') {
          const sp = 18 + r2 * 26, y = (r1 * H + t * sp) % H, x = (r2 * W + Math.sin(t * 0.8 + i) * 14 + t * 6) % W;
          ctx.fillStyle = r1 > 0.5 ? '#ffffff' : '#dfe8f8'; const sz = r2 > 0.7 ? 4 : 2; ctx.fillRect(Math.floor(x), Math.floor(y), sz, sz);
        } else if (season === 'autumn' || season === 'spring') {
          const sp = 22 + r2 * 20, y = (r1 * H + t * sp) % H, x = (r2 * W + t * (30 + r1 * 20) + Math.sin(t * 2 + i) * 20) % W;
          const cols = season === 'autumn' ? ['#e8902e', '#c8502a', '#f2c450', '#a86a22'] : ['#ffd8e8', '#f4b0cc', '#ffffff', '#f8c4d8'];
          ctx.fillStyle = cols[i % 4]; const flip = Math.sin(t * 4 + i) > 0;
          ctx.fillRect(Math.floor(x), Math.floor(y), flip ? 4 : 2, flip ? 2 : 4);
        } else if (night) {
          // fireflies over the dusk meadow
          const x = (r2 * W + Math.sin(t * 0.7 + i) * 30) % W, y = 270 + r1 * 120 + Math.sin(t * 1.3 + i * 2) * 12;
          const a = 0.5 + 0.5 * Math.sin(t * 3 + i * 5); ctx.fillStyle = `rgba(255,240,140,${a})`; ctx.fillRect(Math.floor(x), Math.floor(y), 3, 3);
        } else {
          // butterflies
          const x = (r2 * W + t * 25 + Math.sin(t + i) * 40) % W, y = 290 + r1 * 90 + Math.sin(t * 2 + i) * 18;
          const flap = Math.sin(t * 14 + i) > 0; ctx.fillStyle = i % 2 ? '#ffffff' : '#f6d04a';
          ctx.fillRect(Math.floor(x) - (flap ? 3 : 1), Math.floor(y), flap ? 3 : 1, 3); ctx.fillRect(Math.floor(x) + 1, Math.floor(y), flap ? 3 : 1, 3);
        }
      }
      // a flock of birds now and then (geese head south in autumn)
      if (season !== 'winter') {
        const cyc = 26, ph = (t % cyc) / cyc;
        if (ph < 0.45) {
          const dir = season === 'autumn' ? -1 : 1, bx = dir > 0 ? -60 + ph / 0.45 * (W + 120) : W + 60 - ph / 0.45 * (W + 120), by = 70 + Math.sin(Math.floor(t / cyc) * 3) * 25;
          ctx.fillStyle = night ? '#1a1430' : '#2a2a3a';
          for (let k = 0; k < 5; k++) { const ox = bx - dir * Math.abs(k - 2) * 14, oy = by + Math.abs(k - 2) * 8, w = Math.sin(t * 9 + k) > 0 ? 1 : 0;
            ctx.fillRect(ox - 5, oy - w * 2, 5, 2); ctx.fillRect(ox, oy, 2, 2); ctx.fillRect(ox + 2, oy - w * 2, 5, 2); }
        }
      }
      // winter: a little smoke from the hut, and frost at the edges
      if (season === 'winter') { ctx.fillStyle = 'rgba(230,240,255,0.10)'; ctx.fillRect(0, 0, W, 8); ctx.fillRect(0, H - 8, W, 8); }
    }

    tree(x, y, dark) {
      const ctx = this.ctx;
      ctx.fillStyle = '#4a3020'; ctx.fillRect(x - 3, y + 20, 6, 14);
      ctx.fillStyle = dark ? '#1f3a24' : '#2f6a34';
      for (let i = 0; i < 3; i++) ctx.fillRect(x - 16 + i * 4, y - i * 12 + 12, 32 - i * 8, 12);
    }

    hut(x, y, s, lean) {
      const ctx = this.ctx;
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s); if (lean) ctx.rotate(lean);
      ctx.fillStyle = '#7a5532'; ctx.fillRect(-24, -26, 48, 26);
      ctx.fillStyle = '#5c3e24'; ctx.fillRect(-6, -16, 12, 16);
      ctx.fillStyle = '#c9a050'; for (let i = 0; i < 5; i++) ctx.fillRect(-30 + i * 3, -30 - i * 7, 60 - i * 6, 7);
      ctx.fillStyle = '#a07a38'; ctx.fillRect(-30, -30, 60, 2);
      ctx.restore();
    }

    drawExile() {
      const ctx = this.ctx, g = this.g;
      this.hut(240, 300, 1, -0.06);
      // campfire
      const fx = 380, fy = 330;
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(fx - 14, fy, 28, 5);
      for (let i = 0; i < 5; i++) { const h = 10 + Math.sin(this.t * 9 + i * 2) * 5 + i % 2 * 4; ctx.fillStyle = i % 2 ? '#f2c230' : '#e2582a'; ctx.fillRect(fx - 10 + i * 4, fy - h, 4, h); }
      const glow = ctx.createRadialGradient(fx, fy, 2, fx, fy, 120);
      glow.addColorStop(0, 'rgba(255,170,80,.28)'); glow.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = glow; ctx.fillRect(fx - 120, fy - 120, 240, 240);
      // mud sketches, one per vision point
      ctx.strokeStyle = 'rgba(30,20,10,.6)'; ctx.lineWidth = 2;
      for (let i = 0; i < Math.min(8, g.vision); i++) { const x = 480 + (i % 4) * 46, y = 345 + Math.floor(i / 4) * 24; ctx.strokeRect(x, y, 14, 8); ctx.beginPath(); ctx.moveTo(x + 7, y + 8); ctx.lineTo(x + 7, y + 14); ctx.moveTo(x + 2, y + 14); ctx.lineTo(x + 12, y + 14); ctx.stroke(); }
      // the village that threw you out, far away on the left
      ctx.fillStyle = 'rgba(20,16,24,.6)'; for (let i = 0; i < 3; i++) ctx.fillRect(16 + i * 26, 222 - (i % 2) * 6, 18, 14);
    }

    drawVillage() {
      const ctx = this.ctx, g = this.g, b = g.buildings;
      const seized = g.pending && (g.pending.type === 'seizure' || (g.pending.type === 'story' && g.pending.id !== 'village'));
      // fields
      for (let i = 0; i < b.field; i++) {
        const x = 430 + (i % 3) * 100, y = 330 + Math.floor(i / 3) * 34;
        const p = i === b.field - 1 ? this.pop.field || 0 : 0;
        ctx.fillStyle = '#6b4d2c'; ctx.fillRect(x, y, 90, 28);
        ctx.fillStyle = '#e0c04a'; for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) ctx.fillRect(x + 4 + c * 10, y + 3 + r * 7 - Math.sin(this.t * 2 + c) * 1 - p * 8, 4, 5);
      }
      // huts
      for (let i = 0; i < b.hut; i++) {
        const x = 210 + (i % 5) * 72, y = 290 - Math.floor(i / 5) * 30 + (i % 2) * 8;
        const s = 0.9 + (i === b.hut - 1 ? (this.pop.hut || 0) * 0.4 : 0);
        this.hut(x, y, s, i === 0 ? -0.06 : 0);
      }
      // workshop
      if (b.workshop) {
        const x = 700, y = 300, s = 1 + (this.pop.workshop || 0) * 0.3;
        ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
        ctx.fillStyle = '#6a6a72'; ctx.fillRect(-46, -44, 92, 44);
        ctx.fillStyle = '#4b2e1c'; ctx.fillRect(-52, -54, 104, 12);
        ctx.fillStyle = '#2b1d16'; ctx.fillRect(-12, -28, 24, 28);
        ctx.fillStyle = '#e2582a'; ctx.fillRect(-8, -14, 16, 6 + Math.sin(this.t * 10) * 2);
        ctx.fillStyle = '#4a4a52'; ctx.fillRect(26, -76, 12, 24);
        ctx.restore();
        ctx.fillStyle = 'rgba(200,200,200,.5)';
        for (let i = 0; i < 4; i++) { const k = (this.t * 0.6 + i / 4) % 1; ctx.fillRect(x + 30 + Math.sin(k * 6) * 6, y - 80 - k * 60, 10 + k * 10, 8); }
        // royal banner once the King has it
        if (seized || this.herald) { ctx.fillStyle = '#8a6a3c'; ctx.fillRect(x - 60, y - 110, 3, 60); ctx.fillStyle = '#b3262e'; ctx.fillRect(x - 57, y - 110, 26, 18); ctx.fillStyle = '#f2c230'; ctx.fillRect(x - 50, y - 106, 10, 3); }
        ctx.font = 'bold 13px Alegreya, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff3d2';
        ctx.fillText(`Grail work ${g.progress}/${GP.CONFIG.progressNeeded}`, x, y + 16);
      }
    }

    drawActors() {
      const ctx = this.ctx;
      const list = [...this.actors.values()].sort((a, b) => a.y - b.y);
      ctx.font = 'bold 13px Alegreya, Georgia, serif'; ctx.textAlign = 'center';
      for (const a of list) {
        const spr = GP.sprite(a.type, 3);
        const hop = a.walking ? Math.abs(Math.sin(this.t * 10 + a.x)) * 3 : 0;
        ctx.save();
        ctx.translate(Math.round(a.x), Math.round(a.y - hop));
        if (a.flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, -spr.width / 2, -spr.height);
        ctx.restore();
        if (a.id === 'founder' && this.g.act === 1 && !a.walking && Math.sin(this.t * 0.7) > 0.6) this.bubble(a.x, a.y - 52, 'THE CUP!');
        else if (a.bark && this.t < this.barkUntil) this.bubble(a.x, a.y - 52, a.bark);
      }
    }
    bubble(x, y, text) {
      const ctx = this.ctx;
      const w = ctx.measureText(text).width + 10;
      ctx.fillStyle = '#fff8e2'; ctx.fillRect(x - w / 2, y - 14, w, 16);
      ctx.fillStyle = '#3a2a1e'; ctx.fillText(text, x, y - 2);
    }

    drawHerald() {
      const ctx = this.ctx, h = this.herald;
      h.x = Math.min(330, h.x + 150 * this.dt);
      const spr = GP.sprite('knight', 3);
      ctx.drawImage(spr, h.x - spr.width / 2, 330 - spr.height);
      ctx.fillStyle = '#8a6a3c'; ctx.fillRect(h.x + 16, 260, 3, 70);
      ctx.fillStyle = '#b3262e'; ctx.fillRect(h.x + 19, 260, 26, 18);
      ctx.fillStyle = '#f2c230'; ctx.fillRect(h.x + 26, 265, 10, 3);
      if (h.x >= 330) this.bubble(h.x, 270, 'By order of the King!');
    }

    drawBoss() {
      const ctx = this.ctx, g = this.g, f = g.fight, b = GP.BOSSES[f.key];
      const x = g.act === 3 ? 640 : 600, y = 330;
      const sx = this.shake > 0 ? Math.sin(this.t * 80) * 6 * this.shake : 0;
      const spr = GP.sprite(b.sprite, 7);
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y, 40, 8, 0, 0, 7); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(x + sx, y); ctx.scale(-1, 1);
      ctx.drawImage(spr, -spr.width / 2, -spr.height + Math.sin(this.t * 2) * 2);
      ctx.restore();
      // name, bar, intent
      const top = y - spr.height - 54;
      ctx.textAlign = 'center';
      ctx.font = "27px 'Jacquarda Bastarda 9', serif";
      ctx.fillStyle = '#000'; ctx.fillText(b.name, x + 1, top + 1); ctx.fillStyle = '#f6e7c1'; ctx.fillText(b.name, x, top);
      const bw = 150, pct = Math.max(0, f.hp) / f.maxHp;
      ctx.fillStyle = '#2a1208'; ctx.fillRect(x - bw / 2 - 2, top + 6, bw + 4, 14);
      ctx.fillStyle = '#5a1a1a'; ctx.fillRect(x - bw / 2, top + 8, bw, 10);
      ctx.fillStyle = '#d23b3b'; ctx.fillRect(x - bw / 2, top + 8, bw * pct, 10);
      ctx.font = "bold 13px Alegreya, Georgia, serif"; ctx.fillStyle = '#fff'; ctx.fillText(`${Math.max(0, f.hp)} / ${f.maxHp}`, x, top + 18);
      const it = g.intent();
      const label = it.type === 'attack' ? `⚔ ${it.n}` : it.type === 'curse' ? `+${it.n} ${GP.CARDS[it.key].name}` : it.type === 'drain' ? `-${it.n >= 99 ? 'all' : it.n} ${it.res}` : '📜 change!';
      ctx.font = "bold 16px Alegreya, Georgia, serif";
      const w = ctx.measureText(label).width + 20;
      const iy = top + 26 + Math.sin(this.t * 3) * 2;
      ctx.fillStyle = it.type === 'attack' ? '#8a1a1a' : it.type === 'curse' ? '#4a2066' : '#6a4a12';
      ctx.fillRect(x - w / 2, iy, w, 22);
      ctx.strokeStyle = '#d9b15a'; ctx.lineWidth = 2; ctx.strokeRect(x - w / 2, iy, w, 22);
      ctx.fillStyle = '#fff3d2'; ctx.fillText(label, x, iy + 16);
    }

    drawOffice() {
      const g = this.g;
      const room = g.fight ? 'hall' : g.room().key;
      if (room === 'scry') return this.drawCall();
      this.ctx.imageSmoothingEnabled = false;
      if (room === 'openplan') this.drawOpenPlan();
      else if (room === 'garden') this.drawGarden();
      else this.ctx.drawImage(GP.backdrop('office').land, 0, 0, W, H);
      this.drawMeeting(room);
    }

    // ---- meeting rooms ----
    drawOpenPlan() {
      const ctx = this.ctx;
      // whitewashed walls, too many windows, inspirational tapestries
      ctx.fillStyle = '#e8dcc4'; ctx.fillRect(0, 0, W, 300);
      ctx.fillStyle = '#d8c8a8'; for (let x = 0; x < W; x += 64) ctx.fillRect(x, 0, 2, 300);
      for (const wx of [40, 760]) { ctx.fillStyle = '#7fbcec'; ctx.fillRect(wx, 30, 150, 120); ctx.fillStyle = '#5e9a48'; ctx.fillRect(wx, 118, 150, 32); ctx.fillStyle = '#6b4a2a'; ctx.fillRect(wx + 73, 30, 4, 120); ctx.fillRect(wx, 88, 150, 4); ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 6; ctx.strokeRect(wx, 30, 150, 120); }
      ctx.fillStyle = '#2f5a8a'; ctx.fillRect(220, 20, 90, 120); ctx.fillStyle = '#f2c230'; ctx.font = 'bold 13px Alegreya, Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('SYNERGY', 265, 60); ctx.fillText('IS', 265, 80); ctx.fillText('SACRED', 265, 100);
      ctx.fillStyle = '#7a2a5a'; ctx.fillRect(650, 20, 90, 120); ctx.fillStyle = '#fbe9c4'; ctx.fillText('THINK', 695, 60); ctx.fillText('OUTSIDE', 695, 80); ctx.fillText('THE KEEP', 695, 100);
      // a "free mead" tap and a beanbag made of a sack
      ctx.fillStyle = '#6b3f1f'; ctx.fillRect(30, 250, 60, 50); ctx.fillStyle = '#c8931a'; ctx.fillRect(48, 228, 24, 24); ctx.fillStyle = '#3a2618'; ctx.fillRect(56, 252, 8, 8);
      ctx.fillStyle = '#3a2618'; ctx.font = 'bold 11px Alegreya, Georgia, serif'; ctx.fillText('FREE MEAD', 60, 244);
      ctx.fillText('FRIDAYS', 60, 290);
      ctx.fillStyle = '#b8955a'; ctx.beginPath(); ctx.ellipse(930, 300, 34, 20, 0, 0, 7); ctx.fill();
      // hot desks
      ctx.fillStyle = '#c8b090'; ctx.fillRect(0, 300, W, 100);
      ctx.fillStyle = '#b8a080'; for (let y = 300; y < H; y += 12) ctx.fillRect(0, y, W, 1);
      ctx.fillStyle = '#3a2618'; ctx.font = 'bold 12px Alegreya, Georgia, serif'; ctx.fillText('HOT TRESTLE: NO STOOLS RESERVED', 140, 186);
      ctx.fillStyle = '#8a5a32'; ctx.fillRect(70, 192, 140, 8);
    }
    drawGarden() {
      const ctx = this.ctx, bd = GP.backdrop('day:summer');
      const off = (this.t * 3) % W;
      ctx.drawImage(bd.sky, -off, 0, W, H); ctx.drawImage(bd.sky, W - off, 0, W, H);
      ctx.drawImage(bd.land, 0, 0, W, H);
      this.drawWeather('summer', false);
      // bunting
      const cols = ['#c8283a', '#f2c230', '#2f5a8a', '#3f7a3a'];
      for (let i = 0; i < 24; i++) { const x = 20 + i * 40, y = 16 + Math.sin(i / 23 * Math.PI) * 26; ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 24, y + 2); ctx.lineTo(x + 12, y + 22); ctx.fill(); }
      ctx.fillStyle = '#5a3a20'; ctx.fillRect(0, 14, W, 2);
      // flipchart on an easel
      ctx.fillStyle = '#5a3a20'; ctx.fillRect(60, 160, 6, 140); ctx.fillRect(130, 160, 6, 140); ctx.fillRect(95, 150, 6, 150);
      ctx.fillStyle = '#fbf6e8'; ctx.fillRect(50, 120, 100, 120);
      ctx.fillStyle = '#b3262e'; ctx.font = 'bold 13px Alegreya, Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('BLUE SKY', 100, 145); ctx.fillText('THINKING', 100, 162);
      ctx.fillStyle = '#23406e'; ctx.fillText('(it is', 100, 190); ctx.fillText('raining)', 100, 206);
    }
    // the in-person meeting: Master Plan, throne, table and rivals; in the hybrid moot, half of them are in a crystal ball
    drawMeeting(room) {
      const ctx = this.ctx, g = this.g;
      // the Master Plan on the wall
      const px = 330, py = 18, pw = 300, ph = 230;
      ctx.fillStyle = '#c8931a'; ctx.fillRect(px - 8, py - 8, pw + 16, ph + 16);
      ctx.fillStyle = '#f3e6c8'; ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = '#7a6650'; ctx.font = 'bold 15px Alegreya, Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('MASTER PLAN, rev. ' + (g.muts.length + 1), px + pw / 2, py + 20);
      GP.drawGrail(ctx, px + pw / 2 + 10, py + 170, 5, g.muts);
      // margin scribbles: one per accepted change
      ctx.fillStyle = '#b3262e'; ctx.font = 'bold 12px Alegreya, Georgia, serif';
      g.muts.slice(-4).forEach((m, i) => { ctx.textAlign = i % 2 ? 'right' : 'left'; ctx.fillText('+' + m.key + '!', i % 2 ? px + pw - 6 : px + 6, py + 60 + Math.floor(i / 2) * 60); });
      if (this.flash > 0) { ctx.save(); ctx.globalAlpha = this.flash * 0.5; ctx.fillStyle = '#fff'; ctx.fillRect(px, py, pw, ph); ctx.restore(); }
      // throne and King
      ctx.fillStyle = '#8a1a20'; ctx.fillRect(840, 180, 70, 120); ctx.fillStyle = '#c8931a'; ctx.fillRect(836, 170, 78, 12);
      const king = GP.sprite('aristocrat', 4); ctx.drawImage(king, 875 - king.width / 2, 300 - king.height);
      if (g.patience <= 3) this.bubble(875, 220, g.patience <= 1 ? 'ENOUGH.' : '*drums fingers*');
      // clerks' desks
      for (let i = 0; i < g.clerks; i++) { const x = 70 + i * 60; ctx.fillStyle = '#4b2e1c'; ctx.fillRect(x - 20, 340, 40, 16); const s = GP.sprite('clerk', 3); ctx.drawImage(s, x - s.width / 2, 342 - s.height); }
      // the long table with rivals behind it
      const seats = ['pettifog', 'quill', 'render', 'flanders', 'chamberlain'];
      const remote = room === 'hybrid' ? ['render', 'flanders'] : [];
      if (remote.length) this.drawCrystalBall(258, 70, remote);
      const lines = room === 'garden' ? ['Let us take this beyond the moat.', 'Circle back after the trust fall!'] : room === 'openplan' ? ['Is this stool taken?', 'A quick parley?'] : room === 'hybrid' ? ['Pardon, go thou ahead.', 'The orb is on mute!'] : ['Point of order!', 'One small change...'];
      seats.forEach((k, i) => {
        if (remote.includes(k)) return;
        const x = 260 + i * 110, active = g.agenda.some((a) => a.by === k);
        const s = GP.sprite(GP.RIVALS[k].sprite, 3);
        const hop = active ? Math.abs(Math.sin(this.t * 6 + i)) * 4 : 0;
        ctx.drawImage(s, x - s.width / 2, 300 - s.height - hop);
        if (active) this.bubble(x, 238 - hop, lines[i % 2]);
      });
      ctx.fillStyle = room === 'garden' ? '#a8784a' : room === 'openplan' ? '#d8c09a' : '#6b3f1f'; ctx.fillRect(200, 296, 560, 26); ctx.fillStyle = '#4b2e1c'; ctx.fillRect(200, 318, 560, 6);
      ctx.fillRect(220, 324, 10, 40); ctx.fillRect(730, 324, 10, 40);
      // paperwork grows every meeting
      const stacks = 2 + g.meeting * 2 + g.muts.length;
      for (let i = 0; i < stacks; i++) { const x = 214 + ((i * 97) % 520), h = 4 + ((i * 7) % 5) * 3; ctx.fillStyle = '#f6f0d8'; ctx.fillRect(x, 296 - h, 22, h); ctx.fillStyle = '#d8cfb0'; for (let y = 296 - h; y < 296; y += 3) ctx.fillRect(x, y, 22, 1); }
      // the heir, front and centre
      const heir = GP.sprite('clerk', 4); const hx = 480, hy = 392;
      ctx.drawImage(heir, hx - heir.width / 2, hy - heir.height);
      ctx.font = 'bold 13px Alegreya, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff3d2';
      if (g.heir) ctx.fillText(`${g.heir.name}, Junior Under-Clerk`, hx + 120, hy - 8);
    }
  }

  // The Royal Scrying Call: a medieval Teams meeting. A gallery of camera tiles with close-up faces,
  // mute marks, raised hands, a frozen feed, a camera-off tile, and the call bar along the bottom.
  Renderer.prototype.drawCall = function () {
    const ctx = this.ctx, g = this.g, t = this.t;
    ctx.imageSmoothingEnabled = false;
    // the call window: dark oak panelling with a gilt edge
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#331f12'; for (let x = 0; x < W; x += 48) ctx.fillRect(x, 0, 2, H);
    const secs = 3600 + Math.floor(t);
    const clock = `${Math.floor(secs / 3600)}:${String(Math.floor(secs / 60) % 60).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    // the gallery: 3 x 2 camera tiles
    const people = [['The King', 'aristocrat', 'king'], ...['pettifog', 'quill', 'render', 'flanders'].map((k) => [GP.RIVALS[k].name.split(',')[0], GP.RIVALS[k].sprite, k]), [g.heir ? g.heir.name + ' (thee)' : 'Thee', 'clerk', 'you']];
    const bgs = { king: ['#8a1a20', '#c8931a'], pettifog: ['#5a6a7a', '#3a4a5a'], quill: ['#7a6a4a', '#5a4a30'], render: ['#4a6a4a', '#2e4a30'], flanders: ['#4a3a5a', '#2a1e3a'], you: ['#6a5a4a', '#4a3a2a'] };
    const tw = 186, th = 88, gx = 198, gy = 48;
    people.forEach(([name, spr, k], i) => {
      const x = gx + (i % 3) * (tw + 4), y = gy + Math.floor(i / 3) * (th + 4);
      const active = g.agenda.some((a) => a.by === k) || (k === 'king' && Math.floor(t / 5) % 4 === 0);
      const frozen = k === 'render' && Math.floor(t / 7) % 3 === 1;
      const camOff = k === 'flanders';
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, tw, th); ctx.clip();
      // each one's "room" behind them
      const [b1, b2] = bgs[k]; const bg = ctx.createLinearGradient(0, y, 0, y + th); bg.addColorStop(0, b1); bg.addColorStop(1, b2); ctx.fillStyle = bg; ctx.fillRect(x, y, tw, th);
      if (k === 'king') { ctx.fillStyle = '#f2c230'; ctx.fillRect(x + 20, y + 10, 10, 40); ctx.fillRect(x + tw - 30, y + 10, 10, 40); } // throne posts
      if (k === 'pettifog') { ctx.fillStyle = '#2e3a48'; for (let yy = y; yy < y + th; yy += 10) for (let xx = x + ((yy / 10) % 2) * 10; xx < x + tw; xx += 20) ctx.fillRect(xx, yy, 18, 8); } // stone keep
      if (k === 'quill') { ctx.fillStyle = '#3a2a18'; ctx.fillRect(x + 10, y + 8, 40, 60); ctx.fillStyle = '#c9a050'; for (let yy = y + 12; yy < y + 66; yy += 9) ctx.fillRect(x + 12, yy, 36, 5); } // bookshelf of hymnals
      if (k === 'render') { // a "virtual background": the Holy Land, badly cut out
        ctx.fillStyle = '#f0c870'; ctx.fillRect(x, y + 60, tw, th); ctx.fillStyle = '#7fbcec'; ctx.fillRect(x, y, tw, 60); ctx.fillStyle = '#e8b050'; ctx.beginPath(); ctx.arc(x + 150, y + 20, 10, 0, 7); ctx.fill();
        ctx.fillStyle = '#3f7a3a'; ctx.fillRect(x + 24, y + 30, 4, 34); ctx.fillRect(x + 14, y + 28, 24, 5); }
      if (camOff) {
        ctx.fillStyle = '#6a1a2a'; ctx.beginPath(); ctx.arc(x + tw / 2, y + 42, 26, 0, 7); ctx.fill(); ctx.strokeStyle = '#d4a548'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#f2c230'; ctx.textAlign = 'center'; ctx.font = '24px "Jacquarda Bastarda 9", serif'; ctx.fillText('AC', x + tw / 2, y + 50);
      } else {
        // close-up camera: head and shoulders
        const s = GP.sprite(spr, 7); const bob = frozen ? 0 : active ? Math.abs(Math.sin(t * 7 + i)) * 3 : Math.sin(t * 1.4 + i) * 1.5;
        const lean = k === 'you' ? Math.sin(t * 0.5) * 4 : 0;
        if (k === 'render' && !frozen) { ctx.fillStyle = 'rgba(80,160,80,.5)'; ctx.fillRect(x + tw / 2 - 46 + lean, y + 6, 92, th); } // green-screen halo
        ctx.drawImage(s, x + tw / 2 - s.width / 2 + lean, y + 6 - bob);
        if (k === 'quill') { const cx = x + 4 + ((t * 14) % (tw - 26)); ctx.fillStyle = '#e8a040'; ctx.fillRect(cx, y + 70, 18, 9); ctx.fillRect(cx + 14, y + 65, 6, 6); ctx.fillRect(cx - 3, y + 66, 3, 6); } // the nun's cat walks across the camera
        if (k === 'you' && Math.floor(t / 4) % 3 === 0) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, y, tw, th); } // your candle gutters
      }
      if (frozen) { ctx.fillStyle = 'rgba(20,10,30,.55)'; ctx.fillRect(x, y, tw, th); ctx.fillStyle = '#ffd27a'; ctx.textAlign = 'center'; ctx.font = 'italic bold 12px Alegreya, Georgia, serif'; ctx.fillText('The raven is lost. Reconnecting...', x + tw / 2, y + 44); }
      ctx.restore();
      // tile frame: gold when speaking, like the glowing border on a call
      ctx.strokeStyle = active && !frozen ? '#ffe27a' : '#5a3a20'; ctx.lineWidth = active && !frozen ? 3 : 2; ctx.strokeRect(x + 1, y + 1, tw - 2, th - 2);
      // name tag with a mic mark
      const muted = k === 'flanders' || k === 'you' || (k === 'quill' && !active);
      ctx.fillStyle = 'rgba(20,12,6,.7)'; ctx.fillRect(x + 4, y + th - 18, Math.min(tw - 8, 20 + name.length * 6), 14);
      this.micIcon(x + 12, y + th - 11, muted);
      ctx.fillStyle = '#fbe9c4'; ctx.textAlign = 'left'; ctx.font = 'bold 10px Alegreya, Georgia, serif'; ctx.fillText(name, x + 20, y + th - 7);
      if (k === 'pettifog') { ctx.fillStyle = '#f2c230'; ctx.fillRect(x + tw - 22, y + th - 24, 16, 18); ctx.fillStyle = '#3a2208'; for (let f = 0; f < 4; f++) ctx.fillRect(x + tw - 20 + f * 3, y + th - 30, 2, 7); ctx.fillRect(x + tw - 20, y + th - 22, 11, 9); } // hand raised. Again.
      if (active && !frozen && !camOff) { const lines = { king: 'Canst thou all see my scroll?', pettifog: 'Point of order!', quill: 'Thou art on mute.', render: 'Sorry, go thou ahead.', you: 'Er...' }; this.bubble(x + tw / 2, y + 16, lines[k] || 'One small change...'); }
    });
    // reactions float up the gallery now and then
    const rp = (t % 9) / 9;
    if (rp < 0.4) { ctx.globalAlpha = 1 - rp / 0.4; ctx.fillStyle = '#ffe27a'; ctx.font = '18px "Jacquarda Bastarda 9", serif'; ctx.textAlign = 'center'; ctx.fillText(['Huzzah!', 'Aye!', 'Prithee no', 'Fie!'][Math.floor(t / 9) % 4], 300 + (Math.floor(t / 9) % 3) * 180, 230 - rp * 120); ctx.globalAlpha = 1; }
    // the call bar: Parley, Folk, Raise Hand, React, Camera, Mic, Share Scroll, Leave
    ctx.fillStyle = '#4a2e18'; ctx.fillRect(0, 338, W, 62); ctx.fillStyle = '#d4a548'; ctx.fillRect(0, 338, W, 2);
    const btn = (x, label, draw, on) => { ctx.fillStyle = on ? '#6a4a2a' : '#5a3a20'; ctx.fillRect(x - 26, 342, 52, 42); ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 1; ctx.strokeRect(x - 25.5, 342.5, 51, 41); draw(x, 356); ctx.fillStyle = '#fbe9c4'; ctx.font = 'bold 9px Alegreya, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(label, x, 379); };
    const px = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    btn(224, 'Parley', (x, y) => { px('#f3e6c8', x - 9, y - 7, 18, 12); px('#f3e6c8', x - 5, y + 5, 4, 4); });
    btn(282, 'Folk', (x, y) => { px('#f3e6c8', x - 9, y - 6, 6, 6); px('#f3e6c8', x + 3, y - 6, 6, 6); px('#f3e6c8', x - 11, y + 1, 10, 6); px('#f3e6c8', x + 1, y + 1, 10, 6); });
    btn(340, 'Raise Hand', (x, y) => { px('#f2c230', x - 6, y - 4, 12, 12); for (let f = 0; f < 4; f++) px('#f2c230', x - 6 + f * 3, y - 10, 2, 6); px('#f2c230', x + 6, y - 2, 4, 3); });
    btn(398, 'React', (x, y) => { px('#f2c230', x - 8, y - 8, 16, 16); px('#3a2208', x - 4, y - 4, 2, 2); px('#3a2208', x + 2, y - 4, 2, 2); px('#3a2208', x - 4, y + 3, 8, 2); });
    btn(470, 'Camera', (x, y) => { px('#f3e6c8', x - 10, y - 6, 14, 12); px('#f3e6c8', x + 4, y - 3, 6, 6); px('#8a6420', x - 6, y - 2, 6, 4); }, true);
    btn(528, 'Mic', (x, y) => this.micIcon(x, y, true, 2));
    btn(586, 'Share Scroll', (x, y) => { px('#c9a96a', x - 10, y - 8, 20, 3); px('#f3e6c8', x - 8, y - 5, 16, 11); px('#c9a96a', x - 10, y + 6, 20, 3); });
    ctx.fillStyle = '#8e1b1b'; ctx.fillRect(630, 346, 96, 34); ctx.strokeStyle = '#d4a548'; ctx.strokeRect(630.5, 346.5, 95, 33);
    ctx.fillStyle = '#fbe9c4'; ctx.font = 'bold 13px Alegreya, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('Leave', 678, 362); ctx.font = 'italic 9px Alegreya, Georgia, serif'; ctx.fillText('(not permitted)', 678, 374);
    // timer and the recording seal, left of the controls
    ctx.fillStyle = '#fbe9c4'; ctx.font = 'bold 12px Alegreya, Georgia, serif'; ctx.textAlign = 'left'; 
    // the chat, as a scroll in the corner
    ctx.fillStyle = '#f3e6c8'; ctx.fillRect(740, 346, 214, 36); ctx.fillStyle = '#5a3a20'; ctx.textAlign = 'left'; ctx.font = 'italic 10px Alegreya, Georgia, serif';
    const chat = [['Sir Pettifog', 'Can we take this offline?'], ['Sister Quill', 'Thou art still on mute.'], ['Lord Flanders', 'Sorry, my horse is in the room'], ['A raven', 'is writing a very long message...']][Math.floor(t / 6) % 4];
    ctx.font = 'bold 10px Alegreya, Georgia, serif'; ctx.fillText(chat[0] + ':', 746, 360); ctx.textAlign = 'right'; ctx.fillStyle = Math.floor(t * 2) % 2 ? '#e0463a' : '#8e1b1b'; ctx.fillText('● REC ' + clock, 948, 360); ctx.fillStyle = '#5a3a20'; ctx.textAlign = 'left'; ctx.font = 'italic 10px Alegreya, Georgia, serif'; ctx.fillText(chat[1], 746, 375);
  };
  // a little pixel microphone (a horn), crossed out when muted
  Renderer.prototype.micIcon = function (x, y, muted, s) {
    const ctx = this.ctx; s = s || 1;
    ctx.fillStyle = '#f3e6c8'; ctx.fillRect(x - 2 * s, y - 5 * s, 4 * s, 7 * s); ctx.fillRect(x - 3 * s, y + 1 * s, 6 * s, 1 * s); ctx.fillRect(x - 0.5 * s, y + 2 * s, 1 * s, 2 * s);
    if (muted) { ctx.strokeStyle = '#e0463a'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(x - 4 * s, y - 5 * s); ctx.lineTo(x + 4 * s, y + 4 * s); ctx.stroke(); }
  };
  // a crystal ball on a stand, with two remote attendees inside (for the hybrid moot)
  Renderer.prototype.drawCrystalBall = function (cx, cy, who) {
    const ctx = this.ctx, t = this.t, g = this.g;
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(cx - 30, cy + 70, 60, 12); ctx.fillRect(cx - 6, cy + 82, 12, 130); ctx.fillRect(cx - 34, cy + 206, 68, 10);
    const gr = ctx.createRadialGradient(cx - 20, cy - 10, 10, cx, cy + 10, 80); gr.addColorStop(0, '#d8c8ff'); gr.addColorStop(1, '#4a3a8a');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy + 10, 58, 0, 7); ctx.fill();
    who.forEach((k, i) => { const s = GP.sprite(GP.RIVALS[k].sprite, 2); const x = cx - 24 + i * 48, y = cy + 40 + Math.sin(t * 2 + i) * 2; ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 9 + i); ctx.drawImage(s, x - s.width / 2, y - s.height); ctx.globalAlpha = 1; });
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(cx - 28, cy - 22, 14, 0, 7); ctx.fill();
    const active = who.find((k) => g.agenda.some((a) => a.by === k));
    if (active) this.bubble(cx, cy - 70, Math.floor(t / 3) % 2 ? '...canst thou hear me?' : 'Thou froze. Thou froze again.');
  };

  GP.Renderer = Renderer;
})(typeof window !== 'undefined' ? window : globalThis);
