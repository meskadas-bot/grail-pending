// Grail Pending: side panel, modals, sounds.
(function (root) {
  const GP = (root.GP = root.GP || {});
  const { TYPES, BUILDINGS, PROCESSES, COMBOS, CONFIG, ITEMS } = GP;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RES_NAME = { food: 'Food', wood: 'Wood', stone: 'Stone', gold: 'Gold' };
  const costText = (c) => Object.entries(c).map(([r, n]) => `${n} ${RES_NAME[r].toLowerCase()}`).join(', ') || 'free';

  // ---------- tiny sound kit ----------
  let actx = null, muted = false;
  try { muted = localStorage.getItem('gp-muted') === '1'; } catch (e) {}
  function tone(freq, dur, type, vol, slide) {
    if (muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, actx.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, actx.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.05, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(); o.stop(actx.currentTime + dur);
    } catch (e) {}
  }
  const seq = (notes, step, type, vol) => notes.forEach((f, i) => setTimeout(() => tone(f, step / 1000 + 0.05, type, vol), i * step));
  GP.sfx = function (k) {
    if (k === 'stamp') { tone(140, 0.08, 'square', 0.06, 60); setTimeout(() => tone(520, 0.06, 'triangle', 0.04), 70); }
    if (k === 'reject') tone(220, 0.2, 'sawtooth', 0.05, 110);
    if (k === 'spawn') seq([660, 440], 60, 'square', 0.03);
    if (k === 'abolish') tone(300, 0.25, 'triangle', 0.05, 900);
    if (k === 'promote') seq([523, 659, 784], 90, 'triangle', 0.05);
    if (k === 'fall') seq([392, 330, 262], 110, 'triangle', 0.05);
    if (k === 'decree') seq([392, 392, 523], 120, 'square', 0.04);
    if (k === 'birth') seq([784, 988], 80, 'triangle', 0.04);
    if (k === 'arrive') seq([523, 659], 80, 'triangle', 0.03);
    if (k === 'death') seq([330, 294], 200, 'triangle', 0.04);
    if (k === 'win') seq([523, 659, 784, 1046], 140, 'triangle', 0.06);
    if (k === 'lose') seq([262, 247, 233, 220], 180, 'sawtooth', 0.04);
  };

  class UI {
    constructor(app) {
      this.app = app;
      this.selected = null;
      this.armedBuild = null;
      this.el = {
        hud: document.getElementById('hud'), goal: document.getElementById('goal'), build: document.getElementById('build'),
        tree: document.getElementById('tree'), inspector: document.getElementById('inspector'), log: document.getElementById('log'), modal: document.getElementById('modal'),
      };
      document.body.addEventListener('pointerdown', (e) => {
        const card = e.target.closest('[data-build]');
        if (card && !card.classList.contains('locked')) { e.preventDefault(); this.app.renderer.startBuildDrag(card.dataset.build); return; }
        const b = e.target.closest('[data-act]');
        if (!b) return;
        e.preventDefault();
        this.act(b.dataset.act, b.dataset);
      });
      document.body.addEventListener('keydown', (e) => {
        const b = e.target.closest && e.target.closest('[data-act],[data-build]');
        if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (b.dataset.build) this.arm(b.dataset.build); else this.act(b.dataset.act, b.dataset); }
        if (e.key === 'Escape') this.arm(null);
      });
      this.rates = { t: 0, last: null, d: { food: 0, wood: 0, stone: 0, gold: 0 } };
    }

    get g() { return this.app.game; }

    select(sel, keep) {
      if (!keep && this.selected && sel && this.selected.kind === sel.kind && this.selected.id === sel.id) return;
      this.selected = sel;
      this.render(true);
    }

    arm(key) { this.armedBuild = key; this.render(true); }

    act(a, d) {
      const g = this.g, app = this.app;
      switch (a) {
        case 'speed': app.setSpeed(+d.v); break;
        case 'pause': app.togglePause(); break;
        case 'mute': muted = !muted; try { localStorage.setItem('gp-muted', muted ? '1' : '0'); } catch (e) {} break;
        case 'audit': g.audit(+d.b, d.key); break;
        case 'abolish': g.abolish(+d.b, d.key); break;
        case 'reinstate': g.reinstate(+d.b, d.key); break;
        case 'fire': g.fireClerk(+d.id); if (this.selected && this.selected.id === +d.id) this.selected = null; break;
        case 'unnudge': g.nudge(+d.id, null); break;
        case 'select': this.select({ kind: d.kind, id: +d.id }); break;
        case 'disarm': this.arm(null); break;
        case 'close': this.closeModal(); break;
        case 'start': this.closeModal(); app.paused = false; break;
        case 'restart': this.closeModal(); app.newGame(); break;
        case 'help': this.showIntro(true); break;
      }
      this.render(true);
    }

    // ---------- panel ----------
    render(force) {
      const g = this.g;
      if (!g) return;
      const now = performance.now();
      if (!force && now - (this.lastRender || 0) < 250) return;
      this.lastRender = now;
      this.trackRates();
      this.renderHud();
      this.renderGoal();
      this.renderBuild();
      this.renderTree();
      this.renderInspector();
      this.renderLog();
      if (g.charterNotice && !this.modalOpen) { g.charterNotice = false; this.showCharter(); }
      if (g.pendingDecree && !this.modalOpen) { const d = g.pendingDecree; g.pendingDecree = null; this.showDecree(d); }
      if (g.state !== 'playing' && this.modalKind !== 'end') this.showEnd();
    }

    trackRates() {
      const g = this.g, r = this.rates;
      if (!r.last || g.time < r.t) { r.last = Object.assign({}, g.res); r.t = g.time; return; }
      const dt = g.time - r.t;
      if (dt < 5) return;
      for (const k of GP.RES) r.d[k] = ((g.res[k] - r.last[k]) / dt) * CONFIG.year;
      r.last = Object.assign({}, g.res); r.t = g.time;
    }

    renderHud() {
      const g = this.g, app = this.app;
      const kids = g.people.filter((p) => p.type !== 'clerk' && g.isChild(p)).length;
      const speeds = [1, 2, 4, 8].map((v) => `<button data-act="speed" data-v="${v}" class="${!app.paused && app.speed === v ? 'on' : ''}">${v}x</button>`).join('');
      const res = GP.RES.map((k) => {
        const d = this.rates.d[k];
        return `<div class="stat res" title="${RES_NAME[k]}: change per year"><span class="k">${RES_NAME[k]}</span><span class="v">${Math.floor(g.res[k])}</span><span class="sub ${d < -0.5 ? 'neg' : ''}">${d >= 0 ? '+' : ''}${d.toFixed(0)}/yr</span></div>`;
      }).join('');
      const pop = g.population();
      const yearFrac = (g.time % CONFIG.year) / CONFIG.year;
      const king = g.chartered
        ? `<div class="stat ${g.patience < 3 ? 'danger' : ''}" title="Years until the King gives up. Finished top parts add years."><span class="k">Royal Patience</span><span class="v">${g.patience.toFixed(1)} yrs</span></div>
           <div class="stat" title="Overhead from processes and clerks. Slows all work."><span class="k">Red Tape</span><span class="v">${g.redTape()}</span><div class="rtbar"><i style="width:${g.redTape()}%"></i></div><span class="sub">work at ${(g.redTapeFactor() * 100).toFixed(0)}% · ${g.audits} audit${g.audits === 1 ? '' : 's'} left</span></div>`
        : `<div class="stat quietstat"><span class="k">The King</span><span class="sub">has not heard of you yet</span></div>`;
      this.el.hud.innerHTML = `
        <div class="hud-row">
          <div class="stat"><span class="k">Year</span><span class="v">${g.year}</span><div class="daybar"><i style="width:${(yearFrac * 100).toFixed(1)}%"></i></div></div>
          <div class="stat" title="The newest generation alive. Children born in the village are one generation after their parents."><span class="k">Generation</span><span class="v">${g.generation()}</span></div>
          <div class="stat" title="Grown-ups / children${g.clerks().length ? ' / clerks' : ''}"><span class="k">People</span><span class="v">${pop}</span><span class="sub">${pop - kids} adults, ${kids} kids${g.clerks().length ? `, ${g.clerks().length} clerks` : ''}</span></div>
          ${res}
          ${king}
        </div>
        <div class="hud-row controls">
          <button data-act="pause" class="${app.paused ? 'on' : ''}">${app.paused ? '▶ Resume' : '❚❚ Pause'}</button>${speeds}
          <button data-act="mute" aria-label="Sound">${muted ? 'Sound off' : 'Sound on'}</button>
          <button data-act="help">How to play</button>
        </div>`;
    }

    renderGoal() {
      const g = this.g;
      this.el.goal.innerHTML = `<span class="gk">Next step</span> ${esc(g.goal())}${this.armedBuild ? ` <button data-act="disarm">Cancel placing ${esc(BUILDINGS[this.armedBuild].name)}</button>` : ''}`;
    }

    renderBuild() {
      const g = this.g;
      const cards = GP.BUILD_ORDER.filter((k) => {
        const d = BUILDINGS[k];
        if (d.kind !== 'grail') return true;
        return g.revealed.has(k) && !g.byKey(k);
      }).filter((k) => !(k === 'townhall' && g.byKey('townhall'))).map((k) => {
        const d = BUILDINGS[k];
        const lock = g.lockReason(k);
        const afford = g.affordable(k);
        const cls = lock ? 'locked' : afford ? '' : 'poor';
        const who = d.makers && d.makers !== 'any' ? (d.makers === 'villagers' ? 'Villagers' : d.makers.map((t) => TYPES[t].name).join(', ')) : d.kind === 'house' || d.kind === 'hall' ? '' : 'Anyone';
        return `<div class="bcard ${cls} ${this.armedBuild === k ? 'armed' : ''} ${d.kind === 'grail' ? 'grailcard' : ''}" data-build="${k}" tabindex="0" title="${esc(d.blurb)}">
          <div class="bn">${esc(d.name)}</div>
          <div class="bc">${lock ? `🔒 ${esc(lock)}` : esc(costText(d.cost))}</div>
          <div class="bb">${esc(d.blurb)}${who ? ` <i>Workers: ${esc(who)}.</i>` : ''}</div>
        </div>`;
      });
      const hidden = g.chartered ? 0 : 1;
      this.el.build.innerHTML = `<h3>Build</h3><p class="hint">Drag a card onto the meadow, or click a card then click a spot.</p><div class="bgrid">${cards.join('')}${hidden ? `<div class="bcard locked dream"><div class="bn">??? </div><div class="bb">The rest of the Grail is too faint to make out. Perhaps someone official needs to hear of it.</div></div>` : ''}</div>`;
    }

    renderTree() {
      const g = this.g;
      const node = (item, depth) => {
        const key = GP.MAKER_OF[item];
        const known = item === 'grail' ? true : g.revealed.has(key);
        const req = g.required(item), made = Math.min(req, g.made[item] || 0);
        const b = g.byKey(key);
        let state = made >= req ? 'done' : b && b.built ? 'working' : b ? 'waiting' : 'idle';
        let h = `<div class="tnode s-${state}" style="padding-left:${depth * 14 + 4}px" ${b ? `data-act="select" data-kind="building" data-id="${b.id}" tabindex="0"` : ''}>
          <span class="ti">${made >= req ? '✔' : known ? '○' : '?'}</span>${known ? esc(ITEMS[item]) : '???'} ${known ? `<span class="pc">${made}/${req}</span>` : ''}</div>`;
        if (known) for (const sub of Object.keys(g.needsOf(key))) h += node(sub, depth + 1);
        return h;
      };
      this.el.tree.innerHTML = `<h3>The Grail Recipe</h3>${g.chartered ? node('grail', 0) : `<div class="tnode"><span class="ti">?</span>The Holy Grail</div><div class="tnode" style="padding-left:18px"><span class="ti">?</span>???</div><div class="tnode" style="padding-left:18px"><span class="ti">?</span>???</div><div class="tnode" style="padding-left:18px"><span class="ti">?</span>???</div><p class="hint">Mad Wat insists it is made of "gold and very important parts". Building a Town Hall would get the King involved, and the King has a recipe.</p>`}`;
    }

    renderInspector() {
      const g = this.g, sel = this.selected;
      if (!sel) {
        this.el.inspector.innerHTML = `<h3>Inspector</h3><p class="hint">Click a building or a person to see what they are up to. People choose their own jobs; drag someone onto a building to nudge them there.</p>`;
        return;
      }
      if (sel.kind === 'person') return this.renderPerson(sel.id);
      const b = g.building(sel.id);
      if (!b) { this.selected = null; return this.renderInspector(); }
      const d = b.def;
      const assigned = g.assignedTo(b);
      const workers = g.workersOf(b);
      let status;
      if (!b.built) status = `Under construction: ${Math.floor((b.buildProgress / d.work) * 100)}%. ${assigned.length ? `${assigned.length} building it.` : 'Nobody is building it yet; idle people will come.'}`;
      else if (b.rejecting) status = `BLOCKED: the King requires a ${PROCESSES[b.rejecting].name} here.`;
      else if (d.kind === 'house') { const res = g.people.filter((p) => p.home === b.id); status = `Home to ${res.length}/${d.beds}: ${res.map((p) => esc(p.name)).join(', ') || 'nobody yet'}.`; }
      else if (d.kind === 'hall') status = 'Seat of the Royal Office of Sacred Procurement.';
      else if (d.kind === 'grail') {
        const need = g.need(b);
        const inputs = [];
        if (d.inputs) for (const [r, n] of Object.entries(d.inputs)) inputs.push(`${n} ${RES_NAME[r].toLowerCase()}`);
        for (const [it, v] of Object.entries(g.needsOf(b.key))) inputs.push(`${g.perUnit(v)} ${ITEMS[it]} (have ${b.buffer[it] || 0})`);
        status = b.reserved ? `Making ${ITEMS[d.makes]}: ${Math.floor((b.progress / d.unitWork) * 100)}%.` : need <= 0 ? `All ${ITEMS[d.makes]} needed is made.` : `Needs ${inputs.join(' + ')} per ${ITEMS[d.makes]}.`;
        if (d.parent && !g.has(d.parent)) status += ` Finished pieces wait here until the ${BUILDINGS[d.parent].name} exists.`;
      } else if (d.kind === 'train') status = 'Peasants who train here become Squires. Squires and Knights train for promotion.';
      else status = `${workers.length ? `Producing about ${(g.workPower(b) * d.rate * CONFIG.year).toFixed(0)} ${RES_NAME[d.res].toLowerCase()} per year.` : 'Nobody working right now.'}`;
      const who = d.makers && d.makers !== 'any' ? (d.makers === 'villagers' ? 'Villagers' : d.makers.map((t) => TYPES[t].name).join(', ')) : 'Anyone';
      const combos = b.built ? g.activeCombos(b) : [];
      const procs = b.processes.map((p) => {
        const P = PROCESSES[p.key];
        const tag = p.audited ? (p.loadBearing ? '<span class="tag lb">load-bearing</span>' : '<span class="tag fl">fluff</span>') : '<span class="tag q">unaudited</span>';
        const req = g.isRequired(b, p.key) ? '<span class="tag lb">REQUIRED BY DECREE</span>' : '';
        return `<li><div><b>${esc(P.name)}</b> ${tag}${req}</div><div class="hint">${esc(P.desc)}</div>
          <div class="pstats">+${Math.round(P.work * 100)}% work · ${P.rt} red tape</div>
          <div class="btns">${p.audited ? '' : `<button data-act="audit" data-b="${b.id}" data-key="${p.key}" ${g.audits ? '' : 'disabled'}>Audit</button>`}<button data-act="abolish" data-b="${b.id}" data-key="${p.key}" class="danger">Abolish</button></div></li>`;
      }).join('');
      const abol = b.abolished.map((k) => `<li class="abol"><s>${esc(PROCESSES[k].name)}</s> <button data-act="reinstate" data-b="${b.id}" data-key="${k}">Reinstate (${CONFIG.reinstateCost} gold)</button></li>`).join('');
      this.el.inspector.innerHTML = `<h3>${esc(d.name)}</h3>
        <p class="status">${status}</p>
        <p class="hint">${esc(d.blurb)}</p>
        <table class="kv">${d.kind !== 'house' && d.kind !== 'hall' ? `<tr><td>Who can work</td><td>${who}</td></tr><tr><td>Places</td><td>${assigned.length}/${g.capacity(b)}</td></tr>` : ''}
        ${assigned.length ? `<tr><td>Here now</td><td>${assigned.map((p) => `<a data-act="select" data-kind="person" data-id="${p.id}" tabindex="0">${esc(p.name)}</a>`).join(', ')}</td></tr>` : ''}</table>
        ${combos.map((cb) => `<div class="combo">★ <b>${cb.name}</b>: ×${cb.speed} speed${cb.quality ? `, +${cb.quality} quality` : ''}${cb.certify ? ', parts CERTIFIED' : ''}. ${g.chartered ? `Will spawn a ${PROCESSES[cb.spawnProcess].name}${cb.spawnClerk ? ' and a clerk' : ''}.` : ''}</div>`).join('')}
        ${g.chartered && b.built ? `<h4>Paperwork</h4>${procs ? `<ul class="procs">${procs}</ul>` : '<p class="hint">No processes. Suspiciously efficient.</p>'}${abol ? `<h4>Abolished</h4><ul class="procs">${abol}</ul>` : ''}` : ''}`;
    }

    renderPerson(id) {
      const g = this.g, p = g.person(id);
      if (!p) { this.selected = null; return this.renderInspector(); }
      const T = TYPES[p.type];
      const child = g.isChild(p);
      const doing = { walk: 'walking', work: 'working', sleep: 'sleeping', forage: 'foraging in the meadow', gamble: 'gambling', preach: 'preaching about the Grail', play: 'playing', loiter: 'shuffling papers', protest: 'protesting', idle: 'thinking' }[p.state] || p.state;
      const job = p.job && g.building(p.job);
      const parents = p.parents.map((i) => g.person(i)).filter(Boolean);
      const bar = (v, cls) => `<div class="mbar ${cls}"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></div>`;
      if (p.type === 'clerk') {
        this.el.inspector.innerHTML = `<h3>${esc(p.name)}</h3><p><b>Clerk</b>, currently ${doing}.</p><p class="hint">${esc(GP.TYPE_BLURB.clerk)}</p>
          <div class="btns"><button data-act="fire" data-id="${p.id}" class="danger">Dismiss clerk</button></div>`;
        return;
      }
      const role = child ? `Child (grows up at age ${Math.round(CONFIG.childUntil * 10)})` : p.mad ? 'Mad Peasant, founder of the village' : T.name;
      const next = child ? (p.destiny === 'squire' ? 'Will become a Squire.' : '') : T.promoteTo ? `${Math.floor(p.xp)}/${T.xp} experience to ${TYPES[T.promoteTo].name}` + (T.faction === 'villagers' ? ' (learned at a Workshop, Gold Mine or Grail workshop)' : '') + (p.type === 'peasant' ? `; or ${Math.floor(p.trainXp)}/3 at a Training Yard to become a Squire` : '') : T.tier === 0 ? 'Fallen. Cannot be promoted.' : 'Top of the ladder.';
      const viceName = T.faction === 'knights' ? 'Gambling' : 'Overwork';
      this.el.inspector.innerHTML = `<h3>${esc(p.name)}</h3>
        <p><b>${esc(role)}</b>, generation ${p.gen}, age ${Math.floor(p.age * 10)}. Currently ${doing}${job ? ` at the ${esc(job.def.name)}` : ''}.</p>
        ${child ? '<p class="hint">Children play near home. Drag a child onto a Training Yard to raise them as a Squire.</p>' : `<p class="hint">${esc(GP.TYPE_BLURB[p.type])}</p>`}
        <table class="kv">
          <tr><td>Hunger</td><td>${bar(p.hunger, 'hunger')}</td></tr>
          <tr><td>Energy</td><td>${bar(p.energy, 'energy')}</td></tr>
          ${child ? '' : `<tr><td>${viceName}</td><td>${bar(p.vice, 'vice')}</td></tr>`}
          ${next ? `<tr><td>Next</td><td>${next}</td></tr>` : ''}
          <tr><td>Home</td><td>${p.home ? 'a Hut' : 'sleeps by the fire'}</td></tr>
          ${parents.length ? `<tr><td>Parents</td><td>${parents.map((q) => `<a data-act="select" data-kind="person" data-id="${q.id}" tabindex="0">${esc(q.name)}</a>`).join(' & ')}</td></tr>` : ''}
          ${p.nudge && g.building(p.nudge) ? `<tr><td>Nudged to</td><td>${esc(g.building(p.nudge).def.name)} <button data-act="unnudge" data-id="${p.id}">Let them decide</button></td></tr>` : ''}
        </table>`;
    }

    renderLog() {
      const g = this.g;
      const top = g.log[g.log.length - 1];
      if (g.log.length === this.lastLogLen && top === this.lastLogTop) return;
      this.lastLogLen = g.log.length; this.lastLogTop = top;
      this.el.log.innerHTML = `<h3>Village Chronicle</h3>` + g.log.slice(-50).reverse().map((l) => `<p class="l-${l.kind}"><span class="d">Y${l.year}</span> ${esc(l.text)}</p>`).join('');
    }

    // ---------- modals ----------
    openModal(html, kind, pause) {
      this.el.modal.innerHTML = `<div class="sheet">${html}</div>`;
      this.el.modal.hidden = false;
      this.modalOpen = true;
      this.modalKind = kind;
      const b = this.el.modal.querySelector('button');
      if (b) b.focus();
    }
    closeModal() { this.el.modal.hidden = true; this.modalOpen = false; this.modalKind = null; }

    showIntro(fromHelp) {
      this.app.paused = true;
      this.openModal(`<h2>Grail Pending</h2>
        <p class="lede">One night, Mad Wat sees a golden cup in the sky. Nobody else can see it. He decides to build it anyway.</p>
        <ul>
          <li><b>Build from nothing.</b> Drag buildings from the panel onto the meadow. Start with a Woodcutter's Hut and a Field.</li>
          <li><b>People live their own lives.</b> They pick jobs, eat, sleep, gamble and gossip by themselves. Drag someone onto a building to <i>nudge</i> them there. Mad Wat may ignore you.</li>
          <li><b>Generations.</b> Spare food draws newcomers. Couples in a Hut have children, children grow up, and the old pass on. The Grail will take several lifetimes.</li>
          <li><b>Then the bureaucracy.</b> A Town Hall gets the King involved: you get the recipe, a deadline, decrees, and paperwork on every building. Audit it, abolish the fluff, and keep the load-bearing forms.</li>
        </ul>
        <p class="hint">Space pauses. This tutorial was approved by three committees and one confused goose.</p>
        <div class="btns"><button data-act="start" class="primary">${fromHelp ? 'Back to the village' : 'Follow the vision'}</button></div>`, 'intro');
    }

    showCharter() {
      this.app.paused = true;
      this.openModal(`<h2>By Royal Charter</h2>
        <div class="decree"><div class="seal"></div><p>Word of a village building a <b>Holy Grail</b> has reached the King. He is delighted, and also annoyed he did not think of it first.</p>
        <p>He hereby charters the <b>Royal Office of Sacred Procurement</b>, sends the recipe, and grants you <b>${CONFIG.patienceYears} years</b>.</p></div>
        <ul>
          <li>The <b>recipe</b> is now in the panel. Build the Goldsmith, Gem Setter and Royal Chancery to learn what they need.</li>
          <li>Every building now has <b>paperwork</b> (the scrolls on its roof). It slows work and adds <b>Red Tape</b>.</li>
          <li>You get ${CONFIG.auditsPerYear} <b>audits</b> a year. Some paperwork is secretly load-bearing: a royal decree will demand it later.</li>
          <li>A <b>decree</b> arrives every year from now on.</li>
        </ul>
        <div class="btns"><button data-act="start" class="primary">Sign in triplicate</button></div>`, 'charter');
    }

    showDecree(d) {
      this.app.paused = true;
      this.openModal(`<h2>Year ${d.year}: A Royal Decree</h2>
        <div class="decree"><div class="seal"></div><h3>${esc(d.title)}</h3><p>${esc(d.text)}</p></div>
        <div class="btns"><button data-act="start" class="primary">Noted, filed, and sighed at</button></div>`, 'decree');
    }

    showEnd() {
      const g = this.g, r = g.result;
      if (!r) return;
      const s = g.stats;
      const stats = `<table class="ledger"><tr><td>Years</td><td>${r.years}</td></tr><tr><td>Generations</td><td>${r.generation}</td></tr><tr><td>Born / arrived / died</td><td>${s.born} / ${s.arrived} / ${s.died}</td></tr><tr><td>Grail pieces made</td><td>${s.made}</td></tr><tr><td>Rejected by inspectors</td><td>${s.rejected}</td></tr><tr><td>Paperwork abolished / spawned</td><td>${s.abolished} / ${s.spawned}</td></tr><tr><td>Promotions / falls</td><td>${s.promotions} / ${s.falls}</td></tr></table>`;
      if (r.won) {
        this.openModal(`<h2>The Grail Is Real!</h2>
          <p class="lede">${r.generation} generations after Mad Wat's vision, the King holds the Holy Grail up to the light, says "Hm," and asks whether it comes in blue. This is the highest praise on record.</p>
          <table class="ledger"><tr><td>Grail quality</td><td>${r.quality}</td></tr><tr><td>Royal Patience left</td><td>${r.patience} years</td></tr><tr><td>Final Red Tape</td><td>${r.redTape}</td></tr><tr class="tot"><td>Score</td><td>${r.score}</td></tr></table>
          ${stats}
          <div class="btns"><button data-act="restart" class="primary">Dream again</button></div>`, 'end');
      } else {
        const why = r.why === 'patience' ? `The King ran out of patience in year ${r.years}, with ${r.parts} of 3 great parts done. The Office is closed and its staff are sent to the dungeon, which has a waiting list.` : `In year ${r.years} the last villager is gone. The vision fades over an empty meadow.`;
        this.openModal(`<h2>${r.why === 'patience' ? 'To the Dungeon' : 'The Dream Fades'}</h2><p class="lede">${why}</p>${stats}
          <div class="btns"><button data-act="restart" class="primary">Another mad peasant, another vision</button></div>`, 'end');
      }
    }
  }

  GP.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
