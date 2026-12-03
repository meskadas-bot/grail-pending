// Headless balance check: a simple greedy bot plays many runs.
// Usage: node tools/simtest.js [runs]
const fs = require('fs');
const path = require('path');
const vm = require('vm');
for (const f of ['data.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const GP = globalThis.GP;

function bot(g, smart) {
  // Every few seconds: put idle people where they can work, rest tired villagers.
  for (const c of g.chars) {
    const T = GP.TYPES[c.type];
    if (T.faction === 'villagers' && c.at && c.vice > 80 && smart) { g.assign(c.id, null); continue; }
    if (T.faction === 'villagers' && !c.at && c.vice > 30 && smart) continue;
    if (c.at) {
      const s = g.status(c.at);
      if (s !== 'done' && g.canWork(c, g.stations[c.at])) continue;
      g.assign(c.id, null);
    }
    const opts = GP.STATION_ORDER.map((id) => g.stations[id]).filter((st) => st.active && !g.isDone(st.id) && st.slots.includes(null) && g.canWork(c, st));
    opts.sort((a, b) => (g.inputsReady(b) || b.reserved) - (g.inputsReady(a) || a.reserved) || st_order(a) - st_order(b));
    if (opts[0]) g.assign(c.id, opts[0].id);
  }
  if (smart) {
    for (const st of Object.values(g.stations)) {
      if (st.rejecting && st.abolished.includes(st.rejecting) && g.gold > 20) g.reinstate(st.id, st.rejecting);
      for (const p of st.processes.slice()) {
        if (!p.audited && g.audits > 0) g.audit(st.id, p.key);
        if (p.audited && !p.loadBearing) g.abolish(st.id, p.key);
      }
    }
    if (g.gold > 60 && g.chars.length < 10) g.hire(g.rng() < 0.5 ? 'peasant' : 'squire');
  }
}
function st_order(st) { return st.def.kind === 'sub' ? 0 : st.def.kind === 'part' ? 1 : 2; }

function run(seed, smart) {
  const g = new GP.Game(seed);
  let t = 0;
  while (g.state === 'playing' && t < 60 * 60) {
    if (g.ledgerPending) g.closeLedger();
    if (Math.round(t * 10) % 20 === 0) bot(g, smart);
    g.tick(0.1);
    t += 0.1;
  }
  return g;
}

const N = +process.argv[2] || 40;
for (const smart of [false, true]) {
  let wins = 0, days = 0, rt = 0, rej = 0, falls = 0, spawned = 0, score = 0;
  for (let i = 0; i < N; i++) {
    const g = run(1000 + i, smart);
    if (g.state === 'won') { wins++; score += g.result.score; }
    days += g.day; rt += g.redTape(); rej += g.stats.rejected; falls += g.stats.falls; spawned += g.stats.spawned;
  }
  console.log(`${smart ? 'smart' : 'naive'} bot: win ${wins}/${N}, avg day ${(days / N).toFixed(1)}, avg RT ${(rt / N).toFixed(0)}, rejected ${(rej / N).toFixed(1)}, falls ${(falls / N).toFixed(1)}, spawned ${(spawned / N).toFixed(1)}, avg win score ${wins ? (score / wins).toFixed(0) : '-'}`);
}
