// Grail Pending v0.5: one game screen (scene, committee table, fanned hand), drawer, and modals.
(function () {
  const GP = window.GP;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ACTS = { 1: 'Act I · The Exile', 2: 'Act II · The Village', 3: 'Act III · The Office' };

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
      const office = opts.from ? `<div class="heir">${esc(opts.from)}</div>` : '';
      const text = (this.g && this.g.act === 3 && d.officeText) || d.text;
      const foe = this.g && this.g.foe && this.g.foe();
      const tgt = d.target === 'rival' ? '<div class="tgt">→ rival committee</div>' : d.target ? '<div class="tgt">→ agenda item</div>' : '';
      const style = opts.style ? ` style="${opts.style}"` : '';
      return `<div class="gcard t-${d.tier} k-${d.kind}${d.charter ? ' charter' : ''}${opts.disabled ? ' off' : ''}${opts.armed ? ' armed' : ''}${opts.stamp ? ' stamped' : ''}" ${opts.id != null ? `data-id="${opts.id}"` : ''} ${opts.pick != null ? `data-pick="${opts.pick}"` : ''}${style} title="${esc(opts.disabled || '')}">
        ${d.kind !== 'choice' ? `<div class="cost">${d.cost == null ? '✖' : opts.cost != null ? opts.cost : d.cost}</div>` : ''}
        <div class="art"><span>${d.icon}</span></div>
        <div class="name">${esc(d.name)}${opts.up ? '<b class="up">+</b>' : ''}</div>
        <div class="text">${esc(text)}</div>
        ${tgt}
        ${d.hit || d.guard ? `<div class="combat${foe && opts.id != null ? ' live' : ''}" ${opts.id != null ? 'data-fight="1"' : ''}>${foe && opts.id != null ? '<em>Fight</em>' : ''}${d.hit ? `<span>⚔${d.hit}</span>` : ''}${d.guard ? `<span>🛡${d.guard}</span>` : ''}</div>` : ''}
        ${opts.id == null ? `<div class="flav">${esc(d.flavour)}</div>` : ''}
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
        return { cr: over.closest('.cr'), cm: over.closest('.cm.rival'), foe: over.closest('#foe'), nem: over.closest('.nemesis'), stage: over.closest('#game') && !over.closest('#hand, #drawer') };
      };
      // where a dragged card points: under the cursor, or at the lifted card's centre on touch
      const aim = (e, d) => e.clientY - (d.touch ? 143 * this.scale : 0);
      hand.addEventListener('pointerdown', (e) => {
        const el = e.target.closest('.gcard');
        if (!el || this.modalOpen) return;
        drag = { id: +el.dataset.id, el, x: e.clientX, y: e.clientY, moving: false, ghost: null, touch: e.pointerType !== 'mouse', fightTap: !!(e.target.closest('[data-fight]') && this.g.foe()) };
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
          if (t.foe) t.foe.classList.add('hover');
          if (t.nem) t.nem.classList.add('hover');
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
          // the ⚔/🛡 strip at the bottom of a card means: fight with it
          if (d.fightTap) return this.fightCard(d.id);
          return this.tapCard(d.id);
        }
        d.ghost.remove();
        d.el.classList.remove('lifted');
        const t = dropTarget(e.clientX, e.clientY);
        if (t.foe) this.fightCard(d.id);
        else if (t.nem) this.fightCard(d.id, 'rival');
        else if (t.cr) this.playCard(d.id, +t.cr.dataset.cr);
        else if (t.cm) { const def = GP.CARDS[(this.g.hand.find((c) => c.id === d.id) || {}).key] || {}; if (def.target || def.rival) this.playCard(d.id, +t.cm.dataset.cm); else this.fightCard(d.id, +t.cm.dataset.cm); }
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
          const info = e.target.closest('.cr, .cm, .chip, #goal, #foe, .nemesis');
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
      $('foe').classList.toggle('armable', !!(def && (def.hit || def.guard) && !def.target && this.g.foe()));
      document.querySelectorAll('.nemesis').forEach((x) => x.classList.toggle('armable', !!(def && def.hit && !def.target)));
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
      const fight = this.g.foe() && (d.hit || d.guard) && !d.target ? ' Tap the ⚔🛡 strip to fight with it.' : '';
      this.toast(why ? why : d.target === 'rival' ? 'Tap again, then tap a rival. Or drag it onto one.' : d.target ? 'Tap again, then tap an agenda item. Or drag it onto one.' : 'Tap again to use it.' + fight, !!why);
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
      if (why) { this.toast(why, true); GP.sfx('bad'); } else { this.armed = null; GP.sfx(target != null ? 'stamp' : 'play'); }
      this.refresh();
    }
    fightCard(id, target) {
      const d = GP.CARDS[(this.g.hand.find((c) => c.id === id) || {}).key] || {};
      const why = this.g.fightWith(id, target);
      if (why) { this.toast(why, true); GP.sfx('bad'); } else { this.armed = null; GP.sfx(d.hit ? 'fight' : 'block', this.g.tf.fought); if (target === 'rival') return this.refresh(); $('foe').classList.remove('struck'); void $('foe').offsetWidth; $('foe').classList.add('struck'); }
      this.refresh();
    }
    endTurn() {
      const g = this.g;
      if (g.pending || g.state !== 'playing') return;
      const t = g.trouble, harm = t ? Math.max(0, t.dmg - g.guard) : 0;
      if (!this.confirmSilent && ((g.act === 3 && g.agenda.length) || (t && (harm > 0 || !t.dmg)))) {
        this.confirmSilent = true;
        const bits = [];
        if (t) bits.push(`${GP.TROUBLES[t.key].name} will strike${harm ? ` for ${harm}` : ''}`);
        if (g.act === 3 && g.agenda.length) bits.push(`the agenda item passes in silence`);
        this.toast(`${bits.join(', and ')}. Press again to go ahead.`, true);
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
      // every counter says what it is, in words
      const chip = (icon, val, word, cls, tip) => `<div class="chip ${cls || ''}" title="${esc(tip || word)}"><span class="ci">${icon}</span><b>${val}</b><small>${esc(word)}</small></div>`;
      let row = chip('❤️', g.resolve, 'resolve', 'resolve' + (g.resolve <= 10 ? ' warn' : ''), 'Resolve: your health. At 0 the dream is over.');
      if (g.guard) row += chip('🛡', g.guard, 'blocking', 'guard', 'Blocks this much harm at the end of the turn');
      if (g.act < 3) {
        row += chip('🌾', `${g.res.grain}/${GP.CONFIG.granary}`, `grain (eat ${1 + g.followers.length})`, g.res.grain <= g.followers.length ? 'warn' : '', `Grain. Everyone eats 1 a season; run out and you get hurt. The granary holds ${GP.CONFIG.granary}, the rest rots.`);
        // grain in store is fuel: show what it will add next season, after everyone eats
        const after = g.res.grain - (1 + g.followers.length) + 3 * (g.buildings.field || 0), next = g.fedPreview(after);
        row += chip('🕯️', '+' + next, 'energy next season', next ? 'fed' : '', 'Grain powers you. Keep 3 grain after eating: +1 energy every other season. Keep 6: +1 every season. The grain is not used up.');
        row += chip('👥', g.followers.length, 'followers', '', 'Followers. They eat, but they work on their own.');
        if (g.act === 2) row += chip('⚒️', `${g.progress}/${GP.CONFIG.progressNeeded}`, 'Grail work');
      } else {
        row += chip('⭐', g.favour, 'favour', g.favour < 2 ? 'warn' : '', 'Favour: spent to refuse changes and on office tricks') + chip('⏳', g.patience, "King's patience", g.patience <= 2 ? 'warn' : '', "At 0 the King cancels the Grail") +
          chip('📜', g.credit + '%', 'your credit', g.credit < GP.CONFIG.stolenBelow ? 'warn' : '', 'Below 50% the King takes the glory') + chip('🌀', g.drift(), 'drift', g.drift() > GP.CONFIG.driftForgiven ? 'warn' : '', 'How far the Grail has drifted from the dream. Over 2 and it is no longer the Grail.') +
          chip('⚒️', `${g.progress}/${GP.CONFIG.progressNeeded}`, 'Grail work');
      }
      $('counters').innerHTML = row;
      // losing resolve should hurt to look at: the heart shakes and the loss pops out big
      if (this.lastResolve != null && g.resolve < this.lastResolve) {
        const lost = this.lastResolve - g.resolve, chipEl = document.querySelector('.chip.resolve');
        chipEl.classList.add('hit');
        const pop = document.createElement('div'); pop.className = 'hurtpop'; pop.textContent = `-${lost} ❤`;
        $('game').appendChild(pop); setTimeout(() => pop.remove(), 1600);
        const last = g.log.slice(-8).reverse().find((l) => / -\d+ resolve\.$/.test(l.text));
        if (last && !this.modalOpen) this.toast(last.text, true);
      }
      this.lastResolve = g.resolve;
      const r = g.road();
      $('goal').innerHTML = `<b>${esc(r.head)}</b> ${r.steps.map((st) => `<span class="step${st.done ? ' done' : ''}${st.now ? ' now' : ''}">${st.done ? '✔' : st.now ? '⚔' : '☐'} ${esc(st.text)}</span>`).join('')}${r.note ? `<i>${esc(r.note)}</i>` : ''}`;
      const who = g.act < 3 ? `${g.founder.name}, ${g.founder.age}` : `${g.heir.name}, ${g.heir.age}`;
      $('actbox').innerHTML = `<div class="act">${ACTS[g.act].split(' · ')[1]}</div><div class="sub">${ACTS[g.act].split(' · ')[0]} · ${g.act < 3 ? g.season() : 'Year ' + g.year} · ${esc(who)}</div>
        <button id="medallion" title="The Grail and the chronicle (C)"><canvas id="minigrail" width="64" height="64"></canvas></button>`;
      const mc = $('minigrail').getContext('2d'); mc.imageSmoothingEnabled = false; GP.drawGrail(mc, 32, 54, 2, g.muts);
      $('medallion').onclick = () => this.toggleDrawer();
      this.renderFoe();
    }

    // The thing to fight this turn: the season's Trouble, or a boss. Drag cards onto it.
    renderFoe() {
      const g = this.g, el = $('foe');
      if (g.state !== 'playing' || !g.foe()) { el.hidden = true; return; }
      el.hidden = false;
      const bar = (hp, max) => `<div class="fbar"><i style="width:${Math.max(0, hp) / max * 100}%"></i><span>${Math.max(0, hp)} / ${max} ⚔ ${g.fight ? 'to win' : 'to drive off'}</span></div>`;
      if (g.fight) {
        const b = GP.BOSSES[g.fight.key], it = g.intent();
        const harm = it.type === 'attack' ? Math.max(0, it.n - g.guard) : 0;
        const what = it.type === 'attack' ? `Strikes for ${it.n}${g.guard ? ` (you block ${Math.min(g.guard, it.n)}, take ${harm})` : ''}` : it.type === 'curse' ? `Adds ${it.n} ${GP.CARDS[it.key].name} to your deck` : it.type === 'drain' ? `Takes ${it.n >= 99 ? 'all your' : it.n} ${it.res}` : 'Raises a last-minute change';
        el.className = 'boss';
        el.innerHTML = `<div class="fh"><span class="fi">👑</span><div><b>${esc(b.name)}</b><small>Boss</small></div></div>${bar(g.fight.hp, g.fight.maxHp)}<div class="fnext">Next: <b>${esc(what)}</b></div><div class="fhow">Drag cards here to fight: ⚔ hurts, 🛡 blocks</div>`;
        return;
      }
      const t = g.trouble, d = GP.TROUBLES[t.key];
      const harm = Math.max(0, t.dmg - g.guard);
      el.className = 'trouble';
      el.innerHTML = `<div class="fh"><span class="fi">${d.icon}</span><div><b>${esc(d.name)}</b><small>${g.act === 3 ? 'Office Trouble' : 'Trouble this season'}</small></div></div>
        ${t.hp ? bar(t.hp, t.maxHp) : '<div class="fbar none"><span>Cannot be driven off. Only 🛡 helps.</span></div>'}
        <div class="fnext">${t.dmg ? `Season's end: strikes for <b>${t.dmg}</b>${g.guard ? ` (you block ${Math.min(g.guard, t.dmg)})` : ''}${harm ? `, and <b>${esc(d.failText)}</b>` : '. Fully blocked!'}` : `Unless driven off: <b>${esc(d.failText)}</b>`}</div>
        ${t.hp && d.winText ? `<div class="fwin">Drive it off: ${esc(d.winText)}</div>` : ''}
        <div class="fhow">Drag cards here to fight: ⚔ hurts, 🛡 blocks</div>`;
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
      $('rivals').classList.toggle('compact', rv.length > 1);
      $('rivals').innerHTML = this.nemesisHTML() + (rv.length ? '<div class="th">Rival committees</div>' + rv.map(plaque).join('') : '');
    }

    // the act's rival: he schemes every turn, and all of it comes back as strength when you face him
    nemesisHTML() {
      const g = this.g;
      if (g.fight || g.state !== 'playing') return '';
      const b = g.rival();
      this.portraits = this.portraits || {};
      const src = this.portraits[b.sprite] || (this.portraits[b.sprite] = GP.sprite(b.sprite, 4).toDataURL());
      return `<div class="nemesis" data-nemesis="1" title="${esc(b.sub)}"><img src="${src}" alt=""><div class="nb"><small>Your rival</small><b>${esc(b.name)}</b>
        <div class="scheme">Scheming <span>${g.scheme}</span></div><p>All of it becomes his strength when you face him. Drag ⚔ here to undo it.</p>${g.rivalNews ? `<i>${esc(g.rivalNews)}</i>` : ''}</div></div>`;
    }

    renderAgenda() {
      const g = this.g, el = $('agenda');
      if (g.act !== 3 || !g.agenda.length) { el.hidden = true; return; }
      el.hidden = false;
      el.innerHTML = `<div class="agenda-h">${g.fight ? 'Last-minute changes' : `Meeting ${g.meeting} of ${GP.CONFIG.meetings} · ${esc(g.room().name.replace(/^The /, ''))}${g.room().online ? ' (online)' : ''}`}</div><div class="agenda-row">${g.agenda.map((cr) => {
        const r = GP.RIVALS[cr.by], ch = GP.CHANGES[cr.key];
        return `<div class="cr" data-cr="${cr.id}"><div class="who">${esc(r.name)} proposes</div><div class="crt">${esc(cr.title)}</div><div class="crx">${esc(ch.text.replace(/ \(.*\)$/, ''))}</div>
          <div class="ans"><span>🙂 <b>Nod</b>: accept it, +2 favour</span><span>✋ <b>Object</b>: refuse it, -2 favour</span><span>👥 <b>Working Group</b>: later, and bigger</span></div>
          <div class="sev">Ignored: it passes. Drift +${cr.sev}${ch.credit ? `, credit ${ch.credit}` : ''}${cr.back ? ' (came back bigger)' : ''}</div></div>`;
      }).join('')}</div>`;
    }

    renderHand() {
      const g = this.g;
      const n = g.hand.length;
      // The hand is keyed by card id: cards keep their element between refreshes and glide to new spots
      // (transform only), new ones are dealt in from the draw pile, played ones lift away and fade.
      const hand = $('hand');
      const els = new Map([...hand.querySelectorAll('.gcard:not(.leave)')].map((el) => [+el.dataset.id, el]));
      const spread = Math.min(176, 590 / Math.max(1, n - 1));
      const fresh = [];
      g.hand.forEach((c, i) => {
        const off = i - (n - 1) / 2;
        const d = GP.CARDS[c.key];
        const tgt = d.target === true && g.agenda[0] ? g.agenda[0].id : d.target === 'rival' && g.rivals()[0] ? g.rivals()[0].id : undefined;
        const html = this.cardHTML(c.key, { id: c.id, disabled: g.canPlay(c.id, tgt) && g.canFight(c.id), armed: this.armed === c.id, cost: g.costOf(c), up: c.up });
        let el = els.get(c.id);
        if (!el) {
          const t = document.createElement('div'); t.innerHTML = html.trim(); el = t.firstElementChild;
          el.classList.add('enter');
          hand.appendChild(el);
          fresh.push(el);
        } else if (el._html !== html) {
          // same card, new state (cost, disabled, armed): update in place so it never jumps
          const t = document.createElement('div'); t.innerHTML = html.trim(); const nu = t.firstElementChild;
          const keep = ['enter', 'focus'].filter((k) => el.classList.contains(k));
          el.className = nu.className; keep.forEach((k) => el.classList.add(k));
          el.title = nu.title; el.innerHTML = nu.innerHTML;
        }
        el._html = html;
        els.delete(c.id);
        el.style.setProperty('--x', `${380 + off * spread - 85}px`);
        el.style.setProperty('--y', `${Math.abs(off) * Math.abs(off) * 3}px`);
        el.style.setProperty('--r', `${off * 4}deg`);
        el.style.zIndex = 10 + i;
      });
      // cards that left the hand: lift up and fade, then go
      for (const el of els.values()) { el.classList.add('leave'); el.style.zIndex = 5; setTimeout(() => el.remove(), 420); }
      if (fresh.length) {
        void hand.offsetWidth; // commit the start position before gliding in
        fresh.forEach((el, k) => {
          el.style.transitionDelay = `${k * 110}ms`;
          requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.remove('enter'); setTimeout(() => (el.style.transitionDelay = ''), 700 + k * 110); }));
          if (!g.pending) GP.sfx('draw', k, k * 0.11);
        });
      }
      if (this.focus != null) {
        const f = document.querySelector(`#hand .gcard[data-id="${this.focus}"]`);
        if (f) f.classList.add('focus'); else this.focus = null;
      }
      const max = g.maxEnergy();
      // energy as candles: lit ones are what you have left this turn
      const word = g.act === 3 ? 'hours' : 'energy';
      const fed = g.act === 3 ? 0 : g.fed || 0;
      $('energy').innerHTML = `<div class="candles${max > 4 ? ' many' : ''}">${Array.from({ length: max }, (_, i) => `<i class="candle${i < g.energy ? ' lit' : ''}${i >= max - fed ? ' fed' : ''}"><b></b></i>`).join('')}</div><div class="el"><b>${g.energy}</b>/${max}<br>${word}${fed ? `<br><span class="fedl">+${fed} 🌾</span>` : ''}</div>`;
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
      m.innerHTML = `<div class="dialog${html.includes('pickrow') || html.includes('class="pack"') ? ' picks' : ''}">${html}</div>`;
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
        const who = p.sprite ? `<img class="portrait" src="${GP.sprite(p.sprite, 10).toDataURL()}" alt="">` : '';
        this.showModal(`<h2>${esc(p.title)}</h2>${who}${paras(p.text)}<div class="btns"><button class="primary" id="ok">${p.id === 'rival' ? 'Bring it on' : 'Continue'}</button></div>`, (m) => {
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
      } else if (p.type === 'pack') {
        this.showPack(p);
      } else if (p.type === 'carry') {
        this.showModal(`<h2>${esc(p.title)}</h2><p>${esc(p.text)}</p><div class="pickrow small">${p.options.map((k, i) => this.cardHTML(k, { pick: i, from: `Act ${p.acts[i] === 1 ? 'I' : 'II'}: ${GP.CARDS[p.from[i]].name}` })).join('')}</div>`, (m) => {
          m.querySelectorAll('[data-pick]').forEach((el) => (el.onclick = () => { this.modalKey = null; this.closeModal(); g.choose(+el.dataset.pick); GP.sfx('good'); this.refresh(); }));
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

    // A pack of face-down cards. Hover to see how rare each one is; click to flip it open.
    showPack(p) {
      const g = this.g;
      const rarity = (k) => (GP.CARDS[k].tier === 'rare' ? 'rare' : 'common');
      this.showModal(`<h2>${esc(p.title)}</h2><p>${esc(p.text)}</p>
        <div class="pack">${p.options.map((k, i) => `<div class="pslot r-${rarity(k)}" data-slot="${i}"><div class="pinner"><div class="pback"><span>✠</span><em>${rarity(k) === 'rare' ? 'Rare' : 'Common'}</em></div><div class="pfront">${this.cardHTML(k, {})}</div></div></div>`).join('')}</div>
        <p class="packhint" hidden>Click a card to leave it out. A thin deck draws its best cards more often.</p>
        <div class="btns"><button id="all">Open all</button><button class="primary" id="ok" disabled>Keep them</button></div>`, (m) => {
        const slots = [...m.querySelectorAll('.pslot')];
        let n = 0;
        const ok = m.querySelector('#ok');
        const label = () => { const k = slots.filter((x) => !x.classList.contains('skip')).length; ok.textContent = k === slots.length ? 'Keep them all' : k ? `Keep ${k}, leave ${slots.length - k}` : 'Keep none'; };
        const done = () => { if (slots.every((x) => x.classList.contains('open'))) { ok.disabled = false; m.querySelector('#all').hidden = true; m.querySelector('.packhint').hidden = false; label(); } };
        const flip = (el, delay) => {
          if (el.classList.contains('open')) { if (!ok.disabled) { el.classList.toggle('skip'); GP.sfx('turn'); label(); } return; }
          el.classList.add('open');
          const rare = el.classList.contains('r-rare');
          GP.sfx(rare ? 'rare' : 'flip', n++, delay || 0);
          done();
        };
        slots.forEach((el) => {
          el.onclick = () => flip(el);
          el.onpointerenter = () => { if (!el.classList.contains('open') && el.classList.contains('r-rare')) GP.sfx('hover'); };
        });
        m.querySelector('#all').onclick = () => slots.filter((x) => !x.classList.contains('open')).forEach((el, i) => setTimeout(() => flip(el), i * 280));
        ok.onclick = () => { p.keep = slots.map((x, i) => (x.classList.contains('skip') ? -1 : i)).filter((i) => i >= 0); this.modalKey = null; this.closeModal(); g.choose(0); GP.sfx('good'); this.refresh(); };
      });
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
        <p>Odo dreamed of a cup made of light, told everyone, and was thrown out of the village. Twice.</p>
        <p><b>Each turn, Trouble turns up.</b> Drag cards onto it to fight: ⚔ drives it off, 🛡 blocks its blow. Or ${this.touch ? 'tap' : 'click'} a card to use its normal effect. You cannot do both, so choose.</p>
        <p>The banner at the top always says how to reach the next act.</p>
        <p class="hint">${this.touch ? 'Tap a card to read it, tap again to use it.' : 'E ends the turn, M mutes the music.'}</p>
        <div class="btns"><button class="primary" id="go">Begin the dream</button></div>`, (m) => {
        m.querySelector('#go').onclick = () => { this.introOpen = false; this.closeModal(); this.refresh(); };
      });
    }
  }

  GP.UI = UI;
})();
