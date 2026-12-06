// Grail Pending: placeholder pixel sprites, drawn from text maps.
(function (root) {
  const GP = (root.GP = root.GP || {});

  // 12 x 16 body. Letters are palette keys, '.' is transparent.
  const BODY = [
    '............',
    '............',
    '............',
    '............',
    '...SSSSSS...',
    '...SESSES...',
    '...SSSSSS...',
    '....SSSS....',
    '..BBBBBBBB..',
    '.BBBBAABBBB.',
    '.SBBBAABBBS.',
    '.SBBBBBBBBS.',
    '..BBBBBBBB..',
    '...LL..LL...',
    '...LL..LL...',
    '..FFF..FFF..',
  ];

  // Head pieces drawn over the first rows.
  const HEADS = {
    hair:   ['............', '............', '...HHHHHH...', '..HHHHHHHH..', '..H......H..'],
    helm:   ['............', '....HHHH....', '...HHHHHH...', '...HHHHHH...', '...HVVVVH...', '...HSSSSH...'],
    crown:  ['...C.CC.C...', '...CCCCCC...', '...HHHHHH...', '..HHHHHHHH..', '..H......H..'],
    messy:  ['............', '..H..H..H...', '...HHHHHH...', '..HHHHHHHH..', '..H......H..'],
    straw:  ['............', '............', '....HHHH....', '.HHHHHHHHHH.', '............'],
    cap:    ['............', '............', '...HHHHHH...', '..HHHHHHHHH.', '............'],
    grey:   ['............', '............', '...HHHHHH...', '..HHHHHHHH..', '..H.H..H.H..'],
    band:   ['............', '............', '...HHHHHH...', '..HHHHHHHHH.', '...........H'],
    clerk:  ['............', '...HHHHHH...', '...HHHHHH...', '..HHHHHHHH..', '............'],
    quiff:  ['...HHHHHH...', '..HHHHHHHHH.', '.HHHHHHHHHHH', '..HHHHHHHHHH', '...H.....HH.'],
    wild:   ['.H..H..H..H.', '..HHHHHHHH..', '.HHHHHHHHHH.', 'HHH......HHH', '.H........H.'],
  };

  // Extra pixels: [x, y, key]
  const EXTRAS = {
    drunkNose: [[6, 6, 'R']],
    mug: [[11, 9, 'M'], [11, 10, 'M'], [10, 9, 'W']],
    sword: [[0, 6, 'V'], [0, 7, 'V'], [0, 8, 'V'], [0, 9, 'G']],
    pitchfork: [[11, 3, 'K'], [10, 3, 'K'], [11, 4, 'K'], [11, 5, 'K'], [11, 6, 'K'], [11, 7, 'K'], [11, 8, 'K'], [11, 9, 'K'], [11, 10, 'K']],
    hammer: [[11, 8, 'V'], [10, 8, 'V'], [11, 9, 'K'], [11, 10, 'K']],
    scroll: [[10, 10, 'P'], [11, 10, 'P'], [10, 11, 'P'], [11, 11, 'P']],
    derp: [[4, 5, 'S'], [5, 5, 'E'], [6, 7, 'W']],
    lefthammer: [[0, 8, 'V'], [1, 8, 'V'], [0, 9, 'K'], [0, 10, 'K']],
    chain: [[4, 9, 'A'], [5, 10, 'A'], [6, 10, 'A'], [7, 9, 'A'], [5, 11, 'M'], [6, 11, 'M']],
    purse: [[11, 10, 'M'], [10, 11, 'M'], [11, 11, 'M'], [11, 9, 'K']],
    apron: [[4, 10, 'A'], [5, 11, 'A'], [6, 11, 'A'], [7, 10, 'A'], [4, 11, 'A'], [7, 11, 'A'], [4, 12, 'A'], [5, 12, 'A'], [6, 12, 'A'], [7, 12, 'A']],
  };

  const SKIN = '#f1c9a0', EYE = '#2b1d16', BOOT = '#3b2a20';
  const DEFS = {
    squire:     { head: 'hair',  pal: { H: '#7a4a24', B: '#b3332e', A: '#c9c9c9', L: '#5c4030' }, extras: ['sword'] },
    knight:     { head: 'helm',  pal: { H: '#a7adb5', V: '#3d4450', B: '#a7adb5', A: '#c0302b', L: '#6f7680' }, extras: ['sword'] },
    aristocrat: { head: 'crown', pal: { H: '#d8b36a', C: '#f2c230', B: '#6c3b8f', A: '#f2c230', L: '#3c2450' } },
    drunkard:   { head: 'messy', pal: { H: '#7a4a24', B: '#8a5a52', A: '#6f5a40', L: '#5c4030', R: '#d23b3b', M: '#a9773b', W: '#f6f0d8' }, extras: ['drunkNose', 'mug'] },
    peasant:    { head: 'straw', pal: { H: '#e2c25c', B: '#5e8c3a', A: '#7b5a32', L: '#6b4d2c' } },
    craftsman:  { head: 'cap',   pal: { H: '#6b3f1f', B: '#4f7a33', A: '#c79a5b', L: '#4a3520', V: '#8d949c', K: '#6b4d2c' }, extras: ['apron', 'hammer'] },
    artisan:    { head: 'grey',  pal: { H: '#c7c7c7', B: '#2f5d32', A: '#f2c230', L: '#3a2c1c', V: '#f2c230', K: '#6b4d2c' }, extras: ['apron', 'hammer'] },
    rebel:      { head: 'band',  pal: { H: '#c23a2b', B: '#5e8c3a', A: '#7b5a32', L: '#6b4d2c', K: '#8b6a3c' }, extras: ['pitchfork'] },
    mad:        { head: 'wild',  pal: { H: '#e8e3d0', B: '#7d5a8c', A: '#d9a521', L: '#5c4030', K: '#8b6a3c' }, extras: ['pitchfork'] },
    child:      { head: 'hair',  pal: { H: '#a0602c', B: '#d9b44a', A: '#c08a2e', L: '#6b4d2c' } },
    oaf:        { head: 'grey',  pal: { H: '#d8d0c0', B: '#7a5a2c', A: '#4a3520', L: '#3a2c1c', K: '#8b6a3c', W: '#bfe3ff' }, extras: ['derp', 'pitchfork'] },
    lefty:      { head: 'cap',   pal: { H: '#2f5d32', B: '#b5762a', A: '#e8d27a', L: '#4a3520', V: '#8d949c', K: '#6b4d2c' }, extras: ['lefthammer'] },
    posh:       { head: 'quiff', pal: { H: '#5a3a22', B: '#2c3e70', A: '#f2c230', L: '#1d2540', M: '#e0b030', K: '#6b4d2c' }, extras: ['chain', 'purse'] },
    clerk:      { head: 'clerk', pal: { H: '#26222b', B: '#26222b', A: '#f6f0d8', L: '#1a171e', P: '#f6f0d8' }, extras: ['scroll'] },
  };

  const cache = {};
  GP.SPRITE_W = 12;
  GP.SPRITE_H = 16;

  GP.sprite = function (type, scale) {
    const k = type + '@' + scale;
    if (cache[k]) return cache[k];
    const def = DEFS[type] || DEFS.clerk;
    const rows = BODY.map((r) => r.split(''));
    const head = HEADS[def.head] || [];
    head.forEach((r, y) => r.split('').forEach((ch, x) => { if (ch !== '.') rows[y][x] = ch; }));
    for (const e of def.extras || []) for (const [x, y, ch] of EXTRAS[e]) rows[y][x] = ch;
    const pal = Object.assign({ S: SKIN, E: EYE, F: BOOT, G: '#7b5a32', V: '#c9cdd3', K: '#6b4d2c', P: '#f6f0d8' }, def.pal);
    const c = document.createElement('canvas');
    c.width = 12 * scale; c.height = 16 * scale;
    const ctx = c.getContext('2d');
    // 1px dark outline for readability
    const filled = (x, y) => rows[y] && rows[y][x] && rows[y][x] !== '.';
    ctx.fillStyle = 'rgba(30,20,15,0.55)';
    for (let y = 0; y < 16; y++) for (let x = 0; x < 12; x++) {
      if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) ctx.fillRect(x * scale, y * scale, scale, scale);
    }
    for (let y = 0; y < 16; y++) for (let x = 0; x < 12; x++) {
      const ch = rows[y][x];
      if (ch === '.') continue;
      ctx.fillStyle = pal[ch] || '#ff00ff';
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
    cache[k] = c;
    return c;
  };
})(typeof window !== 'undefined' ? window : globalThis);
