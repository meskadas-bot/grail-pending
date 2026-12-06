// Where do the bot's sagas break down, and what costs the most resolve? node tools/deaths.js [strategy]
const fs = require('fs'), path = require('path');
let src = fs.readFileSync(path.join(__dirname, 'simtest.js'), 'utf8').replace(/const N = \+process.argv\[2\][\s\S]*$/, '');
src = src.replace("path.join(__dirname, '..', 'js', f)", "path.join(__dirname, '..', 'js', f)");
const run = new Function('require', '__dirname', 'process', src + '; return run;')(require, __dirname, process);
const strat = process.argv[2] || 'smart';
const where = {}, dmg = {}, ends = {};
for (let i = 0; i < 200; i++) {
  const { g } = run(1000 + i, strat);
  ends[g.result.kind] = (ends[g.result.kind] || 0) + 1;
  if (g.result.kind === 'broken') { const k = 'act' + g.act + (g.fight ? '-' + g.fight.key : ''); where[k] = (where[k] || 0) + 1; }
  for (const l of g.log) { const m = /^(.*): -(\d+) resolve/.exec(l.text); if (m) { const k = /Elder|Tax|Chancellor/.test(m[1]) ? m[1].split(':')[0] : m[1]; dmg[k] = (dmg[k] || 0) + +m[2]; } }
}
console.log(ends, where);
console.log(Object.entries(dmg).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k}: ${(v / 200).toFixed(1)}`).join(' · '));
