// Grail Pending: painted pixel-art backdrops, generated once at half resolution (480x200) and scaled up 2x.
// Layers: banded sky, cumulus clouds, snowy mountains, the King's castle, hills, treeline, meadow, rocks.
(function (root) {
  const GP = (root.GP = root.GP || {});
  const BW = 480, BH = 200, HORIZON = 128;

  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  const PAL = {
    day: {
      sky: ['#2f78d0', '#4f9be0', '#7fbcec', '#b4dcf6'], cloud: ['#ffffff', '#eef5fc', '#cfe0f2', '#9fbfe0'],
      mount: ['#7d93bd', '#5f76a3', '#4b5f8a'], snow: ['#f6f9ff', '#cfdcf0'], far: '#8fb0a8',
      castle: ['#8a8f9a', '#6b707c', '#4c505a', '#2e3138'], flag: '#c8283a',
      hill: ['#7fb35a', '#5e9a48', '#3f7a3a'], tree: ['#9cd060', '#5fa043', '#3a7a34', '#23552a'],
      grass: ['#86c35a', '#74b24c', '#62a043', '#4f8a3a'], path: ['#e2cf9a', '#c9b27a'], rock: ['#a7a9ae', '#7d8088', '#565a63', '#3a3d44'],
    },
    dusk: {
      sky: ['#1e1a44', '#4a2e6a', '#a04a6e', '#f09060'], cloud: ['#ffd0a8', '#f0a490', '#b86a8a', '#5e3e6e'],
      mount: ['#5a4a7a', '#43386a', '#302852'], snow: ['#f0c8d8', '#a88cb8'], far: '#4e4a6a',
      castle: ['#4a4560', '#3a354e', '#2a263a', '#1a1726'], flag: '#a02040',
      hill: ['#3a5a48', '#2c4a3c', '#213a30'], tree: ['#4a7048', '#33553a', '#24402c', '#172a1e'],
      grass: ['#4a6a3a', '#3f5e34', '#34512d', '#2a4426'], path: ['#7a6450', '#5e4c3c'], rock: ['#6e6a7a', '#555264', '#3e3b4c', '#2a2836'],
    },
  };

  // Seasons: overrides on top of the day palette; at dusk they are tinted toward the night sky.
  const SEASON = {
    spring: { tree: ['#a8dc68', '#6cb048', '#3e8436', '#255c2c'], blossom: ['#ffe0ec', '#f4b0cc', '#d4789e', '#8a4a6a'], grass: ['#96d466', '#80c055', '#6aac48', '#559540'], hill: ['#8cc462', '#68a84e', '#468440'], flowers: 120 },
    summer: { flowers: 50 },
    autumn: { tree: ['#f6c850', '#e48a30', '#b8502a', '#6a2e1e'], alt: ['#ecd264', '#c8a038', '#8a7a2a', '#4a4a20'], grass: ['#a8b058', '#94a04c', '#7e8c42', '#68763a'], hill: ['#b8a050', '#9a8840', '#7a6a34'], path: ['#c8a870', '#a88a58'], flowers: 0, cloud: ['#fff4e4', '#f4e0c8', '#d8c0a4', '#b09880'], sky: ['#3f7ab8', '#6a9ccc', '#a8c4dc', '#e8d8bc'] },
    winter: { tree: ['#f4f8ff', '#3a6a50', '#24503c', '#163626'], grass: ['#f4f8ff', '#e6eef8', '#d4e0ee', '#b8c8dc'], hill: ['#f4f8ff', '#dfe8f4', '#c4d2e4'], path: ['#c8c0b0', '#a8a090'], sky: ['#5a7aa4', '#7f9cc0', '#a8bed8', '#d4e0ec'], cloud: ['#f4f6fa', '#dde4ee', '#bcc8d8', '#94a4bc'], mount: ['#a4b4d0', '#8494b4', '#66769a'], flowers: 0, snowy: true },
  };
  function palette(kind, season) {
    const base = PAL[kind], o = SEASON[season] || {};
    const p = Object.assign({}, base);
    const tint = (arr) => kind === 'dusk' ? arr.map((h) => { const c = mix(hex(h), hex('#2a2050'), 0.5); return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''); }) : arr;
    for (const k of ['tree', 'grass', 'hill', 'path', 'mount', 'blossom', 'alt']) if (o[k]) p[k] = tint(o[k]);
    if (kind === 'day') for (const k of ['sky', 'cloud']) if (o[k]) p[k] = o[k];
    p.flowers = o.flowers == null ? 50 : o.flowers; p.snowy = !!o.snowy;
    return p;
  }

  function paint(kind, season) {
    const p = palette(kind, season);
    const sky = document.createElement('canvas'); sky.width = BW; sky.height = BH;
    const land = document.createElement('canvas'); land.width = BW; land.height = BH;
    const sd = sky.getContext('2d').createImageData(BW, BH), ld = land.getContext('2d').createImageData(BW, BH);
    const put = (img, x, y, c) => { if (x < 0 || y < 0 || x >= BW || y >= BH) return; const i = (y * BW + x) * 4; img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255; };
    const P = (h) => hex(h);

    // sky: four bands with ordered dithering between them
    const bands = p.sky.map(P);
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const t = Math.min(1, y / (HORIZON + 10)) * (bands.length - 1);
      const i = Math.floor(t), f = t - i;
      const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]][y % 4][x % 4] / 16;
      put(sd, x, y, bands[Math.min(bands.length - 1, f > bayer ? i + 1 : i)]);
    }
    // stars at dusk
    if (kind === 'dusk') for (let i = 0; i < 70; i++) { const x = Math.floor(hash(i, 1) * BW), y = Math.floor(hash(i, 2) * 70); put(sd, x, y, P(hash(i, 3) > 0.7 ? '#ffffff' : '#c8b8f0')); }
    // cumulus clouds: clusters of circles, lit from the top left
    const cl = p.cloud.map(P);
    const clouds = kind === 'day'
      ? [[60, 52, 1.2], [180, 30, 0.8], [300, 60, 1.4], [420, 38, 1.0], [520, 55, 0.9]]
      : [[80, 70, 1.0], [260, 82, 1.3], [430, 66, 0.9]];
    for (const [cx, cy, sc] of clouds) {
      const puffs = [];
      for (let k = 0; k < 7; k++) puffs.push([cx + (hash(cx, k) - 0.5) * 70 * sc, cy + (hash(cy, k) - 0.6) * 14 * sc, (8 + hash(k, cx) * 12) * sc]);
      for (let y = Math.floor(cy - 40 * sc); y < cy + 22 * sc; y++) for (let x = Math.floor(cx - 70 * sc); x < cx + 70 * sc; x++) {
        let best = -1;
        for (const [px, py, r] of puffs) { const d = Math.hypot(x - px, (y - py) * 1.2); if (d < r) best = Math.max(best, (py - y) / r + (px - x) / r * 0.4); }
        if (best < -0.99) continue;
        if (y > cy + 10 * sc) continue; // flat bottoms
        const flat = y > cy + 4 * sc;
        const c = flat ? cl[3] : best > 0.45 ? cl[0] : best > 0.05 ? cl[1] : best > -0.4 ? cl[2] : cl[3];
        put(sd, ((Math.floor(x) % BW) + BW) % BW, y, c);
      }
    }

    // far, misty range
    const far = P(p.far);
    for (let x = 0; x < BW; x++) { const h = HORIZON - 18 - Math.sin(x / 23) * 4 - Math.sin(x / 9 + 2) * 2; for (let y = Math.floor(h); y < HORIZON + 6; y++) put(ld, x, y, mix(far, bands[3], 0.35)); }
    // snowy mountains: triangular peaks summed
    const peaks = kind === 'day' ? [[40, 50], [120, 70], [205, 46], [330, 62], [400, 44], [470, 58]] : [[60, 62], [170, 74], [290, 58], [420, 70]];
    const ridgeP = (x) => { let m = HORIZON, at = 0; for (const [px, ph] of peaks) { const v = ph + Math.abs(x - px) * 1.05 + Math.sin(x * 0.7 + px) * 1.5; if (v < m) { m = v; at = px; } } return [m, at]; };
    const ridge = (x) => ridgeP(x)[0];
    const mc = p.mount.map(P), sn = p.snow.map(P);
    for (let x = 0; x < BW; x++) {
      const [r, px] = ridgeP(x), lit = x <= px;
      for (let y = Math.floor(r); y < HORIZON; y++) {
        const depth = y - r;
        const snowLine = 22 + hash(x, 7) * 6;
        let c;
        if ((y < HORIZON - 38 || p.snowy) && depth < snowLine + (p.snowy ? 18 : 0)) c = lit ? sn[0] : sn[1];
        else c = lit ? mc[0] : depth > 30 ? mc[2] : mc[1];
        if (!lit && (x + y) % 11 === 0 && depth > 6) c = mc[2];
        if (lit && (x - y) % 13 === 0 && depth > 26) c = mc[1];
        put(ld, x, y, c);
      }
    }
    // the King's castle on the horizon
    const cc = p.castle.map(P), flag = P(p.flag);
    const rect = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(ld, x, y, c); };
    const tower = (x0, w, top) => {
      for (let y = top; y < HORIZON + 4; y++) for (let x = x0; x < x0 + w; x++) {
        const brick = ((y >> 1) % 2 ? x + 1 : x) % 3 === 0 && y % 2 === 0;
        put(ld, x, y, x - x0 < 2 ? cc[0] : brick ? cc[2] : cc[1]);
      }
      for (let x = x0 - 1; x < x0 + w + 1; x += 2) rect(x, top - 2, 1, 2, cc[1]);
      rect(x0 + Math.floor(w / 2), top + 6, 1, 3, cc[3]);
      rect(x0 + Math.floor(w / 2), top - 10, 1, 8, cc[3]); rect(x0 + Math.floor(w / 2) + 1, top - 10, 4, 3, flag);
    };
    const cx0 = kind === 'day' ? 300 : 320;
    rect(cx0 - 6, HORIZON - 14, 86, 18, cc[1]);
    for (let x = cx0 - 6; x < cx0 + 80; x += 3) rect(x, HORIZON - 16, 2, 2, cc[1]);
    tower(cx0 - 12, 8, HORIZON - 28); tower(cx0 + 18, 10, HORIZON - 44); tower(cx0 + 46, 8, HORIZON - 32); tower(cx0 + 78, 8, HORIZON - 26);
    for (let x = cx0; x < cx0 + 76; x += 9) rect(x, HORIZON - 8, 1, 3, cc[3]);

    // rolling hills
    const hc = p.hill.map(P);
    void hc;
    for (let x = 0; x < BW; x++) {
      const h = HORIZON - 4 - Math.sin(x / 40) * 5 - Math.sin(x / 17 + 1) * 2;
      for (let y = Math.floor(h); y < HORIZON + 14; y++) put(ld, x, y, y - h < 2 ? hc[0] : hash(x, y) > 0.8 ? hc[2] : hc[1]);
    }
    // treeline: round crowns lit from the top left
    const bl = p.blossom ? p.blossom.map(P) : null, al = p.alt ? p.alt.map(P) : null;
    const crown = (cx, cy, r) => {
      const tc = (bl && hash(cx, r) > 0.6) ? bl : (al && hash(cx, r) > 0.55) ? al : p.tree.map(P);
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy * 1.1);
        if (d > r + (hash(x, y) - 0.5) * 1.6) continue;
        const l = (-dx - dy) / r;
        put(ld, x, y, l > 0.7 ? tc[0] : l > 0 ? tc[1] : l > -0.6 ? tc[2] : tc[3]);
      }
      rect(cx, cy + r, 2, 3, P('#4a3020'));
    };
    for (let i = 0; i < 40; i++) { const x = Math.floor(hash(i, 11) * BW), r = 4 + Math.floor(hash(i, 12) * 4); crown(x, HORIZON + 8 - r + Math.floor(hash(i, 13) * 4), r); }
    // a thick wood on the right, where Odo chops
    for (let i = 0; i < 16; i++) { const x = 390 + Math.floor(hash(i, 21) * 95), r = 7 + Math.floor(hash(i, 22) * 7); crown(x, HORIZON + 4 + Math.floor(hash(i, 23) * 22), r); }
    // meadow
    const gc = p.grass.map(P);
    for (let y = HORIZON + 12; y < BH; y++) for (let x = 0; x < BW; x++) {
      if (ld.data[(y * BW + x) * 4 + 3]) continue;
      const t = (y - HORIZON - 12) / (BH - HORIZON - 12);
      const n = hash(x >> 1, y >> 1);
      let c = gc[t < 0.3 ? 0 : t < 0.65 ? 1 : 2];
      if (n > 0.86) c = gc[Math.max(0, (t < 0.3 ? 0 : t < 0.65 ? 1 : 2) - 1)];
      if (n < 0.08) c = gc[3];
      put(ld, x, y, c);
    }
    // grass tufts and flowers
    for (let i = 0; i < 260; i++) { const x = Math.floor(hash(i, 31) * BW), y = HORIZON + 16 + Math.floor(hash(i, 32) * (BH - HORIZON - 16)); put(ld, x, y, gc[3]); put(ld, x + 1, y - 1, gc[3]); }
    if (p.snowy) for (let i = 0; i < 260; i++) { const x = Math.floor(hash(i, 31) * BW), y = HORIZON + 16 + Math.floor(hash(i, 32) * (BH - HORIZON - 16)); put(ld, x, y, gc[2]); put(ld, x + 1, y - 1, gc[1]); }
    const fl = kind === 'day' ? p.flowers : Math.floor(p.flowers / 3);
    for (let i = 0; i < fl; i++) { const x = Math.floor(hash(i, 41) * BW), y = HORIZON + 20 + Math.floor(hash(i, 42) * 70); put(ld, x, y, P(hash(i, 43) > 0.66 ? '#fff6c8' : hash(i, 43) > 0.33 ? '#f0a0c0' : '#b8a0f0')); }
    // dirt road from the left, winding to the castle
    const pc = p.path.map(P);
    for (let y = HORIZON + 12; y < BH; y++) {
      const t = (y - HORIZON - 12) / (BH - HORIZON - 12);
      const cx = 60 + Math.sin(t * 2.2) * 30 - t * 40, w = 3 + t * 14;
      for (let x = Math.floor(cx - w); x < cx + w; x++) put(ld, x, y, hash(x, y) > 0.85 ? pc[1] : pc[0]);
    }
    // rocks in the corners
    const rc = p.rock.map(P);
    const rock = (cx, cy, r) => {
      for (let y = cy - r; y <= cy + r * 0.6; y++) for (let x = cx - r; x <= cx + r; x++) {
        const dx = x - cx, dy = y - cy;
        if (Math.hypot(dx, dy * 1.3) > r + (hash(x, y) - 0.5) * 2) continue;
        const l = (-dx * 0.6 - dy) / r;
        put(ld, x, y, l > 0.6 ? rc[0] : l > 0 ? rc[1] : l > -0.5 ? rc[2] : rc[3]);
      }
    };
    rock(10, 196, 18); rock(34, 192, 10); rock(470, 194, 16); rock(448, 197, 9);

    sky.getContext('2d').putImageData(sd, 0, 0);
    land.getContext('2d').putImageData(ld, 0, 0);
    return { sky, land };
  }

  function office() {
    const c = document.createElement('canvas'); c.width = BW; c.height = BH;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    // stone wall
    const img = x.createImageData(BW, BH);
    const stone = ['#9a9ca4', '#8a8d96', '#7a7d87', '#6a6d77'].map(hex), mortar = hex('#4e5058');
    for (let y = 0; y < 150; y++) for (let xx = 0; xx < BW; xx++) {
      const row = Math.floor(y / 8), off = row % 2 ? 6 : 0, col = Math.floor((xx + off) / 12);
      const edge = y % 8 === 0 || (xx + off) % 12 === 0;
      let c2 = edge ? mortar : stone[Math.floor(hash(col, row) * 3) + (y % 8 === 1 ? -0 : 0)];
      if (!edge && y % 8 === 1) c2 = mix(c2, [255, 255, 255], 0.12);
      if (!edge && hash(xx, y) > 0.95) c2 = stone[3];
      const i = (y * BW + xx) * 4; img.data[i] = c2[0]; img.data[i + 1] = c2[1]; img.data[i + 2] = c2[2]; img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    // tall arched windows that look out on the day landscape
    const day = GP.backdrop('day');
    for (const wx of [24, 396]) {
      x.save();
      x.beginPath(); x.moveTo(wx, 120); x.lineTo(wx, 38); x.arc(wx + 30, 38, 30, Math.PI, 0); x.lineTo(wx + 60, 120); x.closePath(); x.clip();
      x.drawImage(day.sky, wx * 0.6, 20, 120, 120, wx, 8, 60, 112);
      x.drawImage(day.land, wx * 0.6 + 60, 40, 120, 160, wx - 10, 20, 80, 110);
      x.restore();
      x.fillStyle = '#3a2618'; x.fillRect(wx + 29, 8, 2, 112); x.fillRect(wx, 70, 60, 2);
      x.strokeStyle = '#d4a548'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(wx, 120); x.lineTo(wx, 38); x.arc(wx + 30, 38, 30, Math.PI, 0); x.lineTo(wx + 60, 120); x.closePath(); x.stroke();
      x.fillStyle = '#6a6d77'; x.fillRect(wx - 4, 120, 68, 5);
    }
    // royal banners
    for (const bx of [112, 352]) {
      x.fillStyle = '#c8283a'; x.fillRect(bx, 8, 18, 70); x.beginPath(); x.moveTo(bx, 78); x.lineTo(bx + 9, 88); x.lineTo(bx + 18, 78); x.fill();
      x.fillStyle = '#8a1424'; x.fillRect(bx + 14, 8, 4, 70);
      x.fillStyle = '#f2c230'; x.fillRect(bx, 8, 18, 2); x.fillRect(bx + 7, 30, 4, 14); x.fillRect(bx + 3, 34, 12, 4);
      x.fillStyle = '#5a3a20'; x.fillRect(bx - 3, 6, 24, 3);
    }
    // wooden floor and the red carpet
    for (let y = 150; y < BH; y++) for (let xx = 0; xx < BW; xx++) {
      const plank = Math.floor(y / 6), seam = y % 6 === 0 || (xx + plank * 17) % 48 === 0;
      x.fillStyle = seam ? '#4a2e18' : ['#8a5a32', '#7e5230', '#93613a'][plank % 3];
      x.fillRect(xx, y, 1, 1);
    }
    x.fillStyle = '#3a2618'; x.fillRect(0, 146, BW, 4);
    x.fillStyle = '#9a1c26'; x.fillRect(200, 150, 80, 50); x.fillStyle = '#f2c230'; x.fillRect(200, 150, 2, 50); x.fillRect(278, 150, 2, 50);
    return { sky: null, land: c };
  }

  const cache = {};
  GP.backdrop = function (kind) {
    // kind: 'day', 'dusk', 'day:winter', 'dusk:autumn', ... or 'office'
    if (!cache[kind]) { const [k, season] = kind.split(':'); cache[kind] = k === 'office' ? office() : paint(k, season || 'summer'); }
    return cache[kind];
  };
})(typeof window !== 'undefined' ? window : globalThis);
