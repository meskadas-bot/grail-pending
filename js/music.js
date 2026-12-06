// Grail Pending music: small original tunes in an old General-MIDI style, synthesised live with Web Audio.
// One loop per act, plus a boss march. No audio files. The track follows the game state; M or the lute button mutes.
(function () {
  const GP = window.GP;
  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const midi = (n) => { const m = /^([A-G][#b]?)(\d)$/.exec(n); return 12 * (+m[2] + 1) + NOTE[m[1]]; };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // "D5:3 E5:1 r:2" -> [{m, len}] (len in steps)
  // "D5:3 E5:1 r:2", chords as "F3+A3+C4:4" -> [{m, len}] (len in steps; m is a number or an array)
  const seq = (s) => s.trim().split(/\s+/).filter((t) => t !== '|').map((t) => { const [n, l] = t.split(':'); return { m: n === 'r' ? null : n.includes('+') ? n.split('+').map(midi) : midi(n), len: +(l || 1) }; });
  // a riff written as [interval or 'r', length] repeated over chord roots: the backbone of a funk bass or clav part
  const riff = (roots, oct, tpl) => roots.trim().split(/\s+/).flatMap((r) => { const base = 12 * (oct + 1) + NOTE[r]; return tpl.map(([i, len]) => ({ m: i === 'r' ? null : base + i, len })); });
  const tpl = (s) => s.trim().split(/\s+/).map((t) => { const [i, l] = t.split(':'); return [i === 'r' ? 'r' : +i, +l]; });
  // chords: "Dm C Am" -> arpeggios of a given pattern per bar
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10] };
  const chord = (name, oct) => { const m = /^([A-G][#b]?)(m|7)?$/.exec(name); const root = 12 * (oct + 1) + NOTE[m[1]]; return QUAL[m[2] || ''].map((i) => root + i); };
  const arp = (chords, oct, pattern, bar) => chords.trim().split(/\s+/).flatMap((c) => { const n = chord(c, oct); const pool = [n[0], n[1], n[2], n[0] + 12, n[1] + 12, n[2] + 12]; const len = bar / pattern.length; return pattern.map((i) => ({ m: pool[i], len })); });
  const bassLine = (chords, oct, pattern, bar) => chords.trim().split(/\s+/).flatMap((c) => { const n = chord(c, oct); const len = bar / pattern.length; return pattern.map((i) => ({ m: i === 'r' ? null : i === 5 ? n[2] : i === 8 ? n[0] + 12 : n[0], len })); });

  const TRACKS = {
    // Act 1: alone in the exile hut. A slow waltz in D dorian for flute and lute.
    exile: { step: 0.34, bar: 6, parts: [
      { inst: 'flute', vol: 0.16, notes: seq(`D5:3 E5:1 F5:2 | G5:2 F5:2 E5:2 | D5:4 A4:2 | C5:3 D5:1 E5:2 | F5:2 E5:2 D5:2 | C5:2 A4:2 G4:2 | A4:6 | r:6
        A4:3 C5:1 D5:2 | E5:2 G5:2 F5:2 | E5:3 D5:1 C5:2 | D5:6 | F5:2 E5:2 D5:2 | C5:2 E5:2 A4:2 | D5:6 | r:6`) },
      { inst: 'lute', vol: 0.09, notes: arp('Dm C Dm Am F C Am Am Am C Am Dm Dm C Dm Dm', 3, [0, 2, 3, 4, 3, 2], 6) },
      { inst: 'bass', vol: 0.12, notes: bassLine('Dm C Dm Am F C Am Am Am C Am Dm Dm C Dm Dm', 2, [1], 6) },
    ] },
    // Act 2: the village. A jig in G for whistle, harp and an oom-pah bass.
    village: { step: 0.17, bar: 6, parts: [
      { inst: 'flute', vol: 0.14, notes: seq(`G4:1 B4:1 D5:1 G5:2 F#5:1 | E5:1 D5:1 B4:1 D5:3 | C5:1 E5:1 G5:1 E5:2 C5:1 | B4:1 D5:1 G4:1 B4:3 | A4:1 B4:1 C5:1 D5:2 E5:1 | F#5:1 E5:1 D5:1 E5:2 F#5:1 | G5:2 D5:1 B4:2 A4:1 | G4:6
        B4:1 C5:1 D5:1 G5:2 G5:1 | A5:1 G5:1 F#5:1 G5:3 | E5:1 F#5:1 G5:1 D5:2 B4:1 | C5:1 B4:1 A4:1 B4:3 | E5:2 C5:1 D5:2 B4:1 | C5:2 A4:1 B4:2 G4:1 | A4:1 B4:1 C5:1 D5:2 F#4:1 | G4:6`) },
      { inst: 'harp', vol: 0.07, notes: arp('G G C G D D G G G D C G C Am D G', 3, [0, 1, 2, 3, 2, 1], 6) },
      { inst: 'bass', vol: 0.13, notes: bassLine('G G C G D D G G G D C G C Am D G', 2, [1, 5], 6) },
      { inst: 'drum', vol: 0.10, src: 'K:3 H:3' },
    ] },
    // Act 3: the Royal Office. A pompous harpsichord minuet that keeps slipping into minor.
    office: { step: 0.24, bar: 6, parts: [
      { inst: 'harpsi', vol: 0.10, notes: seq(`C5:2 E5:2 G5:2 | C6:3 B5:1 A5:2 | G5:2 F5:2 E5:2 | D5:6 | E5:2 F5:2 G5:2 | A5:2 F5:2 D5:2 | C5:2 B4:2 D5:2 | C5:6
        A4:2 C5:2 E5:2 | G#5:3 A5:1 B5:2 | C6:2 B5:2 A5:2 | E5:6 | F5:2 E5:2 D5:2 | E5:2 C5:2 A4:2 | B4:2 G#4:2 B4:2 | A4:6`) },
      { inst: 'harpsi', vol: 0.05, notes: arp('C F C G C F G C Am E Am E Dm Am E Am', 3, [0, 1, 2, 1, 2, 1], 6) },
      { inst: 'bass', vol: 0.12, notes: bassLine('C F C G C F G C Am E Am E Dm Am E Am', 2, [1, 5, 8], 6) },
    ] },
    // Boss fights: a march in D minor with strings and drums.
    boss: { step: 0.15, bar: 8, parts: [
      { inst: 'strings', vol: 0.11, notes: seq(`D5:3 D5:1 F5:2 A5:2 | G5:3 F5:1 E5:4 | F5:3 E5:1 D5:2 C5:2 | A4:8 | D5:3 D5:1 F5:2 A5:2 | C6:3 A5:1 G5:4 | F5:2 E5:2 C#5:2 E5:2 | D5:8`) },
      { inst: 'harpsi', vol: 0.045, notes: arp('Dm C Bb A Dm F A Dm', 3, [0, 1, 2, 1, 0, 1, 2, 1], 8) },
      { inst: 'bass', vol: 0.13, notes: bassLine('Dm C Bb A Dm F A Dm', 2, [1, 1, 1, 1, 1, 1, 8, 1], 8) },
      { inst: 'drum', vol: 0.12, src: 'K:1 H:1 S:1 H:1 K:1 K:1 S:1 H:1' },
    ] },
  };

  // ---------- v0.10: seventies funk in the village, eighties synth in the office (still in old modes, still MIDI) ----------
  const FUNK_DRUMS = 'K:1 H:1 X:1 H:1 S:1 H:1 K:1 X:1 r:1 K:1 S:1 H:1 X:1 H:1 S:1 O:1';
  // Act 1: a lazy, sleazy groove in D dorian. Wah guitar, Rhodes, a slinky bass, and a recorder carrying the tune.
  TRACKS.exileFunk = { step: 0.156, bar: 16, parts: [
    { inst: 'flute', vol: 0.13, notes: seq(`A4:3 C5:1 D5:2 r:2 C5:1 D5:1 F5:2 E5:2 D5:2 | C5:2 A4:2 r:4 G4:1 A4:1 C5:2 A4:4 | A4:3 C5:1 D5:2 r:2 F5:1 G5:1 A5:2 G5:2 F5:2 | E5:2 D5:2 C5:2 D5:6 r:4
      F5:4 E5:2 D5:2 C5:4 A4:4 | G5:4 F5:2 E5:2 E5:4 C5:4 | D5:2 F5:2 A5:4 G5:1 F5:1 E5:2 C#5:4 | D5:8 r:8`) },
    { inst: 'rhodes', vol: 0.05, notes: seq(`F3+A3+C4+E4:16 F3+A3+B3+E4:16 F3+A3+C4+E4:16 F3+A3+B3+E4:16 F3+A3+D4:16 E3+G3+C4:16 E3+G3+C#4:16 F3+A3+D4:16`) },
    { inst: 'wah', vol: 0.045, notes: seq(`r:2 D4+F4+A4:1 r:3 D4+F4+A4:2 r:3 C4+F4+A4:1 r:1 D4+F4+A4:1 r:2 | r:2 D4+F4+B4:1 r:3 D4+F4+B4:2 r:3 D4+G4+B4:1 r:1 D4+F4+B4:1 r:2
      r:2 D4+F4+A4:1 r:3 D4+F4+A4:2 r:3 C4+F4+A4:1 r:1 D4+F4+A4:1 r:2 | r:2 D4+F4+B4:1 r:3 D4+F4+B4:2 r:3 D4+G4+B4:1 r:1 D4+F4+B4:1 r:2
      r:2 D4+F4+Bb4:1 r:3 D4+F4+Bb4:2 r:3 D4+F4+Bb4:1 r:1 D4+F4+Bb4:1 r:2 | r:2 E4+G4+C5:1 r:3 E4+G4+C5:2 r:3 E4+G4+C5:1 r:1 E4+G4+C5:1 r:2
      r:2 E4+G4+C#5:1 r:3 E4+G4+C#5:2 r:3 E4+G4+C#5:1 r:1 E4+G4+C#5:1 r:2 | r:2 D4+F4+A4:1 r:3 D4+F4+A4:2 r:3 D4+F4+A4:1 r:1 D4+F4+A4:1 r:2`) },
    { inst: 'ebass', vol: 0.15, notes: riff('D G D G Bb C A D', 2, tpl('0:2 r:1 0:1 r:2 7:1 10:1 12:2 r:1 10:1 7:2 5:2')) },
    { inst: 'drum', vol: 0.09, src: FUNK_DRUMS },
  ] };
  // Act 2: a strutting, horn-stabbing village in G mixolydian. Brass hook, clavinet, busy bass.
  TRACKS.villageFunk = { step: 0.144, bar: 16, parts: [
    { inst: 'brass', vol: 0.085, notes: seq(`G4:1 r:1 G4:1 Bb4:1 r:2 C5:2 D5:2 r:2 F5:1 D5:1 r:2 | C5:1 Bb4:1 G4:2 r:12 | C5:1 r:1 C5:1 E5:1 r:2 F5:2 G5:2 r:2 Bb5:1 G5:1 r:2 | F5:1 E5:1 D5:2 r:4 G4:2 Bb4:2 C5:2 D5:2
      D5:2 F#5:2 A5:2 r:2 C6:2 A5:2 F#5:2 D5:2 | E5:2 G5:2 Bb5:4 G5:2 E5:2 C5:4 | D5:3 Bb4:1 G4:4 r:2 F5:1 F#5:1 G5:4 | F#5:2 r:2 F#5:1 F#5:1 A5:2 r:8`) },
    { inst: 'flute', vol: 0.06, notes: seq(`r:16 r:8 D6:2 C6:2 Bb5:2 G5:2 | r:16 r:8 G5:2 A5:2 Bb5:2 D6:2 | r:16 r:8 E6:2 D6:2 C6:2 Bb5:2 | r:16 r:16`) },
    { inst: 'clav', vol: 0.05, notes: riff('G G C G D C G D', 3, tpl('0:1 r:1 3:1 0:1 r:1 -2:1 0:1 r:1 3:1 r:1 5:1 3:1 0:1 r:1 -2:1 0:1')) },
    { inst: 'ebass', vol: 0.15, notes: riff('G G C G D C G D', 2, tpl('0:1 r:1 0:1 12:1 r:2 10:1 0:1 r:2 7:2 10:1 12:1 7:2')) },
    { inst: 'drum', vol: 0.10, src: 'K:1 X:1 H:1 X:1 S:1 X:1 K:1 H:1 X:1 K:1 S:1 X:1 H:1 X:1 S:1 O:1' },
  ] };
  // Boss fights: menacing funk in D phrygian, heavy bass, strings and horns.
  TRACKS.bossFunk = { step: 0.134, bar: 16, parts: [
    { inst: 'brass', vol: 0.08, notes: seq(`D5:2 r:1 D5:1 F5:2 A5:2 Ab5:2 G5:2 F5:2 Eb5:2 | D5:4 r:4 A4:2 C5:2 D5:4 | Eb5:2 r:1 Eb5:1 G5:2 Bb5:2 A5:2 G5:2 F5:2 Eb5:2 | D5:6 C#5:2 D5:8`) },
    { inst: 'strings', vol: 0.05, notes: seq(`D4+F4+A4:16 D4+F4+A4:16 Eb4+G4+Bb4:16 D4+F4+A4:16`) },
    { inst: 'ebass', vol: 0.17, notes: riff('D D Eb D', 2, tpl('0:1 0:1 r:1 12:1 r:1 0:1 r:1 10:1 0:1 r:1 12:1 r:1 1:2 0:2')) },
    { inst: 'drum', vol: 0.12, src: 'K:1 H:1 S:1 H:1 K:1 K:1 S:1 X:1 K:1 H:1 S:1 H:1 K:1 K:1 S:1 S:1' },
  ] };
  // Act 3: the Royal Office meets the future. Pulsing synth bass, arpeggiator, gated claps, a harpsichord and a synth lead on an old minor tune.
  TRACKS.officeSynth = { step: 0.15, bar: 16, parts: [
    { inst: 'slead', vol: 0.06, notes: seq(`E5:2 A5:2 B5:2 C6:4 B5:2 A5:2 E5:2 | F5:2 A5:2 C6:4 B5:2 A5:2 F5:4 | G5:2 C6:2 E6:4 D6:2 C6:2 G5:4 | B5:4 A5:2 G5:2 D5:8
      E5:2 A5:2 B5:2 C6:4 B5:2 A5:2 E5:2 | F5:2 A5:2 C6:4 D6:4 C6:4 | B5:2 D6:2 G6:4 F6:2 D6:2 B5:4 | G#5:4 B5:4 E6:8`) },
    { inst: 'harpsi', vol: 0.045, notes: seq(`E5:2 A5:2 B5:2 C6:4 B5:2 A5:2 E5:2 | F5:2 A5:2 C6:4 B5:2 A5:2 F5:4 | G5:2 C6:2 E6:4 D6:2 C6:2 G5:4 | B5:4 A5:2 G5:2 D5:8
      E5:2 A5:2 B5:2 C6:4 B5:2 A5:2 E5:2 | F5:2 A5:2 C6:4 D6:4 C6:4 | B5:2 D6:2 G6:4 F6:2 D6:2 B5:4 | G#5:4 B5:4 E6:8`) },
    { inst: 'arp', vol: 0.035, notes: arp('Am F C G Am F G E', 4, [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1], 16) },
    { inst: 'pad', vol: 0.03, notes: seq(`A3+C4+E4:16 A3+C4+F4:16 G3+C4+E4:16 G3+B3+D4:16 A3+C4+E4:16 A3+C4+F4:16 G3+B3+D4:16 G#3+B3+E4:16`) },
    { inst: 'sbass', vol: 0.12, notes: riff('A F C G A F G E', 2, tpl('0:2 12:2 0:2 12:2 0:2 12:2 0:2 12:2')) },
    { inst: 'drum', vol: 0.11, src: 'K:2 H:2 C:2 H:2 K:2 K:2 C:2 O:2' },
  ] };
  // what plays where: each situation rotates through its tunes, two loops each
  const PLAYLISTS = { exile: ['exileFunk', 'exile'], village: ['villageFunk', 'village'], office: ['officeSynth', 'office'], boss: ['bossFunk', 'boss'] };

  // drum patterns: K kick, S snare, H hat, O open hat, C gated clap, X muted guitar scratch
  for (const t of Object.values(TRACKS)) for (const p of t.parts) if (p.src) p.notes = p.src.split(' ').map((x) => { const [d, l] = x.split(':'); return { d, len: +l }; });
  // sanity: every melodic part should fill whole bars
  GP.MUSIC_TRACKS = TRACKS;

  let ctx = null, master = null, verb = null, noise = null;
  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    // a little room: feedback delay through a lowpass, like a cheap MIDI reverb
    verb = ctx.createGain(); verb.gain.value = 0.22;
    const dl = ctx.createDelay(); dl.delayTime.value = 0.19;
    const fb = ctx.createGain(); fb.gain.value = 0.35;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    verb.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(g, t, a, peak, decay, sus, end) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sus), t + a + decay);
    g.gain.setValueAtTime(Math.max(0.0001, peak * sus), end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.12);
  }
  function voice(inst, m, t, dur, vol) {
    const f = hz(m), end = t + dur * 0.92;
    const g = ctx.createGain(); g.connect(master); g.connect(verb);
    const osc = (type, freq, det) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; if (det) o.detune.value = det; o.start(t); o.stop(end + 0.2); return o; };
    if (inst === 'flute') {
      const o = osc('sine', f); const o2 = osc('triangle', f * 2); const g2 = ctx.createGain(); g2.gain.value = 0.12; o2.connect(g2); g2.connect(g);
      const lfo = osc('sine', 5.2); const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + 0.3); lfo.connect(lg); lg.connect(o.frequency);
      o.connect(g); env(g, t, 0.05, vol, 0.2, 0.75, end);
    } else if (inst === 'lute' || inst === 'harp') {
      const o = osc('triangle', f); const o2 = osc('sine', f * 2, 3); const g2 = ctx.createGain(); g2.gain.value = inst === 'harp' ? 0.4 : 0.25; o2.connect(g2); g2.connect(g); o.connect(g);
      env(g, t, 0.005, vol, inst === 'harp' ? 0.9 : 0.5, 0.05, Math.max(end, t + 0.5));
    } else if (inst === 'harpsi') {
      const o = osc('sawtooth', f); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.4); o.connect(lp); lp.connect(g);
      env(g, t, 0.003, vol, 0.35, 0.18, end);
    } else if (inst === 'strings') {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(g);
      osc('sawtooth', f, -7).connect(lp); osc('sawtooth', f, 7).connect(lp);
      env(g, t, 0.06, vol, 0.2, 0.8, end);
    } else if (inst === 'rhodes') {
      // electric piano: soft sine with a bell-like tine, and a slow tremolo
      const o = osc('sine', f); const o2 = osc('sine', f * 4.0); const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.35, t); g2.gain.exponentialRampToValueAtTime(0.01, t + 0.3); o2.connect(g2); g2.connect(g);
      const trem = ctx.createGain(); trem.gain.value = 1; o.connect(trem); trem.connect(g);
      const lfo = osc('sine', 4.5); const lg = ctx.createGain(); lg.gain.value = 0.3; lfo.connect(lg); lg.connect(trem.gain);
      env(g, t, 0.006, vol, 1.2, 0.35, end);
    } else if (inst === 'wah') {
      // wah guitar stab: the filter sweeps open as the note sounds
      const o = osc('sawtooth', f); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 5;
      bp.frequency.setValueAtTime(450, t); bp.frequency.exponentialRampToValueAtTime(2600, t + 0.09); bp.frequency.exponentialRampToValueAtTime(700, t + 0.25);
      o.connect(bp); bp.connect(g); env(g, t, 0.004, vol, 0.18, 0.2, Math.min(end, t + 0.22));
    } else if (inst === 'clav') {
      const o = osc('square', f); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 7;
      lp.frequency.setValueAtTime(3800, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.14); o.connect(lp); lp.connect(g);
      env(g, t, 0.002, vol, 0.12, 0.15, Math.min(end, t + 0.13));
    } else if (inst === 'brass') {
      // seventies horn stab: two saws and a filter that swells
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(2800, t + 0.05); lp.frequency.exponentialRampToValueAtTime(1500, t + 0.3);
      lp.connect(g); osc('sawtooth', f, -9).connect(lp); osc('sawtooth', f, 9).connect(lp);
      env(g, t, 0.025, vol, 0.15, 0.6, end);
    } else if (inst === 'ebass') {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 5; lp.frequency.setValueAtTime(1300, t); lp.frequency.exponentialRampToValueAtTime(260, t + 0.2);
      osc('sawtooth', f).connect(lp); lp.connect(g); const sub = osc('sine', f); sub.connect(g);
      env(g, t, 0.004, vol, 0.25, 0.45, end);
    } else if (inst === 'sbass') {
      // eighties synth bass: bright, punchy, pulsing
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 9; lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.16);
      osc('sawtooth', f).connect(lp); osc('square', f, 6).connect(lp); lp.connect(g);
      env(g, t, 0.003, vol, 0.16, 0.35, end);
    } else if (inst === 'slead') {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.connect(g);
      const a = osc('square', f, -6), b = osc('square', f, 6); a.connect(lp); b.connect(lp);
      const lfo = osc('sine', 5.5); const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.012, t + 0.35); lfo.connect(lg); lg.connect(a.frequency); lg.connect(b.frequency);
      env(g, t, 0.01, vol, 0.2, 0.7, end);
    } else if (inst === 'arp') {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(800, t + 0.12); lp.connect(g);
      osc('square', f).connect(lp); env(g, t, 0.002, vol, 0.12, 0.1, end);
    } else if (inst === 'pad') {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600; lp.connect(g);
      osc('sawtooth', f, -12).connect(lp); osc('sawtooth', f, 12).connect(lp); osc('sawtooth', f / 2, 0).connect(lp);
      env(g, t, 0.45, vol, 0.5, 0.85, end);
    } else if (inst === 'bass') {
      const o = osc('triangle', f); const o2 = osc('sine', f); o.connect(g); o2.connect(g);
      env(g, t, 0.01, vol, 0.3, 0.55, end);
    }
  }
  function drum(d, t, vol) {
    const g = ctx.createGain(); g.connect(master);
    if (d === 'K') {
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18); o.connect(g); o.start(t); o.stop(t + 0.3);
      g.gain.setValueAtTime(vol * 2.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    } else if (d === 'C' || d === 'O' || d === 'X') {
      // C: big gated eighties clap; O: open hat; X: a muted, scratchy guitar "chikka"
      const s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter();
      f.type = d === 'O' ? 'highpass' : 'bandpass'; f.frequency.value = d === 'C' ? 1300 : d === 'O' ? 6500 : 2200; f.Q.value = d === 'X' ? 3 : 0.8;
      s.connect(f); f.connect(g); if (d === 'C') f.connect(verb); s.start(t); s.stop(t + 0.4);
      const peak = d === 'C' ? vol * 1.6 : d === 'O' ? vol * 0.3 : vol * 0.55, hold = d === 'C' ? 0.11 : d === 'O' ? 0.18 : 0.025;
      g.gain.setValueAtTime(peak, t); g.gain.setValueAtTime(peak * 0.8, t + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + hold + (d === 'C' ? 0.03 : 0.06));
    } else {
      const s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = d === 'H' ? 'highpass' : 'bandpass'; f.frequency.value = d === 'H' ? 7000 : 1800;
      s.connect(f); f.connect(g); s.start(t); s.stop(t + 0.3);
      g.gain.setValueAtTime(d === 'H' ? vol * 0.35 : vol * 1.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (d === 'H' ? 0.05 : 0.16));
    }
  }

  // scheduler: look ahead and queue notes on the audio clock
  let cur = null, cursors = [], timer = null, muted = false, wanted = null, loops = 0;
  try { muted = localStorage.getItem('gp-muted') === '1'; } catch (e) { /* no storage */ }
  const listOf = (situation) => PLAYLISTS[situation] || [situation];
  function startTrack(name, at) {
    cur = name;
    loops = 0;
    const t0 = at || ctx.currentTime + 0.12;
    cursors = TRACKS[name].parts.map(() => ({ i: 0, t: t0 }));
  }
  function tick() {
    if (!cur) return;
    const ahead = ctx.currentTime + 0.35;
    for (let guard = 0; guard < 3; guard++) {
      const tr = TRACKS[cur];
      let switched = false;
      for (let k = 0; k < tr.parts.length && !switched; k++) {
        const p = tr.parts[k], c = cursors[k];
        while (c.t < ahead) {
          // after two loops, move on to the next tune for this situation
          if (k === 0 && c.i > 0 && c.i % p.notes.length === 0 && c.counted !== c.i) {
            c.counted = c.i;
            if (++loops >= 2) {
              const list = listOf(wanted), next = list[(list.indexOf(cur) + 1) % list.length];
              if (next !== cur && list.includes(cur)) { startTrack(next, c.t); switched = true; break; }
              loops = 0;
            }
          }
          const n = p.notes[c.i % p.notes.length];
          const dur = n.len * tr.step;
          if (p.inst === 'drum') { if (n.d !== 'r') drum(n.d, c.t, p.vol); }
          else if (Array.isArray(n.m)) for (const m of n.m) voice(p.inst, m, c.t, dur, p.vol);
          else if (n.m != null) voice(p.inst, n.m, c.t, dur, p.vol);
          c.t += dur; c.i++;
        }
      }
      if (!switched) return;
    }
  }
  function fadeTo(v, s) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t); master.gain.linearRampToValueAtTime(v, t + s); }

  GP.Music = {
    get muted() { return muted; },
    // call with the track the game wants; switches with a short fade
    want(name) {
      wanted = name;
      if (!ctx || muted || listOf(name).includes(cur)) return;
      fadeTo(0, 0.6);
      clearTimeout(this.swapT);
      this.swapT = setTimeout(() => { if (wanted !== name) return; startTrack(listOf(name)[0]); fadeTo(0.9, 1.2); }, 650);
    },
    unlock() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      try { init(); } catch (e) { return; }
      timer = setInterval(tick, 90);
      if (!muted && wanted) { startTrack(listOf(wanted)[0]); fadeTo(0.9, 1.5); }
    },
    toggle() {
      muted = !muted;
      try { localStorage.setItem('gp-muted', muted ? '1' : '0'); } catch (e) { /* fine */ }
      if (!ctx) this.unlock();
      if (!ctx) return muted;
      if (muted) { fadeTo(0, 0.3); setTimeout(() => { if (muted) cur = null; }, 350); }
      else { cur = null; this.want(wanted || 'exile'); }
      return muted;
    },
  };
  // browsers only allow sound after a tap or key press
  const go = () => GP.Music.unlock();
  window.addEventListener('pointerdown', go, true);
  window.addEventListener('keydown', go, true);
})();
