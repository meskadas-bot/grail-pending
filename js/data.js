// Grail Pending v0.4: cards, change requests, rivals and endings.
(function (root) {
  const GP = (root.GP = root.GP || {});

  GP.CONFIG = {
    handSize: 5,
    energy: 3,
    hours: 4, // office 'energy' per meeting
    progressNeeded: 8, // Grail work units: bowl, stem, foot, jewels (2 each)
    act1: { followers: 3, vision: 3 },
    act2: { progressForKing: 4, maxTurns: 10 },
    meetings: 5,
    rewardEvery: 2, // pick a new card every N turns in acts 1-2
    stolenBelow: 50, // credit below this means the King gets the glory
    driftForgiven: 2, // up to this much drift, it is still recognisably the Grail
    patience: 10,
    resolve: 30, // your health: bosses, curses and hunger wear it down
    eventChance: 0.4, // chance of a random event after a season (acts 1-2); the office has one between every meeting
    grudgeChance: 0.5, // chance a refused rival slips a Grudge into your deck
  };

  GP.PARTS = ['Bowl', 'Bowl', 'Stem', 'Stem', 'Foot', 'Foot', 'Jewels', 'Jewels'];

  GP.NAMES = ['Odo', 'Agnes', 'Wat', 'Maud', 'Hob', 'Edith', 'Piers', 'Joan', 'Tib', 'Alys', 'Gib', 'Rose', 'Hamo', 'Cecily', 'Jack', 'Isolde', 'Ralf', 'Mabel'];

  const room = (g) => (g.followers.length < g.capacity() ? null : 'No room. Build a hut.');
  const has = (k, n) => (g) => (g.res[k] >= n ? null : `Needs ${n} ${k}.`);
  const all = (...fs) => (g, t) => { for (const f of fs) { const r = f(g, t); if (r) return r; } return null; };
  const needCR = (g, t) => (t ? null : 'Drop this on an agenda item.');
  const favour = (n) => (g) => (g.favour >= n ? null : `Needs ${n} favour.`);

  // kind: village (acts 1-2) or office (act 3). tier: basic/common/rare/special.
  GP.CARDS = {
    // ---------- village ----------
    forage: { kind: 'village', office: 'lunch', tier: 'basic', name: 'Forage', cost: 1, icon: '🍄', text: '+2 grain.', flavour: 'Berries, roots, and a mushroom you decide not to think about.',
      play: (g) => g.gain('grain', 2, 'forest') },
    chop: { kind: 'village', office: 'worklate', tier: 'basic', name: 'Chop Wood', cost: 1, icon: '🪓', text: '+2 timber.', flavour: 'The trees did not consent, but neither did the King.',
      play: (g) => g.gain('timber', 2, 'forest') },
    rant: { kind: 'village', office: 'object', tier: 'basic', name: 'Rant at Passers-by', cost: 1, icon: '📢', text: 'Chance to gain a follower (better with more Vision).', flavour: '"A CUP! IN THE SKY! MADE OF LIGHT!"',
      req: room, chance: (g) => Math.min(0.9, 0.3 + 0.1 * g.vision),
      play: (g) => { if (g.rng() < GP.CARDS.rant.chance(g)) g.addFollower('peasant', 'was strangely convinced.'); else g.float('They walk faster.', 'road'); } },
    dream: { kind: 'village', office: 'footnote', tier: 'basic', name: 'Dream', cost: 1, icon: '💭', text: '+1 Vision.', flavour: 'You stare at the sky until it stares back.',
      play: (g) => g.addVision(1) },
    sermon: { kind: 'village', office: 'flatter', tier: 'common', name: 'Mud Sermon', cost: 2, icon: '🙏', text: 'Gain a follower. -1 grain.', flavour: 'Standing in mud adds credibility. Nobody knows why.',
      req: all(room, has('grain', 1)), play: (g) => { g.gain('grain', -1); g.addFollower('peasant', 'stepped into the mud with you.'); } },
    sketch: { kind: 'village', office: 'memo', tier: 'common', name: 'Sketch in the Mud', cost: 1, icon: '✏️', text: '+1 Vision. Draw 1.', flavour: 'It looks like a cup. Mostly.',
      play: (g) => { g.addVision(1); g.drawCards(1); } },
    windfall: { kind: 'village', office: 'lunch', tier: 'common', name: 'Windfall', cost: 0, icon: '🍎', text: '+3 grain. Exhaust.', flavour: 'An orchard with no fence and a very relaxed owner.', exhaust: true,
      play: (g) => g.gain('grain', 3, 'forest') },
    buildHut: { kind: 'village', office: 'group', tier: 'common', name: 'Raise a Hut', cost: 1, icon: '🛖', text: '3 timber: a hut. +3 room for followers.', flavour: 'Four walls, three of them load-bearing.',
      req: has('timber', 3), play: (g) => { g.gain('timber', -3); g.build('hut'); } },
    buildField: { kind: 'village', office: 'clerk', tier: 'common', act: 2, name: 'Plough a Field', cost: 1, icon: '🌾', text: '2 timber: a field. +3 grain each season.', flavour: 'The soil is mostly rocks, and the rocks are mostly opinions.',
      req: has('timber', 2), play: (g) => { g.gain('timber', -2); g.build('field'); } },
    buildWorkshop: { kind: 'village', tier: 'special', act: 2, name: 'Build the Grail Workshop', cost: 2, icon: '⚒️', text: '4 timber, 2 coin. Unlocks Grail work. Adds 2 Hammer at It. Exhaust.', flavour: 'Every great idea needs a shed.', exhaust: true,
      req: all(has('timber', 4), has('coin', 2)), play: (g) => { g.gain('timber', -4); g.gain('coin', -2); g.build('workshop'); g.addCard('hammer'); g.addCard('hammer'); } },
    hammer: { kind: 'village', office: 'worklate', tier: 'basic', act: 2, name: 'Hammer at It', cost: 1, icon: '🔨', text: '1 timber: +1 Grail work.', flavour: 'Clang. Clang. Clang. Close enough.',
      req: all((g) => (g.buildings.workshop ? null : 'Needs the Grail Workshop.'), has('timber', 1)), play: (g) => { g.gain('timber', -1); g.addProgress(1); } },
    masterwork: { kind: 'village', office: 'takecredit', tier: 'rare', act: 2, name: 'Masterwork', cost: 2, icon: '✨', text: '3 coin: +2 Grail work.', flavour: 'Your hands remember a cup they have never touched.', valuable: true,
      req: all((g) => (g.buildings.workshop ? null : 'Needs the Grail Workshop.'), has('coin', 3)), play: (g) => { g.gain('coin', -3); g.addProgress(2); } },
    market: { kind: 'village', office: 'lunch', tier: 'common', act: 2, name: 'Market Day', cost: 1, icon: '🪙', text: '+1 coin per 2 followers (at least 1).', flavour: 'Selling turnips to people who also grow turnips.',
      play: (g) => g.gain('coin', Math.max(1, Math.floor(g.followers.length / 2)), 'village') },
    firewood: { kind: 'village', office: 'nod', tier: 'common', act: 2, name: 'Sell Firewood', cost: 1, icon: '🔥', text: '2 timber: +3 coin.', flavour: 'Winter is coming. Prices too.',
      req: has('timber', 2), play: (g) => { g.gain('timber', -2); g.gain('coin', 3, 'village'); } },
    feast: { kind: 'village', office: 'flatter', tier: 'common', act: 2, name: 'Village Feast', cost: 1, icon: '🍗', text: '3 grain: gain a follower. Everyone works next season.', flavour: 'Free food: the oldest recruitment strategy.',
      req: all(room, has('grain', 3)), play: (g) => { g.gain('grain', -3); g.addFollower('peasant', 'came for the food and stayed for the cup.'); g.zeal = true; } },
    craftsman: { kind: 'village', office: 'clerk', tier: 'rare', act: 2, name: 'Hire a Craftsman', cost: 1, icon: '🧰', text: '3 coin: a craftsman joins. Craftsmen sometimes add Grail work by themselves.', flavour: 'Charges by the hour. Works by the mood.', valuable: true,
      req: all(room, has('coin', 3)), play: (g) => { g.gain('coin', -3); g.addFollower('craftsman', 'brought their own hammer.'); } },
    elder: { kind: 'village', office: 'precedent', tier: 'common', act: 2, name: 'Ask the Elder', cost: 0, icon: '👴', text: 'Draw 2.', flavour: '"In my day, cups were made of cup."',
      play: (g) => g.drawCards(2) },
    midnight: { kind: 'village', office: 'precedent', tier: 'rare', name: 'Midnight Vision', cost: 0, icon: '🌙', text: '+2 Vision. Exhaust.', flavour: 'This time the cup winked.', exhaust: true, valuable: true,
      play: (g) => g.addVision(2) },

    // ---------- the seizure (special choice cards) ----------
    sign: { kind: 'choice', tier: 'special', name: 'Sign the Acquisition Form', cost: 0, icon: '🖋️', text: '+3 favour at the office. The King is pleased (+2 patience).', flavour: 'In triplicate. With a quill they charge you for.' },
    protest: { kind: 'choice', tier: 'special', name: 'Protest Loudly', cost: 0, icon: '😤', text: '+15 credit. -2 favour. -2 patience.', flavour: 'It was your idea, and the town square will hear about it.' },
    hide: { kind: 'choice', tier: 'special', name: 'Hide the Original Sketch', cost: 0, icon: '📜', text: 'Your heir inherits the Original Sketch card: undo one change request.', flavour: 'Rolled up inside a turnip. Nobody searches turnips.' },

    // ---------- office ----------
    object: { kind: 'office', tier: 'basic', name: 'Object', cost: 1, icon: '✋', target: true, text: 'Refuse a change request. -2 favour, -1 patience.', flavour: '"With the greatest respect..." (no respect)',
      req: all(needCR, favour(2)), play: (g, cr) => { g.favour -= 2; g.patience -= 1; g.resolveCR(cr, 'refused'); } },
    nod: { kind: 'office', tier: 'basic', name: 'Nod Along', cost: 0, icon: '🙂', target: true, text: 'Accept a change request. +2 favour.', flavour: 'You have learned to nod in a way that means nothing.',
      req: needCR, play: (g, cr) => { g.favour += 2; g.resolveCR(cr, 'accepted'); } },
    group: { kind: 'office', tier: 'basic', name: 'Refer to a Working Group', cost: 1, icon: '👥', target: true, text: 'Defer a change request to the next meeting. It comes back bigger. +1 favour.', flavour: 'Everyone loves a working group. It will report back.',
      req: needCR, play: (g, cr) => { g.favour += 1; g.resolveCR(cr, 'deferred'); } },
    worklate: { kind: 'office', tier: 'basic', name: 'Work Late', cost: 1, icon: '🕯️', text: '+1 Grail work.', flavour: 'The candle budget has been cut, so you work in the dark.',
      play: (g) => g.addProgress(1) },
    lunch: { kind: 'office', tier: 'basic', name: 'Lunch with a Rival', cost: 1, icon: '🍷', text: '+3 favour.', flavour: 'You pay. They remember. Mostly the first part.',
      play: (g) => { g.favour += 3; g.float('+3 favour', 'table'); } },
    precedent: { kind: 'office', tier: 'common', name: 'Cite Precedent', cost: 1, icon: '📚', target: true, text: 'Refuse a change request for free. Exhaust.', flavour: '"As per the Cup Statute of 1066..." (there is no such statute)', exhaust: true,
      req: needCR, play: (g, cr) => g.resolveCR(cr, 'refused', true) },
    takecredit: { kind: 'office', tier: 'common', name: 'Take Credit', cost: 2, icon: '🏅', text: '+12 credit. -1 favour.', flavour: 'Present the idea back to the King, slowly, in his own words.',
      play: (g) => { g.credit = Math.min(100, g.credit + 12); g.favour -= 1; g.float('+12 credit', 'table'); } },
    footnote: { kind: 'office', tier: 'common', name: 'Sign Your Name, Small', cost: 0, icon: '✍️', text: '+5 credit.', flavour: 'Bottom left corner of every page. Tiny. Relentless.',
      play: (g) => { g.credit = Math.min(100, g.credit + 5); g.float('+5 credit', 'table'); } },
    flatter: { kind: 'office', tier: 'common', name: 'Flatter the King', cost: 1, icon: '👑', text: '+2 patience.', flavour: '"Your Majesty\'s chin is especially regal today."',
      play: (g) => { g.patience += 2; g.float('+2 patience', 'throne'); } },
    memo: { kind: 'office', tier: 'common', name: 'Circulate a Memo', cost: 0, icon: '📨', text: 'Draw 2.', flavour: 'Nobody reads memos. That is their power.',
      play: (g) => g.drawCards(2) },
    clerk: { kind: 'office', tier: 'rare', name: 'Delegate to a Clerk', cost: 1, icon: '🧾', text: '3 favour: hire a clerk. +1 Grail work every meeting.', flavour: 'Delegation: doing nothing, but on purpose.',
      req: favour(3), play: (g) => { g.favour -= 3; g.clerks++; g.float('A clerk is hired', 'table'); } },
    minutes: { kind: 'office', tier: 'rare', name: 'Doctor the Minutes', cost: 1, icon: '🖊️', target: true, text: '3 favour: refuse a change request and +5 credit. Exhaust.', flavour: 'The minutes now record that everyone agreed with you, enthusiastically.', exhaust: true,
      req: all(needCR, favour(3)), play: (g, cr) => { g.favour -= 3; g.credit = Math.min(100, g.credit + 5); g.resolveCR(cr, 'refused', true); } },
    original: { kind: 'office', tier: 'special', name: 'Unroll the Original Sketch', cost: 1, icon: '📜', text: 'Undo the most recent change to the Grail. Exhaust.', flavour: 'It still smells of turnip.', exhaust: true,
      req: (g) => (g.muts.length ? null : 'Nothing to undo yet.'), play: (g) => g.undoMutation() },
  };

  GP.STARTER = {
    village: ['forage', 'forage', 'forage', 'chop', 'chop', 'rant', 'rant', 'dream'],
    // The heir's office deck is the family deck translated (see each card's office:), plus these.
    office: ['nod', 'nod', 'group', 'object'],
  };

  GP.REWARD_POOL = {
    1: ['sermon', 'sketch', 'windfall', 'buildHut', 'midnight', 'forage', 'chop', 'rant'],
    2: ['buildHut', 'buildField', 'masterwork', 'market', 'firewood', 'feast', 'craftsman', 'elder', 'sermon', 'midnight', 'hammer'],
    3: ['precedent', 'takecredit', 'footnote', 'flatter', 'memo', 'clerk', 'minutes', 'object', 'lunch'],
  };

  GP.RIVALS = {
    pettifog: { name: 'Lord Pettifog', role: 'Risk & Compliance', sprite: 'aristocrat' },
    quill: { name: 'Sister Quill', role: 'Health & Safety', sprite: 'clerk' },
    render: { name: 'Treasurer Render', role: 'Cost Control', sprite: 'craftsman' },
    flanders: { name: 'A Consultant from Flanders', role: 'Strategy', sprite: 'squire' },
    chamberlain: { name: 'The Chamberlain', role: 'Brand & Heraldry', sprite: 'knight' },
  };

  // Change requests. mut: what it does to the Grail. sev: how far it drifts.
  GP.CHANGES = {
    wood: { by: 'pettifog', title: 'Risk Assessment No. 7', text: 'Gold attracts thieves. Oak attracts nobody. Make it wooden.', sev: 1, min: 1 },
    handle: { by: 'quill', title: 'Health & Safety Notice', text: 'Hot mead burns fingers. Add a handle.', sev: 1, min: 1 },
    nojewels: { by: 'render', title: 'Cost Review', text: 'The jewels are 80% of the budget and 0% of the drinking. Remove them.', sev: 1, min: 1 },
    crest: { by: 'chamberlain', title: 'Brand Guidelines', text: 'All royal property carries the royal crest. It is royal property now. (-10 credit if accepted)', sev: 1, min: 1, credit: -10 },
    lid: { by: 'pettifog', title: 'Spillage Incident Report', text: 'Someone might spill it. Add a lid. Possibly a lock.', sev: 1, min: 2 },
    spout: { by: 'quill', title: 'Accessibility Review', text: 'Not every knight can tilt their head back. Add a spout.', sev: 1, min: 2 },
    bucket: { by: 'render', title: 'Capacity Planning', text: 'A Grail that serves one knight does not scale. Make it hold a feast.', sev: 2, min: 2 },
    legs: { by: 'flanders', title: 'Mobility Study', text: 'The Grail should go to the people. Literally. Give it legs.', sev: 2, min: 3 },
    horse: { by: 'flanders', title: 'Stakeholder Feedback', text: 'We polled the peasants. They want a horse. Can it be more horse?', sev: 3, min: 4, needs: 'legs' },
  };

  // How many items each meeting puts on the agenda.
  GP.AGENDA_SIZE = [1, 1, 2, 2, 2];

  GP.ENDINGS = {
    true: { title: 'The True Grail', text: 'It is exactly what you dreamed: gold, jewels, light. And the chronicles get your name right, which is the real miracle.' },
    stolen: { title: 'The Stolen Grail', text: 'It is perfect. The King raises it at the unveiling and thanks "himself, mostly". You appear in a footnote, misspelled.' },
    committee: { title: 'The Committee Grail', text: '' },
    broken: { title: 'The Dream Fades', text: 'It was too much: the hunger, the doubt, the forms. The cup in the sky fades, and the family goes back to making ordinary bowls. They are very good bowls.' },
    shed: { title: 'The Shed', text: 'His Majesty ran out of patience and cancelled the Grail Initiative. So your family finished it in the shed, quietly, with no meetings at all. It is small, honest and wonky, and nobody will ever believe you.' },
  };

  // ---------- v0.4: curses, risky cards, bosses, events ----------
  // Curses clog your hand. Most can't be played; some hurt you if they are still in hand when the turn ends.
  Object.assign(GP.CARDS, {
    hangover: { kind: 'curse', tier: 'curse', name: 'Hangover', cost: null, icon: '🤢', office: 'hangover', text: 'Unplayable. Takes up space in your hand.', flavour: 'The mead was "medicinal".' },
    gossip: { kind: 'curse', tier: 'curse', name: 'Gossip', cost: null, icon: '🗣️', office: 'gossip', text: 'Unplayable. End of turn in hand: -2 resolve (village) or -2 favour (office).', flavour: 'They say you talk to cups.', endInHand: (g) => { if (g.act === 3) { g.favour -= 2; g.float('-2 favour (Gossip)', 'table', '#ff9b8a'); } else g.hurt(2, 'Gossip'); } },
    debt: { kind: 'curse', tier: 'curse', name: 'Debt', cost: 1, icon: '📉', office: 'debt', text: 'Pay 2 coin (or 2 favour) to clear it. End of turn in hand: -1 coin, -1 resolve.', flavour: 'The Abbey charges interest in prayers and coin.', exhaust: true,
      req: (g) => (g.act === 3 ? (g.favour >= 2 ? null : 'Needs 2 favour.') : g.res.coin >= 2 ? null : 'Needs 2 coin.'),
      play: (g) => { if (g.act === 3) g.favour -= 2; else g.res.coin -= 2; g.float('Debt paid', 'center', '#9be07a'); },
      endInHand: (g) => { if (g.res.coin) g.res.coin--; g.hurt(1, 'Debt'); } },
    plaguerat: { kind: 'curse', tier: 'curse', name: 'Plague Rat', cost: null, icon: '🐀', office: 'paperwork', text: 'Unplayable. End of turn in hand: -2 grain, -1 resolve.', flavour: 'He has a name. It is Gerald.', endInHand: (g) => { g.res.grain = Math.max(0, g.res.grain - 2); g.hurt(1, 'Plague Rat'); } },
    grudge: { kind: 'curse', tier: 'curse', name: 'Grudge', cost: null, icon: '😠', office: 'grudge', text: 'Unplayable. End of turn in hand: -2 resolve. Follows you between acts.', flavour: 'Somebody wrote your name in a small book.', endInHand: (g) => g.hurt(2, 'Grudge') },
    doubt: { kind: 'curse', tier: 'curse', name: 'Doubt', cost: null, icon: '😟', office: 'doubt', text: 'Unplayable. End of turn in hand: -1 resolve.', flavour: 'What if it was just a dream about a cup?', endInHand: (g) => g.hurt(1, 'Doubt') },
    paperwork: { kind: 'curse', tier: 'curse', name: 'Paperwork', cost: 1, icon: '🗂️', office: 'paperwork', text: 'Spend 1 to file it away (exhaust). End of turn in hand: -1 patience.', flavour: 'Form 7b, in triplicate, about Form 7a.', exhaust: true,
      play: (g) => g.float('Filed', 'table', '#d0c0ff'), endInHand: (g) => { if (g.act === 3) { g.patience -= 1; g.float('-1 patience (Paperwork)', 'throne', '#ff9b8a'); } else g.hurt(1, 'Paperwork'); } },

    // risky cards: good now, bad later
    bet: { kind: 'village', office: 'leak', tier: 'common', name: 'Tavern Bet', cost: 1, icon: '🎲', text: 'Coin flip: double your coin (at least +2), or lose it all and gain a Hangover.', flavour: 'The dice are loaded. Nobody knows in whose favour.',
      play: (g) => { if (g.rng() < 0.5) { g.gain('coin', Math.max(2, g.res.coin), 'village'); g.say('The bet paid off!', 'good'); } else { g.res.coin = 0; g.addCurse('hangover', 'You lost the bet, then drank about it.'); } } },
    moonshine: { kind: 'village', office: 'feastleak', tier: 'common', name: 'Brew Moonshine', cost: 1, icon: '🍶', text: '2 grain: +4 coin. Add a Hangover to your deck.', flavour: 'Technically it is soup.',
      req: has('grain', 2), play: (g) => { g.gain('grain', -2); g.gain('coin', 4, 'village'); g.addCurse('hangover'); } },
    borrow: { kind: 'village', office: 'overpromise', tier: 'common', name: 'Borrow from the Abbey', cost: 0, icon: '⛪', text: '+5 coin. Add a Debt to your deck.', flavour: 'The abbot smiles in a way that means interest.',
      play: (g) => { g.gain('coin', 5, 'village'); g.addCurse('debt'); } },
    burn: { kind: 'village', office: 'underthecart', tier: 'common', act: 2, name: 'Burn a Field', cost: 0, icon: '🔥', text: 'Lose a field: +5 timber, +3 resolve. Exhaust.', flavour: 'Cosy. Short-sighted, but cosy.', exhaust: true,
      req: (g) => (g.buildings.field ? null : 'No field to burn.'), play: (g) => { g.buildings.field--; g.gain('timber', 5, 'field'); g.heal(3); } },
    confess: { kind: 'village', office: 'shred', tier: 'rare', name: 'Confession', cost: 1, icon: '🕯️', text: 'Remove a card from your deck. Exhaust.', flavour: 'Forgive me, Father, for I have dreamed of tableware.', exhaust: true,
      play: (g) => g.askRemove('Confession: remove one card from your deck.') },
    shred: { kind: 'office', tier: 'rare', name: 'The Shredder', cost: 1, icon: '🗑️', text: 'Remove a card from your deck. Exhaust.', flavour: 'Where documents go to become confetti.', exhaust: true,
      play: (g) => g.askRemove('The Shredder: remove one card from your deck.') },
    leak: { kind: 'office', tier: 'common', name: 'Leak to the Town Crier', cost: 1, icon: '📯', text: '+15 credit. Add 2 Gossip to your deck.', flavour: '"OYEZ! IT WAS ODO\'S IDEA! OYEZ!"',
      play: (g) => { g.credit = Math.min(100, g.credit + 15); g.float('+15 credit', 'table'); g.addCurse('gossip'); g.addCurse('gossip'); } },
    feastleak: { kind: 'office', tier: 'common', name: 'Office Drinks', cost: 1, icon: '🍺', text: '+5 favour. Add a Hangover.', flavour: 'Mandatory fun, Thursdays.',
      play: (g) => { g.favour += 5; g.float('+5 favour', 'table'); g.addCurse('hangover'); } },
    overpromise: { kind: 'office', tier: 'common', name: 'Overpromise', cost: 1, icon: '🤞', text: '+2 Grail work. -3 patience.', flavour: '"It will be ready by Michaelmas." (it will not)',
      play: (g) => { g.addProgress(2); g.patience -= 3; } },
    underthecart: { kind: 'office', tier: 'common', name: 'Throw a Colleague Under the Cart', cost: 0, icon: '🛒', target: true, text: 'Refuse a change request for free. Always adds a Grudge.', flavour: 'It was Brother Anselm\'s idea, actually.',
      req: needCR, play: (g, cr) => { g.resolveCR(cr, 'refused', true); g.addCurse('grudge', `${GP.RIVALS[cr.by].name} will not forget this.`); } },
  });

  // Argument (hit) and composure (guard) in boss fights. Every card still does its normal thing too.
  const COMBAT = {
    forage: [0, 2], chop: [3, 0], rant: [4, 0], dream: [0, 4], sermon: [7, 0], sketch: [2, 2], windfall: [0, 3], buildHut: [0, 5],
    buildField: [0, 3], hammer: [4, 0], masterwork: [9, 0], market: [2, 0], firewood: [3, 0], feast: [0, 6], craftsman: [3, 0], elder: [0, 2],
    midnight: [5, 5], bet: [6, 0], moonshine: [0, 3], borrow: [0, 2], burn: [5, 0], confess: [0, 6],
    object: [5, 0], nod: [0, 4], group: [0, 3], worklate: [3, 0], lunch: [0, 5], precedent: [8, 0], takecredit: [6, 0], footnote: [2, 0],
    flatter: [0, 6], clerk: [2, 0], minutes: [6, 0], original: [10, 0], leak: [5, 0], feastleak: [0, 4], overpromise: [4, 0], underthecart: [6, 0], shred: [0, 3],
  };
  for (const k in COMBAT) { GP.CARDS[k].hit = COMBAT[k][0]; GP.CARDS[k].guard = COMBAT[k][1]; }

  GP.REWARD_POOL[1].push('bet', 'borrow', 'confess');
  GP.REWARD_POOL[2].push('bet', 'moonshine', 'borrow', 'burn', 'confess');
  GP.REWARD_POOL[3].push('leak', 'feastleak', 'overpromise', 'underthecart', 'shred');

  // Bosses. intents cycle in order; you always see the next one.
  GP.BOSSES = {
    elder: { name: 'The Village Elder', sub: 'who threw you out. Twice.', sprite: 'artisan', hp: 14, act: 1,
      intro: 'The Elder of your old village has walked all the way out here to tell you, in person, that you are wrong. If your followers hear enough of it, they will go home. Win the argument (argue: ⚔) and keep your composure (🛡).',
      intents: [
        { type: 'attack', n: 4, text: 'Wags a finger' },
        { type: 'curse', key: 'doubt', n: 2, text: 'Plants Doubt' },
        { type: 'attack', n: 7, text: 'Lectures about proper cups' },
        { type: 'drain', res: 'grain', n: 3, text: 'Confiscates your berries' },
      ] },
    collector: { name: 'The Royal Tax Collector', sub: 'here to assess the Grail.', sprite: 'aristocrat', hp: 22, act: 2,
      intro: 'Before the King takes an interest, his Tax Collector takes an inventory. He would like to discuss your undeclared cup.',
      intents: [
        { type: 'drain', res: 'coin', n: 99, text: 'Collects all your coin' },
        { type: 'attack', n: 6, text: 'Itemises your sins' },
        { type: 'curse', key: 'debt', n: 1, text: 'Issues a fine (Debt)' },
        { type: 'attack', n: 9, text: 'Audits your hut' },
        { type: 'curse', key: 'paperwork', n: 2, text: 'Hands you forms' },
      ] },
    chancellor: { name: 'The Lord Chancellor', sub: 'at the Grand Unveiling.', sprite: 'knight', hp: 26, act: 3,
      intro: 'At the Grand Unveiling, the Lord Chancellor stands between you and the cloth. He intends to unveil it himself, with some last-minute improvements. Win, or he takes all the credit.',
      intents: [
        { type: 'cr', text: 'Proposes a last-minute change' },
        { type: 'attack', n: 7, text: 'Questions your competence' },
        { type: 'curse', key: 'paperwork', n: 2, text: 'Demands the forms, again' },
        { type: 'attack', n: 10, text: 'Gives a speech about himself' },
        { type: 'cr', text: 'Proposes another small change' },
      ] },
  };

  // Random events. Each option: label, text, and what it does.
  GP.EVENTS = [
    { key: 'monk', acts: [1, 2], title: 'A Wandering Monk', text: 'A monk with very clean sandals asks for supper and offers spiritual advice in return.',
      options: [
        { label: 'Feed him', text: '-2 grain. He hears your confession: remove a card.', req: (g) => (g.res.grain >= 2 ? null : 'Needs 2 grain.'), go: (g) => { g.res.grain -= 2; g.askRemove('The monk listens. Remove one card from your deck.'); } },
        { label: 'Ask for a blessing', text: '+6 resolve.', go: (g) => g.heal(6) },
        { label: 'Rob him', text: '+4 coin. Gain a Grudge.', go: (g) => { g.gain('coin', 4); g.addCurse('grudge', 'The monk prays against you, specifically.'); } },
      ] },
    { key: 'plague', acts: [1, 2], title: 'Rats in the Stores', text: 'Something has been eating the grain, and it has friends.',
      options: [
        { label: 'Burn the stores', text: 'Lose half your grain.', go: (g) => { g.res.grain = Math.floor(g.res.grain / 2); } },
        { label: 'Ignore it', text: 'Add 2 Plague Rats to your deck.', go: (g) => { g.addCurse('plaguerat'); g.addCurse('plaguerat'); } },
      ] },
    { key: 'geese', acts: [1, 2], title: 'The Goose Uprising', text: 'The geese have organised. They have demands. Mostly bread.',
      options: [
        { label: 'Fight them', text: '-5 resolve, +4 grain (goose).', go: (g) => { g.hurt(5, 'geese'); g.gain('grain', 4); } },
        { label: 'Negotiate', text: '-3 grain. The geese respect you: +1 vision.', req: (g) => (g.res.grain >= 3 ? null : 'Needs 3 grain.'), go: (g) => { g.res.grain -= 3; g.addVision(1); } },
        { label: 'Run', text: 'Gain Doubt.', go: (g) => g.addCurse('doubt', 'You ran from geese. It stays with you.') },
      ] },
    { key: 'relic', acts: [1, 2], title: 'A Relic Seller', text: '"Genuine Holy Toenail. Very rare. I have a cart full of them."',
      options: [
        { label: 'Buy one (3 coin)', text: 'Gain the rare card Midnight Vision. Probably.', req: (g) => (g.res.coin >= 3 ? null : 'Needs 3 coin.'), go: (g) => { g.res.coin -= 3; if (g.rng() < 0.7) g.addCard('midnight'); else g.addCurse('doubt', 'It was a turnip.'); } },
        { label: 'Haggle', text: 'Free card: Tavern Bet.', go: (g) => g.addCard('bet') },
        { label: 'Send him away', text: 'Nothing happens.', go: () => {} },
      ] },
    { key: 'tavern', acts: [2], title: 'Someone Opened a Tavern', text: 'The village has a tavern now. Productivity is down. Morale is up. Morale is very up.',
      options: [
        { label: 'Celebrate', text: '+1 follower (if room), +5 resolve. Add a Hangover.', go: (g) => { g.addFollower('peasant', 'came for the ale.'); g.heal(5); g.addCurse('hangover'); } },
        { label: 'Close it down', text: '+3 grain. Gain a Grudge.', go: (g) => { g.gain('grain', 3); g.addCurse('grudge', 'The brewer is furious.'); } },
      ] },
    { key: 'storm', acts: [1, 2], title: 'A Terrible Storm', text: 'Wind, rain, and one deeply symbolic bolt of lightning.',
      options: [
        { label: 'Shelter everyone', text: '-3 timber.', req: (g) => (g.res.timber >= 3 ? null : 'Needs 3 timber.'), go: (g) => { g.res.timber -= 3; } },
        { label: 'Stand in it shouting', text: '-6 resolve, +2 vision.', go: (g) => { g.hurt(6, 'the storm'); g.addVision(2); } },
      ] },
    { key: 'witch', acts: [1, 2], title: 'The Hedge Witch', text: 'She lives in a hut that leans even more than yours. She knows about the cup.',
      options: [
        { label: 'Lift a curse (2 coin)', text: 'Remove a curse from your deck.', req: (g) => (g.res.coin >= 2 ? (g.deck.some((c) => GP.CARDS[c.key].kind === 'curse') ? null : 'You have no curses.') : 'Needs 2 coin.'), go: (g) => { g.res.coin -= 2; g.removeCurse(); } },
        { label: 'Trade your sanity', text: '-6 resolve. Gain Confession.', go: (g) => { g.hurt(6, 'the witch'); g.addCard('confess'); } },
        { label: 'Leave politely', text: 'Nothing happens.', go: () => {} },
      ] },
    // office
    { key: 'audit', acts: [3], title: 'A Royal Audit', text: 'The auditors have arrived. They are looking for "irregularities", by which they mean you.',
      options: [
        { label: 'Open your books', text: '-3 favour.', go: (g) => { g.favour -= 3; } },
        { label: 'Shred the evidence', text: 'Add 2 Paperwork to your deck.', go: (g) => { g.addCurse('paperwork'); g.addCurse('paperwork'); } },
      ] },
    { key: 'feast', acts: [3], title: 'The Royal Feast', text: 'Attendance is optional, in the sense that not attending is noted.',
      options: [
        { label: 'Attend', text: '+4 favour, +4 resolve. Add a Hangover.', go: (g) => { g.favour += 4; g.heal(4); g.addCurse('hangover'); } },
        { label: 'Work through it', text: '+1 Grail work, -2 favour.', go: (g) => { g.addProgress(1); g.favour -= 2; } },
      ] },
    { key: 'shredder', acts: [3], title: 'The Shredder Room', text: 'You find an unattended shredder and nobody watching.',
      options: [
        { label: 'Shred something of yours', text: 'Remove a card from your deck.', go: (g) => g.askRemove('Remove one card from your deck.') },
        { label: 'Shred something of Pettifog\'s', text: '+8 credit. Gain a Grudge.', go: (g) => { g.credit = Math.min(100, g.credit + 8); g.addCurse('grudge', 'Lord Pettifog suspects you.'); } },
      ] },
    { key: 'vacancy', acts: [3], title: 'A Vacancy Opens', text: 'Senior Under-Clerk. Better chair. Same desk.',
      options: [
        { label: 'Apply (4 favour)', text: 'Promoted: +1 hour every meeting.', req: (g) => (g.favour >= 4 ? null : 'Needs 4 favour.'), go: (g) => { g.favour -= 4; g.bonusHours++; g.say(`${g.heir.name} is promoted to Senior Under-Clerk. The chair is slightly taller.`, 'good'); } },
        { label: 'Nominate a rival', text: '+3 favour, +3 patience.', go: (g) => { g.favour += 3; g.patience += 3; } },
      ] },
    { key: 'whisper', acts: [3], title: 'Office Gossip', text: 'There is a rumour going around that the Grail was somebody else\'s idea. It is true. It was yours.',
      options: [
        { label: 'Spread it', text: '+8 credit. Add a Gossip.', go: (g) => { g.credit = Math.min(100, g.credit + 8); g.addCurse('gossip'); } },
        { label: 'Stay professional', text: '+4 resolve.', go: (g) => g.heal(4) },
      ] },
  ];
})(typeof window !== 'undefined' ? window : globalThis);
