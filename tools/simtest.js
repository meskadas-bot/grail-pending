// Headless balance check: a simple bot plays many runs.
// Usage: node tools/simtest.js [runs] [verbose-seed]
const fs = require('fs');
const path = require('path');
const vm = require('vm');
for (const f of ['data.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const GP = globalThis.GP;

function freeCell(g) {
  const cells = [];
  for (let r = 0; r < GP.GRID.rows; r++) for (let c = 0; c < GP.GRID.cols; c++) if (g.cellFree(c, r)) cells.push([c, r, Math.hypot(c - GP.CAMPFIRE.col, r - GP.CAMPFIRE.row)]);
  cells.sort((a, b) => a[2] - b[2]);
  return cells[0];
}

function bot(g) {
  const count = (k) => g.buildings.filter((b) => b.key === k).length;
  const pop = g.population();
  const try_ = (k) => { const c = freeCell(g); if (c && !g.canPlace(k, c[0], c[1])) { g.place(k, c[0], c[1]); return true; } return false; };
  const building = g.buildings.some((b) => !b.built);
  if (!count('woodcutter')) return try_('woodcutter');
  if (!count('field')) return try_('field');
  if (building && g.buildings.filter((b) => !b.built).length >= 2) return;
  if (g.freeBeds() < 2 && count('hut') < 14) { if (try_('hut')) return; }
  if (count('field') < Math.ceil(pop / 4) && try_('field')) return;
  if (count('woodcutter') < Math.ceil(pop / 8) && try_('woodcutter')) return;
  for (const k of ['quarry', 'mine', 'workshop', 'yard', 'townhall']) if (!count(k)) { if (try_(k)) return; if (!g.lockReason(k)) return; }
  for (const k of GP.BUILD_ORDER) if (GP.BUILDINGS[k].kind === 'grail' && !g.lockReason(k)) { if (try_(k)) return; }
  if (count('mine') < 2 && pop > 12 && try_('mine')) return;
  if (count('quarry') < 2 && pop > 12 && try_('quarry')) return;
  if (count('yard') < 2 && pop > 14 && try_('yard')) return;
  // paperwork: audit, abolish fluff
  for (const b of g.buildings) {
    if (b.rejecting && b.abolished.includes(b.rejecting)) g.reinstate(b.id, b.rejecting);
    for (const p of b.processes.slice()) {
      if (!p.audited && g.audits > 0) g.audit(b.id, p.key);
      if (p.audited && !p.loadBearing) g.abolish(b.id, p.key);
    }
  }
}

function run(seed, verbose) {
  const g = new GP.Game(seed);
  let t = 0;
  while (g.state === 'playing' && t < 60 * 60) {
    if (Math.round(t * 10) % 30 === 0) bot(g);
    g.tick(0.1);
    t += 0.1;
    if (verbose && Math.round(t * 10) % 600 === 0) console.log(`y${g.year} pop ${g.population()} gen ${g.generation()} food ${g.res.food.toFixed(0)} wood ${g.res.wood.toFixed(0)} stone ${g.res.stone.toFixed(0)} gold ${g.res.gold.toFixed(0)} rt ${g.redTape()} pat ${g.patience && g.patience.toFixed(1)} made ${JSON.stringify(g.made)} | ${g.goal().slice(0, 60)}`);
  }
  if (verbose) console.log(g.state, g.result, g.stats);
  return g;
}

const N = +process.argv[2] || 20;
if (process.argv[3]) { run(+process.argv[3], true); process.exit(); }
let wins = 0, years = 0, gens = 0, lostP = 0, lostE = 0, charter = 0;
for (let i = 0; i < N; i++) {
  const g = run(1000 + i);
  if (g.state === 'won') { wins++; years += g.year; gens += g.generation(); }
  else if (g.result && g.result.why === 'patience') lostP++; else if (g.result) lostE++;
  if (g.chartered) charter++;
}
console.log(`bot: win ${wins}/${N} (avg year ${(years / Math.max(1, wins)).toFixed(1)}, gen ${(gens / Math.max(1, wins)).toFixed(1)}), lost patience ${lostP}, village died ${lostE}, chartered ${charter}`);
