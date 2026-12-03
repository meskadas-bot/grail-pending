// Grail Pending: simulation. No DOM in here, so it runs in Node for tests.
(function (root) {
  const GP = (root.GP = root.GP || {});
  const { CONFIG, TYPES, BUILDINGS, PROCESSES, COMBOS, DECREES, GRID, ITEMS } = GP;
  const RES = ['food', 'wood', 'stone', 'gold'];

  function makeRng(seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  GP.cellCenter = (col, row) => ({ x: GRID.x0 + col * GRID.cell + GRID.cell / 2, y: GRID.y0 + row * GRID.cell + GRID.cell / 2 });

  class Game {
    constructor(seed) {
      this.seed = seed == null ? Math.floor(Math.random() * 1e9) : seed;
      this.rng = makeRng(this.seed);
      this.time = 0;
      this.year = 1;
      this.res = { food: CONFIG.startFood, wood: 0, stone: 0, gold: 0 };
      this.nextId = 1;
      this.people = [];
      this.buildings = [];
      this.log = [];
      this.events = [];
      this.state = 'playing';
      this.chartered = false;
      this.patience = null;
      this.audits = 0;
      this.revealed = new Set();
      this.made = {};
      this.activeRequirements = [];
      this.decreesSeen = [];
      this.immigrantT = 0;
      this.extraNeeds = {}; // decree-added sub-parts, e.g. handles for the bowl
      this.knightAppetite = 1;
      this.stats = { born: 0, died: 0, arrived: 0, made: 0, rejected: 0, abolished: 0, spawned: 0, falls: 0, promotions: 0, maxGen: 1 };
      const cf = GP.cellCenter(GP.CAMPFIRE.col, GP.CAMPFIRE.row);
      this.campfire = { x: cf.x, y: cf.y };

      const founder = this.addPerson({ type: 'peasant', age: 3.2, gen: 1, name: 'Mad Wat', mad: true, x: cf.x - 30, y: cf.y + 10 });
      founder.bark = { text: 'A golden cup! In the SKY!', t: 4 };
      this.say('Mad Wat has seen a vision: a golden cup in the sky. Nobody else has. He decides to build it anyway.', 'good');

      // Secret requirements and the decree deck are fixed at the start, revealed later.
      const pool = GP.REQUIRABLE.slice();
      this.shuffle(pool);
      this.secretRequired = pool.slice(0, 2).map(([key, proc]) => ({ key, proc }));
      const others = Object.keys(DECREES);
      this.shuffle(others);
      const deck = others.slice(0, 4).map((k) => ({ kind: k }));
      for (const r of this.secretRequired) deck.push({ kind: 'require', key: r.key, proc: r.proc });
      this.shuffle(deck);
      this.decreeDeck = deck;
    }

    // ---------- helpers ----------
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    pick(a) { return a[Math.floor(this.rng() * a.length)]; }
    say(text, kind = 'info') { this.log.push({ t: this.time, year: this.year, text, kind }); if (this.log.length > 100) this.log.shift(); }
    emit(e) { this.events.push(e); }
    person(id) { return this.people.find((p) => p.id === id); }
    building(id) { return this.buildings.find((b) => b.id === id); }
    byKey(key) { return this.buildings.find((b) => b.key === key); }
    has(key) { return this.buildings.some((b) => b.key === key && b.built); }
    workersOf(b) { return this.people.filter((p) => p.job === b.id && p.state === 'work'); }
    assignedTo(b) { return this.people.filter((p) => p.job === b.id); }
    population() { return this.people.filter((p) => p.type !== 'clerk').length; }
    adults() { return this.people.filter((p) => p.type !== 'clerk' && p.age >= CONFIG.childUntil); }
    generation() { return this.people.reduce((m, p) => (p.type === 'clerk' ? m : Math.max(m, p.gen)), 0); }
    isChild(p) { return p.age < CONFIG.childUntil; }
    bark(p, text, t = 3) { p.bark = { text, t }; }

    newName(type) {
      if (type === 'clerk') return this.pick(GP.NAMES.clerk);
      const used = new Set(this.people.map((p) => p.name));
      const free = GP.NAMES.first.filter((n) => !used.has(n));
      return free.length ? this.pick(free) : this.pick(GP.NAMES.first) + ' the Younger';
    }

    addPerson(o) {
      const p = Object.assign({
        id: this.nextId++, type: 'peasant', age: 2, gen: 1, name: null, mad: false,
        x: this.campfire.x, y: this.campfire.y, tx: null, ty: null,
        state: 'idle', timer: 0, plan: null, job: null, nudge: null, home: null,
        hunger: 20, energy: 100, vice: 0, xp: 0, trainXp: 0, strike: 0, starve: 0, bark: null, parents: [],
      }, o);
      if (!p.name) p.name = this.newName(p.type);
      this.people.push(p);
      return p;
    }

    // ---------- building ----------
    cellFree(col, row) {
      if (col < 0 || row < 0 || col >= GRID.cols || row >= GRID.rows) return false;
      if (Math.abs(col - GP.CAMPFIRE.col) < 1 && Math.abs(row - GP.CAMPFIRE.row) < 1) return false;
      return !this.buildings.some((b) => b.col === col && b.row === row);
    }

    lockReason(key) {
      const d = BUILDINGS[key];
      if (d.kind === 'grail') {
        if (!this.revealed.has(key)) return 'not yet revealed';
        if (this.byKey(key)) return 'already built';
        return null;
      }
      if (key === 'townhall' && this.byKey('townhall')) return 'already built';
      return d.unlock ? d.unlock(this) : null;
    }

    affordable(key) { return Object.entries(BUILDINGS[key].cost).every(([r, n]) => this.res[r] >= n); }

    canPlace(key, col, row) {
      if (this.state !== 'playing') return 'The game is over.';
      const lock = this.lockReason(key);
      if (lock) return `Locked: ${lock}.`;
      if (!this.affordable(key)) return 'Not enough materials.';
      if (!this.cellFree(col, row)) return 'Something is already there.';
      return null;
    }

    place(key, col, row) {
      const why = this.canPlace(key, col, row);
      if (why) { this.say(why, 'bad'); return null; }
      const d = BUILDINGS[key];
      for (const [r, n] of Object.entries(d.cost)) this.res[r] -= n;
      const c = GP.cellCenter(col, row);
      const b = {
        id: this.nextId++, key, def: d, col, row, x: c.x, y: c.y, built: false, buildProgress: 0,
        progress: 0, reserved: false, buffer: {}, stock: {}, processes: [], abolished: [], comboCount: {}, comboTotal: {},
        comboT: 0, clerksSpawned: {}, rejecting: null, qualities: [], inputQ: [], birthT: 0, shiftXp: 0,
      };
      this.buildings.push(b);
      this.say(`Construction of a ${d.name} begins. Somebody will come and build it.`);
      this.emit({ type: 'place', b: b.id });
      return b;
    }

    finishBuilding(b) {
      b.built = true;
      this.say(`The ${b.def.name} is finished!`, 'good');
      this.emit({ type: 'built', b: b.id });
      if (this.chartered) this.addProcess(b, GP.BUILDING_PROCESS[b.key], true);
      if (b.key === 'townhall') this.charter();
      // Building a part workshop reveals what it is made of.
      const reveals = { goldsmith: ['smelter', 'engraver'], setter: ['questboard', 'forge'], chancery: ['dragonoffice', 'weaver'] };
      if (reveals[b.key]) {
        const list = reveals[b.key].slice();
        if (b.key === 'goldsmith' && this.extraNeeds.handles) list.push('handlery');
        for (const k of list) this.revealed.add(k);
        this.say(`The ${b.def.name} explains what it needs: ${list.map((k) => ITEMS[BUILDINGS[k].makes]).join(' and ')}. New workshops can be built.`, 'decree');
      }
      // Hand over any sub-parts that were waiting for this building.
      for (const ch of this.buildings) {
        if (ch.def.parent === b.key) for (const [item, n] of Object.entries(ch.stock)) { b.buffer[item] = (b.buffer[item] || 0) + n; ch.stock[item] = 0; }
      }
    }

    // ---------- the King and the paperwork ----------
    charter() {
      this.chartered = true;
      this.patience = CONFIG.patienceYears;
      this.audits = CONFIG.auditsPerYear;
      for (const k of ['altar', 'goldsmith', 'setter', 'chancery']) this.revealed.add(k);
      for (const b of this.buildings) if (b.built) this.addProcess(b, GP.BUILDING_PROCESS[b.key], true);
      const hall = this.byKey('townhall');
      this.spawnClerk('The Town Hall came with a clerk. The clerk came with forms.', hall);
      this.say(`Word of the village's Grail reaches the King. He charters the Royal Office of Sacred Procurement and gives you ${CONFIG.patienceYears} years. Every building now needs paperwork.`, 'decree');
      this.emit({ type: 'decree' });
      this.charterNotice = true;
    }

    addProcess(b, key, initial) {
      if (!key || b.processes.some((p) => p.key === key)) return false;
      const loadBearing = this.secretRequired.some((r) => r.key === b.key && r.proc === key);
      b.processes.push({ key, audited: false, loadBearing });
      b.abolished = b.abolished.filter((k) => k !== key);
      if (!initial) { this.stats.spawned++; this.emit({ type: 'spawn', b: b.id }); }
      this.refreshRequirement(b);
      return true;
    }

    isRequired(b, key) { return this.activeRequirements.some((r) => r.key === b.key && r.proc === key); }

    abolish(bid, key) {
      const b = this.building(bid);
      const i = b ? b.processes.findIndex((p) => p.key === key) : -1;
      if (i < 0) return;
      b.processes.splice(i, 1);
      b.abolished.push(key);
      this.stats.abolished++;
      this.say(`Abolished "${PROCESSES[key].name}" at the ${b.def.name}. A small bonfire of forms is held.`);
      this.emit({ type: 'abolish', b: b.id });
      this.refreshRequirement(b);
    }

    reinstate(bid, key) {
      const b = this.building(bid);
      if (!b) return;
      if (this.res.gold < CONFIG.reinstateCost) { this.say('Reinstating paperwork costs gold. You have less gold than paperwork.', 'bad'); return; }
      this.res.gold -= CONFIG.reinstateCost;
      b.abolished = b.abolished.filter((k) => k !== key);
      b.processes.push({ key, audited: true, loadBearing: this.secretRequired.some((r) => r.key === b.key && r.proc === key) });
      this.say(`Reinstated "${PROCESSES[key].name}" at the ${b.def.name} (${CONFIG.reinstateCost} gold). The forms were in a drawer all along.`);
      this.refreshRequirement(b);
    }

    audit(bid, key) {
      const b = this.building(bid);
      if (this.audits <= 0) { this.say('No audits left this year. The Auditor is auditing his lunch.', 'bad'); return; }
      const p = b && b.processes.find((x) => x.key === key);
      if (!p || p.audited) return;
      this.audits--;
      p.audited = true;
      this.say(`Audit of "${PROCESSES[key].name}": ${p.loadBearing ? 'LOAD-BEARING. Remove it and a future decree will bite.' : 'pure fluff. Nobody would miss it.'}`, p.loadBearing ? 'warn' : 'info');
    }

    refreshRequirement(b) {
      const missing = this.activeRequirements.find((r) => r.key === b.key && !b.processes.some((p) => p.key === r.proc));
      b.rejecting = missing ? missing.proc : null;
    }

    clerks() { return this.people.filter((p) => p.type === 'clerk'); }

    spawnClerk(why, at) {
      const from = at || this.byKey('townhall') || this.campfire;
      const p = this.addPerson({ type: 'clerk', age: 3, gen: 0, x: from.x, y: from.y + 20 });
      this.stats.spawned++;
      this.say(`${why} ${p.name} has joined the Office.`, 'spawn');
      this.emit({ type: 'spawn' });
      this.bark(p, this.pick(GP.BARKS.clerk));
      return p;
    }

    fireClerk(id) {
      const p = this.person(id);
      if (!p || p.type !== 'clerk') return;
      this.people = this.people.filter((x) => x !== p);
      for (const q of this.people) if (q.type !== 'clerk') q.vice = Math.min(95, q.vice + 4);
      this.say(`${p.name} has been dismissed. They leave with a box of quills and a grievance. Everyone wonders if they are next.`);
    }

    redTape() {
      if (!this.chartered) return 0;
      let rt = 0;
      for (const b of this.buildings) if (b.built) for (const p of b.processes) rt += PROCESSES[p.key].rt;
      rt += this.clerks().length * 3;
      return Math.min(CONFIG.redTapeMax, rt);
    }
    redTapeFactor() { return 1 / (1 + this.redTape() / 100); }

    // ---------- people ----------
    canWork(p, b) {
      if (p.type === 'clerk' || this.isChild(p)) return false;
      if (!b.built) return true; // anyone can build
      const m = b.def.makers;
      if (!m || m === 'any') return b.def.kind !== 'house' && b.def.kind !== 'hall';
      if (m === 'villagers') return TYPES[p.type].faction === 'villagers';
      if (m.includes(p.type)) return true;
      const as = TYPES[p.type].worksAs;
      return !!(as && as.some((t) => m.includes(t)));
    }

    capacity(b) { return b.built ? b.def.cap : 3; }

    // Is there useful work at this building right now?
    wantsWork(b) {
      if (!b.built) return true;
      const d = b.def;
      if (d.kind === 'res') return !d.input || Object.entries(d.input).every(([r]) => this.res[r] >= 1);
      if (d.kind === 'train') return true;
      if (d.kind === 'grail') return b.reserved || (this.need(b) > 0 && this.inputsReady(b));
      return false;
    }

    nudge(pid, bid) {
      const p = this.person(pid), b = this.building(bid);
      if (!p || this.state !== 'playing') return;
      if (!b) { p.nudge = null; p.job = null; p.state = 'idle'; p.timer = 0; return; }
      if (p.type === 'clerk') { this.bark(p, 'Clerks do not do "work". Clerks do process.'); return; }
      if (this.isChild(p)) {
        if (b.key === 'yard') { p.destiny = 'squire'; this.bark(p, 'I will be a knight!'); this.say(`${p.name} will train as a Squire when they grow up.`); }
        else this.bark(p, 'I am only little!');
        return;
      }
      if (!this.canWork(p, b)) { this.bark(p, b.def.kind === 'house' ? 'I live where I live.' : 'Not my department.'); return; }
      if (p.mad && this.rng() < 0.35) { this.bark(p, this.pick(GP.BARKS.ignore)); return; }
      p.nudge = b.id;
      p.timer = 0;
      p.state = 'idle';
      this.bark(p, this.pick(GP.BARKS.nudge));
    }

    goTo(p, x, y, then) {
      p.tx = x; p.ty = y; p.plan = then; p.state = 'walk';
    }

    workSpot(b) { return { x: b.x + (this.rng() - 0.5) * 44, y: b.y + 22 + this.rng() * 8 }; }

    jobScore(p, b) {
      const d = b.def;
      let s;
      if (!b.built) s = 70;
      else if (d.kind === 'grail') s = 48;
      else if (d.kind === 'train') {
        const f = TYPES[p.type].faction;
        const knights = this.people.filter((q) => TYPES[q.type].faction === 'knights').length;
        s = f === 'knights' ? (TYPES[p.type].promoteTo ? 30 : 5) : knights < 2 ? 28 : 8;
      } else {
        const pop = this.population();
        const target = { food: pop * 5 + 10, wood: 40, stone: 30, gold: 30 }[d.res];
        s = 15 + 45 * clamp((target - this.res[d.res]) / target, 0, 1);
        if (d.res === 'food' && this.res.food < pop * 2) s += 30;
      }
      if (p.nudge === b.id) s += 100;
      s -= Math.hypot(p.x - b.x, p.y - b.y) / 40;
      return s;
    }

    decide(p) {
      if (p.type === 'clerk') {
        // Clerks wander between buildings with scrolls.
        const targets = this.buildings.filter((b) => b.built);
        const t = targets.length ? this.pick(targets) : this.campfire;
        if (this.rng() < 0.3) this.bark(p, this.pick(GP.BARKS.clerk));
        this.goTo(p, t.x + (this.rng() - 0.5) * 30, t.y + 26, { state: 'loiter', time: 3 + this.rng() * 3 });
        return;
      }
      if (this.isChild(p)) {
        const home = this.building(p.home) || this.campfire;
        if (this.rng() < 0.1) this.bark(p, this.pick(GP.BARKS.child));
        this.goTo(p, home.x + (this.rng() - 0.5) * 120, home.y + (this.rng() - 0.5) * 80 + 30, { state: 'play', time: 2 + this.rng() * 3 });
        return;
      }
      if (p.strike > 0) {
        this.goTo(p, this.campfire.x + (this.rng() - 0.5) * 100, this.campfire.y + 40, { state: 'protest', time: 4 });
        return;
      }
      if (p.energy < 20) {
        const home = this.building(p.home);
        const spot = home ? { x: home.x, y: home.y + 16 } : { x: this.campfire.x + (this.rng() - 0.5) * 60, y: this.campfire.y + 30 };
        this.goTo(p, spot.x, spot.y, { state: 'sleep' });
        return;
      }
      if (p.hunger > 60 && this.res.food < 1) {
        // Hungry and the stores are empty: go find berries.
        this.goTo(p, 40 + this.rng() * 880, 130 + this.rng() * 480, { state: 'forage', time: 8 });
        return;
      }
      if (p.mad && this.rng() < 0.2) {
        this.bark(p, this.pick(GP.BARKS.mad));
        this.goTo(p, p.x + (this.rng() - 0.5) * 120, clamp(p.y + (this.rng() - 0.5) * 80, 120, 620), { state: 'preach', time: 4 });
        return;
      }
      // Pick the best job.
      let best = null, bestS = -1e9;
      for (const b of this.buildings) {
        if (!this.canWork(p, b) || !this.wantsWork(b)) continue;
        const taken = this.assignedTo(b).filter((q) => q !== p).length;
        if (taken >= this.capacity(b)) continue;
        if (b.built && b.rejecting && b.def.kind === 'res') continue;
        const s = this.jobScore(p, b);
        if (s > bestS) { bestS = s; best = b; }
      }
      if (best) {
        p.job = best.id;
        const spot = this.workSpot(best);
        this.goTo(p, spot.x, spot.y, { state: 'work', time: 14 + this.rng() * 8 });
        return;
      }
      p.job = null;
      if (TYPES[p.type].faction === 'knights') {
        this.goTo(p, this.campfire.x + (this.rng() - 0.5) * 90, this.campfire.y + 34 + this.rng() * 16, { state: 'gamble', time: 8 });
        return;
      }
      // Forage in the wild meadow.
      const x = 40 + this.rng() * 880, y = 130 + this.rng() * 480;
      this.goTo(p, x, y, { state: 'forage', time: 6 + this.rng() * 4 });
    }

    // ---------- time ----------
    tick(dt) {
      if (this.state !== 'playing') return;
      this.time += dt;
      const newYear = Math.floor(this.time / CONFIG.year) + 1;
      if (newYear !== this.year) this.newYear(newYear);
      if (this.chartered) {
        this.patience -= dt / CONFIG.year;
        if (this.patience <= 0) { this.lose('patience'); return; }
      }
      for (const p of this.people.slice()) this.tickPerson(p, dt);
      for (const b of this.buildings) this.tickBuilding(b, dt);
      this.tickVillage(dt);
      if (this.population() === 0) this.lose('empty');
    }

    tickPerson(p, dt) {
      const T = TYPES[p.type];
      if (p.bark) { p.bark.t -= dt; if (p.bark.t <= 0) p.bark = null; }
      if (p.strike > 0) p.strike -= dt;
      p.age += dt / CONFIG.year;

      // Coming of age.
      if (p.child && p.age >= CONFIG.childUntil) {
        p.child = false;
        const knightly = p.destiny === 'squire' || p.parents.some((id) => { const q = this.person(id); return q && TYPES[q.type].faction === 'knights'; }) || p.parentKnight;
        p.type = knightly ? 'squire' : 'peasant';
        if (knightly) p.name = this.pick(GP.NAMES.knightly.filter((n) => !this.people.some((q) => q.name === n)).concat(['Sir ' + p.name]));
        // Grown-ups move out to start their own household, if there is room.
        const own = this.findHome(p, p.home);
        let moved = '';
        if (own && this.people.filter((q) => q.home === own.id).length <= 1) { p.home = own.id; moved = ' and moves into a hut of their own'; }
        this.say(`${p.name} has come of age as a ${TYPES[p.type].name} (generation ${p.gen})${moved}.`, 'good');
        p.state = 'idle'; p.timer = 0;
      }

      // Old age.
      if (p.type !== 'clerk' && p.age > CONFIG.deathFrom && this.rng() < (dt / CONFIG.year) * 0.7) { this.die(p, 'old'); return; }

      // Hunger.
      const appetite = (this.isChild(p) ? 0.5 : 1) * (T.faction === 'knights' ? this.knightAppetite : 1);
      p.hunger += CONFIG.hungerRate * appetite * dt;
      if (p.hunger >= 70) {
        if (this.res.food >= 1) { this.res.food -= 1; p.hunger = Math.max(0, p.hunger - 70); p.starve = 0; }
        else if (p.hunger >= 100) {
          p.hunger = 100;
          p.starve += dt;
          if (p.starve > 3 && this.rng() < dt * 0.1) this.bark(p, this.pick(GP.BARKS.starving));
          if (p.starve > 30) { this.die(p, 'starved'); return; }
        }
      }

      // Energy.
      if (p.state === 'sleep') {
        p.energy += (p.home ? 18 : 9) * dt;
        p.vice = Math.max(0, p.vice - 3 * dt);
        if (p.energy >= 100) { p.energy = 100; p.state = 'idle'; }
      } else if (!this.isChild(p)) p.energy -= CONFIG.energyRate * 0.75 * dt;

      // Movement.
      if (p.state === 'walk') {
        const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
        const sp = CONFIG.walkSpeed * (p.type === 'drunkard' ? 0.7 : 1) * (p.age > CONFIG.elderFrom ? 0.7 : 1) * (this.isChild(p) ? 1.2 : 1);
        if (d <= sp * dt) {
          p.x = p.tx; p.y = p.ty;
          const plan = p.plan || { state: 'idle' };
          p.state = plan.state; p.timer = plan.time || 0; p.plan = null;
        } else { p.x += (dx / d) * sp * dt; p.y += (dy / d) * sp * dt; }
        return;
      }

      // Vice.
      if (T.faction === 'knights') {
        if (p.state === 'gamble' || p.state === 'idle') {
          p.vice += 1.2 * dt;
          if (this.rng() < dt * 0.06) this.bark(p, this.pick(GP.BARKS.gamble));
        } else if (p.state === 'work') p.vice = Math.max(0, p.vice - 0.5 * dt);
      } else if (T.faction === 'villagers') {
        if (p.state === 'work') {
          const b = this.building(p.job);
          let m = 0.35;
          if (b && b.processes.some((q) => PROCESSES[q.key].viceMult)) m *= 0.5;
          p.vice += m * dt;
          if (p.vice > 75 && this.rng() < dt * 0.04) this.bark(p, this.pick(GP.BARKS.tired));
        } else if (p.state !== 'sleep') p.vice = Math.max(0, p.vice - 1 * dt);
      }
      if (p.vice >= 100 && T.fallTo) this.fall(p);

      // Activities.
      if (p.state === 'forage') {
        this.res.food += 0.16 * dt;
        this.res.wood += 0.06 * dt;
      }
      if (p.state === 'work') {
        const b = this.building(p.job);
        if (!b || !this.canWork(p, b)) { p.state = 'idle'; p.job = null; }
        else if (b.built && !this.wantsWork(b)) { p.state = 'idle'; p.job = null; }
        else if (p.energy < 20) { p.state = 'idle'; p.job = null; }
        else if (p.hunger > 85 && this.res.food < 1 && !(b.def.res === 'food')) { p.state = 'idle'; p.job = null; }
      }
      if (p.state !== 'sleep') {
        p.timer -= dt;
        if (p.state === 'idle' || p.timer <= 0) {
          if (p.state === 'work') p.job = null;
          p.state = 'idle';
          this.decide(p);
        }
      }
    }

    die(p, why) {
      this.people = this.people.filter((q) => q !== p);
      this.stats.died++;
      for (const q of this.people) if (q.nudge === p.id) q.nudge = null;
      if (why === 'starved') this.say(`${p.name} has starved. The death certificate lists "insufficient porridge".`, 'bad');
      else if (p.mad) this.say(`Mad Wat has died, aged ${Math.floor(p.age * 10)}. His last words: "Build... the cup." The village swears to finish his dream.`, 'bad');
      else this.say(`${p.name} has died peacefully of old age (generation ${p.gen}). Their forms were filed under "Departed".`, 'bad');
      this.emit({ type: 'death' });
    }

    fall(p) {
      const to = TYPES[p.type].fallTo;
      const from = TYPES[p.type].name;
      p.type = to; p.vice = 0; p.xp = 0;
      this.stats.falls++;
      if (to === 'rebel') p.strike = 25;
      this.bark(p, GP.BARKS.fall[to]);
      this.say(`${p.name} the ${from} ${to === 'drunkard' ? 'lost everything at dice' : 'was overworked one shift too many'} and is now a ${TYPES[to].name}.`, 'bad');
      this.emit({ type: 'fall' });
    }

    promote(p, to) {
      const from = TYPES[p.type].name;
      p.type = to; p.xp = 0; p.trainXp = 0;
      this.stats.promotions++;
      if (to === 'squire' && !p.name.startsWith('Sir') && !p.name.startsWith('Dame')) p.name = 'Sir ' + p.name;
      this.bark(p, GP.BARKS.promote[to] || 'Promoted!');
      this.say(`${p.name} has been promoted from ${from} to ${TYPES[to].name}!`, 'good');
      this.emit({ type: 'promote' });
    }

    // ---------- buildings ----------
    activeCombos(b) {
      const types = this.workersOf(b).map((p) => p.type);
      return COMBOS.filter((cb) => cb.test(types));
    }

    workPower(b) {
      const workers = this.workersOf(b);
      if (!workers.length) return 0;
      let power = 0;
      for (const p of workers) {
        if (p.strike > 0) continue;
        let w = b.built ? TYPES[p.type].power : 1;
        if (p.mad) w *= 0.6;
        if (p.age > CONFIG.elderFrom) w *= 0.6;
        power += w;
      }
      if (!b.built) return power;
      if (workers.some((p) => p.type === 'aristocrat')) power *= 1.25;
      for (const cb of this.activeCombos(b)) power *= cb.speed;
      let extra = 0;
      for (const p of b.processes) extra += PROCESSES[p.key].work;
      return (power / (1 + extra)) * this.redTapeFactor();
    }

    tickBuilding(b, dt) {
      const d = b.def;
      if (!b.built) {
        b.buildProgress += this.workPower(b) * dt;
        if (b.buildProgress >= d.work) this.finishBuilding(b);
        return;
      }
      const workers = this.workersOf(b);
      // Experience and promotion.
      for (const p of workers) {
        p.xp += dt / 10;
        const T = TYPES[p.type];
        if (d.kind === 'train') {
          if (p.type === 'peasant') { p.trainXp += dt / 10; if (p.trainXp >= 3) this.promote(p, 'squire'); }
          else if (T.promoteTo && p.xp >= T.xp) this.promote(p, T.promoteTo);
        } else if (T.promoteTo) {
          const craftsy = d.key === 'workshop' || d.kind === 'grail' || d.res === 'gold';
          if (T.faction === 'villagers' && !craftsy) p.xp = Math.min(p.xp, T.xp - 0.5); // fields don't teach craft
          else if (p.xp >= T.xp) this.promote(p, T.promoteTo);
        }
      }
      // Houses: births.
      if (d.kind === 'house') { this.tickHouse(b, dt); return; }
      const power = this.workPower(b);
      if (power > 0 && this.chartered) this.tickCombos(b, dt);
      if (d.kind === 'res') {
        if (b.rejecting || power <= 0) return;
        let amount = power * d.rate * dt;
        if (d.input) {
          for (const [r, k] of Object.entries(d.input)) amount = Math.min(amount, this.res[r] / (k / d.rate));
          for (const [r, k] of Object.entries(d.input)) this.res[r] -= amount * (k / d.rate);
        }
        this.res[d.res] += amount;
        b.lastOut = d.res;
        return;
      }
      if (d.kind === 'grail') {
        if (!b.reserved) {
          if (this.need(b) <= 0 || !this.inputsReady(b) || power <= 0) return;
          this.consumeInputs(b);
          b.reserved = true; b.progress = 0;
        }
        b.progress += power * dt;
        if (b.progress >= d.unitWork) this.completeUnit(b);
      }
    }

    tickCombos(b, dt) {
      const combos = this.activeCombos(b);
      if (!combos.length || b.def.kind === 'grail') return; // grail buildings count per unit instead
      b.comboT += dt;
      if (b.comboT < 12) return;
      b.comboT = 0;
      this.comboUnit(b, combos);
    }

    comboUnit(b, combos) {
      for (const cb of combos) {
        b.comboCount[cb.key] = (b.comboCount[cb.key] || 0) + 1;
        b.comboTotal[cb.key] = (b.comboTotal[cb.key] || 0) + 1;
        if (b.comboCount[cb.key] >= cb.processEvery && !b.processes.some((p) => p.key === cb.spawnProcess)) {
          b.comboCount[cb.key] = 0;
          this.addProcess(b, cb.spawnProcess);
          this.say(`${cb.name} at the ${b.def.name} has created a ${PROCESSES[cb.spawnProcess].name}. Efficiency breeds paperwork.`, 'spawn');
        }
        if (cb.spawnClerk && !b.clerksSpawned[cb.key] && b.comboTotal[cb.key] >= cb.spawnClerk) {
          b.clerksSpawned[cb.key] = true;
          this.spawnClerk(`${cb.name} at the ${b.def.name} needs administrative support.`, b);
        }
      }
    }

    tickHouse(b, dt) {
      const residents = this.people.filter((p) => p.home === b.id);
      const adults = residents.filter((p) => !this.isChild(p) && p.age < CONFIG.elderFrom && p.type !== 'clerk');
      const pop = this.population();
      if (residents.length >= b.def.beds || adults.length < 2 || this.res.food < 6 + pop) { b.birthT = 0; return; }
      b.birthT += dt;
      if (b.birthT > 16 + this.rng() * 10) {
        b.birthT = 0;
        const [a, c] = this.shuffle(adults.slice()).slice(0, 2);
        const kid = this.addPerson({ age: 0, gen: Math.max(a.gen, c.gen) + 1, x: b.x, y: b.y + 20, home: b.id, parents: [a.id, c.id], child: true, hunger: 0 });
        kid.parentKnight = [a, c].some((q) => TYPES[q.type].faction === 'knights');
        this.stats.born++;
        this.stats.maxGen = Math.max(this.stats.maxGen, kid.gen);
        this.say(`${a.name} and ${c.name} have a child, ${kid.name} (generation ${kid.gen}). Form B-1 has been filed.`, 'good');
        this.emit({ type: 'birth' });
      }
    }

    // ---------- the Grail tree ----------
    itemOf(b) { return b.def.makes; }

    required(item) {
      const key = GP.MAKER_OF[item];
      const parentKey = BUILDINGS[key].parent;
      if (!parentKey) return 1;
      const parentItem = BUILDINGS[parentKey].makes;
      const per = this.needsOf(parentKey)[item];
      return this.required(parentItem) * (per === 'u' ? CONFIG.unitsPerPart : per);
    }

    needsOf(key) {
      const n = Object.assign({}, BUILDINGS[key].needs || {});
      if (key === 'goldsmith' && this.extraNeeds.handles) n.handles = 'u';
      return n;
    }

    perUnit(v) { return v === 'u' ? CONFIG.unitsPerPart : v; }

    need(b) { return Math.max(0, this.required(b.def.makes) - (this.made[b.def.makes] || 0) - (b.reserved ? 1 : 0)); }

    inputsReady(b) {
      const d = b.def;
      if (d.inputs) for (const [r, n] of Object.entries(d.inputs)) if (this.res[r] < n) return false;
      for (const [item, v] of Object.entries(this.needsOf(b.key))) if ((b.buffer[item] || 0) < this.perUnit(v)) return false;
      return true;
    }

    consumeInputs(b) {
      const d = b.def;
      if (d.inputs) for (const [r, n] of Object.entries(d.inputs)) this.res[r] -= n;
      for (const [item, v] of Object.entries(this.needsOf(b.key))) b.buffer[item] -= this.perUnit(v);
    }

    completeUnit(b) {
      b.reserved = false; b.progress = 0;
      const workers = this.workersOf(b);
      const combos = this.activeCombos(b);
      let q = workers.length ? workers.reduce((a, p) => a + TYPES[p.type].quality, 0) / workers.length : 1;
      for (const cb of combos) q += cb.quality || 0;
      for (const p of b.processes) q += PROCESSES[p.key].quality || 0;
      const drunk = workers.find((p) => p.type === 'drunkard');
      if (drunk && this.rng() < 0.1) { q += 3; this.bark(drunk, GP.BARKS.masterpiece); }
      if (b.inputQ.length) q = (q + b.inputQ.reduce((a, c) => a + c, 0) / b.inputQ.length) / 2;
      b.inputQ = [];
      if (this.chartered) this.comboUnit(b, combos);
      for (const p of workers) p.xp += 1;

      const item = b.def.makes;
      if (b.rejecting) {
        this.stats.rejected++;
        this.say(`The King's Inspector rejects the ${ITEMS[item]}: no ${PROCESSES[b.rejecting].name}. Reinstate it at the ${b.def.name}.`, 'bad');
        if (workers[0]) this.bark(workers[0], GP.BARKS.rejected);
        this.emit({ type: 'reject', b: b.id });
        return;
      }
      this.made[item] = (this.made[item] || 0) + 1;
      this.stats.made++;
      b.qualities.push(q);
      const parentKey = b.def.parent;
      const parent = parentKey && this.byKey(parentKey);
      if (parent && parent.built) { parent.buffer[item] = (parent.buffer[item] || 0) + 1; parent.inputQ.push(q); this.emit({ type: 'made', b: b.id, to: parent.id }); }
      else if (parentKey) { b.stock[item] = (b.stock[item] || 0) + 1; this.emit({ type: 'made', b: b.id }); }
      else this.emit({ type: 'made', b: b.id });
      this.say(`${ITEMS[item]} completed at the ${b.def.name}.`, 'good');
      if (['bowl', 'stem', 'approval'].includes(item)) {
        const certified = combos.some((cb) => cb.certify) || b.processes.some((p) => p.key === 'notaryDesk');
        const bonus = certified ? 3 : 2;
        this.patience += bonus;
        this.say(`The King is pleased with the ${ITEMS[item]}${certified ? ' (CERTIFIED)' : ''}: +${bonus} years of Royal Patience.`, 'good');
      }
      if (item === 'grail') this.win(q);
    }

    // ---------- village-level ----------
    freeBeds() {
      let n = 0;
      for (const b of this.buildings) if (b.built && b.def.kind === 'house') n += b.def.beds - this.people.filter((p) => p.home === b.id).length;
      return n;
    }

    // Prefer a hut with a single grown-up (so couples form), then an empty one, then any free bed.
    findHome(p, exclude) {
      let best = null, bestS = -1;
      for (const b of this.buildings) {
        if (!b.built || b.def.kind !== 'house' || b.id === exclude) continue;
        const res = this.people.filter((q) => q.home === b.id);
        if (res.length >= b.def.beds) continue;
        const adults = res.filter((q) => !this.isChild(q) && q.type !== 'clerk').length;
        const s = p.type !== 'clerk' && adults === 1 ? 3 : res.length === 0 ? 2 : 1;
        if (s > bestS) { bestS = s; best = b; }
      }
      return best;
    }

    tickVillage(dt) {
      // House the homeless.
      for (const p of this.people) {
        if (p.home && this.building(p.home)) continue;
        p.home = null;
        const hut = this.findHome(p);
        if (hut) p.home = hut.id;
      }
      // Newcomers, drawn by spare food.
      this.immigrantT += dt;
      const pop = this.population();
      // Early on, wanderers arrive quickly. Later, the village mostly grows by having children.
      const early = pop < 4;
      const room = this.freeBeds() > 1 || pop < 3;
      if (this.immigrantT > (early ? 20 : 75) && room && this.res.food >= pop * 2 + 6 && pop < 40) {
        this.immigrantT = 0;
        const p = this.addPerson({ age: 1.6 + this.rng() * 1.5, gen: Math.max(1, this.generation() - 1), x: -10, y: 200 + this.rng() * 300 });
        p.state = 'idle';
        this.bark(p, this.pick(GP.BARKS.arrive));
        this.stats.arrived++;
        this.say(`${p.name} wanders in, drawn by the smell of spare food.`, 'good');
        this.emit({ type: 'arrive' });
      }
    }

    newYear(y) {
      this.year = y;
      this.say(`Year ${y} begins. The village is in generation ${this.generation()}.`);
      if (!this.chartered) return;
      this.audits = CONFIG.auditsPerYear;
      if (this.redTape() >= CONFIG.redTapeMax) {
        for (const r of RES) this.res[r] *= 0.8;
        this.say('Red Tape is at maximum. A fifth of every store was misfiled under "G" for "Gone".', 'bad');
      }
      const d = this.decreeDeck.shift();
      if (d) this.applyDecree(d);
    }

    applyDecree(d) {
      let title, text;
      if (d.kind === 'require') {
        const def = BUILDINGS[d.key];
        title = `Decree: Paperwork for the ${def.name}`;
        text = `By order of the King, every ${def.name} must now keep a ${PROCESSES[d.proc].name}. He read about it somewhere. Inspectors start today.`;
        this.activeRequirements.push({ key: d.key, proc: d.proc });
        for (const b of this.buildings) if (b.key === d.key) this.refreshRequirement(b);
        if (this.buildings.some((b) => b.key === d.key && b.rejecting)) text += ' You abolished it there. That building is blocked until you reinstate it.';
      } else {
        const def = DECREES[d.kind];
        title = def.title; text = def.text;
        if (d.kind === 'tithe') this.res.gold = Math.floor(this.res.gold * 0.75);
        if (d.kind === 'mead') this.knightAppetite = 2;
        if (d.kind === 'falcon') this.patience += 2;
        if (d.kind === 'census') { this.spawnClerk('The Royal Census begins.'); this.spawnClerk('The census needs a second counter to count the first.'); }
        if (d.kind === 'joust') for (const p of this.people) if (TYPES[p.type].faction === 'knights') { p.job = null; p.state = 'idle'; p.vice = Math.min(95, p.vice + 25); }
        if (d.kind === 'efficiency') {
          const opts = this.buildings.filter((b) => b.built && b.def.kind !== 'house' && !b.processes.some((p) => p.key === 'efficiencyBoard'));
          if (opts.length) { const b = this.pick(opts); this.addProcess(b, 'efficiencyBoard'); text += ` It sits at the ${b.def.name}.`; }
        }
        if (d.kind === 'handles') {
          this.extraNeeds.handles = true;
          if (this.has('goldsmith')) this.revealed.add('handlery');
          if (this.made.bowl) text += ' Luckily the Bowl is already finished. Handles will be "added in post".';
        }
      }
      const entry = { year: this.year, title, text };
      this.decreesSeen.push(entry);
      this.pendingDecree = entry;
      this.say(`${title}: ${text}`, 'decree');
      this.emit({ type: 'decree' });
    }

    // What should the player do next?
    goal() {
      const pop = this.population();
      const built = (k) => this.has(k);
      const placed = (k) => !!this.byKey(k);
      if (!placed('woodcutter')) return "Mad Wat is foraging alone. Drag a Woodcutter's Hut onto the meadow so he has wood to build with.";
      if (!placed('field')) return 'Drag a Field onto the meadow (5 wood). Spare food draws newcomers.';
      if (!placed('hut')) return 'Build a Hut (10 wood). People with a home settle, pair up and have children.';
      if (pop < 4) return `Grow the village to 4 people (now ${pop}). Keep food above what people eat; newcomers arrive when there is spare food and a free bed.`;
      if (!placed('quarry')) return 'Build a Quarry. Stone is needed for anything grander than a hut.';
      if (!placed('mine')) return 'Build a Gold Mine. A golden cup needs gold.';
      if (!placed('workshop')) return pop >= 5 ? 'Build a Workshop. It turns wood into gold and Peasants into Craftsmen.' : `Grow to 5 people to unlock the Workshop (now ${pop}). Build more Huts and Fields.`;
      if (!placed('yard')) return pop >= 6 ? 'Build a Training Yard. Peasants who train there become Squires, then Knights.' : `Grow to 6 people to unlock the Training Yard (now ${pop}).`;
      if (!placed('townhall')) return pop >= 8 ? 'Build the Town Hall. It makes the dream official, and brings the paperwork.' : `Grow to 8 people for the Town Hall (now ${pop}). The Grail still looks impossible. That is normal.`;
      if (!this.chartered) return 'The Town Hall is being built. Soon the King will hear of this.';
      const next = GP.BUILD_ORDER.find((k) => BUILDINGS[k].kind === 'grail' && this.revealed.has(k) && !placed(k));
      if (next) return `Build the ${BUILDINGS[next].name}. ${BUILDINGS[next].blurb}`;
      return 'Every workshop is built. Make sure the right people work at each one, and keep the paperwork in check.';
    }

    win(q) {
      this.state = 'won';
      const quality = Math.round(q * 10) / 10;
      this.result = { won: true, quality, years: this.year, generation: this.generation(), patience: Math.max(0, Math.round(this.patience * 10) / 10), redTape: this.redTape(),
        score: Math.round(quality * 100 + this.patience * 40 + this.generation() * 25 - this.redTape() * 3) };
      this.say('The Holy Grail is complete! The King holds it up to the light and asks if it comes in blue.', 'good');
      this.emit({ type: 'win' });
    }

    lose(why) {
      this.state = 'lost';
      this.result = { won: false, why, years: this.year, generation: this.generation(), parts: ['bowl', 'stem', 'approval'].filter((i) => this.made[i]).length };
      if (why === 'patience') this.say('Royal Patience has run out. The Office is closed and its staff sent to the dungeon, which has a waiting list.', 'bad');
      else this.say('The village is empty. The dream fades, unfiled.', 'bad');
      this.emit({ type: 'lose' });
    }
  }

  GP.Game = Game;
  GP.RES = RES;
})(typeof window !== 'undefined' ? window : globalThis);
