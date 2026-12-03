// Grail Pending: canvas map, drag and drop.
(function (root) {
  const GP = (root.GP = root.GP || {});
  const W = 960, H = 640, SCALE = 3;
  const SW = 12 * SCALE, SH = 16 * SCALE;

  const COL = {
    floor: '#e9dcc0', floorLine: '#dccba6', ink: '#3a2a1e', quiet: '#7a6650',
    desk: '#8a5a33', deskTop: '#a8743f', deskEdge: '#5e3b20',
    parchment: '#f6ecd2', seal: '#b3262e', gold: '#d9a521', blue: '#2f4f8f',
    grass: '#8fae5e', grassDark: '#7c9a4f', cobble: '#b9ad97',
    done: '#4f8a3a', warn: '#c9801e', bad: '#b3262e',
  };

  // Station layout (screen px).
  const LAYOUT = {
    grail: { x: 355, y: 14, w: 250, h: 116 },
    handles: { x: 89, y: 14, w: 142, h: 116 },
    bowl: { x: 75, y: 152, w: 170, h: 116 },
    stem: { x: 395, y: 152, w: 170, h: 116 },
    approval: { x: 715, y: 152, w: 170, h: 116 },
    gold: { x: 14, y: 290, w: 142, h: 116 },
    rim: { x: 164, y: 290, w: 142, h: 116 },
    gems: { x: 334, y: 290, w: 142, h: 116 },
    shaft: { x: 484, y: 290, w: 142, h: 116 },
    cert: { x: 654, y: 290, w: 142, h: 116 },
    cushion: { x: 804, y: 290, w: 142, h: 116 },
  };
  const YARD = { x: 8, y: 420, w: 600, h: 212 };
  const EXIT = { x: 616, y: 500, w: 84, h: 132 };
  const ANNEX = { x: 708, y: 420, w: 244, h: 212 };

  function slotRect(sid, i) {
    const r = LAYOUT[sid];
    const sw = 42, gap = 4, total = 3 * sw + 2 * gap;
    const x0 = r.x + (r.w - total) / 2;
    return { x: x0 + i * (sw + gap), y: r.y + 38, w: sw, h: 52 };
  }

  function yardSpot(i) {
    const cols = 12;
    return { x: YARD.x + 22 + (i % cols) * 47, y: YARD.y + 30 + Math.floor(i / cols) * 58 };
  }

  const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

  class Renderer {
    constructor(canvas, ui) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.ui = ui;
      this.pos = {}; // char id -> {x,y}
      this.drag = null;
      this.flyers = [];
      this.floaters = [];
      this.hoverSid = null;
      this.t = 0;
      this.bindInput();
    }

    setGame(g) { this.g = g; this.pos = {}; this.flyers = []; this.floaters = []; this.drag = null; }

    // ---------- input ----------
    toLocal(e) {
      const r = this.cv.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    }

    charAt(p) {
      // Topmost first: iterate reversed draw order.
      const list = this.g.chars.slice().reverse();
      for (const c of list) {
        const q = this.pos[c.id];
        if (q && p.x >= q.x - SW / 2 && p.x <= q.x + SW / 2 && p.y >= q.y - SH && p.y <= q.y) return c;
      }
      return null;
    }

    stationAt(p) {
      for (const sid of GP.STATION_ORDER) {
        const st = this.g.stations[sid];
        if (st.active && inside(p, LAYOUT[sid])) return sid;
      }
      return null;
    }

    bindInput() {
      const cv = this.cv;
      cv.addEventListener('pointerdown', (e) => {
        if (!this.g || this.g.state !== 'playing') return;
        const p = this.toLocal(e);
        const c = this.charAt(p);
        if (c) {
          this.drag = { id: c.id, start: p, moved: false, off: { x: this.pos[c.id].x - p.x, y: this.pos[c.id].y - p.y } };
          cv.setPointerCapture(e.pointerId);
          e.preventDefault();
          return;
        }
        const sid = this.stationAt(p);
        if (sid) this.ui.select({ kind: 'station', id: sid });
      });
      cv.addEventListener('pointermove', (e) => {
        const p = this.toLocal(e);
        this.mouse = p;
        if (this.drag) {
          if (Math.hypot(p.x - this.drag.start.x, p.y - this.drag.start.y) > 4) this.drag.moved = true;
          this.pos[this.drag.id] = { x: p.x + this.drag.off.x, y: p.y + this.drag.off.y };
          this.hoverSid = this.stationAt(p);
        } else {
          cv.style.cursor = this.charAt(p) ? 'grab' : this.stationAt(p) ? 'pointer' : 'default';
        }
      });
      const end = (e) => {
        if (!this.drag) return;
        const p = this.toLocal(e);
        const d = this.drag;
        this.drag = null;
        this.hoverSid = null;
        if (!d.moved) { this.ui.select({ kind: 'char', id: d.id }); return; }
        this.drop(d.id, p);
      };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
    }

    drop(id, p) {
      const g = this.g;
      if (inside(p, EXIT)) { this.ui.confirmDismiss(id); return; }
      const sid = this.stationAt(p);
      if (sid) {
        // Prefer the slot under the pointer, otherwise the first free one.
        let slot = -1;
        for (let i = 0; i < 3; i++) if (inside(p, slotRect(sid, i))) slot = i;
        const st = g.stations[sid];
        if (slot < 0 || (st.slots[slot] && st.slots[slot] !== id && st.slots.includes(null))) {
          const free = st.slots.indexOf(null);
          if (free >= 0) slot = free;
        }
        if (slot < 0) slot = 0;
        g.assign(id, sid, slot);
        this.ui.select({ kind: 'station', id: sid }, true);
        return;
      }
      g.assign(id, null);
    }

    // ---------- targets ----------
    targetOf(c, yardIndex) {
      if (c.at) {
        const st = this.g.stations[c.at];
        const r = slotRect(c.at, st.slots.indexOf(c.id));
        return { x: r.x + r.w / 2, y: r.y + r.h - 2 };
      }
      const s = yardSpot(yardIndex);
      return { x: s.x + SW / 2 - 4, y: s.y + SH };
    }

    // ---------- events ----------
    consumeEvents() {
      const g = this.g;
      while (g.events.length) {
        const e = g.events.shift();
        if (e.type === 'made') {
          const a = LAYOUT[e.sid];
          const b = e.to ? LAYOUT[e.to] : null;
          if (b) this.flyers.push({ x0: a.x + a.w / 2, y0: a.y + 10, x1: b.x + b.w / 2, y1: b.y + b.h - 10, t: 0, kind: e.sid });
          this.floaters.push({ x: a.x + a.w / 2, y: a.y - 6, text: 'APPROVED', color: COL.done, t: 0 });
          GP.sfx && GP.sfx('stamp');
        } else if (e.type === 'reject') {
          const a = LAYOUT[e.sid];
          this.floaters.push({ x: a.x + a.w / 2, y: a.y - 6, text: 'REJECTED', color: COL.bad, t: 0 });
          GP.sfx && GP.sfx('reject');
        } else if (e.type === 'spawn') {
          if (e.sid) { const a = LAYOUT[e.sid]; this.floaters.push({ x: a.x + a.w / 2, y: a.y - 6, text: '+PAPERWORK', color: COL.warn, t: 0 }); }
          GP.sfx && GP.sfx('spawn');
        } else if (e.type === 'abolish') {
          const a = LAYOUT[e.sid]; this.floaters.push({ x: a.x + a.w / 2, y: a.y - 6, text: 'ABOLISHED', color: COL.blue, t: 0 });
          GP.sfx && GP.sfx('abolish');
        } else if (e.type === 'promote') GP.sfx && GP.sfx('promote');
        else if (e.type === 'fall') GP.sfx && GP.sfx('fall');
        else if (e.type === 'decree') GP.sfx && GP.sfx('decree');
        else if (e.type === 'win') GP.sfx && GP.sfx('win');
        else if (e.type === 'lose') GP.sfx && GP.sfx('lose');
      }
    }

    // ---------- drawing ----------
    frame(dt) {
      const g = this.g, ctx = this.ctx;
      this.t += dt;
      this.consumeEvents();
      ctx.imageSmoothingEnabled = false;
      this.drawBackground();
      this.drawLinks();
      for (const sid of GP.STATION_ORDER) if (g.stations[sid].active) this.drawStation(sid);
      this.drawFlyers(dt);
      this.drawChars(dt);
      this.drawFloaters(dt);
    }

    drawBackground() {
      const ctx = this.ctx;
      ctx.fillStyle = COL.floor;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = COL.floorLine;
      for (let y = 0; y < 410; y += 24) for (let x = (y / 24) % 2 ? 0 : 24; x < W; x += 48) ctx.fillRect(x, y, 24, 1);
      for (let y = 0; y < 410; y += 24) ctx.fillRect(0, y, W, 1);
      // courtyard
      ctx.fillStyle = COL.cobble;
      ctx.fillRect(0, 412, W, H - 412);
      ctx.fillStyle = COL.grass;
      ctx.fillRect(YARD.x, YARD.y, YARD.w, YARD.h);
      ctx.fillStyle = COL.grassDark;
      for (let i = 0; i < 140; i++) {
        const x = YARD.x + ((i * 97) % YARD.w), y = YARD.y + ((i * 53) % YARD.h);
        ctx.fillRect(x, y, 3, 3);
      }
      this.label('COURTYARD  (idle knights gamble, idle villagers rest)', YARD.x + 8, YARD.y + 14, COL.ink, 'left');
      // exit door
      ctx.fillStyle = '#6b4a2e'; ctx.fillRect(EXIT.x, EXIT.y, EXIT.w, EXIT.h);
      ctx.fillStyle = '#4a321f'; ctx.fillRect(EXIT.x + 8, EXIT.y + 24, EXIT.w - 16, EXIT.h - 24);
      ctx.fillStyle = COL.gold; ctx.fillRect(EXIT.x + EXIT.w - 22, EXIT.y + 76, 6, 6);
      this.label('DISMISSAL', EXIT.x + EXIT.w / 2, EXIT.y + 12, COL.parchment, 'center');
      this.label('drag here', EXIT.x + EXIT.w / 2, EXIT.y + 22, '#e6d2a8', 'center', 13);
      // annex
      ctx.fillStyle = '#d9c9a7'; ctx.fillRect(ANNEX.x, ANNEX.y, ANNEX.w, ANNEX.h);
      ctx.strokeStyle = COL.deskEdge; ctx.lineWidth = 2; ctx.strokeRect(ANNEX.x + 1, ANNEX.y + 1, ANNEX.w - 2, ANNEX.h - 2);
      this.label('THE ANNEX', ANNEX.x + 8, ANNEX.y + 14, COL.ink, 'left');
      this.label('spawned staff: wages + red tape', ANNEX.x + 8, ANNEX.y + 28, COL.quiet, 'left', 14);
      const g = this.g;
      g.staffers.forEach((s, i) => {
        const x = ANNEX.x + 14 + (i % 5) * 46, y = ANNEX.y + 40 + Math.floor(i / 5) * 62;
        const bob = Math.sin(this.t * 2 + i) > 0.9 ? -2 : 0;
        ctx.drawImage(GP.sprite('clerk', SCALE), x, y + bob);
        // paper pile
        ctx.fillStyle = COL.parchment;
        const pile = 2 + ((i * 3) % 4);
        for (let k = 0; k < pile; k++) ctx.fillRect(x + 30, y + 40 - k * 3, 12, 2);
      });
      if (!g.staffers.length) this.label('(empty, for now)', ANNEX.x + ANNEX.w / 2, ANNEX.y + 110, COL.quiet, 'center', 16);
    }

    label(text, x, y, color, align, size, maxW) {
      const ctx = this.ctx;
      ctx.font = `${size || 16}px VT323, monospace`;
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      if (maxW) ctx.fillText(text, x, y, maxW); else ctx.fillText(text, x, y);
    }

    drawLinks() {
      const ctx = this.ctx, g = this.g;
      ctx.lineWidth = 3;
      for (const sid of GP.STATION_ORDER) {
        const st = g.stations[sid];
        if (!st.active || !st.def.parent) continue;
        const a = LAYOUT[sid], b = LAYOUT[st.def.parent];
        const ax = a.x + a.w / 2, ay = a.y, bx = b.x + b.w / 2, by = b.y + b.h;
        ctx.strokeStyle = g.isDone(sid) ? COL.done : '#b59d76';
        ctx.setLineDash(g.isDone(sid) ? [] : [6, 4]);
        ctx.beginPath();
        if (sid === 'handles') { ctx.moveTo(ax, a.y + a.h + 4); ctx.lineTo(bx, b.y); }
        else if (Math.abs(ax - bx) < 2) { ctx.moveTo(ax, ay); ctx.lineTo(bx, by); }
        else { const my = (ay + by) / 2; ctx.moveTo(ax, ay); ctx.lineTo(ax, my); ctx.lineTo(bx, my); ctx.lineTo(bx, by); }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    drawStation(sid) {
      const ctx = this.ctx, g = this.g, st = g.stations[sid], r = LAYOUT[sid];
      const status = g.status(sid);
      const selected = this.ui.selected && this.ui.selected.kind === 'station' && this.ui.selected.id === sid;
      // desk body
      ctx.fillStyle = COL.deskEdge; ctx.fillRect(r.x, r.y + 4, r.w, r.h);
      ctx.fillStyle = sid === 'grail' ? '#9a6a2c' : COL.desk; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = COL.deskTop; ctx.fillRect(r.x + 3, r.y + 3, r.w - 6, 16);
      // status border
      const border = { done: COL.done, rejecting: COL.bad, waiting: '#8d7b62', idle: COL.warn, working: COL.gold, inactive: '#555' }[status];
      ctx.strokeStyle = selected ? '#fff6d8' : border;
      ctx.lineWidth = selected ? 4 : 3;
      ctx.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
      if (this.drag && this.hoverSid === sid) {
        const c = g.char(this.drag.id);
        ctx.fillStyle = g.canWork(c, st) ? 'rgba(120,200,90,0.25)' : 'rgba(220,60,60,0.25)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      this.label(st.def.name, r.x + r.w / 2, r.y + 11, '#fff6d8', 'center', sid === 'grail' ? 18 : 16, r.w - 10);

      // process scrolls along the top-right, paper stacks grow with bureaucracy
      st.processes.forEach((p, i) => {
        const x = r.x + 6 + i * 15, y = r.y + 22;
        ctx.fillStyle = COL.parchment; ctx.fillRect(x, y, 12, 12);
        ctx.fillStyle = '#d6c39a'; ctx.fillRect(x, y, 12, 2); ctx.fillRect(x, y + 10, 12, 2);
        if (p.audited) { ctx.fillStyle = p.loadBearing ? COL.seal : '#8d8d8d'; ctx.fillRect(x + 4, y + 4, 4, 4); }
        else { ctx.fillStyle = COL.ink; ctx.font = '12px VT323, monospace'; ctx.textAlign = 'center'; ctx.fillText('?', x + 6, y + 7); }
        if (g.isRequired(sid, p.key)) { ctx.strokeStyle = COL.seal; ctx.lineWidth = 1; ctx.strokeRect(x - 0.5, y - 0.5, 13, 13); }
      });
      if (st.rejecting) {
        ctx.fillStyle = COL.bad; ctx.fillRect(r.x + r.w - 62, r.y + 22, 58, 13);
        this.label('REJECTING', r.x + r.w - 33, r.y + 29, '#fff', 'center', 14);
      }
      // slots
      for (let i = 0; i < 3; i++) {
        const s = slotRect(sid, i);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(s.x, s.y, s.w, s.h);
      }
      // progress
      const px = r.x + 8, py = r.y + 94, pw = r.w - 16;
      ctx.fillStyle = '#3d2817'; ctx.fillRect(px, py, pw, 7);
      const frac = st.reserved ? Math.min(1, st.progress / st.def.work) : status === 'done' ? 1 : 0;
      ctx.fillStyle = status === 'done' ? COL.done : st.rejecting ? COL.bad : COL.gold;
      ctx.fillRect(px, py, pw * frac, 7);
      // inputs / output line
      let line;
      if (status === 'done') line = st.def.kind === 'grail' ? 'COMPLETE' : 'quota met';
      else if (Object.keys(st.needs).length) line = Object.entries(st.needs).map(([k, n]) => `${GP.STATIONS[k].short} ${Math.min(st.buffer[k] || 0, n)}/${n}`).join('  ') + (st.reserved ? '  ▶' : '');
      else line = `need ${g.need(sid)} more`;
      if (status === 'idle' && !st.slots.some(Boolean)) line = 'nobody here';
      this.label(line, r.x + r.w / 2, r.y + 108, '#f3e3bf', 'center', 15, r.w - 8);
      if (sid === 'grail' && status !== 'done') {
        // the Grail itself, a little gold cup
        const cx = r.x + r.w - 20, cy = r.y + 30;
        ctx.fillStyle = COL.gold;
        ctx.fillRect(cx - 7, cy, 14, 4); ctx.fillRect(cx - 5, cy + 4, 10, 3); ctx.fillRect(cx - 1, cy + 7, 2, 5); ctx.fillRect(cx - 5, cy + 12, 10, 2);
      }
    }

    drawChars(dt) {
      const g = this.g, ctx = this.ctx;
      let yi = 0;
      const order = g.chars.slice().sort((a, b) => (this.drag && a.id === this.drag.id) - (this.drag && b.id === this.drag.id));
      for (const c of g.chars) {
        const target = this.targetOf(c, c.at ? 0 : yi++);
        if (!this.pos[c.id]) this.pos[c.id] = { x: target.x, y: target.y };
        if (!this.drag || this.drag.id !== c.id) {
          const p = this.pos[c.id];
          const k = Math.min(1, dt * 8);
          p.x += (target.x - p.x) * k;
          p.y += (target.y - p.y) * k;
        }
      }
      for (const c of order) {
        const p = this.pos[c.id];
        const st = c.at ? g.stations[c.at] : null;
        const working = st && g.canWork(c, st) && g.status(c.at) === 'working' && c.strike <= 0;
        const bob = working ? (Math.sin(this.t * 10 + c.id) > 0 ? -2 : 0) : 0;
        const wobble = c.type === 'drunkard' ? Math.sin(this.t * 3 + c.id) * 2 : 0;
        const x = Math.round(p.x - SW / 2 + wobble), y = Math.round(p.y - SH + bob);
        // shadow
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 6, Math.round(p.y) - 3, SW - 12, 4);
        ctx.globalAlpha = st && !g.canWork(c, st) ? 0.6 : 1;
        ctx.drawImage(GP.sprite(c.type, SCALE), x, y);
        ctx.globalAlpha = 1;
        if (st && !g.canWork(c, st)) this.label('✗', x + SW - 2, y + 4, COL.bad, 'center', 18);
        if (c.strike > 0) this.label('STRIKE', x + SW / 2, y - 4, COL.bad, 'center', 14);
        // vice bar
        const vb = Math.min(1, c.vice / 100);
        if (vb > 0.05) {
          ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x + 2, y + SH + 1, SW - 4, 3);
          ctx.fillStyle = vb > 0.75 ? COL.bad : vb > 0.45 ? COL.warn : '#c9b27a';
          ctx.fillRect(x + 2, y + SH + 1, (SW - 4) * vb, 3);
        }
        const selected = this.ui.selected && this.ui.selected.kind === 'char' && this.ui.selected.id === c.id;
        if (selected) { ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 2; ctx.strokeRect(x - 2, y - 2, SW + 4, SH + 8); }
      }
      // barks drawn last so they sit on top
      for (const c of g.chars) if (c.bark) this.drawBubble(c.bark.text, this.pos[c.id].x, this.pos[c.id].y - SH - 6);
    }

    drawBubble(text, x, y) {
      const ctx = this.ctx;
      ctx.font = '15px VT323, monospace';
      const w = Math.min(220, ctx.measureText(text).width + 12);
      const bx = Math.max(4, Math.min(W - w - 4, x - w / 2)), by = Math.max(2, y - 18);
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(bx, by, w, 18);
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.strokeRect(bx + 0.5, by + 0.5, w - 1, 17);
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(x - 3, by + 17, 6, 4);
      ctx.fillStyle = COL.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + 6, by + 9, w - 12);
    }

    drawFlyers(dt) {
      const ctx = this.ctx;
      this.flyers = this.flyers.filter((f) => (f.t += dt) < 0.9);
      for (const f of this.flyers) {
        const k = f.t / 0.9;
        const x = f.x0 + (f.x1 - f.x0) * k, y = f.y0 + (f.y1 - f.y0) * k - Math.sin(k * Math.PI) * 40;
        ctx.fillStyle = COL.parchment; ctx.fillRect(x - 6, y - 5, 12, 10);
        ctx.fillStyle = COL.seal; ctx.fillRect(x - 2, y - 1, 4, 4);
      }
    }

    drawFloaters(dt) {
      this.floaters = this.floaters.filter((f) => (f.t += dt) < 1.6);
      for (const f of this.floaters) {
        this.ctx.globalAlpha = 1 - f.t / 1.6;
        this.label(f.text, f.x, f.y - f.t * 24, f.color, 'center', 20);
      }
      this.ctx.globalAlpha = 1;
    }
  }

  GP.Renderer = Renderer;
  GP.CANVAS = { W, H };
})(typeof window !== 'undefined' ? window : globalThis);
