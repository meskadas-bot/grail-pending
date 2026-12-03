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
        if (e.type === 'float') { const [x, y] = ANCHOR[e.at] || ANCHOR.center; this.floats.push({ text: e.text, x: x + this.rand(-20, 20), y, t: 0, color: e.color || '#fff' }); }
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
      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, 260);
      if (act1) { sky.addColorStop(0, '#1d1b3a'); sky.addColorStop(0.6, '#5b3a5e'); sky.addColorStop(1, '#c0704a'); }
      else { sky.addColorStop(0, '#5f9fd6'); sky.addColorStop(1, '#cfe6ee'); }
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 260);
      if (act1) { ctx.fillStyle = '#fff'; for (const [x, y, s] of this.stars) { ctx.globalAlpha = 0.3 + 0.3 * Math.sin(this.t * 2 + x); ctx.fillRect(x, y, s, s); } ctx.globalAlpha = 1; }
      else { ctx.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 4; i++) { const x = ((this.t * 8 + i * 260) % (W + 200)) - 100; ctx.fillRect(x, 40 + i * 22, 90, 14); ctx.fillRect(x + 20, 30 + i * 22, 50, 12); } }
      this.drawVisionInSky(480, 150, act1 ? 3 : 3.4);
      // hills
      ctx.fillStyle = act1 ? '#2a3324' : '#6c9a4a';
      for (let x = 0; x < W; x += 8) { const h = 30 + Math.sin(x / 90) * 18 + Math.sin(x / 37) * 6; ctx.fillRect(x, 260 - h, 8, h); }
      // ground
      ctx.fillStyle = act1 ? '#3d4a2c' : '#7cae55'; ctx.fillRect(0, 250, W, H - 250);
      ctx.fillStyle = act1 ? '#35412a' : '#6d9e4a'; for (let i = 0; i < 70; i++) ctx.fillRect((i * 131) % W, 262 + ((i * 53) % 130), 6, 2);
      // road on the left
      ctx.fillStyle = act1 ? '#5a4a36' : '#b89a6a'; ctx.beginPath(); ctx.moveTo(0, 300); ctx.lineTo(150, 315); ctx.lineTo(150, 335); ctx.lineTo(0, 345); ctx.fill();
      // forest on the right
      for (let i = 0; i < 9; i++) { const x = 760 + (i % 5) * 42 + (i > 4 ? 20 : 0), y = 250 + (i > 4 ? 40 : 0); this.tree(x, y, act1); }
      if (act1) this.drawExile(); else this.drawVillage();
      this.drawActors();
      if (this.herald) this.drawHerald();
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
      const x = g.act === 3 ? 730 : 760, y = g.act === 3 ? 396 : 370;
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
      const ctx = this.ctx, g = this.g;
      // panelled wall and floor
      ctx.fillStyle = '#5a3d2a'; ctx.fillRect(0, 0, W, 300);
      ctx.fillStyle = '#4a3020'; for (let x = 0; x < W; x += 64) ctx.fillRect(x, 0, 4, 300);
      ctx.fillStyle = '#3a2618'; ctx.fillRect(0, 292, W, 8);
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(0, 300, W, 100);
      ctx.fillStyle = '#6a4a2e'; for (let y = 300; y < H; y += 20) ctx.fillRect(0, y, W, 2);
      // windows
      for (const wx of [60, 800]) { ctx.fillStyle = '#9fc6e6'; ctx.fillRect(wx, 40, 90, 120); ctx.fillStyle = '#3a2618'; ctx.fillRect(wx + 43, 40, 4, 120); ctx.fillRect(wx, 98, 90, 4); ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 4; ctx.strokeRect(wx, 40, 90, 120); }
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
      seats.forEach((k, i) => {
        const x = 260 + i * 110, active = g.agenda.some((a) => a.by === k);
        const s = GP.sprite(GP.RIVALS[k].sprite, 3);
        const hop = active ? Math.abs(Math.sin(this.t * 6 + i)) * 4 : 0;
        ctx.drawImage(s, x - s.width / 2, 300 - s.height - hop);
        if (active) this.bubble(x, 238 - hop, i % 2 ? 'Point of order!' : 'One small change...');
      });
      ctx.fillStyle = '#6b3f1f'; ctx.fillRect(200, 296, 560, 26); ctx.fillStyle = '#4b2e1c'; ctx.fillRect(200, 318, 560, 6);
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

  GP.Renderer = Renderer;
})(typeof window !== 'undefined' ? window : globalThis);
