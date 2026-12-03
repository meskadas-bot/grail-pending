// Grail Pending v0.3: the saga rules. No DOM here, so it also runs in Node for balance tests.
(function (root) {
  const GP = (root.GP = root.GP || {});
  const C = () => GP.CONFIG;

  function makeRng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  // What the Grail has become, in words.
  GP.grailName = function (muts) {
    const has = (k) => muts.some((m) => m.key === k);
    if (has('horse')) return has('wood') ? 'a Wooden Horse (do not open)' : has('handle') ? 'a Horse with a Handle' : 'a Horse';
    let noun = 'Cup';
    if (has('bucket')) noun = has('spout') && has('handle') ? 'Watering Can' : has('lid') ? 'Butter Churn' : 'Bucket';
    else if (has('spout') && has('handle') && has('lid')) noun = 'Teapot';
    else if (has('handle')) noun = has('wood') ? 'Tankard' : 'Mug';
    else if (has('lid')) noun = 'Lidded Pot';
    else if (has('spout')) noun = 'Gravy Boat';
    let mat = has('wood') ? 'Wooden ' : has('nojewels') ? 'Plain ' : 'Golden ';
    if (noun === 'Tankard' || noun === 'Watering Can') mat = has('wood') ? 'Wooden ' : '';
    let s = 'a ' + mat + noun;
    if (has('legs')) s += ' on Legs';
    if (has('crest')) s += ', with the Royal Crest';
    return s;
  };

  class Saga {
    constructor(seed) {
      this.seed = seed == null ? Math.floor(Math.random() * 1e9) : seed;
      this.rng = makeRng(this.seed);
      this.nextId = 1;
      this.act = 1;
      this.turn = 0; // seasons played in total
      this.actTurn = 0;
      this.year = 1;
      this.founder = { name: 'Odo the Mad', age: 31 };
      this.heir = null;
      this.res = { grain: 4, timber: 0, coin: 0 };
      this.vision = 0;
      this.progress = 0;
      this.buildings = { hut: 1, field: 0, workshop: 0 };
      this.followers = [];
      this.credit = 100;
      this.favour = 0;
      this.patience = 0;
      this.clerks = 0;
      this.meeting = 0;
      this.agenda = [];
      this.deferred = [];
      this.refused = [];
      this.muts = [];
      this.seized = [];
      this.choice = null;
      this.zeal = false;
      this.state = 'playing';
      this.result = null;
      this.pending = null;
      this.log = [];
      this.fx = [];
      this.stats = { cardsPlayed: 0, accepted: 0, refused: 0, deferred: 0, silent: 0 };
      this.deck = []; // all owned cards
      this.drawPile = [];
      this.discard = [];
      this.hand = [];
      this.exhausted = [];
      for (const k of GP.STARTER.village) this.addCard(k, true);
      this.say(`${this.founder.name} dreamed of a cup made of light, told everyone, and was thrown out of the village. Twice.`, 'story');
      this.startTurn();
    }

    // ---------- helpers used by cards ----------
    say(text, cls) { this.log.push({ text, cls: cls || '', year: this.year }); }
    float(text, at, color) { this.fx.push({ type: 'float', text, at: at || 'center', color }); }
    gain(k, n, at) {
      this.res[k] = Math.max(0, this.res[k] + n);
      if (n > 0) this.float(`+${n} ${k}`, at || 'center', k === 'coin' ? '#f2c230' : k === 'grain' ? '#e8d27a' : '#c08a52');
    }
    capacity() { return 3 * this.buildings.hut; }
    addFollower(type, why) {
      if (this.followers.length >= this.capacity()) return false;
      const name = GP.NAMES[Math.floor(this.rng() * GP.NAMES.length)];
      const f = { id: this.nextId++, name, type, doing: 'arrives' };
      this.followers.push(f);
      this.say(`${name} the ${type} ${why || 'joined you.'}`);
      this.fx.push({ type: 'join', id: f.id });
      this.float('+1 follower', 'road', '#9be07a');
      return true;
    }
    addVision(n) {
      this.vision += n;
      this.float(`+${n} vision`, 'sky', '#bfe3ff');
      this.fx.push({ type: 'vision' });
    }
    addProgress(n) {
      const before = this.progress;
      this.progress = Math.min(C().progressNeeded, this.progress + n);
      if (this.progress > before) {
        this.float(`+${this.progress - before} Grail work`, this.act === 3 ? 'table' : 'workshop', '#f2c230');
        for (let i = before; i < this.progress; i++) if (i % 2 === 1) this.say(`The ${GP.PARTS[i]} is finished.`, 'good');
      }
    }
    build(k) {
      this.buildings[k]++;
      this.fx.push({ type: 'build', key: k });
      const say = { hut: 'A new hut goes up. It leans, but with confidence.', field: 'A field is ploughed. Mostly rocks, but some field.', workshop: 'The Grail Workshop is built. Smoke, sparks and a sign that says NO VISITORS.' };
      this.say(say[k], 'good');
    }
    addCard(key, silent) {
      const c = { id: this.nextId++, key };
      this.deck.push(c);
      this.discard.push(c);
      if (!silent) this.say(`New card: ${GP.CARDS[key].name}.`);
      return c;
    }
    drawCards(n) {
      for (let i = 0; i < n; i++) {
        if (!this.drawPile.length) {
          if (!this.discard.length) return;
          this.drawPile = this.shuffle(this.discard);
          this.discard = [];
        }
        this.hand.push(this.drawPile.pop());
      }
    }
    shuffle(a) {
      a = a.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    }
    pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; }

    // ---------- turn flow ----------
    maxEnergy() { if (this.act === 3) return C().hours; return C().energy + (this.act === 2 && this.followers.length >= 5 ? 1 : 0); }
    startTurn() {
      this.discard.push(...this.hand);
      this.hand = [];
      this.energy = this.maxEnergy();
      if (this.act === 3) this.openMeeting();
      this.drawCards(C().handSize);
    }

    canPlay(cardId, targetId) {
      if (this.state !== 'playing' || this.pending) return 'Not now.';
      const c = this.hand.find((x) => x.id === cardId);
      if (!c) return 'Not in hand.';
      const d = GP.CARDS[c.key];
      if (d.cost > this.energy) return this.act === 3 ? 'Not enough hours left in this meeting.' : 'Not enough energy this season.';
      const target = targetId != null ? this.agenda.find((x) => x.id === targetId) : null;
      if (d.req) return d.req(this, target);
      return null;
    }
    needsTarget(cardId) {
      const c = this.hand.find((x) => x.id === cardId);
      return !!(c && GP.CARDS[c.key].target);
    }
    play(cardId, targetId) {
      const why = this.canPlay(cardId, targetId);
      if (why) return why;
      const c = this.hand.find((x) => x.id === cardId);
      const d = GP.CARDS[c.key];
      this.energy -= d.cost;
      this.hand = this.hand.filter((x) => x !== c);
      if (d.exhaust) { this.exhausted.push(c); this.deck = this.deck.filter((x) => x !== c); } else this.discard.push(c);
      this.stats.cardsPlayed++;
      this.fx.push({ type: 'play', key: c.key });
      const target = targetId != null ? this.agenda.find((x) => x.id === targetId) : null;
      d.play(this, target);
      return null;
    }

    endTurn() {
      if (this.state !== 'playing' || this.pending) return;
      if (this.act === 3) return this.closeMeeting();
      this.upkeep();
      this.turn++;
      this.actTurn++;
      this.year = 1 + Math.floor(this.turn / 4) + (this.act >= 2 ? 10 : 0);
      if (this.act === 1 && this.followers.length >= C().act1.followers && this.vision >= C().act1.vision) {
        this.pending = { type: 'story', id: 'village', title: 'The Hut Becomes a Village',
          text: `Ten winters pass. ${this.founder.name}'s followers have children, the children have opinions, and somebody builds a fence. It is a village now, and villages need a Grail Workshop.\n\nNew cards: Build the Grail Workshop, Plough a Field.` };
        return;
      }
      if (this.act === 2 && (this.progress >= C().act2.progressForKing || this.actTurn >= C().act2.maxTurns)) {
        const why = this.progress >= C().act2.progressForKing ? 'Word of your marvellous half-a-cup has reached the Court.' : 'Rumours of a mad village building a holy cup have reached the Court.';
        this.pending = { type: 'story', id: 'herald', title: 'A Herald Arrives',
          text: `${why}\n\nA herald unrolls a very long scroll. "By order of His Majesty, the Grail is hereby a Royal Initiative. Your idea has been graciously Acquired. Thank you for your service."` };
        this.fx.push({ type: 'herald' });
        return;
      }
      if (this.actTurn % C().rewardEvery === 0) this.offerReward();
      this.startTurn();
    }

    upkeep() {
      const eaters = 1 + this.followers.length;
      this.res.grain -= eaters;
      if (this.buildings.field) { this.res.grain += 3 * this.buildings.field; this.float(`+${3 * this.buildings.field} grain`, 'field', '#e8d27a'); }
      // followers do their own thing
      for (const f of this.followers) {
        const r = this.zeal ? 0 : this.rng();
        if (r < 0.55) {
          if (f.type === 'craftsman' && this.buildings.workshop && this.rng() < 0.5) { f.doing = 'work on the Grail'; this.addProgress(1); }
          else if (f.type === 'craftsman') { f.doing = 'fix things'; this.res.coin += 1; }
          else if (this.rng() < 0.6) { f.doing = 'farm'; this.res.grain += 2; }
          else { f.doing = 'chop'; this.res.timber += 1; }
        } else if (r < 0.8) f.doing = 'nap';
        else {
          const odd = [
            ['gamble', () => { if (this.res.coin) { this.res.coin--; this.say(`${f.name} gambled away a coin.`, 'd'); } }],
            ['drink', () => { if (this.res.grain > 0) { this.res.grain--; this.say(`${f.name} turned a grain ration into a "drink".`, 'd'); } }],
            ['sing', () => this.say(`${f.name} composed a ballad about the cup. It rhymes "Grail" with "Grail".`, 'd')],
            ['goose', () => this.say(`${f.name} wrestled a goose. Nobody won.`, 'd')],
            ['stare', () => { if (this.rng() < 0.3) { this.vision++; this.say(`${f.name} stared at the sky and also saw the cup. +1 vision.`, 'good'); } }],
          ];
          const [k, fn] = this.pick(odd);
          f.doing = k;
          fn();
        }
      }
      this.zeal = false;
      if (this.res.grain < 0) {
        this.res.grain = 0;
        if (this.followers.length) {
          const f = this.followers.splice(Math.floor(this.rng() * this.followers.length), 1)[0];
          this.say(`Hunger. ${f.name} went home, muttering about cups.`, 'bad');
          this.fx.push({ type: 'leave', id: f.id });
        } else if (this.vision > 0) {
          this.vision--;
          this.say('Hunger. You ate one of your sketches. -1 vision.', 'bad');
        }
      }
      this.founder.age = 30 + this.year;
    }

    offerReward() {
      const pool = GP.REWARD_POOL[this.act].slice();
      const opts = [];
      while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
      this.pending = { type: 'reward', options: opts, title: this.act === 3 ? 'Career Development' : 'A New Idea', text: 'Add one card to your deck, or skip.' };
    }

    // Answer a pending prompt. i: option index (or -1 to skip a reward).
    choose(i) {
      const p = this.pending;
      if (!p) return;
      if (p.type === 'reward') {
        this.pending = null;
        if (i >= 0 && p.options[i]) this.addCard(p.options[i]);
        if (this.act === 3) this.startTurn();
        return;
      }
      if (p.type === 'seizure') {
        this.pending = null;
        this.choice = p.options[i];
        this.enterOffice();
        return;
      }
      if (p.type === 'story') {
        this.pending = null;
        if (p.id === 'village') return this.enterVillage();
        if (p.id === 'herald') return this.seize();
        if (p.id === 'office') return this.startTurn();
        if (p.id === 'unveil') return;
        this.startTurn();
      }
    }

    enterVillage() {
      this.act = 2;
      this.actTurn = 0;
      this.year += 10;
      this.founder.age = 30 + this.year;
      this.res.coin += 2;
      this.addCard('buildWorkshop');
      this.addCard('buildField');
      for (const f of this.followers) f.doing = 'settle';
      // the village grows a little on its own over ten years
      this.buildings.hut++;
      this.addFollower('peasant', 'was born in the village and has never known a sane leader.');
      this.say('The hut is now a village. Nobody remembers voting for this.', 'story');
      this.fx.push({ type: 'act', act: 2 });
      this.startTurn();
    }

    cardValue(c) {
      const d = GP.CARDS[c.key];
      return (d.valuable ? 3 : 0) + ({ rare: 2, common: 1, basic: 0, special: -5 }[d.tier] || 0) + (c.key === 'dream' ? 0.5 : 0) + this.rng() * 0.1;
    }
    seize() {
      const owned = this.deck.slice().sort((a, b) => this.cardValue(b) - this.cardValue(a));
      this.seized = owned.slice(0, 2).map((c) => c.key);
      const ids = new Set(owned.slice(0, 2).map((c) => c.id));
      this.deck = this.deck.filter((c) => !ids.has(c.id));
      this.credit = Math.min(45, 20 + 3 * this.vision);
      this.say(`The Crown seized ${this.seized.map((k) => GP.CARDS[k].name).join(' and ')}. Your credit for the Grail drops to ${this.credit}%.`, 'bad');
      this.fx.push({ type: 'seize' });
      this.pending = { type: 'seizure', options: ['sign', 'protest', 'hide'], seized: this.seized.slice(), title: 'The Acquisition',
        text: `His Majesty's men take the Workshop, the plans, and your two best cards. History will now credit you with ${this.credit}% of the idea, rounded down. How does ${this.founder.name} respond?` };
    }

    enterOffice() {
      const ch = this.choice;
      this.favour = 3;
      this.patience = C().patience;
      if (ch === 'sign') { this.favour += 3; this.patience += 2; }
      if (ch === 'protest') { this.credit = Math.min(100, this.credit + 15); this.favour -= 2; this.patience -= 2; }
      this.act = 3;
      this.actTurn = 0;
      this.year += 6;
      const heirName = this.pick(GP.NAMES.filter((n) => n !== 'Odo'));
      this.heir = { name: heirName, age: 19 };
      // the heir inherits the family deck, translated into office life
      const village = this.deck.slice();
      this.deck = []; this.drawPile = []; this.discard = []; this.hand = []; this.exhausted = [];
      const translated = [];
      for (const c of village) { const o = GP.CARDS[c.key].office; if (o) { this.addCard(o, true); translated.push(o); } }
      for (const k of GP.STARTER.office) this.addCard(k, true);
      if (ch === 'hide') this.addCard('original', true);
      this.say(`${this.founder.name} died at ${this.founder.age}, still drawing cups in the air. ${heirName}, aged 19, is hired as Junior Under-Clerk of the Royal Grail Initiative.`, 'story');
      this.fx.push({ type: 'act', act: 3 });
      const counts = {};
      for (const k of translated) counts[k] = (counts[k] || 0) + 1;
      const list = Object.entries(counts).map(([k, n]) => `${GP.CARDS[k].name}${n > 1 ? ' ×' + n : ''}`).join(', ');
      this.pending = { type: 'story', id: 'office', title: 'The Royal Grail Initiative',
        text: `Years pass. ${this.founder.name} dies, still drawing cups in the air.\n\n${heirName}, aged 19, joins the Royal Grail Initiative as Junior Under-Clerk. The King's experts will now help, at great length.\n\nEverything ${heirName} learned at home turns into office habits: ${list || 'nothing useful'}.\n\nEach meeting brings change requests. Answer them with cards, or they pass in silence. You have ${C().meetings} meetings before the Grand Unveiling.` };
    }

    // ---------- office ----------
    openMeeting() {
      this.meeting++;
      this.agenda = [];
      for (const d of this.deferred) {
        this.agenda.push({ id: this.nextId++, key: d.key, sev: d.sev + 1, by: GP.CHANGES[d.key].by, title: 'Working Group Report: ' + GP.CHANGES[d.key].title, back: true });
      }
      this.deferred = [];
      const n = GP.AGENDA_SIZE[this.meeting - 1] || 2;
      const taken = new Set([...this.muts.map((m) => m.key), ...this.refused, ...this.agenda.map((a) => a.key)]);
      let pool = Object.keys(GP.CHANGES).filter((k) => !taken.has(k) && GP.CHANGES[k].min <= this.meeting && (!GP.CHANGES[k].needs || this.muts.some((m) => m.key === GP.CHANGES[k].needs)));
      // the newest, boldest ideas get priority
      for (let i = 0; i < n && pool.length; i++) {
        const weights = pool.map((k) => 1 + GP.CHANGES[k].min);
        let r = this.rng() * weights.reduce((a, b) => a + b, 0), j = 0;
        while (r > weights[j]) r -= weights[j++];
        const k = pool.splice(j, 1)[0];
        this.agenda.push({ id: this.nextId++, key: k, sev: GP.CHANGES[k].sev, by: GP.CHANGES[k].by, title: GP.CHANGES[k].title });
      }
      this.say(`Meeting ${this.meeting} of ${C().meetings}. Agenda: ${this.agenda.map((a) => a.title).join('; ') || 'biscuits'}.`, 'story');
    }
    resolveCR(cr, how) {
      if (!cr) return;
      this.agenda = this.agenda.filter((a) => a !== cr);
      const who = GP.RIVALS[cr.by].name;
      if (how === 'accepted') this.applyMutation(cr);
      else if (how === 'refused') { this.refused.push(cr.key); this.stats.refused++; this.say(`Refused: ${cr.title}. ${who} writes your name in a small book.`); this.float('Refused', 'table', '#ff9b8a'); }
      else if (how === 'deferred') { this.deferred.push({ key: cr.key, sev: cr.sev }); this.stats.deferred++; this.say(`${cr.title} goes to a Working Group. It will be back, and bigger.`); this.float('Deferred', 'table', '#d0c0ff'); }
      this.fx.push({ type: 'cr', how, key: cr.key });
    }
    applyMutation(cr, silent) {
      const ch = GP.CHANGES[cr.key];
      this.muts.push({ key: cr.key, sev: cr.sev });
      if (ch.credit) this.credit = Math.max(0, this.credit + ch.credit);
      if (silent) this.stats.silent++; else this.stats.accepted++;
      this.say(`${silent ? 'Passed in silence' : 'Accepted'}: ${cr.title}. The Grail is now ${GP.grailName(this.muts)}.`, 'bad');
      this.float('The Grail changes...', 'vision', '#ffd27a');
      this.fx.push({ type: 'mutate', key: cr.key });
    }
    undoMutation() {
      const m = this.muts.pop();
      if (!m) return;
      this.refused.push(m.key);
      this.say(`The Original Sketch is unrolled. Everyone goes quiet. The ${m.key} change is reversed.`, 'good');
      this.fx.push({ type: 'mutate', key: m.key, undo: true });
      this.float('Restored!', 'vision', '#9be07a');
    }
    drift() { return this.muts.reduce((a, m) => a + m.sev, 0); }
    closeMeeting() {
      for (const cr of this.agenda.slice()) { this.agenda = this.agenda.filter((a) => a !== cr); this.applyMutation(cr, true); }
      const passive = 1 + this.clerks;
      this.addProgress(passive);
      this.patience -= 1;
      this.year += 2;
      if (this.heir) this.heir.age += 2;
      this.discard.push(...this.hand);
      this.hand = [];
      if (this.patience <= 0) return this.finish('shed');
      if (this.meeting >= C().meetings) return this.finish();
      this.offerReward();
    }

    finish(force) {
      let spare = 0;
      if (!force && this.progress < C().progressNeeded) {
        spare = Math.ceil((C().progressNeeded - this.progress) / 2);
        this.muts.push({ key: 'spare', sev: spare });
        this.say('The Grail is not finished, so the committee finishes it with whatever was in the cupboard.', 'bad');
      }
      const drift = this.drift();
      let kind = force || (drift <= C().driftForgiven ? (this.credit >= C().stolenBelow ? 'true' : 'stolen') : 'committee');
      const name = force === 'shed' ? 'a small, wonky, honest Grail' : drift <= C().driftForgiven ? 'the Holy Grail' + (this.muts.length ? ' (with a few committee touches)' : '') : GP.grailName(this.muts);
      let text = GP.ENDINGS[kind].text;
      if (kind === 'committee') {
        text = `After ${this.meeting} meetings, ${this.stats.accepted + this.stats.silent} accepted changes and one Grand Unveiling, the cloth is pulled away to reveal ${GP.grailName(this.muts)}.` +
          (this.muts.some((m) => m.key === 'spare') ? ' Parts of it are clearly a cupboard.' : '') +
          (this.credit >= C().stolenBelow ? ` And history gives you the credit. All of it. Your family name is now a word that means "${GP.grailName(this.muts).replace(/^an? /, '').toLowerCase()}".` : ' Mercifully, the King takes the credit.');
      }
      this.state = 'ended';
      this.result = { kind, title: GP.ENDINGS[kind].title, name, text, drift, credit: this.credit, year: this.year };
      this.say(`${GP.ENDINGS[kind].title}: ${name}.`, 'story');
      this.fx.push({ type: 'end', kind });
    }

    // Short "what now" line for the HUD.
    goal() {
      if (this.state === 'ended') return 'The saga is over. Start a new one?';
      const c = C();
      if (this.act === 1) return `Exile. Gather ${c.act1.followers} followers (${this.followers.length}/${c.act1.followers}) and ${c.act1.vision} Vision (${Math.min(this.vision, c.act1.vision)}/${c.act1.vision}). Everyone eats 1 grain a season.`;
      if (this.act === 2) {
        if (!this.buildings.workshop) return 'Village. Build the Grail Workshop (4 timber, 2 coin), then Hammer at It.';
        return `Village. Grail work ${this.progress}/${c.progressNeeded}. At ${c.act2.progressForKing}, the King will notice. (He notices after ${c.act2.maxTurns} seasons anyway.)`;
      }
      return `Office, meeting ${this.meeting}/${c.meetings}. Answer the agenda with cards. Anything left unanswered passes in silence.`;
    }
  }

  GP.Saga = Saga;
})(typeof window !== 'undefined' ? window : globalThis);
