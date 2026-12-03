// Grail Pending: side panel, modals, sounds.
(function (root) {
  const GP = (root.GP = root.GP || {});
  const { TYPES, STATIONS, PROCESSES, STAFFERS, COMBOS, CONFIG } = GP;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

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
  GP.sfx = function (k) {
    if (k === 'stamp') { tone(140, 0.08, 'square', 0.06, 60); setTimeout(() => tone(520, 0.06, 'triangle', 0.04), 70); }
    if (k === 'reject') { tone(220, 0.2, 'sawtooth', 0.05, 110); }
    if (k === 'spawn') { tone(660, 0.05, 'square', 0.03); setTimeout(() => tone(440, 0.08, 'square', 0.03), 60); }
    if (k === 'abolish') { tone(300, 0.25, 'triangle', 0.05, 900); }
    if (k === 'promote') { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'triangle', 0.05), i * 90)); }
    if (k === 'fall') { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.15, 'triangle', 0.05), i * 110)); }
    if (k === 'decree') { [392, 392, 523].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'square', 0.04), i * 120)); }
    if (k === 'win') { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.06), i * 140)); }
    if (k === 'lose') { [262, 247, 233, 220].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'sawtooth', 0.04), i * 180)); }
  };

  class UI {
    constructor(app) {
      this.app = app;
      this.selected = null;
      this.el = {
        hud: document.getElementById('hud'),
        tree: document.getElementById('tree'),
        inspector: document.getElementById('inspector'),
        office: document.getElementById('office'),
        log: document.getElementById('log'),
        modal: document.getElementById('modal'),
      };
      document.body.addEventListener('pointerdown', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        e.preventDefault();
        this.act(b.dataset.act, b.dataset);
      });
      document.body.addEventListener('keydown', (e) => {
        const b = e.target.closest && e.target.closest('[data-act]');
        if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.act(b.dataset.act, b.dataset); }
      });
      this.lastLogLen = -1;
    }

    get g() { return this.app.game; }

    select(sel, keep) {
      if (!keep && this.selected && sel && this.selected.kind === sel.kind && this.selected.id === sel.id) return;
      this.selected = sel;
      this.render(true);
    }

    confirmDismiss(id) { this.g.dismiss(id); if (this.selected && this.selected.id === id) this.selected = null; this.render(true); }

    act(a, d) {
      const g = this.g, app = this.app;
      switch (a) {
        case 'speed': app.setSpeed(+d.v); break;
        case 'pause': app.togglePause(); break;
        case 'mute': muted = !muted; try { localStorage.setItem('gp-muted', muted ? '1' : '0'); } catch (e) {} break;
        case 'hire': g.hire(d.type); break;
        case 'audit': g.audit(d.sid, d.key); break;
        case 'abolish': g.abolish(d.sid, d.key); break;
        case 'reinstate': g.reinstate(d.sid, d.key); break;
        case 'fire': g.fireStaffer(+d.id); break;
        case 'dismiss': this.confirmDismiss(+d.id); break;
        case 'unassign': g.assign(+d.id, null); break;
        case 'select': this.select({ kind: d.kind, id: d.kind === 'char' ? +d.id : d.id }); break;
        case 'close-ledger': g.closeLedger(); this.closeModal(); break;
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
      if (!force && now - (this.lastRender || 0) < 200) return;
      this.lastRender = now;
      this.renderHud();
      this.renderTree();
      this.renderInspector();
      this.renderOffice();
      this.renderLog();
      if (g.ledgerPending && !this.modalOpen) this.showLedger(g.ledgerPending);
      if (g.state !== 'playing' && this.modalKind !== 'end') this.showEnd();
    }

    renderHud() {
      const g = this.g, app = this.app;
      const rt = g.redTape();
      const costs = g.dailyCosts();
      const dayFrac = g.dayT / CONFIG.dayLength;
      const speeds = [1, 2, 4].map((v) => `<button data-act="speed" data-v="${v}" class="${!app.paused && app.speed === v ? 'on' : ''}">${v}x</button>`).join('');
      this.el.hud.innerHTML = `
        <div class="hud-row">
          <div class="stat"><span class="k">Day</span><span class="v">${g.day}</span><div class="daybar"><i style="width:${(dayFrac * 100).toFixed(1)}%"></i></div></div>
          <div class="stat ${g.patience <= 3 ? 'danger' : ''}" title="Days until the King loses patience. Finishing a top part adds days."><span class="k">Royal Patience</span><span class="v">${g.patience} days</span></div>
          <div class="stat ${g.gold < 0 ? 'danger' : ''}" title="Stipend ${g.stipend}/day, costs ${costs.total.toFixed(0)}/day"><span class="k">Gold</span><span class="v">${Math.floor(g.gold)}g</span><span class="sub">${g.stipend - costs.total >= 0 ? '+' : ''}${(g.stipend - costs.total).toFixed(0)}/day</span></div>
          <div class="stat" title="Overhead from processes and spawned staff. Slows all work. At 100 the Office starts losing finished parts."><span class="k">Red Tape</span><span class="v">${rt}</span><div class="rtbar"><i style="width:${rt}%"></i></div><span class="sub">work at ${(g.redTapeFactor() * 100).toFixed(0)}% speed</span></div>
          <div class="stat" title="Audits reveal whether a process is load-bearing. One per day."><span class="k">Audits</span><span class="v">${g.audits}</span></div>
        </div>
        <div class="hud-row controls">
          <button data-act="pause" class="${app.paused ? 'on' : ''}">${app.paused ? '▶ Resume' : '❚❚ Pause'}</button>${speeds}
          <button data-act="mute">${muted ? '🔇' : '🔊'}</button>
          <button data-act="help">?</button>
        </div>`;
    }

    renderTree() {
      const g = this.g;
      const icon = { done: '✔', working: '⚒', waiting: '⌛', idle: '·', rejecting: '✖', inactive: '' };
      const line = (sid, depth) => {
        const st = g.stations[sid];
        if (!st.active) return '';
        const s = g.status(sid);
        let h = `<div class="tnode s-${s} ${this.selected && this.selected.id === sid ? 'sel' : ''}" style="padding-left:${depth * 14 + 4}px" data-act="select" data-kind="station" data-id="${sid}" tabindex="0"><span class="ti">${icon[s]}</span>${esc(st.def.name)}${st.processes.length ? ` <span class="pc">${'▤'.repeat(st.processes.length)}</span>` : ''}</div>`;
        for (const c of Object.keys(st.needs)) h += line(c, depth + 1);
        return h;
      };
      this.el.tree.innerHTML = `<h3>The Grail, per Recipe</h3>${line('grail', 0)}`;
    }

    renderInspector() {
      const g = this.g, sel = this.selected;
      if (!sel) {
        this.el.inspector.innerHTML = `<h3>Inspector</h3><p class="hint">Click a workstation or a person. Drag people onto workstations to put them to work.</p>`;
        return;
      }
      if (sel.kind === 'char') {
        const c = g.char(sel.id);
        if (!c) { this.selected = null; return this.renderInspector(); }
        const T = TYPES[c.type];
        const where = c.at ? `working at <b>${esc(g.stations[c.at].def.name)}</b>` : 'idling in the courtyard';
        const vice = T.faction === 'knights' ? 'Gambling (rises when idle)' : 'Overwork (rises while working, falls while resting in the courtyard)';
        const next = T.promoteTo ? `${c.xp}/${T.xp} parts to ${TYPES[T.promoteTo].name}` : T.tier === 0 ? 'Fallen. Cannot be promoted.' : 'Top of the ladder.';
        const can = GP.STATION_ORDER.filter((sid) => g.stations[sid].active && g.canWork(c, g.stations[sid])).map((sid) => STATIONS[sid].short).join(', ');
        this.el.inspector.innerHTML = `<h3>${esc(c.name)}</h3>
          <p><b>${T.name}</b> (${T.faction === 'knights' ? 'Knights' : 'Villagers'}${T.tier ? `, tier ${T.tier}` : ', fallen'}), ${where}.</p>
          <p class="hint">${esc(GP.TYPE_BLURB[c.type])}</p>
          <table class="kv"><tr><td>Power</td><td>${T.power}</td></tr><tr><td>Quality</td><td>${T.quality}</td></tr><tr><td>Wage</td><td>${g.wageOf(c)}g/day</td></tr>
          <tr><td>Promotion</td><td>${next}</td></tr><tr><td>${vice}</td><td>${Math.floor(c.vice)}/100</td></tr><tr><td>Can work at</td><td>${can || 'nowhere, apparently'}</td></tr></table>
          <div class="btns">${c.at ? `<button data-act="unassign" data-id="${c.id}">Send to courtyard</button>` : ''}<button data-act="dismiss" data-id="${c.id}" class="danger">Dismiss (${CONFIG.severance}g)</button></div>`;
        return;
      }
      const st = g.stations[sel.id];
      const s = g.status(sel.id);
      const workers = g.workersAt(st);
      const combos = g.activeCombos(st);
      const statusText = { done: 'Quota met. Nothing more needed here.', working: `Working at ${g.workRate(st).toFixed(2)} work/s.`, waiting: 'Waiting for sub-parts.', idle: 'Nobody here can do this job.', rejecting: `REJECTING: the King requires a ${PROCESSES[st.rejecting] ? PROCESSES[st.rejecting].name : ''}.`, inactive: '' }[s];
      const extra = st.processes.reduce((a, p) => a + PROCESSES[p.key].work, 0);
      const procs = st.processes.map((p) => {
        const P = PROCESSES[p.key];
        const tag = p.audited ? (p.loadBearing ? '<span class="tag lb">load-bearing</span>' : '<span class="tag fl">fluff</span>') : '<span class="tag q">unaudited</span>';
        const req = g.isRequired(st.id, p.key) ? '<span class="tag lb">REQUIRED BY DECREE</span>' : '';
        return `<li><div><b>${esc(P.name)}</b> ${tag}${req}</div><div class="hint">${esc(P.desc)}</div>
          <div class="pstats">+${Math.round(P.work * 100)}% work · ${P.rt} red tape${P.upkeep ? ` · ${P.upkeep}g/day` : ''}</div>
          <div class="btns">${p.audited ? '' : `<button data-act="audit" data-sid="${st.id}" data-key="${p.key}" ${g.audits ? '' : 'disabled'}>Audit</button>`}<button data-act="abolish" data-sid="${st.id}" data-key="${p.key}" class="danger">Abolish</button></div></li>`;
      }).join('');
      const abol = st.abolished.map((k) => `<li class="abol"><s>${esc(PROCESSES[k].name)}</s> <button data-act="reinstate" data-sid="${st.id}" data-key="${k}">Reinstate (${CONFIG.reinstateCost}g)</button></li>`).join('');
      const makers = st.def.makers.map((t) => TYPES[t].name).join(', ');
      this.el.inspector.innerHTML = `<h3>${esc(st.def.name)}</h3>
        <p class="status s-${s}">${statusText}</p>
        <table class="kv"><tr><td>Made by</td><td>${makers}</td></tr>
        <tr><td>Work per unit</td><td>${st.def.work} (+${Math.round(extra * 100)}% paperwork)</td></tr>
        <tr><td>Still needed</td><td>${g.need(st.id)}</td></tr>
        <tr><td>Staff</td><td>${workers.length ? workers.map((c) => `<a data-act="select" data-kind="char" data-id="${c.id}" tabindex="0">${esc(c.name)}</a>${g.canWork(c, st) ? '' : ' ✗'}`).join(', ') : 'none'}</td></tr></table>
        ${combos.length ? combos.map((cb) => `<div class="combo">★ <b>${cb.name}</b>: ×${cb.speed} speed${cb.quality ? `, +${cb.quality} quality` : ''}${cb.certify ? ', parts CERTIFIED' : ''}. Spawns ${PROCESSES[cb.spawnProcess].name}${cb.spawnStaff ? ` and a ${STAFFERS[cb.spawnStaff].name}` : ''}.</div>`).join('') : ''}
        <h4>Processes</h4>${procs ? `<ul class="procs">${procs}</ul>` : '<p class="hint">No processes. Suspiciously efficient.</p>'}
        ${abol ? `<h4>Abolished</h4><ul class="procs">${abol}</ul>` : ''}`;
    }

    renderOffice() {
      const g = this.g;
      const staff = g.staffers.map((s) => `<li><b>${esc(STAFFERS[s.key].name)}</b> <span class="hint">${STAFFERS[s.key].wage}g/day, ${STAFFERS[s.key].rt} red tape. ${esc(STAFFERS[s.key].desc)}</span> <button data-act="fire" data-id="${s.id}" class="danger">Fire (${CONFIG.staffSeverance}g)</button></li>`).join('');
      this.el.office.innerHTML = `<h3>Recruitment &amp; Annex</h3>
        <div class="btns"><button data-act="hire" data-type="squire">Hire Squire (15g)</button><button data-act="hire" data-type="peasant">Hire Peasant (10g)</button></div>
        <h4>Combos to discover</h4><ul class="combos">${COMBOS.map((c) => `<li><b>${c.name}</b>: ${c.desc}</li>`).join('')}</ul>
        ${staff ? `<h4>Annex staff</h4><ul class="procs">${staff}</ul>` : ''}`;
    }

    renderLog() {
      const g = this.g;
      if (g.log.length === this.lastLogLen && g.log[g.log.length - 1] === this.lastLogTop) return;
      this.lastLogLen = g.log.length;
      this.lastLogTop = g.log[g.log.length - 1];
      this.el.log.innerHTML = `<h3>Minutes of the Office</h3>` + g.log.slice(-40).reverse().map((l) => `<p class="l-${l.kind}"><span class="d">D${l.day}</span> ${esc(l.text)}</p>`).join('');
    }

    // ---------- modals ----------
    openModal(html, kind) {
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
        <p class="lede">The King wants the Holy Grail. You run the <b>Royal Office of Sacred Procurement</b>, whose motto is "We'll get back to you."</p>
        <ul>
          <li><b>Drag people onto workstations.</b> Each station makes one part of the Grail, and only certain people can do each job (a red ✗ means "not my department").</li>
          <li>Parts flow up the tree: sub-parts → Bowl, Stem, Royal Approval → the Grail.</li>
          <li><b>Processes</b> (the little scrolls ▤) slow work and add <b>Red Tape</b>. Abolish them... but <b>audit</b> first: some are secretly load-bearing, and a royal decree will demand them later.</li>
          <li><b>Combos</b> of people work far faster, and also invent new paperwork and staff. That is the deal.</li>
          <li>Idle Knights gamble and become Drunkards. Overworked Villagers become Rebels. Rest your villagers in the courtyard.</li>
          <li>Finish the Grail before <b>Royal Patience</b> runs out. Finished top parts buy you more days.</li>
        </ul>
        <p class="hint">Space pauses. This tutorial was approved by three committees and one confused goose.</p>
        <div class="btns"><button data-act="start" class="primary">${fromHelp ? 'Back to work' : 'Open the Office'}</button></div>`, 'intro');
    }

    showLedger(r) {
      const c = r.costs;
      const decree = r.decree ? `<div class="decree"><div class="seal"></div><h3>${esc(r.decree.title)}</h3><p>${esc(r.decree.text)}</p></div>` : `<p class="hint">No decree this morning. The King is busy with a jigsaw.</p>`;
      this.openModal(`<h2>Evening Ledger, Day ${r.day}</h2>
        <table class="ledger">
          <tr><td>Royal stipend</td><td>+${r.stipend}g</td></tr>
          <tr><td>Wages</td><td>−${c.wages.toFixed(0)}g</td></tr>
          ${c.staff ? `<tr><td>Annex staff</td><td>−${c.staff}g</td></tr>` : ''}
          ${c.upkeep ? `<tr><td>Process upkeep</td><td>−${c.upkeep}g</td></tr>` : ''}
          <tr class="tot"><td>Treasury</td><td>${Math.floor(r.startGold)}g → ${Math.floor(r.endGold)}g</td></tr>
          <tr><td>Red Tape</td><td>${r.redTape}</td></tr>
          <tr><td>Royal Patience</td><td>${r.patience} days left</td></tr>
        </table>
        ${r.lost ? `<p class="bad">The Office misplaced a ${esc(r.lost)}. Red Tape is at maximum.</p>` : ''}
        ${r.endGold < 0 ? `<p class="bad">The treasury is in debt. Unpaid staff work at unpaid speed (30%).</p>` : ''}
        <h3>Morning of Day ${r.day + 1}</h3>${decree}
        <div class="btns"><button data-act="close-ledger" class="primary">Sign in triplicate &amp; continue</button></div>`, 'ledger');
    }

    showEnd() {
      const g = this.g, r = g.result;
      if (!r) return;
      const s = g.stats;
      const stats = `<table class="ledger"><tr><td>Parts made</td><td>${s.made}</td></tr><tr><td>Parts rejected by inspectors</td><td>${s.rejected}</td></tr><tr><td>Processes abolished</td><td>${s.abolished}</td></tr><tr><td>Paperwork & staff spawned</td><td>${s.spawned}</td></tr><tr><td>Promotions / falls</td><td>${s.promotions} / ${s.falls}</td></tr><tr><td>Final Red Tape</td><td>${r.redTape}</td></tr></table>`;
      if (r.won) {
        this.openModal(`<h2>The Grail Is Presented!</h2>
          <p class="lede">The King holds it up to the light, says "Hm," and asks whether it comes in blue. This is the highest praise on record.</p>
          <table class="ledger"><tr><td>Grail quality</td><td>${r.quality}</td></tr><tr><td>Days to spare</td><td>${r.daysLeft}</td></tr><tr class="tot"><td>Score</td><td>${r.score}</td></tr></table>
          ${stats}
          <p class="hint">Score = quality × 100 + days to spare × 50 − Red Tape × 5. A new form has been created to record it.</p>
          <div class="btns"><button data-act="restart" class="primary">Another Grail, please</button></div>`, 'end');
      } else {
        this.openModal(`<h2>To the Dungeon</h2>
          <p class="lede">Royal Patience has run out on day ${r.day}. You finished ${r.parts} of 3 top parts. The dungeon also has a waiting list, so you take a number.</p>
          ${stats}
          <div class="btns"><button data-act="restart" class="primary">Appeal (start a new run)</button></div>`, 'end');
      }
    }
  }

  GP.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
