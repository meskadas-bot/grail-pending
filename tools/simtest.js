// Headless balance check: a bot plays many sagas with different office strategies.
// Usage: node tools/simtest.js [runs] [verbose-seed]
const fs = require('fs');
const path = require('path');
const vm = require('vm');
for (const f of ['data.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const GP = globalThis.GP;

const VILLAGE_PRIO = ['debt', 'ch_council', 'ch_mill', 'ch_debate', 'ch_dreamers', 'ch_steering', 'buildWorkshop', 'masterwork', 'craftsman', 'hammer', 'midnight', 'sermon', 'feast', 'buildField', 'buildHut', 'elder', 'sketch', 'windfall', 'rant', 'dream', 'market', 'firewood', 'forage', 'chop'];
const REWARD_PRIO = { 1: ['ch_dreamers', 'ch_debate', 'poach', 'midnight', 'alchemy', 'sermon', 'crowd', 'sketch', 'windfall', 'buildHut', 'rant', 'forage', 'chop'], 2: ['ch_council', 'ch_mill', 'ch_debate', 'ch_steering', 'coopt', 'rally', 'craftsman', 'masterwork', 'buildField', 'feast', 'hammer', 'market', 'elder', 'pilgrimage', 'buildHut', 'firewood', 'sermon', 'crowd', 'midnight', 'alchemy'], 3: ['ch_sayno', 'ch_ethics', 'ch_pr', 'vote', 'coopt', 'ch_tea', 'precedent', 'order', 'alchemy', 'takecredit', 'minutes', 'clerk', 'footnote', 'flatter', 'crowd', 'object', 'lunch', 'memo'] };

function attackRivals(g) {
  for (let i = 0; i < 6; i++) {
    const r = g.weakestRival(); if (!r) return;
    const tries = ['coopt', 'vote', 'rally', 'defund', 'poach'];
    let done = false;
    for (const k of tries) { const c = g.hand.find((x) => x.key === k && !g.canPlay(x.id, r.id)); if (c) { g.play(c.id, r.id); done = true; break; } }
    if (!done) { const c = g.hand.filter((x) => (GP.CARDS[x.key].hit || 0) >= 3 && !g.needsTarget(x.id) && !g.canPlay(x.id, r.id)).sort((a, b) => GP.CARDS[b.key].hit - GP.CARDS[a.key].hit)[0]; if (c && !g.fight) { g.play(c.id, r.id); done = true; } }
    if (!done) return;
  }
}

// Trouble: drive it off if two cards can do it, otherwise block what hurts
function fightTrouble(g) {
  const t = g.trouble;
  if (!t) return;
  const ok = () => g.hand.filter((x) => !g.canFight(x.id));
  if (t.hp > 0) {
    const hits = ok().filter((x) => GP.CARDS[x.key].hit > 0).sort((a, b) => GP.CARDS[b.key].hit - GP.CARDS[a.key].hit);
    let sum = 0, e = g.energy; const pick = [];
    for (const c of hits) { if (sum >= t.hp) break; const cost = g.costOf(c); if (cost > e) continue; pick.push(c); sum += GP.CARDS[c.key].hit; e -= cost; }
    if (sum >= t.hp && pick.length <= 2) { for (const c of pick) g.fightWith(c.id); return; }
  }
  if (t.dmg >= 3 || g.resolve < 12) {
    let need = t.dmg - g.guard;
    const gs = ok().filter((x) => GP.CARDS[x.key].guard > 0).sort((a, b) => GP.CARDS[b.key].guard - GP.CARDS[a.key].guard);
    for (const c of gs) { if (need <= 0 || (g.tf.fought || 0) >= 2) break; if (g.fightWith(c.id) == null) need -= GP.CARDS[c.key].guard; }
  }
}
function fightBoss(g) {
  const it = g.intent();
  const val = (c) => (GP.CARDS[c.key].hit || 0) + (it && it.type === 'attack' ? GP.CARDS[c.key].guard || 0 : 0);
  for (let i = 0; i < 10 && g.fight; i++) {
    const c = g.hand.filter((x) => !g.canFight(x.id)).sort((a, b) => val(b) - val(a))[0];
    if (!c || !val(c)) break;
    g.fightWith(c.id);
  }
}

function villageTurn(g) {
  if (g.fight) fightBoss(g); else { attackRivals(g); fightTrouble(g); }
  for (let guard = 0; guard < 20; guard++) {
    // food first if starving soon
    const eat = 1 + g.followers.length - 3 * g.buildings.field;
    let order = VILLAGE_PRIO.slice();
    if (g.res.grain < eat + 1) order = ['windfall', 'forage', 'feast', ...order];
    if (g.act === 1 && g.res.grain >= eat + 2) order = ['sermon', 'rant', ...order];
    if (g.act === 2 && !g.buildings.workshop && g.followers.length < 3) order = ['sermon', 'rant', 'feast', ...order];
    if (g.resolve < 15) order = ['midnight', 'dream', ...order];
    let played = false;
    for (const k of order) {
      const c = g.hand.find((x) => x.key === k && !g.canPlay(x.id));
      if (c) { g.play(c.id); played = true; break; }
    }
    if (!played) break;
  }
}

// strategies: what to do with each change request
const STRATS = {
  refuseAll: (cr) => 'refuse',
  acceptAll: (cr) => 'accept',
  balanced: (cr) => (cr.sev >= 2 || cr.key === 'crest' ? 'refuse' : 'accept'),
  ignore: (cr) => 'ignore',
  random: () => 'ignore',
  masher: () => 'ignore', // presses anything: uses or fights with random cards
  smart: (cr, g) => (g.patience > GP.CONFIG.meetings - g.meeting + 2 && (g.drift() + cr.sev > 1 || cr.sev >= 2) ? 'refuse' : 'accept'),
};

function officeTurn(g, strat) {
  const playKey = (keys, target) => {
    for (const k of keys) { const c = g.hand.find((x) => x.key === k && !g.canPlay(x.id, target && target.id)); if (c) { g.play(c.id, target && target.id); return true; } }
    return false;
  };
  for (const cr of g.agenda.slice().sort((a, b) => b.sev - a.sev)) {
    const want = STRATS[strat](cr, g);
    if (want === 'refuse') { if (!playKey(['precedent', 'minutes', 'object', 'group'], cr)) playKey(['nod'], cr); }
    else if (want === 'accept') playKey(['nod'], cr);
  }
  if (g.drift() >= 1 && g.muts.length) playKey(['original']);
  attackRivals(g);
  if (g.fight) fightBoss(g); else fightTrouble(g);
  for (let guard = 0; guard < 10; guard++) {
    const order = g.patience <= 2 ? ['paperwork', 'debt', 'ch_sayno', 'ch_tea', 'flatter', 'clerk', 'takecredit', 'worklate', 'lunch', 'footnote', 'memo'] : ['paperwork', 'debt', 'ch_sayno', 'ch_pr', 'ch_ethics', 'ch_cups', 'ch_tea', 'ch_wgwg', 'ch_steering', 'ch_debate', 'convene', 'quorum', 'memo', 'clerk', 'takecredit', 'footnote', 'worklate', 'lunch', 'flatter'];
    if (g.progress >= GP.CONFIG.progressNeeded) order.splice(order.indexOf('worklate'), 1);
    if (!playKey(order)) break;
  }
}

function randomTurn(g) {
  for (let i = 0; i < 12; i++) {
    const opts = [];
    for (const c of g.hand) { if (!g.needsTarget(c.id) && !g.canPlay(c.id)) opts.push(() => g.play(c.id)); if (g.mash && !g.canFight(c.id)) opts.push(() => g.fightWith(c.id)); for (const cr of g.agenda) if (g.needsTarget(c.id) && !g.canPlay(c.id, cr.id)) opts.push(() => g.play(c.id, cr.id)); }
    if (!opts.length) return;
    opts[Math.floor(g.rng() * opts.length)]();
  }
}

function run(seed, strat, verbose) {
  const g = new GP.Saga(seed);
  let steps = 0;
  const actTurns = { 1: 0, 2: 0, 3: 0 };
  while (g.state === 'playing' && steps++ < 400) {
    if (g.pending) {
      if (g.pending.type === 'reward') { const pr = REWARD_PRIO[g.act]; const i = g.pending.options.map((k) => pr.indexOf(k)).reduce((best, v, j, a) => (v >= 0 && (best < 0 || v < a[best]) ? j : best), -1); g.choose(i < 0 && g.sharpenable().length ? -2 : i); }
      else if (g.pending.type === 'event') { const opts = g.pending.options.filter((i) => !g.eventBlocked(g.pending.key, i)); g.choose(opts[Math.floor(g.rng() * opts.length)]); }
      else if (g.pending.type === 'sharpen') { const ids = g.pending.options; const c = g.deck.find((x) => ids.includes(x.id) && GP.CARDS[x.key].cost >= 2) || g.deck.find((x) => ids.includes(x.id) && /^ch_|object|rant|sermon/.test(x.key)) || g.deck.find((x) => ids.includes(x.id)); g.choose(c ? c.id : -1); }
      else if (g.pending.type === 'remove') { const c = g.deck.find((x) => GP.CARDS[x.key].kind === 'curse') || g.deck.find((x) => x.key === 'forage' || x.key === 'lunch') || g.deck[0]; g.choose(c ? c.id : -1); }
      else if (g.pending.type === 'carry') { const pr = REWARD_PRIO[3]; const i = g.pending.options.map((k) => pr.indexOf(k)).reduce((best, v, j, a) => (v >= 0 && (best < 0 || v < a[best]) ? j : best), -1); g.choose(Math.max(0, i)); }
      else if (g.pending.type === 'seizure') g.choose(strat === 'refuseAll' ? 2 : strat === 'acceptAll' ? 0 : 1);
      else g.choose(0);
      continue;
    }
    actTurns[g.act]++;
    if (strat === 'random' || strat === 'masher') { g.mash = strat === 'masher'; randomTurn(g); } else if (g.act < 3) villageTurn(g); else officeTurn(g, strat);
    if (verbose) console.log(`${g.fight ? 'FIGHT ' + g.fight.key + ' hp' + g.fight.hp + ' ' : ''}res ${g.resolve} act ${g.act} t${g.actTurn} y${g.year} grain ${g.res.grain} timber ${g.res.timber} coin ${g.res.coin} fol ${g.followers.length} vis ${g.vision} prog ${g.progress} | credit ${g.credit} fav ${g.favour} pat ${g.patience} muts ${g.muts.map((m) => m.key + m.sev).join(',')}`);
    g.endTurn();
  }
  if (verbose) console.log(g.result, g.seized, g.stats);
  return { g, actTurns };
}

const N = +process.argv[2] || 200;
if (process.argv[3]) { run(+process.argv[3], process.argv[4] || 'balanced', true); process.exit(); }
for (const strat of Object.keys(STRATS)) {
  const ends = {}; const t = { 1: 0, 2: 0, 3: 0 }; let drv = 0, hit = 0, prog = 0, cred = 0, stuck = 0, curses = 0, res = 0, mine = 0, diss = 0;
  const names = {};
  for (let i = 0; i < N; i++) {
    const { g, actTurns } = run(1000 + i, strat);
    if (g.state !== 'ended') { stuck++; continue; }
    ends[g.result.kind] = (ends[g.result.kind] || 0) + 1;
    for (const a of [1, 2, 3]) t[a] += actTurns[a];
    prog += g.progress; drv += g.stats.drivenOff || 0; hit += g.stats.struck || 0; cred += g.credit; curses += g.deck.filter((c) => GP.CARDS[c.key].kind === 'curse').length; res += g.resolve; mine += g.yours().length; diss += g.stats.dissolved || 0;
    names[g.result.name] = (names[g.result.name] || 0) + 1;
  }
  const done = N - stuck;
  console.log(`${strat.padEnd(10)} ends ${JSON.stringify(ends)} stuck ${stuck} | turns/act ${[1, 2, 3].map((a) => (t[a] / done).toFixed(1)).join(' / ')} | progress ${(prog / done).toFixed(1)} credit ${(cred / done).toFixed(0)} curses ${(curses / done).toFixed(1)} resolve ${(res / done).toFixed(0)} committees ${(mine / done).toFixed(1)} dissolved ${(diss / done).toFixed(1)} | trouble driven ${(drv / done).toFixed(1)} struck ${(hit / done).toFixed(1)}`);
  console.log('   ', Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, c]) => `${c}× ${n}`).join(' · '));
}
