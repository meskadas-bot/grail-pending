// Grail Pending sound effects, synthesised live with Web Audio (no files).
// GP.sfx(kind, n): n varies the pitch, so a hand being dealt sounds like a riffle, not one sound repeated.
(function () {
  const GP = (window.GP = window.GP || {});
  let ctx = null, out = null, noise = null;
  function init() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { return false; }
  }
  const now = () => ctx.currentTime;
  function gainEnv(t, peak, a, dec) {
    const g = ctx.createGain(); g.connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    return g;
  }
  function tone(type, f, t, peak, dec, f2, a) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dec);
    o.connect(gainEnv(t, peak, a || 0.004, dec)); o.start(t); o.stop(t + dec + 0.1);
  }
  function hiss(t, peak, dec, type, f, f2, q) {
    const s = ctx.createBufferSource(); s.buffer = noise;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dec); fl.Q.value = q || 1;
    s.connect(fl); fl.connect(gainEnv(t, peak, 0.004, dec)); s.start(t, Math.random() * 0.5); s.stop(t + dec + 0.1);
  }
  // a struck bell: inharmonic partials, slightly detuned pairs for shimmer
  function bell(f, t, peak, dec) {
    [[1, 1], [2.0, 0.5], [2.76, 0.42], [4.07, 0.25], [5.4, 0.16]].forEach(([r, v], i) => {
      tone('sine', f * r, t, peak * v, dec / (1 + i * 0.5));
      tone('sine', f * r * 1.004, t, peak * v * 0.6, dec / (1 + i * 0.6));
    });
  }
  const SOUNDS = {
    // a card snapping off the deck into your hand
    draw(t, n) { const k = 1 + (n % 5) * 0.09; hiss(t, 0.22, 0.07, 'bandpass', 2600 * k, 5200 * k, 1.4); tone('triangle', 900 * k, t + 0.01, 0.05, 0.05); },
    // a card slapped onto the table
    play(t) { hiss(t, 0.3, 0.08, 'lowpass', 1800, 500); tone('sine', 170, t, 0.25, 0.12, 70); },
    // swinging a card at the Trouble: a short steel clash
    fight(t, n) { const k = 1 + (n % 3) * 0.06; hiss(t, 0.25, 0.09, 'highpass', 3500); [1870, 2630, 3920].forEach((f, i) => tone('sine', f * k, t, 0.09 / (i + 1), 0.28)); tone('sine', 140, t, 0.22, 0.1, 60); },
    block(t) { tone('sine', 230, t, 0.3, 0.12, 160); hiss(t, 0.15, 0.06, 'bandpass', 900); },
    drivenoff(t) { [523, 659, 784, 1047].forEach((f, i) => { tone('triangle', f, t + i * 0.07, 0.16, 0.35); tone('square', f, t + i * 0.07, 0.025, 0.2); }); },
    hurt(t) { tone('sine', 120, t, 0.45, 0.3, 45); hiss(t, 0.2, 0.18, 'lowpass', 900, 200); },
    bad(t) { tone('square', 150, t, 0.06, 0.16, 110); },
    good(t) { tone('triangle', 784, t, 0.12, 0.18); tone('triangle', 1175, t + 0.08, 0.12, 0.3); },
    turn(t) { hiss(t, 0.18, 0.22, 'bandpass', 1200, 3800, 0.8); },
    stamp(t) { tone('sine', 110, t, 0.4, 0.15, 55); hiss(t, 0.25, 0.05, 'lowpass', 700); },
    curse(t) { tone('sawtooth', 98, t, 0.06, 0.5, 92); tone('sawtooth', 104, t, 0.06, 0.5, 97); },
    // opening a pack card: an ordinary one
    flip(t, n) { hiss(t, 0.22, 0.12, 'bandpass', 1500, 4200, 0.9); tone('triangle', [784, 880, 988, 1047][n % 4], t + 0.05, 0.12, 0.4); },
    // a rare one: a heavy clunk landing, then a bright ringing chime (a loot-drop "you got something good")
    rare(t) {
      tone('sine', 75, t, 0.5, 0.22, 40); hiss(t, 0.3, 0.1, 'lowpass', 600, 150);
      bell(1568, t + 0.07, 0.2, 1.8); bell(2093, t + 0.16, 0.12, 1.5);
      for (let i = 0; i < 6; i++) tone('sine', 3800 + Math.random() * 3000, t + 0.18 + i * 0.06, 0.03, 0.15);
    },
    // hovering a face-down rare: a faint rising shimmer
    hover(t) { tone('sine', 900, t, 0.04, 0.35, 1800, 0.08); },
    victory(t) { [[523, 659, 784], [587, 740, 880], [784, 988, 1175]].forEach((ch, i) => ch.forEach((f) => { tone('sawtooth', f, t + i * 0.16, 0.035, i === 2 ? 0.9 : 0.18, null, 0.01); tone('triangle', f, t + i * 0.16, 0.07, i === 2 ? 1 : 0.2); })); },
  };
  GP.sfx = function (kind, n, delay) {
    if (!SOUNDS[kind] || !init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    try { SOUNDS[kind](now() + 0.01 + (delay || 0), n || 0); } catch (e) { /* no sound, no problem */ }
  };
})();
