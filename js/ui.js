// Grail Pending v0.3: HUD, hand of cards, agenda, Grail panel, chronicle and modals.
(function () {
  const GP = window.GP;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ACTS = { 1: 'Act I · The Exile', 2: 'Act II · The Village', 3: 'Act III · The Office' };

  let audio = null;
  GP.sfx = function (kind) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), gn = audio.createGain();
      const f = { play: 520, bad: 160, good: 780, turn: 330, stamp: 110 }[kind] || 440;
      o.type = kind === 'stamp' ? 'square' : 'triangle';
      o.frequency.setValueAtTime(f, audio.currentTime);
      o.frequency.exponentialRampToValueAtTime(f * (kind === 'bad' ? 0.6 : 1.5), audio.currentTime + 0.12);
      gn.gain.setValueAtTime(0.06, audio.currentTime);
      gn.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18);
      o.connect(gn); gn.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.2);
    } catch (e) { /* no sound, no problem */ }
  };

  class UI {
    constructor(app) {
      this.app = app;
      this.armed = null;
      this.modalOpen = false;
      this.lastLog = -1;
      this.grailCanvas = null;
      this.bindHand();
      document.addEventListener('keydown', (e) => {
        if (this.modalOpen) return;
        if (e.key === 'e' || e.key === 'E') this.endTurn();
        if (e.key === 'Escape') { this.armed = null; this.refresh(); }
        const n = +e.key;
        if (n >= 1 && n <= 9) { const c = this.g.hand[n - 1]; if (c) this.tapCard(c.id); }
      });
    }
    get g() { return this.app.game; }

    toast(text, bad) {
      const t = $('toast');
      t.textContent = text;
      t.className = bad ? 'bad show' : 'show';
      clearTimeout(this.toastT);
      this.toastT = setTimeout(() => (t.className = ''), 2200);
    }

    // ---------- cards ----------
    cardHTML(key, opts) {
      opts = opts || {};
      const d = GP.CARDS[key];
      const office = d.office && this.g.act === 2 && !opts.noOffice ? `<div class="heir">Heir learns: ${esc(GP.CARDS[d.office].name)}</div>` : '';
      return `<div class="gcard t-${d.tier} k-${d.kind}${opts.disabled ? ' off' : ''}${opts.armed ? ' armed' : ''}${opts.stamp ? ' stamped' : ''}" ${opts.id != null ? `data-id="${opts.id}"` : ''} ${opts.pick != null ? `data-pick="${opts.pick}"` : ''} title="${esc(opts.disabled || d.flavour)}">
        ${d.kind !== 'choice' ? `<div class="cost">${d.cost == null ? '✖' : d.cost}</div>` : ''}
        <div class="icon">${d.icon}</div>
        <div class="name">${esc(d.name)}</div>
        <div class="text">${esc(d.text)}${d.target ? ' <b>Target: agenda item.</b>' : ''}</div>
        ${d.hit || d.guard ? `<div class="combat${this.g.fight ? ' live' : ''}">${d.hit ? `<span>⚔ ${d.hit}</span>` : ''}${d.guard ? `<span>🛡 ${d.guard}</span>` : ''}</div>` : ''}
        <div class="flav">${esc(d.flavour)}</div>
        ${office}
        ${opts.stamp ? `<div class="stamp">${esc(opts.stamp)}</div>` : ''}
      </div>`;
    }

    bindHand() {
      const hand = $('hand');
      let drag = null;
      hand.addEventListener('pointerdown', (e) => {
        const el = e.target.closest('.gcard');
        if (!el || this.modalOpen) return;
        drag = { id: +el.dataset.id, el, x: e.clientX, y: e.clientY, moving: false, ghost: null };
        el.setPointerCapture(e.pointerId);
      });
      hand.addEventListener('pointermove', (e) => {
        if (!drag) return;
        if (!drag.moving && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
          drag.moving = true;
          drag.ghost = drag.el.cloneNode(true);
          drag.ghost.classList.add('ghost');
          document.body.appendChild(drag.ghost);
          drag.el.classList.add('lifted');
          if (this.g.needsTarget(drag.id)) { this.armed = drag.id; this.markArmable(); }
        }
        if (drag.moving) {
          drag.ghost.style.left = e.clientX - 70 + 'px';
          drag.ghost.style.top = e.clientY - 90 + 'px';
          const over = document.elementFromPoint(e.clientX, e.clientY);
          document.querySelectorAll('.cr.hover').forEach((x) => x.classList.remove('hover'));
          const cr = over && over.closest('.cr');
          if (cr) cr.classList.add('hover');
        }
      });
      const up = (e) => {
        if (!drag) return;
        const d = drag; drag = null;
        if (!d.moving) return this.tapCard(d.id);
        d.ghost.remove();
        d.el.classList.remove('lifted');
        const over = document.elementFromPoint(e.clientX, e.clientY);
        const cr = over && over.closest('.cr');
        const onStage = over && over.closest('.stage, #agenda');
        if (cr) this.playCard(d.id, +cr.dataset.cr);
        else if (onStage && !this.g.needsTarget(d.id)) this.playCard(d.id);
        else { if (!this.g.needsTarget(d.id)) this.armed = null; this.refresh(); }
      };
      hand.addEventListener('pointerup', up);
      hand.addEventListener('pointercancel', () => { if (drag && drag.ghost) drag.ghost.remove(); drag = null; this.refresh(); });
      $('agenda').addEventListener('click', (e) => {
        const cr = e.target.closest('.cr');
        if (!cr) return;
        if (this.armed) this.playCard(this.armed, +cr.dataset.cr);
        else this.toast('Pick a card first, then this agenda item. Or drag a card onto it.');
      });
      $('endturn').addEventListener('click', () => this.endTurn());
    }
    markArmable() { document.querySelectorAll('.cr').forEach((x) => x.classList.toggle('armable', !!this.armed)); }

    tapCard(id) {
      const g = this.g;
      if (g.needsTarget(id)) {
        if (!g.agenda.length) return this.toast('Nothing on the agenda to use that on.', true);
        this.armed = this.armed === id ? null : id;
        this.refresh();
        if (this.armed) this.toast('Now click an agenda item.');
        return;
      }
      this.playCard(id);
    }
    playCard(id, target) {
      const why = this.g.play(id, target);
      if (why) { this.toast(why, true); GP.sfx('bad'); } else { this.armed = null; if (target != null) GP.sfx('stamp'); }
      this.refresh();
    }
    endTurn() {
      const g = this.g;
      if (g.pending || g.state !== 'playing') return;
      if (g.act === 3 && g.agenda.length) {
        if (!this.confirmSilent) { this.confirmSilent = true; this.toast(`${g.agenda.length} agenda item${g.agenda.length > 1 ? 's' : ''} will pass in silence. Press again to close the meeting.`, true); this.refresh(); return; }
      }
      this.confirmSilent = false;
      this.armed = null;
      g.endTurn();
      GP.sfx('turn');
      this.refresh();
    }

    // ---------- rendering ----------
    refresh() {
      const g = this.g;
      if (!g) return;
      this.renderHud();
      this.renderAgenda();
      this.renderHand();
      this.renderGrail();
      this.renderLog();
      this.renderModal();
    }

    renderHud() {
      const g = this.g;
      const stat = (icon, label, val, cls) => `<span class="stat ${cls || ''}" title="${esc(label)}">${icon} <b>${val}</b> <i>${esc(label)}</i></span>`;
      let row = stat('❤️', 'resolve', `${g.resolve}/${GP.CONFIG.resolve}`, g.resolve <= 10 ? 'warn' : '') + (g.fight ? stat('🛡', 'composure', g.guard) : '');
      if (g.act < 3) {
        row += stat('🌾', 'grain', g.res.grain, g.res.grain <= g.followers.length ? 'warn' : '') + stat('🪵', 'timber', g.res.timber) + stat('🪙', 'coin', g.res.coin) +
          stat('👥', 'followers', `${g.followers.length}/${g.capacity()}`) + stat('💭', 'vision', g.vision) + stat('⚒️', 'Grail work', `${g.progress}/${GP.CONFIG.progressNeeded}`);
      } else {
        row += stat('⭐', 'favour', g.favour, g.favour < 2 ? 'warn' : '') + stat('⏳', "King's patience", g.patience, g.patience <= 2 ? 'warn' : '') + stat('📜', 'your credit', g.credit + '%', g.credit < GP.CONFIG.stolenBelow ? 'warn' : '') +
          stat('⚒️', 'Grail work', `${g.progress}/${GP.CONFIG.progressNeeded}`) + stat('🧾', 'clerks', g.clerks);
      }
      const who = g.fight ? `${GP.BOSSES[g.fight.key].name}: ${Math.max(0, g.fight.hp)}/${g.fight.maxHp}` : g.act < 3 ? `${g.founder.name}, age ${g.founder.age}` : `${g.heir.name}, age ${g.heir.age} · meeting ${g.meeting}/${GP.CONFIG.meetings}`;
      $('hud').innerHTML = `<div class="hud-row"><span class="act">${ACTS[g.act]}</span><span class="year">Year ${g.year} · ${esc(who)}</span></div><div class="hud-row">${row}</div>`;
      $('goal').textContent = g.goal();
    }

    renderAgenda() {
      const g = this.g, el = $('agenda');
      if (g.act !== 3) { el.hidden = true; return; }
      el.hidden = false;
      const items = g.agenda.map((cr) => {
        const r = GP.RIVALS[cr.by], ch = GP.CHANGES[cr.key];
        return `<div class="cr${this.armed ? ' armable' : ''}" data-cr="${cr.id}"><div class="who">${esc(r.name)} · ${esc(r.role)}</div><div class="crt">${esc(cr.title)}</div><div class="crx">${esc(ch.text)}</div><div class="sev">Drift +${cr.sev}${cr.back ? ' · came back bigger' : ''}</div></div>`;
      }).join('');
      el.innerHTML = `<div class="agenda-h">${g.fight ? "The Grand Unveiling" : `Agenda, meeting ${g.meeting} of ${GP.CONFIG.meetings}`}</div><div class="agenda-row">${items || '<div class="hint">The agenda is clear. Use the time well. (Nobody else will.)</div>'}</div>`;
    }

    renderHand() {
      const g = this.g;
      $('hand').innerHTML = g.hand.map((c) => this.cardHTML(c.key, { id: c.id, disabled: g.canPlay(c.id, GP.CARDS[c.key].target && g.agenda[0] ? g.agenda[0].id : undefined), armed: this.armed === c.id })).join('') || '<div class="hint">No cards left in hand.</div>';
      const pip = (n, max) => '●'.repeat(Math.max(0, n)) + '○'.repeat(Math.max(0, max - n));
      const label = g.act === 3 ? 'Hours' : 'Energy';
      const curses = g.deck.filter((c) => GP.CARDS[c.key].kind === 'curse').length;
      $('deckinfo').innerHTML = `<span class="pips">${label} ${pip(g.energy, g.maxEnergy())}</span><span class="hint">Draw ${g.drawPile.length} · Discard ${g.discard.length} · Deck ${g.deck.length}${curses ? ` · <b class="cursed">${curses} curse${curses > 1 ? 's' : ''}</b>` : ''}</span>`;
      const btn = $('endturn');
      btn.textContent = g.fight ? 'End turn' : g.act === 3 ? (this.confirmSilent ? 'Close meeting anyway' : 'Close the meeting') : 'End the season';
      btn.disabled = !!g.pending || g.state !== 'playing';
    }

    renderGrail() {
      const g = this.g;
      if (!this.grailCanvas) this.grailCanvas = $('grailview');
      const ctx = this.grailCanvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 220, 190);
      GP.drawGrail(ctx, 115, 150, 5, g.muts);
      const drift = g.drift();
      const lim = GP.CONFIG.driftForgiven;
      const name = drift <= lim ? (g.muts.length ? 'the Holy Grail, mostly' : 'the Holy Grail') : GP.grailName(g.muts);
      const changes = g.muts.map((m) => `<li>${esc(m.key === 'spare' ? 'Spare parts from the cupboard' : GP.CHANGES[m.key].title)} <span class="sev">+${m.sev}</span></li>`).join('');
      $('grailinfo').innerHTML = `<p class="gname">Currently: <b>${esc(name)}</b></p>
        <div class="meter" title="Drift: how far the Grail has moved from the dream. Up to ${lim} it is still the Grail."><span style="width:${Math.min(100, drift * 12.5)}%" class="${drift > lim ? 'bad' : ''}"></span><em style="left:${lim * 12.5}%"></em></div>
        <p class="hint">Drift ${drift} · still the Grail up to ${lim}</p>
        <div class="meter" title="Your share of the credit. Below ${GP.CONFIG.stolenBelow}% the King gets the glory."><span style="width:${g.credit}%" class="${g.credit < GP.CONFIG.stolenBelow ? 'bad' : 'good'}"></span><em style="left:${GP.CONFIG.stolenBelow}%"></em></div>
        <p class="hint">Your credit ${g.credit}%${g.act < 3 ? ' (all yours, for now)' : ''}</p>
        ${changes ? `<ul class="changes">${changes}</ul>` : `<p class="hint">${g.act < 3 ? 'The dream is still pure. Nobody has had any input yet.' : 'No changes yet. Suspicious.'}</p>`}`;
    }

    renderLog() {
      const g = this.g;
      if (g.log.length === this.lastLog) return;
      this.lastLog = g.log.length;
      $('log').innerHTML = '<h3>Chronicle</h3>' + g.log.slice(-40).reverse().map((l) => `<p class="${l.cls}"><span class="y">Y${l.year}</span> ${esc(l.text)}</p>`).join('');
    }

    // ---------- modals ----------
    showModal(html, wire) {
      const m = $('modal');
      m.innerHTML = `<div class="dialog">${html}</div>`;
      m.hidden = false;
      this.modalOpen = true;
      $('toast').className = '';
      wire(m);
    }
    closeModal() { $('modal').hidden = true; this.modalOpen = false; this.modalKey = null; }

    renderModal() {
      const g = this.g;
      if (this.introOpen) return;
      const p = g.pending;
      const key = g.state === 'ended' ? 'end' : p ? p.type + (p.id || p.key || '') + (p.options || []).join() + g.turn + ':' + g.queue.length + ':' + g.nextId : null;
      if (key === this.modalKey) return;
      this.modalKey = key;
      if (!key) return this.closeModal();
      // let the herald walk in before the scroll comes out
      if (p && p.id === 'herald' && this.heldKey !== key) { this.heldKey = key; this.modalKey = null; setTimeout(() => this.refresh(), 2600); return; }
      const paras = (t) => t.split('\n\n').map((x) => `<p>${esc(x)}</p>`).join('');
      if (g.state === 'ended') return this.showEnd();
      if (p.type === 'story') {
        this.showModal(`<h2>${esc(p.title)}</h2>${paras(p.text)}<div class="btns"><button class="primary" id="ok">Continue</button></div>`, (m) => {
          m.querySelector('#ok').onclick = () => { this.modalKey = null; this.closeModal(); g.choose(0); this.refresh(); };
        });
      } else if (p.type === 'event') {
        const e = GP.EVENTS.find((x) => x.key === p.key);
        this.showModal(`<h2>${esc(e.title)}</h2>${paras(e.text)}<div class="choices">${e.options.map((o, i) => { const no = g.eventBlocked(p.key, i); return `<button class="choice" data-opt="${i}" ${no ? `disabled title="${esc(no)}"` : ''}><b>${esc(o.label)}</b><span>${esc(o.text)}${no ? ` (${esc(no)})` : ''}</span></button>`; }).join('')}</div>`, (m) => {
          m.querySelectorAll('[data-opt]').forEach((el) => (el.onclick = () => { this.modalKey = null; this.closeModal(); g.choose(+el.dataset.opt); GP.sfx('good'); this.refresh(); }));
        });
      } else if (p.type === 'remove') {
        const cards = g.deck.slice().sort((a, b) => (GP.CARDS[a.key].kind === 'curse' ? -1 : 0) - (GP.CARDS[b.key].kind === 'curse' ? -1 : 0));
        this.showModal(`<h2>${esc(p.title)}</h2><p>${esc(p.text)}</p><div class="pickrow small">${cards.map((c) => this.cardHTML(c.key, { pick: c.id, noOffice: true })).join('')}</div><div class="btns"><button id="skip">Keep everything</button></div>`, (m) => {
          m.querySelectorAll('[data-pick]').forEach((el) => (el.onclick = () => { this.modalKey = null; this.closeModal(); g.choose(+el.dataset.pick); GP.sfx('stamp'); this.refresh(); }));
          m.querySelector('#skip').onclick = () => { this.modalKey = null; this.closeModal(); g.choose(-1); this.refresh(); };
        });
      } else if (p.type === 'reward' || p.type === 'seizure') {
        const seized = p.seized ? `<h4>Seized by the Crown</h4><div class="pickrow">${p.seized.map((k) => this.cardHTML(k, { stamp: 'SEIZED', noOffice: true })).join('')}</div><h4>Respond</h4>` : '';
        this.showModal(`<h2>${esc(p.title)}</h2>${paras(p.text)}${seized}<div class="pickrow">${p.options.map((k, i) => this.cardHTML(k, { pick: i })).join('')}</div>${p.type === 'reward' ? '<div class="btns"><button id="skip">Skip, keep the deck lean</button></div>' : ''}`, (m) => {
          m.querySelectorAll('[data-pick]').forEach((el) => (el.onclick = () => { this.modalKey = null; this.closeModal(); g.choose(+el.dataset.pick); GP.sfx('good'); this.refresh(); }));
          const s = m.querySelector('#skip');
          if (s) s.onclick = () => { this.modalKey = null; this.closeModal(); g.choose(-1); this.refresh(); };
        });
      }
    }

    showEnd() {
      const g = this.g, r = g.result;
      const kinds = ['true', 'stolen', 'committee', 'shed', 'broken'].map((k) => `<li class="${k === r.kind ? 'got' : ''}">${esc(GP.ENDINGS[k].title)}</li>`).join('');
      this.showModal(`<h2>${esc(r.title)}</h2><canvas id="endgrail" width="320" height="220"></canvas><p class="gname">It is <b>${esc(r.name)}</b>.</p><p>${esc(r.text)}</p>
        <p class="hint">Year ${r.year} · drift ${r.drift} · your credit ${r.credit}% · changes accepted ${g.stats.accepted}, passed in silence ${g.stats.silent}, refused ${g.stats.refused}, sent to working groups ${g.stats.deferred}</p>
        <h4>Endings</h4><ul class="endings">${kinds}</ul>
        <div class="btns"><button class="primary" id="again">Dream again</button><button id="look">Look at the result</button></div>`, (m) => {
        const c = m.querySelector('#endgrail').getContext('2d');
        c.imageSmoothingEnabled = false;
        if (r.kind === 'broken') { c.fillStyle = '#b07a48'; c.fillRect(110, 150, 100, 30); c.fillStyle = '#8a5a32'; c.fillRect(120, 180, 80, 10); }
        else if (r.kind === 'shed') { c.fillStyle = '#5a3d2a'; c.fillRect(60, 40, 200, 170); c.fillStyle = '#3a2618'; c.fillRect(50, 30, 220, 16); GP.drawGrail(c, 160, 190, 4, []); }
        else GP.drawGrail(c, 160, 190, 6, g.muts);
        m.querySelector('#again').onclick = () => { this.closeModal(); this.app.newGame(); };
        m.querySelector('#look').onclick = () => { this.closeModal(); this.modalKey = 'end'; };
      });
    }

    showIntro() {
      this.introOpen = true;
      this.showModal(`<h2>Grail Pending</h2>
        <p>One night, a peasant named Odo dreams of a cup made of light. He tells everyone. The village throws him out. Twice.</p>
        <p>Every choice is a card. Play cards to forage, rant at strangers and dream, until the exile hut becomes a village and the village builds a Grail Workshop.</p>
        <p>Then the King notices. What happens after that involves meetings.</p>
        <p>Bad cards will find their way into your deck: hangovers, debts, grudges, paperwork. Bosses will come for your resolve. Random things will happen.</p>
        <p class="hint">Click a card to play it, or drag it into the scene. Cards that target an agenda item go onto that item. E ends the season. Hover a card to read its flavour text.</p>
        <div class="btns"><button class="primary" id="go">Begin the dream</button></div>`, (m) => {
        m.querySelector('#go').onclick = () => { this.introOpen = false; this.closeModal(); this.refresh(); };
      });
    }
  }

  GP.UI = UI;
})();
