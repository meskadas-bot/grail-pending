// Grail Pending v0.5: one game screen (scene, committee table, fanned hand), drawer, and modals.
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

  const W = 1280, H = 720;

  class UI {
    constructor(app) {
      this.app = app;
      this.armed = null;
      this.modalOpen = false;
      this.lastLog = -1;
      this.scale = 1;
      this.focus = null; // touch: the card zoomed for reading; a second tap plays it
      this.touch = matchMedia('(pointer: coarse)').matches;
      document.documentElement.classList.toggle('touch', this.touch);
      this.fit();
      const refit = () => { this.fit(); setTimeout(() => this.fit(), 250); };
      window.addEventListener('resize', refit);
      window.addEventListener('orientationchange', refit);
      if (window.visualViewport) visualViewport.addEventListener('resize', refit);
      this.bindHand();
      document.addEventListener('keydown', (e) => {
        if (this.modalOpen) return;
        if (e.key === 'e' || e.key === 'E') this.endTurn();
        if (e.key === 'Escape') { this.armed = null; this.toggleDrawer(false); this.refresh(); }
        if (e.key === 'c' || e.key === 'C') this.toggleDrawer();
        if (e.key === 'm' || e.key === 'M') this.toggleMusic();
        const n = +e.key;
        if (n >= 1 && n <= 9) { const c = this.g.hand[n - 1]; if (c) this.tapCard(c.id); }
      });
    }
    get g() { return this.app.game; }

    // Scale the 1280x720 table to fit the screen, inside the notch / home-bar safe areas.
    fit() {
      const cs = getComputedStyle($('viewport'));
      const pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
      const w = window.innerWidth - pl - pr, h = window.innerHeight - pt - pb;
      this.scale = Math.min(w / W, h / H);
      const el = $('game');
      el.style.left = pl + w / 2 + 'px';
      el.style.top = pt + h / 2 + 'px';
      el.style.transform = `translate(-50%, -50%) scale(${this.scale})`;
      // dialogs live outside the scaled table: zoom them with the screen too (never below 1 on desktop-sized screens)
      document.documentElement.style.setProperty('--mz', Math.max(0.78, Math.min(2.4, this.scale)).toFixed(3));
    }
    // client (screen) coordinates to game coordinates
    toGame(x, y) { const r = $('game').getBoundingClientRect(); return [(x - r.left) / this.scale, (y - r.top) / this.scale]; }
    toggleDrawer(open) { const d = $('drawer'); d.classList.toggle('open', open == null ? !d.classList.contains('open') : open); }

    toast(text, bad) {
      const t = $('toast');
      t.textContent = text;
      t.className = bad ? 'bad show' : 'show';
      clearTimeout(this.toastT);
      this.toastT = setTimeout(() => (t.className = ''), 2400);
    }

    // ---------- cards ----------
    cardHTML(key, opts) {
      opts = opts || {};
      const d = GP.CARDS[key];
      const office = d.office && this.g.act === 2 && !opts.noOffice && d.office !== key ? `<div class="heir">Heir learns: ${esc(GP.CARDS[d.office].name)}</div>` : '';
      const tgt = d.target === 'rival' ? '<div class="tgt">→ rival committee</div>' : d.target ? '<div class="tgt">→ agenda item</div>' : '';
      const style = opts.style ? ` style="${opts.style}"` : '';
      return `<div class="gcard t-${d.tier} k-${d.kind}${d.charter ? ' charter' : ''}${opts.disabled ? ' off' : ''}${opts.armed ? ' armed' : ''}${opts.stamp ? ' stamped' : ''}" ${opts.id != null ? `data-id="${opts.id}"` : ''} ${opts.pick != null ? `data-pick="${opts.pick}"` : ''}${style} title="${esc(opts.disabled || '')}">
        ${d.kind !== 'choice' ? `<div class="cost">${d.cost == null ? '✖' : opts.cost != null ? opts.cost : d.cost}</div>` : ''}
        <div class="art"><span>${d.icon}</span></div>
        <div class="name">${esc(d.name)}${opts.up ? '<b class="up">+</b>' : ''}</div>
        <div class="text">${esc(d.text)}</div>
        ${tgt}
        ${d.hit || d.guard ? `<div class="combat${this.g.fight ? ' live' : ''}">${d.hit ? `<span>⚔${d.hit}</span>` : ''}${d.guard ? `<span>🛡${d.guard}</span>` : ''}</div>` : ''}
        <div class="flav">${esc(d.flavour)}</div>
        ${office}
        ${opts.stamp ? `<div class="stamp">${esc(opts.stamp)}</div>` : ''}
      </div>`;
    }

    bindHand() {
      const hand = $('hand');
      let drag = null;
      const dropTarget = (x, y) => {
        const over = document.elementFromPoint(x, y);
        if (!over) return {};
        return { cr: over.closest('.cr'), cm: over.closest('.cm.rival'), stage: over.closest('#game') && !over.closest('#hand, #drawer') };
      };
      // where a dragged card points: under the cursor, or at the lifted card's centre on touch
      const aim = (e, d) => e.clientY - (d.touch ? 143 * this.scale : 0);
      hand.addEventListener('pointerdown', (e) => {
        const el = e.target.closest('.gcard');
        if (!el || this.modalOpen) return;
        drag = { id: +el.dataset.id, el, x: e.clientX, y: e.clientY, moving: false, ghost: null, touch: e.pointerType !== 'mouse' };
        el.setPointerCapture(e.pointerId);
      });
      hand.addEventListener('pointermove', (e) => {
        if (!drag) return;
        if (!drag.moving && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > (drag.touch ? 14 : 8)) {
          drag.moving = true;
          this.setFocus(null);
          drag.ghost = drag.el.cloneNode(true);
          drag.ghost.classList.add('ghost');
          drag.ghost.removeAttribute('style');
          $('game').appendChild(drag.ghost);
          drag.el.classList.add('lifted');
          if (this.g.needsTarget(drag.id)) this.armed = drag.id;
          this.markTargets(drag.id);
        }
        if (drag.moving) {
          const [gx, gy] = this.toGame(e.clientX, e.clientY);
          // on touch, hold the card above the finger so you can see where it lands
          drag.ghost.style.left = gx - 75 + 'px';
          drag.ghost.style.top = gy - (drag.touch ? 250 : 100) + 'px';
          document.querySelectorAll('.hover').forEach((x) => x.classList.remove('hover'));
          const t = dropTarget(e.clientX, aim(e, drag));
          if (t.cr) t.cr.classList.add('hover');
          if (t.cm) t.cm.classList.add('hover');
        }
      });
      const up = (e) => {
        if (!drag) return;
        const d = drag; drag = null;
        if (d.moving) e = { clientX: e.clientX, clientY: aim(e, d) };
        if (!d.moving) {
          // touch: first tap zooms the card so it can be read, second tap plays it
          if (d.touch && this.focus !== d.id) return this.setFocus(d.id);
          this.setFocus(null);
          return this.tapCard(d.id);
        }
        d.ghost.remove();
        d.el.classList.remove('lifted');
        const t = dropTarget(e.clientX, e.clientY);
        if (t.cr) this.playCard(d.id, +t.cr.dataset.cr);
        else if (t.cm) this.playCard(d.id, +t.cm.dataset.cm);
        else if (t.stage && !this.g.needsTarget(d.id)) this.playCard(d.id);
        else { if (!this.g.needsTarget(d.id)) this.armed = null; this.refresh(); }
      };
      hand.addEventListener('pointerup', up);
      hand.addEventListener('pointercancel', () => { if (drag && drag.ghost) drag.ghost.remove(); drag = null; this.refresh(); });
      // tapping anywhere outside the hand puts a zoomed card back
      document.addEventListener('pointerdown', (e) => {
        if (this.focus != null && !e.target.closest('#hand')) this.setFocus(null);
        if (!$('peek').hidden) $('peek').hidden = true;
      }, true);
      $('game').addEventListener('click', (e) => {
        // touch: small print on the table is hard to read at phone size, so a tap shows it full size
        if (this.touch && !this.armed) {
          const info = e.target.closest('.cr, .cm, .chip, #goal');
          if (info) return this.peek(info);
        }
        const cr = e.target.closest('.cr'), cm = e.target.closest('.cm.rival');
        if (!cr && !cm) return;
        const id = +(cr ? cr.dataset.cr : cm.dataset.cm);
        if (this.armed) this.playCard(this.armed, id);
        else this.toast(cm ? 'Drag a ⚔ card or a removal card onto a rival committee.' : 'Drag an answer card onto this agenda item, or click the card first.');
      });
      $('endturn').addEventListener('click', () => this.endTurn());
      $('drawerclose').addEventListener('click', () => this.toggleDrawer(false));
      $('music').addEventListener('click', () => this.toggleMusic());
      $('drawpile').addEventListener('click', () => this.showPile('draw'));
      $('discardpile').addEventListener('click', () => this.showPile('discard'));
      this.showMusic();
    }
    markTargets(id) {
      const d = id != null && this.g.hand.find((c) => c.id === id);
      const def = d && GP.CARDS[d.key];
      document.querySelectorAll('.cr').forEach((x) => x.classList.toggle('armable', !!(def && def.target === true)));
      document.querySelectorAll('.cm.rival').forEach((x) => x.classList.toggle('armable', !!(def && (def.target === 'rival' || def.rival || def.hit))));
    }

    peek(el) {
      const box = $('peek');
      const lines = el.classList.contains('chip') ? [el.getAttribute('title') + ': ' + el.innerText.trim()] : el.innerText.split('\n').map((x) => x.trim()).filter(Boolean);
      box.innerHTML = `<b>${esc(lines[0])}</b>${lines.slice(1).map((l) => `<div>${esc(l)}</div>`).join('')}${el.matches('.cr') ? '<i>Drag an answer card onto it to respond.</i>' : el.matches('.cm.rival') ? '<i>Drag a ⚔ or removal card onto it.</i>' : ''}`;
      box.hidden = false;
      clearTimeout(this.peekT);
      this.peekT = setTimeout(() => (box.hidden = true), 5000);
    }
    // look through a pile: the draw pile is shown sorted, so its order stays a secret
    showPile(which) {
      if (this.modalOpen) return;
      const g = this.g;
      const cards = (which === 'draw' ? g.drawPile.slice().sort((a, b) => GP.CARDS[a.key].name.localeCompare(GP.CARDS[b.key].name)) : g.discard.slice().reverse());
      const title = which === 'draw' ? 'Your Draw Pile' : 'Spent Cards';
      const note = which === 'draw' ? 'Shown in no particular order. Shuffling is a sacred mystery.' : 'These come back when the draw pile runs out.';
      this.showModal(`<h2>${title}</h2><p>${note}</p><div class="pickrow small">${cards.map((c) => this.cardHTML(c.key, { noOffice: true, up: c.up })).join('') || '<p><i>Nothing here.</i></p>'}</div><div class="btns"><button class="primary" id="ok">Close</button></div>`, (m) => {
        m.querySelector('#ok').onclick = () => this.closeModal();
      });
    }
    toggleMusic() { if (GP.Music) GP.Music.toggle(); this.showMusic(); }
    showMusic() { const b = $('music'); const off = !GP.Music || GP.Music.muted; b.classList.toggle('off', off); b.title = off ? 'Music off (M)' : 'Music on (M)'; b.setAttribute('aria-pressed', String(!off)); }
    setFocus(id) {
      if (this.focus === id) return;
      this.focus = id;
      document.querySelectorAll('#hand .gcard.focus').forEach((x) => x.classList.remove('focus'));
      if (id == null) return;
      const el = document.querySelector(`#hand .gcard[data-id="${id}"]`);
      if (!el) return;
      el.classList.add('focus');
      const why = el.getAttribute('title');
      const d = GP.CARDS[(this.g.hand.find((c) => c.id === id) || {}).key] || {};
      this.toast(why ? why : d.target === 'rival' ? 'Tap again, then tap a rival. Or drag it onto one.' : d.target ? 'Tap again, then tap an agenda item. Or drag it onto one.' : 'Tap again to play it.', !!why);
    }
    tapCard(id) {
      const g = this.g;
      const c = g.hand.find((x) => x.id === id);
      const d = c && GP.CARDS[c.key];
      if (d && d.target) {
        if (d.target === true && !g.agenda.length) return this.toast('Nothing on the agenda to use that on.', true);
        if (d.target === 'rival' && !g.rivals().length) return this.toast('There are no rival committees.', true);
        this.armed = this.armed === id ? null : id;
        this.refresh();
        if (this.armed) this.toast(d.target === 'rival' ? `Now ${this.touch ? 'tap' : 'click'} a rival committee.` : `Now ${this.touch ? 'tap' : 'click'} an agenda item.`);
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
      if (g.act === 3 && g.agenda.length && !this.confirmSilent) {
        this.confirmSilent = true;
        this.toast(`${g.agenda.length} agenda item${g.agenda.length > 1 ? 's' : ''} will pass in silence. Press again to go ahead.`, true);
        this.refresh();
        return;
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
      this.renderTop();
      this.renderTable();
      this.renderAgenda();
      this.renderHand();
      if (GP.Music) GP.Music.want(this.g.fight ? 'boss' : this.g.state !== 'playing' ? 'exile' : { 1: 'exile', 2: 'village', 3: 'office' }[this.g.act]);
      this.renderGrail();
      this.renderLog();
      this.renderModal();
      if (this.armed) this.markTargets(this.armed);
    }

    renderTop() {
      const g = this.g;
      const chip = (icon, val, label, cls) => `<div class="chip ${cls || ''}" title="${esc(label)}"><span class="ci">${icon}</span><b>${val}</b></div>`;
      let row = `<div class="chip resolve ${g.resolve <= 10 ? 'warn' : ''}" title="Resolve: your health"><span class="ci">❤️</span><b>${g.resolve}</b><i class="bar"><i style="width:${Math.max(0, g.resolve) / GP.CONFIG.resolve * 100}%"></i></i></div>`;
      if (g.fight) row += chip('🛡', g.guard, 'Composure: blocks the next attack');
      if (g.act < 3) {
        row += chip('🌾', g.res.grain, 'Grain. Everyone eats 1 a season.', g.res.grain <= g.followers.length ? 'warn' : '') + chip('🪵', g.res.timber, 'Timber') + chip('🪙', g.res.coin, 'Coin') +
          chip('👥', `${g.followers.length}/${g.capacity()}`, 'Followers / room') + chip('💭', g.vision, 'Vision') + chip('⚒️', `${g.progress}/${GP.CONFIG.progressNeeded}`, 'Grail work');
      } else {
        row += chip('⭐', g.favour, 'Favour', g.favour < 2 ? 'warn' : '') + chip('⏳', g.patience, "King's patience", g.patience <= 2 ? 'warn' : '') + chip('📜', g.credit + '%', 'Your credit', g.credit < GP.CONFIG.stolenBelow ? 'warn' : '') +
          chip('⚒️', `${g.progress}/${GP.CONFIG.progressNeeded}`, 'Grail work');
      }
      $('counters').innerHTML = row;
      $('goal').textContent = g.goal();
      const who = g.act < 3 ? `${g.founder.name}, ${g.founder.age}` : `${g.heir.name}, ${g.heir.age}`;
      $('actbox').innerHTML = `<div class="act">${ACTS[g.act].split(' · ')[1]}</div><div class="sub">${ACTS[g.act].split(' · ')[0]} · ${g.act < 3 ? g.season() + ', ' : ''}Year ${g.year} · ${esc(who)}</div>
        <button id="medallion" title="The Grail and the chronicle (C)"><canvas id="minigrail" width="64" height="64"></canvas></button>`;
      const mc = $('minigrail').getContext('2d'); mc.imageSmoothingEnabled = false; GP.drawGrail(mc, 32, 54, 2, g.muts);
      $('medallion').onclick = () => this.toggleDrawer();
    }

    renderTable() {
      const g = this.g;
      const plaque = (c) => {
        const d = GP.COMMITTEES[c.key];
        const hp = c.side === 'rival' ? `<i class="q"><i style="width:${Math.max(0, c.hp) / c.maxHp * 100}%"></i></i><span class="qn">quorum ${Math.max(0, c.hp)}</span>` : '';
        this.seenCm = this.seenCm || new Set();
        const fresh = !this.seenCm.has(c.id); this.seenCm.add(c.id);
        return `<div class="cm ${c.side}${fresh ? ' fresh' : ''}" data-cm="${c.id}" title="${esc(d.flavour)}"><span class="ci">${d.icon}</span><div class="cb"><b>${esc(d.name)}</b><span>${esc(d.text)}</span>${hp}</div></div>`;
      };
      const mine = g.yours();
      let left = '<div class="th">Your committees</div>' + mine.map(plaque).join('');
      for (let i = mine.length; i < GP.SEATS; i++) left += `<div class="cm empty"><span class="ci">🪑</span><div class="cb"><span>${i === mine.length ? 'Empty seat: play a Charter card' : 'Empty seat'}</span></div></div>`;
      $('yours').innerHTML = left;
      const rv = g.rivals();
      $('rivals').classList.toggle('compact', rv.length > 2);
      $('rivals').innerHTML = rv.length ? '<div class="th">Rival committees</div>' + rv.map(plaque).join('') : '';
    }

    renderAgenda() {
      const g = this.g, el = $('agenda');
      if (g.act !== 3 || !g.agenda.length) { el.hidden = true; return; }
      el.hidden = false;
      el.innerHTML = `<div class="agenda-h">${g.fight ? 'Last-minute changes' : `Meeting ${g.meeting} of ${GP.CONFIG.meetings} · ${esc(g.room().name.replace(/^The /, ''))}${g.room().online ? ' (online)' : ''}`}</div><div class="agenda-row">${g.agenda.map((cr) => {
        const r = GP.RIVALS[cr.by], ch = GP.CHANGES[cr.key];
        return `<div class="cr" data-cr="${cr.id}"><div class="who">${esc(r.name)}</div><div class="crt">${esc(cr.title)}</div><div class="crx">${esc(ch.text)}</div><div class="sev">Drift +${cr.sev}${cr.back ? ' · came back bigger' : ''}</div></div>`;
      }).join('')}</div>`;
    }

    renderHand() {
      const g = this.g;
      const n = g.hand.length;
      const spread = Math.min(176, 590 / Math.max(1, n - 1));
      $('hand').innerHTML = g.hand.map((c, i) => {
        const off = i - (n - 1) / 2;
        const d = GP.CARDS[c.key];
        const tgt = d.target === true && g.agenda[0] ? g.agenda[0].id : d.target === 'rival' && g.rivals()[0] ? g.rivals()[0].id : undefined;
        const style = `left:${380 + off * spread - 85}px; transform: translateY(${Math.abs(off) * Math.abs(off) * 3}px) rotate(${off * 4}deg); z-index:${10 + i}`;
        return this.cardHTML(c.key, { id: c.id, disabled: g.canPlay(c.id, tgt), armed: this.armed === c.id, style, cost: g.costOf(c), up: c.up });
      }).join('');
      if (this.focus != null) {
        const f = document.querySelector(`#hand .gcard[data-id="${this.focus}"]`);
        if (f) f.classList.add('focus'); else this.focus = null;
      }
      const max = g.maxEnergy();
      // energy as candles: lit ones are what you have left this turn
      const word = g.act === 3 ? 'hours' : 'energy';
      $('energy').innerHTML = `<div class="candles">${Array.from({ length: max }, (_, i) => `<i class="candle${i < g.energy ? ' lit' : ''}"><b></b></i>`).join('')}</div><div class="el"><b>${g.energy}</b>/${max}<br>${word}</div>`;
      $('energy').setAttribute('aria-label', `${g.energy} of ${max} ${word} left`);
      const curses = g.deck.filter((c) => GP.CARDS[c.key].kind === 'curse').length;
      const stack = (n) => Array.from({ length: Math.min(6, Math.ceil(n / 2)) }, (_, i) => `<i style="transform: translate(${-i * 2}px, ${-i * 3}px) rotate(${(i % 2 ? 1 : -1) * i * 0.8}deg)"></i>`).join('');
      $('drawpile').innerHTML = `${stack(g.drawPile.length)}<span class="pl">Draw</span><span class="coin">${g.drawPile.length}</span>${curses ? `<span class="coin curse" title="Curses in your deck">☠${curses}</span>` : ''}`;
      $('discardpile').innerHTML = `${stack(g.discard.length)}<span class="pl">Spent</span><span class="coin">${g.discard.length}</span>`;
      const playable = g.hand.some((c) => !g.canPlay(c.id) || g.needsTarget(c.id) && !g.canPlay(c.id, (g.agenda[0] || g.rivals()[0] || {}).id));
      $('drawpile').classList.toggle('empty', !g.drawPile.length); $('discardpile').classList.toggle('empty', !g.discard.length);
      $('emptyhand').hidden = !!g.hand.length || g.state !== 'playing' || !!g.pending;
      $('endturn').classList.toggle('ready', g.state === 'playing' && !g.pending && (!g.hand.length || !playable || g.energy === 0));
      const btn = $('endturn');
      btn.textContent = g.fight ? 'End turn' : g.act === 3 ? (this.confirmSilent ? 'Close anyway' : 'Close meeting') : 'End season';
      btn.disabled = !!g.pending || g.state !== 'playing';
    }

    renderGrail() {
      const g = this.g;
      const ctx = $('grailview').getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 220, 190);
      GP.drawGrail(ctx, 115, 150, 5, g.muts);
      const drift = g.drift();
      const lim = GP.CONFIG.driftForgiven;
      const name = drift <= lim ? (g.muts.length ? 'the Holy Grail, mostly' : 'the Holy Grail') : GP.grailName(g.muts);
      const changes = g.muts.map((m) => `<li>${esc(m.key === 'spare' ? 'Spare parts from the cupboard' : GP.CHANGES[m.key].title)} <span class="sev">+${m.sev}</span></li>`).join('');
      $('grailinfo').innerHTML = `<p class="gname">Currently: <b>${esc(name)}</b></p>
        <div class="meter"><span style="width:${Math.min(100, drift * 12.5)}%" class="${drift > lim ? 'bad' : ''}"></span><em style="left:${lim * 12.5}%"></em></div>
        <p class="hint">Drift ${drift} · still the Grail up to ${lim}</p>
        <div class="meter"><span style="width:${g.credit}%" class="${g.credit < GP.CONFIG.stolenBelow ? 'bad' : 'good'}"></span><em style="left:${GP.CONFIG.stolenBelow}%"></em></div>
        <p class="hint">Your credit ${g.credit}%${g.act < 3 ? ' (all yours, for now)' : ''}</p>
        ${changes ? `<ul class="changes">${changes}</ul>` : `<p class="hint">${g.act < 3 ? 'The dream is still pure. Nobody has had any input yet.' : 'No changes yet. Suspicious.'}</p>`}`;
    }

    renderLog() {
      const g = this.g;
      if (g.log.length === this.lastLog) return;
      this.lastLog = g.log.length;
      $('log').innerHTML = '<h3>Chronicle</h3>' + g.log.slice(-60).reverse().map((l) => `<p class="${l.cls}"><span class="y">Y${l.year}</span> ${esc(l.text)}</p>`).join('');
    }

    // ---------- modals ----------
    showModal(html, wire) {
      const m = $('modal');
      // card picks get a wide dialog with big cards, scaled to the screen like the table
      m.innerHTML = `<div class="dialog${html.includes('pickrow') ? ' picks' : ''}">${html}</div>`;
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
      } else if (p.type === 'sharpen') {
        const cards = g.deck.filter((c) => p.options.includes(c.id));
        this.showModal(`<h2>${esc(p.title)}</h2><p>${esc(p.text)}</p><div class="pickrow small">${cards.map((c) => this.cardHTML(c.key, { pick: c.id, noOffice: true, up: c.up })).join('')}</div><div class="btns"><button id="skip">Not now</button></div>`, (m) => {
          m.querySelectorAll('[data-pick]').forEach((el) => (el.onclick = () => { this.modalKey = null; this.closeModal(); g.choose(+el.dataset.pick); GP.sfx('good'); this.refresh(); }));
          m.querySelector('#skip').onclick = () => { this.modalKey = null; this.closeModal(); g.choose(-1); this.refresh(); };
        });
      } else if (p.type === 'remove') {
        const cards = g.deck.slice().sort((a, b) => (GP.CARDS[a.key].kind === 'curse' ? -1 : 0) - (GP.CARDS[b.key].kind === 'curse' ? -1 : 0));
        this.showModal(`<h2>${esc(p.title)}</h2><p>${esc(p.text)}</p><div class="pickrow small">${cards.map((c) => this.cardHTML(c.key, { pick: c.id, noOffice: true })).join('')}</div><div class="btns"><button id="skip">Keep everything</button></div>`, (m) => {
          m.querySelectorAll('[data-pick]').forEach((el) => (el.onclick = () => { this.modalKey = null; this.closeModal(); g.choose(+el.dataset.pick); GP.sfx('stamp'); this.refresh(); }));
          m.querySelector('#skip').onclick = () => { this.modalKey = null; this.closeModal(); g.choose(-1); this.refresh(); };
        });
      } else if (p.type === 'reward' || p.type === 'seizure') {
        const seized = p.seized ? `<h4>Seized by the Crown</h4><div class="pickrow">${p.seized.map((k) => this.cardHTML(k, { stamp: 'SEIZED', noOffice: true })).join('')}</div><h4>Respond</h4>` : '';
        this.showModal(`<h2>${esc(p.title)}</h2>${paras(p.text)}${seized}<div class="pickrow">${p.options.map((k, i) => this.cardHTML(k, { pick: i })).join('')}</div>${p.type === 'reward' ? `<div class="btns">${g.sharpenable().length ? '<button id="sharpen">Sharpen a card instead (costs 1 less)</button>' : ''}<button id="skip">Skip, keep the deck lean</button></div>` : ''}`, (m) => {
          m.querySelectorAll('[data-pick]').forEach((el) => (el.onclick = () => { this.modalKey = null; this.closeModal(); g.choose(+el.dataset.pick); GP.sfx('good'); this.refresh(); }));
          const s = m.querySelector('#skip');
          if (s) s.onclick = () => { this.modalKey = null; this.closeModal(); g.choose(-1); this.refresh(); };
          const sh = m.querySelector('#sharpen');
          if (sh) sh.onclick = () => { this.modalKey = null; this.closeModal(); g.choose(-2); this.refresh(); };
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
        <p>Charter committees to work for you every turn. Rival committees will form too: argue them down, vote them out, defund them or take them over.</p>
        <p class="hint">${this.touch ? 'Tap a card to read it, tap again to play it. Drag cards onto agenda items or rival committees to target them. Tap the little Grail for the chronicle.' : 'Click a card to play it, or drag it into the scene. Drag cards onto agenda items or rival committees to target them. E ends the turn, C opens the chronicle, M mutes the music.'}</p>
        <div class="btns"><button class="primary" id="go">Begin the dream</button></div>`, (m) => {
        m.querySelector('#go').onclick = () => { this.introOpen = false; this.closeModal(); this.refresh(); };
      });
    }
  }

  GP.UI = UI;
})();
