// Grail Pending: simulation. No DOM in here, so it runs in Node for tests.
(function (root) {
  const GP = (root.GP = root.GP || {});
  const { CONFIG, TYPES, STATIONS, PROCESSES, COMBOS, STAFFERS, DECREES } = GP;

  // Small seeded RNG so a run can be replayed.
  function makeRng(seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  class Game {
    constructor(seed) {
      this.seed = seed == null ? Math.floor(Math.random() * 1e9) : seed;
      this.rng = makeRng(this.seed);
      this.time = 0;
      this.dayT = 0;
      this.day = 1;
      this.gold = CONFIG.startGold;
      this.patience = CONFIG.startPatience;
      this.stipend = CONFIG.stipend;
      this.audits = CONFIG.auditsPerDay;
      this.knightWageBonus = 0;
      this.nextId = 1;
      this.chars = [];
      this.staffers = [];
      this.log = [];
      this.events = []; // consumed by the renderer (flying parts, sounds)
      this.state = 'playing'; // playing | won | lost
      this.ledgerPending = null; // day-end report waiting to be shown
      this.decreesSeen = [];
      this.stats = { made: 0, rejected: 0, lost: 0, abolished: 0, spawned: 0, falls: 0, promotions: 0, burned: 0 };
      this.usedNames = new Set();

      this.activeRequirements = [];
      this.stations = {};
      for (const id of GP.STATION_ORDER) {
        const def = STATIONS[id];
        this.stations[id] = {
          id, def,
          active: !def.decreeOnly,
          needs: Object.assign({}, def.needs),
          slots: [null, null, null],
          progress: 0,
          reserved: false,
          made: 0,
          buffer: {},
          processes: [],
          abolished: [],
          comboCount: {},
          comboTotal: {},
          staffSpawned: {},
          certified: false,
          rejecting: null,
          lastQuality: 0,
          qualities: [],
        };
        for (const c of Object.keys(def.needs)) this.stations[id].buffer[c] = 0;
      }
      for (const [sid, list] of Object.entries(GP.START_PROCESSES)) {
        for (const key of list) this.addProcess(sid, key, true);
      }

      // Secret requirements: 2 of the requirable starting processes.
      const pool = GP.REQUIRABLE.slice();
      this.shuffle(pool);
      this.secretRequired = pool.slice(0, 2).map(([sid, key]) => ({ sid, key }));
      for (const r of this.secretRequired) {
        const p = this.stations[r.sid].processes.find((p) => p.key === r.key);
        if (p) p.loadBearing = true;
      }

      // Decree schedule: 2 requirement decrees + 4 random others.
      const others = Object.keys(DECREES);
      this.shuffle(others);
      const deck = others.slice(0, 4).map((k) => ({ kind: k }));
      for (const r of this.secretRequired) deck.push({ kind: 'require', sid: r.sid, key: r.key });
      this.shuffle(deck);
      // Make sure at least one requirement decree lands by day 8 so it bites mid-run.
      const firstReq = deck.findIndex((d) => d.kind === 'require');
      if (firstReq > 3) { const [d] = deck.splice(firstReq, 1); deck.splice(Math.floor(this.rng() * 3) + 1, 0, d); }
      this.decreeSchedule = {};
      GP.DECREE_DAYS.forEach((day, i) => { if (deck[i]) this.decreeSchedule[day] = deck[i]; });

      // Starting staff.
      for (const t of ['squire', 'squire', 'knight', 'peasant', 'peasant', 'craftsman']) this.hire(t, true);

      this.say('The King wants the Holy Grail. The Royal Office of Sacred Procurement is on it. Eventually.');
    }

    // ---------- helpers ----------
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    pick(a) { return a[Math.floor(this.rng() * a.length)]; }
    say(text, kind = 'info') { this.log.push({ t: this.time, day: this.day, text, kind }); if (this.log.length > 80) this.log.shift(); }
    emit(e) { this.events.push(e); }
    char(id) { return this.chars.find((c) => c.id === id); }

    redTape() {
      let rt = 0;
      for (const st of Object.values(this.stations)) if (st.active) for (const p of st.processes) rt += PROCESSES[p.key].rt;
      for (const s of this.staffers) rt += STAFFERS[s.key].rt;
      return Math.min(CONFIG.redTapeMax, rt);
    }
    redTapeFactor() { return 1 / (1 + this.redTape() / 100); }

    wageOf(c) {
      let w = TYPES[c.type].wage;
      if (TYPES[c.type].faction === 'knights') w += this.knightWageBonus;
      if (c.at && TYPES[c.type].faction === 'villagers' && c.type !== 'rebel') {
        const st = this.stations[c.at];
        if (st.slots.some((id) => id && this.char(id).type === 'rebel')) w = w / 2;
      }
      return w;
    }

    dailyCosts() {
      let wages = 0;
      for (const c of this.chars) wages += this.wageOf(c);
      let staff = 0;
      for (const s of this.staffers) staff += STAFFERS[s.key].wage;
      let upkeep = 0;
      for (const st of Object.values(this.stations)) if (st.active) for (const p of st.processes) upkeep += PROCESSES[p.key].upkeep || 0;
      return { wages, staff, upkeep, total: wages + staff + upkeep };
    }

    hasStaffer(key) { return this.staffers.some((s) => s.key === key); }

    // ---------- people ----------
    newName(faction) {
      const free = GP.NAMES[faction].filter((n) => !this.usedNames.has(n));
      let n = free.length ? this.pick(free) : this.pick(GP.NAMES[faction]) + ' II';
      this.usedNames.add(n);
      return n;
    }

    hire(type, free) {
      const cost = { squire: 15, peasant: 10 }[type] || 0;
      if (!free) {
        if (this.gold < cost) { this.say('The treasury cannot afford a new hire. The treasury has filed a complaint.', 'bad'); return null; }
        this.gold -= cost;
      }
      const c = { id: this.nextId++, type, name: this.newName(TYPES[type].faction), at: null, xp: 0, vice: free ? 0 : 10, strike: 0, bark: null, idleT: 0 };
      this.chars.push(c);
      if (!free) this.say(`${c.name} the ${TYPES[type].name} has been hired after only three interviews.`);
      return c;
    }

    bark(c, text) { c.bark = { text, t: 3 }; }

    canWork(c, st) {
      const makers = st.def.makers;
      if (makers.includes(c.type)) return true;
      const as = TYPES[c.type].worksAs;
      return !!(as && as.some((t) => makers.includes(t)));
    }

    // Move a character to a station slot (or null = courtyard). Returns true if it happened.
    assign(charId, sid, slot) {
      const c = this.char(charId);
      if (!c || this.state !== 'playing') return false;
      if (sid == null) { this.unassign(c); return true; }
      const st = this.stations[sid];
      if (!st || !st.active) return false;
      if (slot == null) slot = st.slots.indexOf(null);
      if (slot < 0 || slot >= st.slots.length) return false;
      const occupant = st.slots[slot];
      if (occupant === c.id) return true;
      const from = c.at, fromSlot = from ? this.stations[from].slots.indexOf(c.id) : -1;
      this.unassign(c);
      if (occupant) {
        const o = this.char(occupant);
        this.unassign(o);
        // Swap places if the dragged person came from a station.
        if (from && fromSlot >= 0) { this.stations[from].slots[fromSlot] = o.id; o.at = from; }
      }
      st.slots[slot] = c.id;
      c.at = sid;
      c.idleT = 0;
      this.bark(c, this.canWork(c, st) ? this.pick(GP.BARKS.assign) : this.pick(GP.BARKS.wrong));
      return true;
    }

    unassign(c) {
      if (!c.at) return;
      const st = this.stations[c.at];
      const i = st.slots.indexOf(c.id);
      if (i >= 0) st.slots[i] = null;
      c.at = null;
    }

    dismiss(charId) {
      const c = this.char(charId);
      if (!c) return;
      if (this.gold < CONFIG.severance) { this.say('Cannot afford the severance. They stay, smugly.', 'bad'); return; }
      this.gold -= CONFIG.severance;
      this.unassign(c);
      this.chars = this.chars.filter((x) => x.id !== c.id);
      this.say(`${c.name} was let go with a severance scroll and a firm handshake (${CONFIG.severance}g).`);
    }

    fireStaffer(id) {
      const s = this.staffers.find((x) => x.id === id);
      if (!s) return;
      if (this.gold < CONFIG.staffSeverance) { this.say('Cannot afford the severance. The staffer files a memo about it.', 'bad'); return; }
      this.gold -= CONFIG.staffSeverance;
      this.staffers = this.staffers.filter((x) => x.id !== id);
      for (const c of this.chars) c.vice = Math.min(99, c.vice + 5);
      this.say(`The ${STAFFERS[s.key].name} was dismissed (${CONFIG.staffSeverance}g). Morale dips; everyone wonders if they are next.`);
    }

    spawnStaffer(key, why) {
      const s = { id: this.nextId++, key };
      this.staffers.push(s);
      this.stats.spawned++;
      this.say(`${why} A ${STAFFERS[key].name} has joined the Annex.`, 'spawn');
      this.emit({ type: 'spawn' });
    }

    // ---------- processes ----------
    addProcess(sid, key, initial) {
      const st = this.stations[sid];
      if (st.processes.some((p) => p.key === key)) return false;
      st.processes.push({ key, audited: false, loadBearing: false });
      st.abolished = st.abolished.filter((k) => k !== key);
      if (!initial) {
        this.stats.spawned++;
        this.emit({ type: 'spawn', sid });
      }
      this.refreshRequirement(sid);
      return true;
    }

    isRequired(sid, key) { return this.activeRequirements.some((r) => r.sid === sid && r.key === key); }

    abolish(sid, key) {
      const st = this.stations[sid];
      const i = st.processes.findIndex((p) => p.key === key);
      if (i < 0) return;
      const [p] = st.processes.splice(i, 1);
      st.abolished.push(key);
      this.stats.abolished++;
      this.say(`Abolished "${PROCESSES[key].name}" at ${st.def.name}. A small bonfire of forms is held.`);
      this.emit({ type: 'abolish', sid });
      if (this.isRequired(sid, key)) this.stats.burned++;
      this.refreshRequirement(sid);
      // Remember it was load-bearing even if removed (for the reveal later).
      if (p.loadBearing) st.abolishedLoadBearing = (st.abolishedLoadBearing || []).concat(key);
    }

    reinstate(sid, key) {
      if (this.gold < CONFIG.reinstateCost) { this.say('Reinstating paperwork costs gold. You have less gold than paperwork.', 'bad'); return; }
      this.gold -= CONFIG.reinstateCost;
      const st = this.stations[sid];
      st.abolished = st.abolished.filter((k) => k !== key);
      st.processes.push({ key, audited: true, loadBearing: this.isRequired(sid, key) || this.secretRequired.some((r) => r.sid === sid && r.key === key) });
      this.say(`Reinstated "${PROCESSES[key].name}" at ${st.def.name} (${CONFIG.reinstateCost}g). The forms were in a drawer all along.`);
      this.refreshRequirement(sid);
    }

    audit(sid, key) {
      if (this.audits <= 0) { this.say('No audits left today. The Auditor has gone home early to audit his dinner.', 'bad'); return; }
      const p = this.stations[sid].processes.find((x) => x.key === key);
      if (!p || p.audited) return;
      this.audits--;
      p.audited = true;
      this.say(`Audit of "${PROCESSES[key].name}": ${p.loadBearing ? 'LOAD-BEARING. Remove it and a future decree will bite.' : 'pure fluff. Nobody would miss it.'}`, p.loadBearing ? 'warn' : 'info');
    }

    refreshRequirement(sid) {
      const st = this.stations[sid];
      const missing = this.activeRequirements.find((r) => r.sid === sid && !st.processes.some((p) => p.key === r.key));
      st.rejecting = missing ? missing.key : null;
    }

    // ---------- production ----------
    // Units a station still has to complete (including the one in progress).
    need(sid) {
      const st = this.stations[sid];
      if (!st.active) return 0;
      if (!st.def.parent) return Math.max(0, 1 - st.made);
      const p = this.stations[st.def.parent];
      const per = p.needs[sid] || 0;
      const parentFuture = this.need(p.id) - (p.reserved ? 1 : 0);
      return Math.max(0, parentFuture * per - (p.buffer[sid] || 0));
    }

    isDone(sid) { return this.need(sid) <= 0 && !this.stations[sid].reserved; }

    inputsReady(st) {
      for (const [c, n] of Object.entries(st.needs)) if ((st.buffer[c] || 0) < n) return false;
      return true;
    }

    workersAt(st) { return st.slots.filter(Boolean).map((id) => this.char(id)); }

    activeCombos(st) {
      const types = this.workersAt(st).map((c) => c.type);
      return COMBOS.filter((cb) => cb.test(types));
    }

    workRate(st) {
      const workers = this.workersAt(st).filter((c) => this.canWork(c, st) && c.strike <= 0);
      if (!workers.length) return 0;
      let power = 0;
      for (const c of workers) {
        let p = TYPES[c.type].power;
        if (TYPES[c.type].faction === 'knights' && this.hasStaffer('stablehand')) p *= 1.1;
        power += p;
      }
      const hasAristocrat = this.workersAt(st).some((c) => c.type === 'aristocrat');
      if (hasAristocrat) power *= 1.25;
      for (const cb of this.activeCombos(st)) power *= cb.speed;
      let extra = 0;
      for (const p of st.processes) extra += PROCESSES[p.key].work;
      let rate = power / (1 + extra);
      rate *= this.redTapeFactor();
      if (this.gold < 0) rate *= 0.3;
      return rate;
    }

    status(sid) {
      const st = this.stations[sid];
      if (!st.active) return 'inactive';
      if (this.isDone(sid)) return 'done';
      if (st.rejecting) return 'rejecting';
      if (!st.reserved && !this.inputsReady(st)) return 'waiting';
      if (this.workRate(st) <= 0) return 'idle';
      return 'working';
    }

    tick(dt) {
      if (this.state !== 'playing' || this.ledgerPending) return;
      this.time += dt;
      this.dayT += dt;

      this.tickPeople(dt);
      for (const sid of GP.STATION_ORDER) this.tickStation(this.stations[sid], dt);

      if (this.dayT >= CONFIG.dayLength) this.endDay();
    }

    tickPeople(dt) {
      const stewardMult = this.hasStaffer('steward') ? 0.7 : 1;
      for (const c of this.chars.slice()) {
        const T = TYPES[c.type];
        if (c.bark) { c.bark.t -= dt; if (c.bark.t <= 0) c.bark = null; }
        if (c.strike > 0) c.strike -= dt;
        const st = c.at ? this.stations[c.at] : null;
        const working = st && this.canWork(c, st) && this.status(st.id) === 'working' && c.strike <= 0;
        if (T.faction === 'knights') {
          // Idle knights gamble. Busy knights stay out of trouble.
          if (!working) {
            c.vice += 1.0 * dt;
            c.idleT += dt;
            if (c.idleT > 12 && this.rng() < dt * 0.08) this.bark(c, this.pick(GP.BARKS.gamble));
          } else { c.vice -= 0.5 * dt; c.idleT = 0; }
        } else {
          // Villagers burn out from overwork and recover when resting.
          if (working) {
            let m = 0.6 * stewardMult;
            if (st.processes.some((p) => PROCESSES[p.key].viceMult)) m *= 0.5;
            c.vice += m * dt;
            if (c.vice > 70 && this.rng() < dt * 0.05) this.bark(c, this.pick(GP.BARKS.tired));
          } else if (!c.at) c.vice -= 2.0 * dt;
          else c.vice -= 0.5 * dt;
        }
        c.vice = Math.max(0, c.vice);
        if (c.vice >= 100 && T.fallTo) this.fall(c);
      }
    }

    fall(c) {
      const to = TYPES[c.type].fallTo;
      const from = TYPES[c.type].name;
      c.type = to;
      c.vice = 0;
      c.xp = 0;
      this.stats.falls++;
      if (to === 'rebel') c.strike = 30;
      this.bark(c, GP.BARKS.fall[to]);
      const why = to === 'drunkard' ? 'lost everything at dice' : 'was overworked one shift too many';
      this.say(`${c.name} the ${from} ${why} and is now a ${TYPES[to].name}.`, 'bad');
      this.emit({ type: 'fall' });
    }

    promote(c) {
      const to = TYPES[c.type].promoteTo;
      const from = TYPES[c.type].name;
      c.type = to;
      c.xp = 0;
      this.stats.promotions++;
      this.bark(c, GP.BARKS.promote[to]);
      this.say(`${c.name} has been promoted from ${from} to ${TYPES[to].name}!`, 'good');
      this.emit({ type: 'promote' });
      if (to === 'aristocrat' && !this.hasStaffer('herald')) this.spawnStaffer('herald', `${c.name} demands to be announced.`);
      if (to === 'artisan' && c.at) {
        if (this.addProcess(c.at, 'hallmark')) this.say(`${c.name} founds a Hallmark Registry at ${this.stations[c.at].def.name}.`, 'spawn');
      }
    }

    tickStation(st, dt) {
      if (!st.active) return;
      if (!st.reserved) {
        if (this.need(st.id) <= 0 || !this.inputsReady(st)) return;
        if (this.workRate(st) <= 0) return; // don't consume inputs until someone can work
        for (const [c, n] of Object.entries(st.needs)) st.buffer[c] -= n;
        st.reserved = true;
        st.progress = 0;
      }
      st.progress += this.workRate(st) * dt;
      if (st.progress >= st.def.work) this.complete(st);
    }

    complete(st) {
      st.reserved = false;
      st.progress = 0;
      const workers = this.workersAt(st).filter((c) => this.canWork(c, st) && c.strike <= 0);
      const combos = this.activeCombos(st);

      // Quality: best worker skill, plus the average of inputs, plus bonuses.
      let q = workers.length ? workers.reduce((a, c) => a + TYPES[c.type].quality, 0) / workers.length : 1;
      for (const cb of combos) q += cb.quality || 0;
      for (const p of st.processes) q += PROCESSES[p.key].quality || 0;
      let masterpiece = false;
      if (workers.some((c) => c.type === 'drunkard') && this.rng() < 0.1) { q += 3; masterpiece = true; }
      const inputQ = st.inputQ && st.inputQ.length ? st.inputQ.reduce((a, b) => a + b, 0) / st.inputQ.length : null;
      if (inputQ != null) q = (q + inputQ) / 2;
      st.inputQ = [];

      // Combo side effects (counted even when rejected: the paperwork still happened).
      for (const cb of combos) {
        st.comboCount[cb.key] = (st.comboCount[cb.key] || 0) + 1;
        st.comboTotal[cb.key] = (st.comboTotal[cb.key] || 0) + 1;
        if (cb.spawnProcess && st.comboCount[cb.key] >= cb.processEvery && !st.processes.some((p) => p.key === cb.spawnProcess)) {
          st.comboCount[cb.key] = 0;
          this.addProcess(st.id, cb.spawnProcess);
          this.say(`${cb.name} at ${st.def.name} has created a ${PROCESSES[cb.spawnProcess].name}. Efficiency breeds paperwork.`, 'spawn');
        }
        if (cb.spawnStaff && !st.staffSpawned[cb.key] && st.comboTotal[cb.key] >= cb.staffAt) {
          st.staffSpawned[cb.key] = true;
          this.spawnStaffer(cb.spawnStaff, `${cb.name} at ${st.def.name} needs support staff.`);
        }
      }

      // XP for everyone who actually worked.
      for (const c of workers) {
        c.xp++;
        const T = TYPES[c.type];
        if (T.promoteTo && c.xp >= T.xp) this.promote(c);
      }
      if (masterpiece && workers.length) this.bark(workers.find((c) => c.type === 'drunkard'), GP.BARKS.masterpiece);

      if (st.rejecting) {
        this.stats.rejected++;
        this.say(`The King's Inspector rejects a ${st.def.short} from ${st.def.name}: no ${PROCESSES[st.rejecting].name}. Reinstate it to stop the rejections.`, 'bad');
        if (workers.length) this.bark(workers[0], GP.BARKS.rejected);
        this.emit({ type: 'reject', sid: st.id });
        // Inputs are lost too: the inspector keeps them "as evidence".
        return;
      }

      st.made++;
      st.lastQuality = q;
      st.qualities.push(q);
      this.stats.made++;
      const certified = combos.some((cb) => cb.certify) || st.processes.some((p) => p.key === 'notaryDesk');
      this.emit({ type: 'made', sid: st.id, to: st.def.parent });

      if (st.def.parent) {
        const p = this.stations[st.def.parent];
        p.buffer[st.id] = (p.buffer[st.id] || 0) + 1;
        p.inputQ = (p.inputQ || []).concat(q);
      }

      if (st.def.kind === 'part') {
        let bonus = certified ? 2 : 1;
        if (this.hasStaffer('herald')) bonus += 1;
        this.patience += bonus;
        this.say(`${st.def.name} completed${certified ? ' and CERTIFIED' : ''}! The King is pleased: +${bonus} day${bonus > 1 ? 's' : ''} of Royal Patience.`, 'good');
      }
      if (st.def.kind === 'grail') this.win(q);
    }

    // ---------- days ----------
    endDay() {
      this.dayT = 0;
      const costs = this.dailyCosts();
      const report = { day: this.day, stipend: this.stipend, costs, lost: null, decree: null, startGold: this.gold };
      this.gold += this.stipend - costs.total;
      this.patience -= 1;
      if (this.redTape() >= CONFIG.redTapeMax) {
        const options = [];
        for (const st of Object.values(this.stations)) for (const [k, n] of Object.entries(st.buffer)) if (n > 0) options.push([st, k]);
        if (options.length) {
          const [st, k] = this.pick(options);
          st.buffer[k]--;
          this.stats.lost++;
          report.lost = STATIONS[k].name;
          this.say(`Red Tape is at maximum. The Office has misplaced a ${STATIONS[k].name}. It was filed under "G" for "Gone".`, 'bad');
        }
      }
      this.audits = CONFIG.auditsPerDay;
      report.endGold = this.gold;
      report.patience = this.patience;
      report.redTape = this.redTape();
      if (this.patience <= 0) {
        this.lose();
        return;
      }
      this.day++;
      const d = this.decreeSchedule[this.day];
      if (d) report.decree = this.applyDecree(d);
      this.ledgerPending = report;
    }

    closeLedger() { this.ledgerPending = null; }

    applyDecree(d) {
      let title, text;
      if (d.kind === 'require') {
        const st = this.stations[d.sid];
        title = `Decree: Paperwork for ${st.def.name}`;
        text = `By order of the King, every ${st.def.short} must now come with a ${PROCESSES[d.key].name}. He read about it somewhere. Inspectors start today.`;
        this.activeRequirements.push({ sid: d.sid, key: d.key });
        this.refreshRequirement(d.sid);
        if (st.rejecting) {
          text += ` You abolished that one. ${st.def.name} output will be rejected until you reinstate it.`;
        }
      } else {
        const def = DECREES[d.kind];
        title = def.title; text = def.text;
        if (d.kind === 'austerity') this.stipend -= 6;
        if (d.kind === 'payrise') this.knightWageBonus += 1;
        if (d.kind === 'falcon') this.patience += 2;
        if (d.kind === 'census') this.spawnStaffer('census', 'The Census begins.');
        if (d.kind === 'joust') {
          for (const c of this.chars) if (TYPES[c.type].faction === 'knights') { this.unassign(c); c.vice = Math.min(99, c.vice + 25); }
        }
        if (d.kind === 'efficiency') {
          const opts = GP.STATION_ORDER.filter((sid) => this.stations[sid].active && !this.isDone(sid) && !this.stations[sid].processes.some((p) => p.key === 'efficiencyBoard'));
          if (opts.length) { const sid = this.pick(opts); this.addProcess(sid, 'efficiencyBoard'); text += ` It sits at ${this.stations[sid].def.name}.`; }
        }
        if (d.kind === 'handles') {
          const h = this.stations.handles;
          h.active = true;
          this.stations.bowl.needs.handles = 2;
          this.stations.bowl.buffer.handles = 0;
          if (this.stations.bowl.made > 0) text += ' Luckily the Bowl is already finished. The handles will be "added in post".';
        }
      }
      const entry = { day: this.day, title, text, kind: d.kind };
      this.decreesSeen.push(entry);
      this.say(`${title}: ${text}`, 'decree');
      this.emit({ type: 'decree' });
      return entry;
    }

    win(q) {
      this.state = 'won';
      const quality = Math.round(q * 10) / 10;
      const rt = this.redTape();
      this.result = { won: true, quality, daysLeft: this.patience, redTape: rt, score: Math.round(quality * 100 + this.patience * 50 - rt * 5) };
      this.say('The Holy Grail is presented to the King. He asks if it comes in blue.', 'good');
      this.emit({ type: 'win' });
    }

    lose() {
      this.state = 'lost';
      const parts = ['bowl', 'stem', 'approval'].filter((p) => this.stations[p].made > 0).length;
      this.result = { won: false, parts, redTape: this.redTape(), day: this.day };
      this.say('Royal Patience has run out. You are escorted to the dungeon, which also has a waiting list.', 'bad');
      this.emit({ type: 'lose' });
    }
  }

  GP.Game = Game;
})(typeof window !== 'undefined' ? window : globalThis);
