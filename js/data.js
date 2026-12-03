// Grail Pending v0.3: cards, change requests, rivals and endings.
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
      req: needCR, play: (g, cr) => g.resolveCR(cr, 'refused') },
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
      req: all(needCR, favour(3)), play: (g, cr) => { g.favour -= 3; g.credit = Math.min(100, g.credit + 5); g.resolveCR(cr, 'refused'); } },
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
    shed: { title: 'The Shed', text: 'His Majesty ran out of patience and cancelled the Grail Initiative. So your family finished it in the shed, quietly, with no meetings at all. It is small, honest and wonky, and nobody will ever believe you.' },
  };
})(typeof window !== 'undefined' ? window : globalThis);
