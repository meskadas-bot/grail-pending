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
      this.res = { grain: 4 };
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
      this.resolve = C().resolve;
      this.guard = 0;
      this.fight = null;
      this.trouble = null;
      this.scheme = 0;
      this.bonusHours = 0;
      this.queue = [];
      this.committees = [];
      this.tf = {};
      this.next = null;
      this.stats = { cardsPlayed: 0, accepted: 0, refused: 0, deferred: 0, silent: 0 };
      this.deck = []; // all owned cards
      this.drawPile = [];
      this.discard = [];
      this.hand = [];
      this.exhausted = [];
      for (const k of GP.STARTER.village) this.addCard(k, true);
      this.pastDecks = {};
      this.energy = this.maxEnergy();
      this.openPack(3);
      this.meetRival();
      this.next = 'turn';
      this.say(`${this.founder.name} dreamed of a cup made of light, told everyone, and was thrown out of the village. Twice.`, 'story');
      this.advance();
    }

    // ---------- helpers used by cards ----------
    say(text, cls) { this.log.push({ text, cls: cls || '', year: this.year }); }
    float(text, at, color) { this.fx.push({ type: 'float', text, at: at || 'center', color }); }
    gain(k, n, at) {
      this.res[k] = Math.max(0, this.res[k] + n);
      if (n > 0) this.float(`+${n} ${k}`, at || 'center', '#e8d27a');
    }
    capacity() { return 8; }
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
    addCurse(key, why) {
      this.addCard(key, true);
      this.say(`${why ? why + ' ' : ''}Added to your deck: ${GP.CARDS[key].name}.`, 'bad');
      this.float('+' + GP.CARDS[key].name, 'center', '#c58cff');
      this.fx.push({ type: 'curse', key });
    }
    removeCard(id) {
      const c = this.deck.find((x) => x.id === id);
      if (!c) return;
      for (const k of ['deck', 'drawPile', 'discard', 'hand']) this[k] = this[k].filter((x) => x.id !== id);
      this.say(`Removed from your deck: ${GP.CARDS[c.key].name}.`, 'good');
    }
    removeCurse() {
      const c = this.deck.find((x) => GP.CARDS[x.key].kind === 'curse');
      if (c) this.removeCard(c.id);
    }
    askRemove(text) {
      this.queue.unshift({ type: 'remove', title: 'Remove a Card', text, options: this.deck.map((c) => c.id) });
      this.advance();
    }
    hurt(n, why) {
      if (n <= 0) return;
      this.resolve -= n;
      this.float(`-${n} resolve`, this.fight ? 'boss' : 'center', '#ff7a6a');
      if (why) this.say(`${why}: -${n} resolve.`, 'd');
      this.fx.push({ type: 'hurt' });
    }
    heal(n) {
      this.resolve = Math.min(C().resolve, this.resolve + n);
      this.float(`+${n} resolve`, 'center', '#9be07a');
    }
    // curses still in hand at the end of a turn
    curseTick() {
      for (const c of this.hand.slice()) { const d = GP.CARDS[c.key]; if (d.endInHand) d.endInHand(this); }
    }
    // pending prompts are queued; when the queue empties, `next` says what happens
    push(p) { this.queue.push(p); }
    advance() {
      if (this.pending || this.state !== 'playing') return;
      if (this.resolve <= 0) return this.breakdown();
      if (this.queue.length) { this.pending = this.queue.shift(); return; }
      const n = this.next;
      this.next = null;
      if (n === 'turn') this.startTurn();
      else if (n) this[n]();
    }
    breakdown() {
      if (this.act === 3) {
        // the heir cracks at the unveiling: the Chancellor takes the credit
        this.credit = 0;
        this.say('You crack. Lord Betko unveils the Grail himself and thanks his own vision.', 'bad');
        this.fight = null;
        return this.finish();
      }
      this.finish('broken');
    }
    // ---------- committees ----------
    yours() { return this.committees.filter((c) => c.side === 'you'); }
    rivals() { return this.committees.filter((c) => c.side === 'rival'); }
    has(key) { return this.committees.some((c) => c.side === 'you' && c.key === key); }
    freeNo() { return this.act === 3 && this.has('sayno') && !this.tf.sayno; }
    addCommittee(key) {
      const d = GP.COMMITTEES[key];
      if (d.side === 'you' && this.yours().length >= GP.SEATS) return null;
      const c = { id: this.nextId++, key, side: d.side, hp: d.hp || 0, maxHp: d.hp || 0, t: 0 };
      this.committees.push(c);
      this.say(d.side === 'you' ? `You charter the ${d.name}. ${d.text}` : `A rival committee forms: the ${d.name}. ${d.text}`, d.side === 'you' ? 'good' : 'bad');
      this.fx.push({ type: 'committee', key, side: d.side });
      return c;
    }
    dissolve(c, how) {
      this.committees = this.committees.filter((x) => x !== c);
      this.stats.dissolved = (this.stats.dissolved || 0) + 1;
      this.say(`The ${GP.COMMITTEES[c.key].name} is ${how || 'dissolved'}.`, 'good');
      this.fx.push({ type: 'dissolve', key: c.key });
      this.float('Dissolved!', 'table', '#9be07a');
    }
    hitCommittee(c, n) {
      if (!c || n <= 0) return;
      c.hp -= n;
      this.float(`-${n} quorum`, 'table', '#ffd27a');
      this.fx.push({ type: 'hit' });
      if (c.hp <= 0) this.dissolve(c, 'lost its quorum and');
    }
    takeOver(c) {
      const to = GP.COMMITTEES[c.key].takeover;
      this.committees = this.committees.filter((x) => x !== c);
      this.say(`You take over the ${GP.COMMITTEES[c.key].name}. New letterhead: the ${GP.COMMITTEES[to].name}.`, 'good');
      this.addCommittee(to);
    }
    weakestRival() { return this.rivals().sort((a, b) => a.hp - b.hp)[0]; }
    bossHit(n) {
      if (!this.fight || n <= 0) return;
      const shield = this.rivals().find((c) => GP.COMMITTEES[c.key].shield);
      if (shield) { this.float('Shielded by a subcommittee!', 'boss', '#d0c0ff'); return this.hitCommittee(shield, n); }
      this.fight.hp -= n;
      this.float(`-${n} ${this.fight.key === 'elder' ? 'doubt' : 'resolve'}`, 'boss', '#ffd27a');
      this.fx.push({ type: 'hit' });
    }
    hitTarget(n, t) {
      if (t && t.side === 'rival') this.hitCommittee(t, n);
      else if (this.fight) this.bossHit(n);
      else if (this.trouble && this.trouble.hp > 0) this.troubleHit(n);
      else this.hitCommittee(this.weakestRival(), n);
      if (this.fight && this.fight.hp <= 0) this.winFight();
    }
    autoHit(n, src) { if (this.fight || (this.trouble && this.trouble.hp > 0) || this.rivals().length) { this.say(`${src}: ${n} ⚔.`, 'd'); this.hitTarget(n); } }
    burn(card) {
      this.hand = this.hand.filter((x) => x !== card);
      this.deck = this.deck.filter((x) => x !== card);
      this.exhausted.push(card);
      this.say(`The Ethics Board burns ${GP.CARDS[card.key].name}.`, 'good');
      this.float('Burned: ' + GP.CARDS[card.key].name, 'center', '#9be07a');
    }
    committeeTick(which) {
      for (const c of this.committees.slice()) { const d = GP.COMMITTEES[c.key]; if (d[which] && this.committees.includes(c)) d[which](this, c); }
    }
    convene() { this.say('You convene all your committees.', 'story'); for (const c of this.yours()) { const d = GP.COMMITTEES[c.key]; if (d.end) d.end(this, c); } }
    extraCR(src) { const k = this.pickChange(); if (k) { this.agenda.push(this.makeCR(k)); this.say(`${src} adds to the agenda: ${GP.CHANGES[k].title}.`, 'bad'); } }
    spawnScheduled(t) { const k = (GP.RIVAL_SCHEDULE[this.act] || {})[t]; if (k && !this.committees.some((c) => c.key === k)) this.addCommittee(k); }
    season() { return GP.SEASONS[this.turn % 4]; }
    room() { return (this.act === 3 && GP.ROOMS[this.meeting]) || GP.ROOMS[1]; }
    costOf(c) { const d = GP.CARDS[c.key]; if (d.cost == null) return null; return this.has('steering') && !this.tf.played ? 0 : Math.max(0, d.cost - (c.up ? 1 : 0)); }
    // cards that can be sharpened (cost 1 less): playable, cost 1+, not already sharp
    sharpenable() { return this.deck.filter((c) => { const d = GP.CARDS[c.key]; return !c.up && d.cost >= 1 && d.kind !== 'curse' && d.kind !== 'choice'; }); }
    askSharpen(text) {
      const opts = this.sharpenable().map((c) => c.id);
      if (!opts.length) return;
      this.queue.unshift({ type: 'sharpen', title: 'Sharpen a Card', text, options: opts });
      this.advance();
    }
    sharpen(id) {
      const c = this.deck.find((x) => x.id === id);
      if (!c) return;
      c.up = true;
      this.say(`Sharpened: ${GP.CARDS[c.key].name}+ now costs 1 less.`, 'good');
    }
    targetById(id) { if (id == null) return null; return this.agenda.find((x) => x.id === id) || this.committees.find((x) => x.id === id) || null; }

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
    maxEnergy() { if (this.act === 3) return C().hours + this.bonusHours; return C().energy + (this.act === 2 && this.followers.length >= 5 ? 1 : 0) + (this.fed || 0); }
    // Grain in store powers you: every 3 grain is half an energy a season, so 3 grain = +1 energy every other season, 6 = every season.
    // The grain is not spent; it just has to be there when the season starts (after everyone has eaten).
    grainHalves() { return this.act === 3 ? 0 : Math.floor(Math.max(0, this.res.grain) / 3); }
    feedEnergy() {
      if (this.act === 3) { this.fed = 0; this.halfFed = 0; return; }
      const half = (this.halfFed || 0) + this.grainHalves();
      this.fed = Math.min(C().fedMax, Math.floor(half / 2));
      this.halfFed = Math.min(1, half - this.fed * 2);
    }
    // what next season's grain bonus will be if grain stays at n
    fedPreview(n) { const half = (this.halfFed || 0) + (this.act === 3 ? 0 : Math.floor(Math.max(0, n) / 3)); return Math.min(C().fedMax, Math.floor(half / 2)); }
    startTurn() {
      this.discard.push(...this.hand);
      this.hand = [];
      this.feedEnergy();
      if (this.fed) this.float(`+${this.fed} energy from grain`, 'village', '#e8d27a');
      this.energy = this.maxEnergy();
      this.guard = 0;
      this.tf = {};
      if (this.act === 3 && !this.fight) this.openMeeting();
      else if (!this.fight) this.spawnTrouble();
      this.drawCards(C().handSize);
      this.committeeTick('start');
    }

    canPlay(cardId, targetId) {
      if (this.state !== 'playing' || this.pending) return 'Not now.';
      const c = this.hand.find((x) => x.id === cardId);
      if (!c) return 'Not in hand.';
      const d = GP.CARDS[c.key];
      if (d.cost == null) return 'This card cannot be played. It just sits there.';
      if (this.costOf(c) > this.energy) return this.act === 3 ? 'Not enough hours left in this meeting.' : 'Not enough energy this season.';
      const target = this.targetById(targetId);
      if (target && target.side && !d.target && !d.rival && !d.hit) return 'That card does nothing to a committee.';
      if (target && target.side === 'you') return 'That is your own committee.';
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
      this.energy -= this.costOf(c);
      this.tf.played = true;
      this.tf.count = (this.tf.count || 0) + 1;
      this.hand = this.hand.filter((x) => x !== c);
      if (d.exhaust) { this.exhausted.push(c); this.deck = this.deck.filter((x) => x !== c); } else this.discard.push(c);
      this.stats.cardsPlayed++;
      this.fx.push({ type: 'play', key: c.key });
      const target = this.targetById(targetId);
      d.play(this, target);
      if (this.fight && this.fight.hp <= 0) this.winFight();
      return null;
    }

    // ---------- fighting: drag a card onto the Trouble, the boss or a rival committee ----------
    // The card is spent for its ⚔ (hits) and 🛡 (blocks harm this turn) instead of its normal effect.
    foe() { return this.fight ? 'boss' : this.trouble ? 'trouble' : null; }
    canFight(cardId, targetId) {
      if (this.state !== 'playing' || this.pending) return 'Not now.';
      const c = this.hand.find((x) => x.id === cardId);
      if (!c) return 'Not in hand.';
      const d = GP.CARDS[c.key];
      if (d.cost == null) return 'This card cannot be played. It just sits there.';
      if (!d.hit && !d.guard) return 'This card is no use in a fight.';
      if (this.costOf(c) > this.energy) return this.act === 3 ? 'Not enough hours left in this meeting.' : 'Not enough energy this season.';
      if (targetId === 'rival') return this.fight ? 'Fight the boss directly.' : d.hit ? null : 'Only ⚔ undoes his scheming.';
      const t = this.targetById(targetId);
      if (t && t.side === 'rival') return d.hit ? null : 'This card has no ⚔ to hit a committee with.';
      if (t) return 'You cannot fight that.';
      if (!this.foe()) return 'Nothing to fight right now.';
      return null;
    }
    fightWith(cardId, targetId) {
      const why = this.canFight(cardId, targetId);
      if (why) return why;
      const c = this.hand.find((x) => x.id === cardId);
      const d = GP.CARDS[c.key];
      this.energy -= this.costOf(c);
      this.tf.played = true;
      this.tf.count = (this.tf.count || 0) + 1;
      this.tf.fought = (this.tf.fought || 0) + 1;
      this.hand = this.hand.filter((x) => x !== c);
      if (d.exhaust) { this.exhausted.push(c); this.deck = this.deck.filter((x) => x !== c); } else this.discard.push(c);
      this.stats.cardsPlayed++;
      this.stats.fought = (this.stats.fought || 0) + 1;
      this.fx.push({ type: 'play', key: c.key, fight: true });
      if (targetId === 'rival') { const n = Math.min(this.scheme, d.hit); this.scheme -= n; this.float(n ? `-${n} scheming` : 'Nothing to undo yet', 'throne', '#ffd27a'); this.fx.push({ type: 'hit' }); return null; }
      const t = this.targetById(targetId);
      if (t && t.side === 'rival') { this.hitCommittee(t, d.hit); return null; }
      if (d.guard) { this.guard += d.guard; this.float(`+${d.guard} 🛡`, 'center', '#9fd0ff'); }
      if (d.hit) { if (this.fight) this.bossHit(d.hit); else this.troubleHit(d.hit); }
      if (this.fight && this.fight.hp <= 0) this.winFight();
      return null;
    }

    // ---------- the act's rival: schemes every turn, then is the boss ----------
    rival() { return GP.BOSSES[{ 1: 'elder', 2: 'collector', 3: 'chancellor' }[this.act]]; }
    meetRival() { const b = this.rival(); this.rivalNews = ''; this.push({ type: 'story', id: 'rival', title: b.name, text: b.meet, sprite: b.sprite }); }
    rivalSchemes(n) {
      if (this.fight || this.state !== 'playing') return;
      const b = this.rival();
      this.scheme += n;
      const joke = b.jokes[(this.rivalJoke = (this.rivalJoke || 0) + 1) % b.jokes.length];
      this.rivalNews = /^[A-Z]/.test(joke) ? joke : `${b.short} ${joke}`;
      this.say(`${this.rivalNews} (+${n} scheming)`, 'bad');
      this.float(`+${n} scheming`, 'throne', '#d0a0ff');
    }

    // ---------- Trouble: one per season (acts 1-2) or per meeting (act 3) ----------
    spawnTrouble() {
      const room = this.act === 3 ? this.room().key : null, season = this.season();
      let pool = Object.keys(GP.TROUBLES).filter((k) => { const t = GP.TROUBLES[k]; return t.acts.includes(this.act) && (!t.rooms || t.rooms.includes(room)) && (!t.season || t.season === season) && k !== this.lastTrouble; });
      if (this.act === 1 && this.turn === 0) pool = ['goat'];
      if (!pool.length) { this.trouble = null; return; }
      const key = this.pick(pool), t = GP.TROUBLES[key];
      // it gets worse the longer you dawdle
      const s = this.act === 3 ? Math.floor((this.meeting - 1) / 2) : Math.floor(this.actTurn / 3);
      const hp = t.hp ? t.hp + s : 0;
      this.trouble = { key, hp, maxHp: hp, dmg: t.dmg ? t.dmg + s : 0 };
      this.lastTrouble = key;
      this.fx.push({ type: 'trouble', key });
    }
    troubleHit(n) {
      const t = this.trouble;
      if (!t || n <= 0) return;
      if (!t.hp) { this.float('It cannot be fought off. Block it.', 'boss', '#d0c0ff'); return; }
      t.hp -= n;
      this.float(`-${n}`, 'boss', '#ffd27a');
      this.fx.push({ type: 'hit' });
      if (t.hp <= 0) {
        const d = GP.TROUBLES[t.key];
        this.trouble = null;
        this.stats.drivenOff = (this.stats.drivenOff || 0) + 1;
        this.say(`Driven off: ${d.name}.${d.winText ? ' ' + d.winText + '.' : ''}`, 'good');
        this.float('Driven off!', 'boss', '#9be07a');
        this.fx.push({ type: 'drivenoff', key: t.key });
        d.win(this);
      }
    }
    // end of season: whatever is still here strikes
    troubleStrike() {
      const t = this.trouble;
      if (!t) return;
      const d = GP.TROUBLES[t.key];
      this.trouble = null;
      const dmg = Math.max(0, t.dmg - this.guard);
      if (t.dmg && dmg < t.dmg) this.float(`blocked ${t.dmg - dmg}`, 'center', '#9fd0ff');
      this.hurt(dmg, d.name);
      if (dmg > 0 || !t.dmg) { d.fail(this); this.say(`${d.name}: ${d.failText}.`, 'bad'); }
      this.stats.struck = (this.stats.struck || 0) + 1;
    }

    // ---------- bosses ----------
    intent() { if (!this.fight) return null; const b = GP.BOSSES[this.fight.key]; return b.intents[this.fight.i % b.intents.length]; }
    bossIntro(key) {
      const b = GP.BOSSES[key];
      this.push({ type: 'story', id: 'boss:' + key, title: `${b.name}, ${b.sub}`, text: b.intro + '\n\nYou can see what they will do next turn. Cards hit with ⚔ and block with 🛡.' });
      this.fx.push({ type: 'boss', key });
    }
    startFight(key) {
      const b = GP.BOSSES[key];
      // the rival has been scheming all act: every point you let slide is extra strength now
      const hp = b.hp + this.scheme;
      this.fight = { key, hp, maxHp: hp, i: 0 };
      if (this.scheme) this.say(`${b.short} brings ${this.scheme} points of scheming to the fight.`, 'bad');
      this.scheme = 0;
      this.say(`${b.name} arrives, ${b.sub}`, 'story');
      if (this.act === 3) { this.agenda = []; }
      // turning up unprepared makes the Elder bolder
      if (key === 'elder') { const miss = Math.max(0, C().act1.followers - this.followers.length); if (miss) { this.fight.hp += 3 * miss; this.fight.maxHp = this.fight.hp; this.say('You are not ready, and even Dunstan can tell.', 'bad'); } }
      if (key === 'chancellor') { this.addCommittee('lastminute'); this.addCommittee('forms'); }
      this.next = 'turn';
    }
    winFight() {
      const key = this.fight.key;
      this.fight = null;
      this.committees = this.committees.filter((c) => !GP.COMMITTEES[c.key].shield);
      this.guard = 0;
      this.discard.push(...this.hand);
      this.hand = [];
      this.stats.bosses = (this.stats.bosses || 0) + 1;
      this.say(`You beat ${GP.BOSSES[key].name}.`, 'good');
      if (key !== 'chancellor' && this.sharpenable().length) this.push({ type: 'sharpen', title: 'Victory Sharpens the Mind', text: 'Pick a card. It costs 1 less from now on.', options: this.sharpenable().map((c) => c.id) });
      this.fx.push({ type: 'bosswin', key });
      if (key === 'elder') {
        this.heal(12);
        this.push({ type: 'story', id: 'village', title: 'The Hut Becomes a Village',
          text: `Dunstan wanders off, arguing with a hedge. Two of his own villagers stay behind to listen to you instead.\n\nTen winters pass. ${this.founder.name}'s followers have children, the children have opinions, and somebody builds a fence. It is a village now, and villages need a Grail Workshop.\n\nNew cards: Build the Grail Workshop, Plough a Field.` });
      } else if (key === 'collector') {
        this.heal(12);
        const why = this.progress >= C().act2.progressForKing ? 'The Reeve of Sinisterby slinks home, but the racket has reached the Court: two villages, one cup, and yours is half built.' : 'The Reeve of Sinisterby slinks home, but the racket has reached the Court: two villages fighting over a holy cup.';
        this.push({ type: 'story', id: 'herald', title: 'A Herald Arrives',
          text: `${why}\n\nA herald unrolls a very long scroll. "By order of His Majesty, the Grail is hereby a Royal Initiative. Your idea has been graciously Acquired. Thank you for your service."` });
        this.fx.push({ type: 'herald' });
      } else {
        for (const cr of this.agenda.slice()) { this.agenda = this.agenda.filter((a) => a !== cr); this.applyMutation(cr, true); }
        this.next = 'finish';
      }
      this.advance();
    }
    fightEndTurn() {
      const b = GP.BOSSES[this.fight.key];
      let it = this.intent();
      if (this.fight.key === 'chancellor') {
        if (it.type === 'cr' && !this.committees.some((c) => c.key === 'lastminute')) it = { type: 'attack', n: 5, text: 'Sulks, loudly' };
        if (it.type === 'curse' && !this.committees.some((c) => c.key === 'forms')) it = { type: 'attack', n: 5, text: 'Waves an empty form' };
      }
      // agenda items the Chancellor raised last turn pass in silence now
      if (this.act === 3) for (const cr of this.agenda.slice()) { this.agenda = this.agenda.filter((a) => a !== cr); this.applyMutation(cr, true); }
      if (it.type === 'attack') { const dmg = Math.max(0, it.n - this.guard); this.hurt(dmg, `${b.name}: ${it.text}`); if (dmg < it.n) this.float(`blocked ${it.n - dmg}`, 'center', '#9fd0ff'); }
      else if (it.type === 'curse') for (let i = 0; i < it.n; i++) this.addCurse(it.key, i ? '' : `${b.name}: ${it.text}.`);
      else if (it.type === 'drain') { const lost = Math.min(this.res[it.res], it.n); this.res[it.res] -= lost; this.say(`${b.name}: ${it.text} (-${lost} ${it.res}).`, 'bad'); this.float(`-${lost} ${it.res}`, 'boss', '#ff9b8a'); }
      else if (it.type === 'cr') { const k = this.pickChange(); if (k) { this.agenda.push(this.makeCR(k)); this.say(`${b.name}: ${it.text}: ${GP.CHANGES[k].title}. Answer it next turn or it passes.`, 'bad'); } }
      this.fight.i++;
      this.fx.push({ type: 'intent' });
    }

    endTurn() {
      if (this.state !== 'playing' || this.pending) return;
      this.curseTick();
      this.committeeTick('end');
      this.troubleStrike();
      if (this.act === 3) {
        if (this.fight) { this.fightEndTurn(); this.discard.push(...this.hand); this.hand = []; this.next = 'turn'; return this.advance(); }
        return this.closeMeeting();
      }
      this.upkeep();
      if (this.fight) this.fightEndTurn();
      this.turn++;
      this.actTurn++;
      this.year = 1 + Math.floor(this.turn / 4) + (this.act >= 2 ? 10 : 0);
      this.next = 'turn';
      if (this.fight) return this.advance();
      this.spawnScheduled(this.actTurn);
      this.rivalSchemes(this.act);
      if (this.act === 1 && (this.followers.length >= C().act1.followers || this.actTurn >= C().act1.maxTurns)) {
        this.bossIntro('elder');
        return this.advance();
      }
      if (this.act === 2 && (this.progress >= C().act2.progressForKing || this.actTurn >= C().act2.maxTurns)) {
        this.bossIntro('collector');
        return this.advance();
      }
      if (this.rng() < C().eventChance) this.offerEvent();
      if (this.actTurn % C().rewardEvery === 0) this.offerReward();
      this.advance();
    }

    offerEvent() {
      const pool = GP.EVENTS.filter((e) => e.acts.includes(this.act) && !(this.seenEvents || []).includes(e.key));
      if (!pool.length) return;
      const e = this.pick(pool);
      (this.seenEvents = this.seenEvents || []).push(e.key);
      this.push({ type: 'event', key: e.key, title: e.title, text: e.text, options: e.options.map((o, i) => i) });
    }
    eventBlocked(key, i) { const o = GP.EVENTS.find((e) => e.key === key).options[i]; return o.req ? o.req(this) : null; }

    upkeep() {
      const eaters = 1 + this.followers.length;
      this.res.grain -= eaters;
      if (this.buildings.field) { this.res.grain += 3 * this.buildings.field; this.float(`+${3 * this.buildings.field} grain`, 'field', '#e8d27a'); }
      // followers do their own thing
      for (const f of this.followers) {
        const r = this.zeal ? 0 : this.rng();
        if (r < 0.55) {
          if (f.type === 'craftsman' && this.buildings.workshop && this.rng() < 0.5) { f.doing = 'work on the Grail'; this.addProgress(1); }
          else if (f.type === 'craftsman') { f.doing = 'fix things'; this.res.grain += 1; }
          else if (this.rng() < 0.6) { f.doing = 'farm'; this.res.grain += 2; }
          else { f.doing = 'chop'; }
        } else if (r < 0.8) f.doing = 'nap';
        else {
          const odd = [
            ['gamble', () => { if (this.res.grain) { this.res.grain--; this.say(`${f.name} gambled away a turnip.`, 'd'); } }],
            ['drink', () => { if (this.res.grain > 0) { this.res.grain--; this.say(`${f.name} turned a grain ration into a "drink".`, 'd'); } }],
            ['sing', () => this.say(`${f.name} composed a ballad about the cup. It rhymes "Grail" with "Grail".`, 'd')],
            ['goose', () => this.say(`${f.name} wrestled a goose. Nobody won.`, 'd')],
            ['stare', () => this.say(`${f.name} stared at the sky and also saw the cup.`, 'd')],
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
          this.hurt(2, 'Losing a follower');
        } else {
          this.hurt(3, 'Hunger');
        }
      }
      // the granary only holds so much; hoarding past it just feeds the rats
      if (this.res.grain > C().granary) {
        const rot = this.res.grain - C().granary; this.res.grain = C().granary;
        this.say(`The granary holds ${C().granary}. ${rot} grain rotted.`, 'd');
        this.float(`${rot} grain rotted`, 'village', '#c9b07a');
      }
      this.founder.age = 30 + this.year;
    }

    // A pack of face-down cards opened at the start of each act. Rarity is rolled per card.
    openPack(n) {
      const pool = [...new Set(GP.REWARD_POOL[this.act])].filter((k) => GP.CARDS[k].tier !== 'special');
      const rares = pool.filter((k) => GP.CARDS[k].tier === 'rare'), rest = pool.filter((k) => GP.CARDS[k].tier !== 'rare');
      const take = (arr) => arr.splice(Math.floor(this.rng() * arr.length), 1)[0];
      const opts = [];
      for (let i = 0; i < n; i++) {
        const k = (this.rng() < (i === n - 1 ? 0.55 : 0.2) && rares.length) || !rest.length ? take(rares) : take(rest);
        if (k) opts.push(k);
      }
      const names = { 1: 'A Pilgrim\'s Bundle', 2: 'A Village Pack', 3: 'A Royal Starter Kit' };
      this.push({ type: 'pack', options: opts, title: names[this.act], text: 'New act, new deck. Open the cards, then keep the ones you want.' });
    }
    // the last act: carry one habit from each earlier deck (as its office version)
    offerCarry(n, of) {
      const seen = new Set(), opts = [];
      // up to three from each old deck, best first
      for (const act of [1, 2]) {
        const keys = (this.pastDecks[act] || []).slice().sort((a, b) => ({ rare: 0, common: 1 }[GP.CARDS[a].tier] ?? 2) - ({ rare: 0, common: 1 }[GP.CARDS[b].tier] ?? 2));
        let n = 0;
        for (const k of keys) {
          const o = GP.CARDS[k].office;
          if (n >= 3 || !o || !GP.CARDS[o] || seen.has(o)) continue;
          seen.add(o); n++;
          opts.push({ key: o, from: k, act });
        }
      }
      if (!opts.length) return;
      this.push({ type: 'carry', options: opts.map((o) => o.key), from: opts.map((o) => o.from), acts: opts.map((o) => o.act), title: `Bring a Habit to the Office (${n} of ${of})`, text: 'Pick a card from your old decks. It turns into its office version.' });
    }

    offerReward() {
      const pool = [...new Set(GP.REWARD_POOL[this.act])];
      const rares = pool.filter((k) => GP.CARDS[k].tier === 'rare'), rest = pool.filter((k) => GP.CARDS[k].tier !== 'rare');
      const take = (arr) => arr.splice(Math.floor(this.rng() * arr.length), 1)[0];
      const opts = [];
      if (rares.length && this.rng() < 0.65) opts.push(take(rares));
      while (opts.length < 3 && rest.length) opts.push(take(rest));
      while (opts.length < 3 && rares.length) opts.push(take(rares));
      this.push({ type: 'reward', options: opts, title: this.act === 3 ? 'Career Development' : 'A New Idea', text: 'Add one card to your deck, or skip.' });
    }

    // Answer a pending prompt. i: option index (or -1 to skip a reward); for 'remove', a card id.
    choose(i) {
      const p = this.pending;
      if (!p) return;
      if (p.type === 'event' && i >= 0 && this.eventBlocked(p.key, i)) return this.eventBlocked(p.key, i);
      this.pending = null;
      if (p.type === 'reward') { if (i === -2) { this.askSharpen('Pick a card. It costs 1 less from now on.'); return; } if (i >= 0 && p.options[i]) this.addCard(p.options[i]); }
      else if (p.type === 'event') { const e = GP.EVENTS.find((x) => x.key === p.key); const o = e.options[i]; this.say(`${e.title}: ${o.label}.`, 'story'); o.go(this); }
      else if (p.type === 'remove') { if (i >= 0) this.removeCard(i); }
      else if (p.type === 'sharpen') { if (i >= 0) this.sharpen(i); }
      else if (p.type === 'pack') { const keep = (p.keep || p.options.map((_, j) => j)).map((j) => p.options[j]).filter(Boolean); for (const k of keep) this.addCard(k, true); this.say(`Opened ${p.title}. Kept: ${keep.map((k) => GP.CARDS[k].name).join(', ') || 'nothing'}.`, 'good'); }
      else if (p.type === 'carry') { const k = p.options[i] || p.options[0]; this.addCard(k, true); this.say(`${this.heir.name} brings an old habit to the office: ${GP.CARDS[k].name}.`, 'good'); }
      else if (p.type === 'seizure') { this.choice = p.options[i]; this.enterOffice(); }
      else if (p.type === 'story') {
        if (p.id === 'village') this.enterVillage();
        else if (p.id === 'herald') this.seize();
        else if (p.id && p.id.startsWith('boss:')) this.startFight(p.id.slice(5));
      }
      this.advance();
      return null;
    }

    enterVillage() {
      this.act = 2;
      this.actTurn = 0;
      this.year += 10;
      this.founder.age = 30 + this.year;
      this.res.grain += 3;
      // a fresh deck for a new act; only grudges follow you
      this.pastDecks[1] = this.deck.filter((c) => GP.CARDS[c.key].kind !== 'curse').map((c) => c.key);
      const keep = this.deck.filter((c) => c.key === 'grudge');
      this.deck = []; this.drawPile = []; this.discard = []; this.hand = []; this.exhausted = [];
      for (const c of keep) { this.deck.push(c); this.discard.push(c); }
      for (const k of GP.STARTER.village2) this.addCard(k, true);
      this.openPack(4);
      this.meetRival();
      for (const f of this.followers) f.doing = 'settle';
      // the village grows a little on its own over ten years
      this.buildings.hut++;
      this.addFollower('peasant', 'was born in the village and has never known a sane leader.');
      this.say('The hut is now a village. Nobody remembers voting for this.', 'story');
      this.fx.push({ type: 'act', act: 2 });
      this.spawnScheduled(0);
      this.next = 'turn';
    }

    cardValue(c) {
      const d = GP.CARDS[c.key];
      return (d.valuable ? 3 : 0) + ({ rare: 2, common: 1, basic: 0, special: -5, curse: -20 }[d.tier] || 0) + (c.key === 'dream' ? 0.5 : 0) + this.rng() * 0.1;
    }
    seize() {
      const owned = this.deck.slice().sort((a, b) => this.cardValue(b) - this.cardValue(a));
      this.seized = owned.slice(0, 2).map((c) => c.key);
      const ids = new Set(owned.slice(0, 2).map((c) => c.id));
      this.deck = this.deck.filter((c) => !ids.has(c.id));
      this.credit = Math.min(45, 20 + 4 * this.followers.length);
      this.say(`The Crown seized ${this.seized.map((k) => GP.CARDS[k].name).join(' and ')}. Your credit for the Grail drops to ${this.credit}%.`, 'bad');
      this.fx.push({ type: 'seize' });
      this.push({ type: 'seizure', options: ['sign', 'protest', 'hide'], seized: this.seized.slice(), title: 'The Acquisition',
        text: `His Majesty's men take the Workshop, the plans, and your two best cards. History will now credit you with ${this.credit}% of the idea, rounded down. How does ${this.founder.name} respond?` });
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
      // a fresh office deck: the basics, a pack, and two habits carried over from the old decks
      this.pastDecks[2] = this.deck.filter((c) => GP.CARDS[c.key].kind !== 'curse').map((c) => c.key);
      const keep = this.deck.filter((c) => c.key === 'grudge');
      this.deck = []; this.drawPile = []; this.discard = []; this.hand = []; this.exhausted = [];
      for (const c of keep) { this.deck.push(c); this.discard.push(c); }
      for (const k of GP.STARTER.office) this.addCard(k, true);
      if (ch === 'hide') this.addCard('original', true);
      // the reward for reaching the office: a way to cheat the online meetings
      this.addCard('hack', true);
      // committees: the King absorbs the village's rivals; yours become office bodies
      const kept = [];
      for (const c of this.yours()) { const to = GP.COMMITTEES[c.key].office || c.key; if (!kept.includes(to)) kept.push(to); }
      this.committees = [];
      for (const k of kept) this.committees.push({ id: this.nextId++, key: k, side: 'you', hp: 0, maxHp: 0, t: 0 });
      if (kept.length) this.say(`The family's committees carry on in the office: ${kept.map((k) => GP.COMMITTEES[k].name).join(', ')}.`, 'good');
      this.say(`${this.founder.name} died at ${this.founder.age}, still drawing cups in the air. ${heirName}, aged 19, is hired as Junior Under-Clerk of the Royal Grail Initiative.`, 'story');
      this.fx.push({ type: 'act', act: 3 });
      this.next = 'turn';
      this.push({ type: 'story', id: 'office', title: 'The Royal Grail Initiative',
        text: `${this.founder.name} dies, still drawing cups in the air. ${heirName}, aged 19, becomes Junior Under-Clerk of the Royal Grail Initiative.\n\nFive meetings until the Grand Unveiling. Each one brings a change request and some office Trouble.\n\nYou get a new deck: pick two habits from your old decks, then open your Royal Starter Kit. A cousin in the Royal Ravenry also slips you Hack the Scrying Call, for online meetings.` });
      this.offerCarry(1, 2);
      this.offerCarry(2, 2);
      this.openPack(3);
      this.meetRival();
    }

    // ---------- office ----------
    openMeeting() {
      this.meeting++;
      this.agenda = [];
      if (GP.ROOMS[this.meeting]) this.say(`Meeting ${this.meeting}: ${GP.ROOMS[this.meeting].name}. ${GP.ROOMS[this.meeting].sub}`, 'story');
      for (const d of this.deferred) {
        this.agenda.push({ id: this.nextId++, key: d.key, sev: d.sev + (this.has('wgwg') ? 0 : 1), by: GP.CHANGES[d.key].by, title: 'Working Group Report: ' + GP.CHANGES[d.key].title, back: true });
      }
      this.deferred = [];
      const n = GP.AGENDA_SIZE[this.meeting - 1] || 2;
      for (let i = 0; i < n; i++) { const k = this.pickChange(); if (k) this.agenda.push(this.makeCR(k)); }
      this.spawnScheduled(this.meeting);
      this.spawnTrouble();
      this.committeeTick('meeting');
      this.say(`Meeting ${this.meeting} of ${C().meetings}. Agenda: ${this.agenda.map((a) => a.title).join('; ') || 'biscuits'}.`, 'story');
    }
    pickChange() {
      const taken = new Set([...this.muts.map((m) => m.key), ...this.refused, ...this.agenda.map((a) => a.key), ...this.deferred.map((d) => d.key)]);
      const pool = Object.keys(GP.CHANGES).filter((k) => !taken.has(k) && GP.CHANGES[k].min <= Math.max(1, this.meeting) && (!GP.CHANGES[k].needs || this.muts.some((m) => m.key === GP.CHANGES[k].needs)));
      if (!pool.length) return null;
      // the newest, boldest ideas get priority
      const weights = pool.map((k) => 1 + GP.CHANGES[k].min);
      let r = this.rng() * weights.reduce((a, b) => a + b, 0), j = 0;
      while (r > weights[j]) r -= weights[j++];
      return pool[j];
    }
    makeCR(k) { return { id: this.nextId++, key: k, sev: GP.CHANGES[k].sev, by: GP.CHANGES[k].by, title: GP.CHANGES[k].title }; }
    resolveCR(cr, how, noGrudge) {
      if (!cr) return;
      this.agenda = this.agenda.filter((a) => a !== cr);
      const who = GP.RIVALS[cr.by].name;
      if (how === 'accepted') this.applyMutation(cr);
      else if (how === 'refused') {
        this.refused.push(cr.key); this.stats.refused++; this.float('Refused', 'table', '#ff9b8a');
        this.say(`Refused: ${cr.title}.`);
        if (!noGrudge && this.rng() < C().grudgeChance) this.addCurse('grudge', `${who} writes your name in a small book.`);
      }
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
      this.rivalSchemes(3);
      const passive = 1 + this.clerks;
      this.addProgress(passive);
      this.patience -= 1;
      this.year += 2;
      if (this.heir) this.heir.age += 2;
      this.discard.push(...this.hand);
      this.hand = [];
      if (this.patience <= 0) return this.finish('shed');
      if (this.resolve <= 0) return this.breakdown();
      this.next = 'turn';
      if (this.meeting >= C().meetings) { this.bossIntro('chancellor'); return this.advance(); }
      this.offerEvent();
      this.offerReward();
      this.advance();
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
      const name = force === 'broken' ? 'nothing but a very good bowl' : force === 'shed' ? 'a small, wonky, honest Grail' : drift <= C().driftForgiven ? 'the Holy Grail' + (this.muts.length ? ' (with a few committee touches)' : '') : GP.grailName(this.muts);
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

    // The road to the next act, as a short checklist for the HUD: { head, steps: [{ text, done }] }.
    road() {
      const c = C();
      if (this.state === 'ended') return { head: 'The saga is over', steps: [] };
      if (this.act === 1) {
        const f = this.followers.length;
        return { head: 'To found a village:', steps: [
          { text: `${Math.min(f, c.act1.followers)}/${c.act1.followers} followers`, done: f >= c.act1.followers },
          { text: 'out-argue Elder Dunstan', done: false, now: this.fight && this.fight.key === 'elder' },
        ], note: this.fight ? '' : `He comes anyway in ${Math.max(0, c.act1.maxTurns - this.actTurn)} season${c.act1.maxTurns - this.actTurn === 1 ? '' : 's'}` };
      }
      if (this.act === 2) {
        const left = Math.max(0, c.act2.maxTurns - this.actTurn);
        return { head: 'To catch the King\'s eye:', steps: [
          { text: 'build the Grail Workshop', done: !!this.buildings.workshop },
          { text: `${Math.min(this.progress, c.act2.progressForKing)}/${c.act2.progressForKing} Grail work`, done: this.progress >= c.act2.progressForKing },
          { text: 'beat the Reeve of Sinisterby', done: false, now: !!this.fight },
        ], note: this.fight ? '' : `He comes anyway in ${left} season${left === 1 ? '' : 's'}` };
      }
      if (this.fight) return { head: 'The Grand Unveiling:', steps: [{ text: 'beat Lord Betko', done: false, now: true }], note: 'or he takes all the credit' };
      return { head: `Meeting ${this.meeting} of ${c.meetings}, then the Unveiling.`, steps: [
        { text: `drift ${this.drift()} (keep it ${c.driftForgiven} or less)`, done: this.drift() <= c.driftForgiven },
        { text: `credit ${this.credit}% (keep ${c.stolenBelow}%+)`, done: this.credit >= c.stolenBelow },
        { text: `${this.progress}/${c.progressNeeded} Grail work`, done: this.progress >= c.progressNeeded },
      ] };
    }
    goal() { const r = this.road(); return r.head + ' ' + r.steps.map((s) => (s.done ? '✔ ' : '') + s.text).join(', '); }
  }

  GP.Saga = Saga;
})(typeof window !== 'undefined' ? window : globalThis);
