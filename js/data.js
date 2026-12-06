// Grail Pending v0.5: cards, change requests, rivals and endings.
(function (root) {
  const GP = (root.GP = root.GP || {});

  GP.CONFIG = {
    handSize: 5,
    energy: 3,
    fedMax: 1, // grain adds at most +1 energy a season (3 grain: every other season, 6: every season)
    granary: 12, // grain above this rots at the end of a season
    hours: 4, // office 'energy' per meeting
    progressNeeded: 8, // Grail work units: bowl, stem, foot, jewels (2 each)
    act1: { followers: 4, maxTurns: 6 }, // the Elder comes when you are ready, or after 6 seasons
    act2: { progressForKing: 4, maxTurns: 6 },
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

  const room = (g) => (g.followers.length < g.capacity() ? null : 'No room: the camp is full.');
  const has = (k, n) => (g) => (g.res[k] >= n ? null : `Needs ${n} ${k}.`);
  const all = (...fs) => (g, t) => { for (const f of fs) { const r = f(g, t); if (r) return r; } return null; };
  const needCR = (g, t) => (t && t.side == null ? null : 'Drop this on an agenda item.');
  const favour = (n) => (g) => (g.favour >= n ? null : `Needs ${n} favour.`);

  // kind: village (acts 1-2) or office (act 3). tier: basic/common/rare/special.
  GP.CARDS = {
    // ---------- village ----------
    forage: { kind: 'village', office: 'lunch', tier: 'basic', name: 'Forage', cost: 1, icon: '🍄', text: '+2 grain, +1 more per field.', flavour: 'Berries, roots, and a mushroom you decide not to think about.',
      play: (g) => g.gain('grain', 2 + (g.buildings.field || 0), 'forest') },
    chop: { kind: 'village', office: 'worklate', tier: 'basic', name: 'Chop Wood', cost: 1, icon: '🪓', text: '+2 timber. +1 more if you have 2+ followers.', flavour: 'The trees did not consent, but neither did the King.',
      play: (g) => g.gain('timber', g.followers.length >= 2 ? 3 : 2, 'forest') },
    rant: { kind: 'village', office: 'object', tier: 'basic', name: 'Rant at Passers-by', cost: 1, icon: '📢', text: 'If Vision is more than your followers: gain a follower. Otherwise +1 Vision.', flavour: '"A CUP! IN THE SKY! MADE OF LIGHT!"',
      play: (g) => { if (g.vision > g.followers.length && g.capacity() > g.followers.length) g.addFollower('peasant', 'was strangely convinced.'); else { g.float('They walk faster. You think harder.', 'road'); g.addVision(1); } } },
    dream: { kind: 'village', office: 'footnote', tier: 'basic', name: 'Dream', cost: 1, icon: '💭', text: '+1 Vision. Draw 1 if you have 4+ Vision.', flavour: 'You stare at the sky until it stares back.',
      play: (g) => { g.addVision(1); if (g.vision >= 4) g.drawCards(1); } },
    sermon: { kind: 'village', office: 'flatter', tier: 'common', name: 'Mud Sermon', cost: 2, icon: '🙏', text: 'Gain a follower. -1 grain. +1 Vision.', flavour: 'Standing in mud adds credibility. Nobody knows why.',
      req: all(room, has('grain', 1)), play: (g) => { g.gain('grain', -1); g.addFollower('peasant', 'stepped into the mud with you.'); g.addVision(1); } },
    sketch: { kind: 'village', office: 'memo', tier: 'common', name: 'Sketch in the Mud', cost: 1, icon: '✏️', text: '+1 Vision. Draw 1.', flavour: 'It looks like a cup. Mostly.',
      play: (g) => { g.addVision(1); g.drawCards(1); } },
    windfall: { kind: 'village', office: 'lunch', tier: 'common', name: 'Windfall', cost: 0, icon: '🍎', text: '+3 grain. Exhaust.', flavour: 'An orchard with no fence and a very relaxed owner.', exhaust: true,
      play: (g) => g.gain('grain', 3, 'forest') },
    buildHut: { kind: 'village', office: 'group', tier: 'common', name: 'Raise a Hut', cost: 1, icon: '🛖', text: '3 timber: a hut. +3 room for followers. Draw 1.', flavour: 'Four walls, three of them load-bearing.',
      req: has('timber', 3), play: (g) => { g.gain('timber', -3); g.build('hut'); g.drawCards(1); } },
    buildField: { kind: 'village', office: 'clerk', tier: 'common', act: 2, name: 'Plough a Field', cost: 1, icon: '🌾', text: '2 timber: a field. +3 grain each season.', flavour: 'The soil is mostly rocks, and the rocks are mostly opinions.',
      req: has('timber', 2), play: (g) => { g.gain('timber', -2); g.build('field'); } },
    buildWorkshop: { kind: 'village', tier: 'special', act: 2, name: 'Build the Grail Workshop', cost: 2, icon: '⚒️', text: '4 timber, 2 coin. Unlocks Grail work. Adds 2 Hammer at It. Exhaust.', flavour: 'Every great idea needs a shed.', exhaust: true,
      req: all(has('timber', 4), has('coin', 2)), play: (g) => { g.gain('timber', -4); g.gain('coin', -2); g.build('workshop'); g.addCard('hammer'); g.addCard('hammer'); } },
    hammer: { kind: 'village', office: 'worklate', tier: 'basic', act: 2, name: 'Hammer at It', cost: 1, icon: '🔨', text: '1 timber: +1 Grail work.', flavour: 'Clang. Clang. Clang. Close enough.',
      req: all((g) => (g.buildings.workshop ? null : 'Needs the Grail Workshop.'), has('timber', 1)), play: (g) => { g.gain('timber', -1); g.addProgress(1); } },
    masterwork: { kind: 'village', office: 'takecredit', tier: 'rare', act: 2, name: 'Masterwork', cost: 2, icon: '✨', text: '3 coin: +2 Grail work.', flavour: 'Your hands remember a cup they have never touched.', valuable: true,
      req: all((g) => (g.buildings.workshop ? null : 'Needs the Grail Workshop.'), has('coin', 3)), play: (g) => { g.gain('coin', -3); g.addProgress(2); } },
    market: { kind: 'village', office: 'lunch', tier: 'common', act: 2, name: 'Market Day', cost: 1, icon: '🪙', text: '+1 coin per follower (at least 1).', flavour: 'Selling turnips to people who also grow turnips.',
      play: (g) => g.gain('coin', Math.max(1, Math.min(6, g.followers.length)), 'village') },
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

    crowd: { kind: 'village', office: 'crowd', tier: 'common', name: 'Whip Up the Crowd', cost: 1, icon: '🔥', text: 'For each other card played this turn: +1 grain and +1 timber.', officeText: 'For each other card played this turn: +1 favour and +2 credit.', flavour: 'Momentum is just a mob with a plan.',
      play: (g) => { const n = (g.tf.count || 1) - 1; if (!n) return g.float('Nobody is whipped up yet.', 'center'); if (g.act === 3) { g.favour += n; g.credit = Math.min(100, g.credit + 2 * n); g.float(`+${n} favour, +${2 * n} credit`, 'table'); } else { g.gain('grain', n, 'village'); g.gain('timber', n, 'village'); } } },
    pilgrimage: { kind: 'village', office: 'footnote', tier: 'common', act: 2, name: 'Pilgrimage', cost: 1, icon: '🥾', text: '+1 Vision per 2 followers (up to 4).', flavour: 'A long walk to a place where a cup might once have been.',
      play: (g) => g.addVision(Math.max(1, Math.min(4, Math.floor(g.followers.length / 2)))) },
    alchemy: { kind: 'village', office: 'alchemy', tier: 'rare', name: 'Lessons Learned', cost: 1, icon: '⚗️', text: 'Exhaust every curse in your hand. Each one: +2 resolve, +2 coin, draw 1.', officeText: 'Exhaust every curse in your hand. Each one: +2 resolve, +2 favour, draw 1.', flavour: 'Every mistake is a learning opportunity, according to the man who made them all.',
      play: (g) => { const cs = g.hand.filter((c) => GP.CARDS[c.key].kind === 'curse'); if (!cs.length) return g.float('No curses in hand. Wasted wisdom.', 'center'); for (const c of cs) { g.hand = g.hand.filter((x) => x !== c); g.deck = g.deck.filter((x) => x !== c); g.exhausted.push(c); } const n = cs.length; g.heal(2 * n); if (g.act === 3) g.favour += 2 * n; else g.gain('coin', 2 * n); g.say(`Lessons learned from ${n} mistake${n > 1 ? 's' : ''}.`, 'good'); g.drawCards(n); } },

    // ---------- the seizure (special choice cards) ----------
    sign: { kind: 'choice', tier: 'special', name: 'Sign the Acquisition Form', cost: 0, icon: '🖋️', text: '+3 favour at the office. The King is pleased (+2 patience).', flavour: 'In triplicate. With a quill they charge you for.' },
    protest: { kind: 'choice', tier: 'special', name: 'Protest Loudly', cost: 0, icon: '😤', text: '+15 credit. -2 favour. -2 patience.', flavour: 'It was your idea, and the town square will hear about it.' },
    hide: { kind: 'choice', tier: 'special', name: 'Hide the Original Sketch', cost: 0, icon: '📜', text: 'Your heir inherits the Original Sketch card: undo one change request.', flavour: 'Rolled up inside a turnip. Nobody searches turnips.' },

    // ---------- office ----------
    object: { kind: 'office', tier: 'basic', name: 'Object', cost: 1, icon: '✋', target: true, text: 'Refuse a change request. -2 favour, -1 patience.', flavour: '"With the greatest respect..." (no respect)',
      req: (g, t) => needCR(g, t) || (g.freeNo() ? null : favour(2)(g)), play: (g, cr) => { if (g.freeNo()) { g.tf.sayno = true; g.float('Free refusal (Committee for Saying No)', 'table', '#9be07a'); } else { g.favour -= 2; g.patience -= 1; } g.resolveCR(cr, 'refused'); } },
    nod: { kind: 'office', tier: 'basic', name: 'Nod Along', cost: 0, icon: '🙂', target: true, text: 'Accept a change request. +2 favour.', flavour: 'You have learned to nod in a way that means nothing.',
      req: needCR, play: (g, cr) => { g.favour += 2; g.resolveCR(cr, 'accepted'); } },
    group: { kind: 'office', tier: 'basic', name: 'Refer to a Working Group', cost: 1, icon: '👥', target: true, text: 'Defer a change request to the next meeting. It comes back bigger. +1 favour.', flavour: 'Everyone loves a working group. It will report back.',
      req: needCR, play: (g, cr) => { g.favour += g.has('wgwg') ? 3 : 1; g.resolveCR(cr, 'deferred'); } },
    worklate: { kind: 'office', tier: 'basic', name: 'Work Late', cost: 1, icon: '🕯️', text: '+1 Grail work. Last card of the meeting? +1 more.', flavour: 'The candle budget has been cut, so you work in the dark.',
      play: (g) => g.addProgress(g.energy === 0 ? 2 : 1) },
    lunch: { kind: 'office', tier: 'basic', name: 'Lunch with a Rival', cost: 1, icon: '🍷', text: '+3 favour.', flavour: 'You pay. They remember. Mostly the first part.',
      play: (g) => { g.favour += 3; g.float('+3 favour', 'table'); } },
    precedent: { kind: 'office', tier: 'common', name: 'Cite Precedent', cost: 1, icon: '📚', target: true, text: 'Refuse a change request for free. Exhaust.', flavour: '"As per the Cup Statute of 1066..." (there is no such statute)', exhaust: true,
      req: needCR, play: (g, cr) => g.resolveCR(cr, 'refused', true) },
    takecredit: { kind: 'office', tier: 'common', name: 'Take Credit', cost: 2, icon: '🏅', text: '+12 credit. -1 favour.', flavour: 'Present the idea back to the King, slowly, in his own words.',
      play: (g) => { g.credit = Math.min(100, g.credit + 12); g.favour -= 1; g.float('+12 credit', 'table'); } },
    footnote: { kind: 'office', tier: 'common', name: 'Sign Your Name, Small', cost: 0, icon: '✍️', text: '+5 credit. Draw 1.', flavour: 'Bottom left corner of every page. Tiny. Relentless.',
      play: (g) => { g.credit = Math.min(100, g.credit + 5); g.float('+5 credit', 'table'); g.drawCards(1); } },
    flatter: { kind: 'office', tier: 'common', name: 'Flatter the King', cost: 1, icon: '👑', text: '+2 patience, +2 favour.', flavour: '"Your Majesty\'s chin is especially regal today."',
      play: (g) => { g.patience += 2; g.favour += 2; g.float('+2 patience, +2 favour', 'throne'); } },
    memo: { kind: 'office', tier: 'common', name: 'Circulate a Memo', cost: 0, icon: '📨', text: 'Draw 2.', flavour: 'Nobody reads memos. That is their power.',
      play: (g) => g.drawCards(2) },
    clerk: { kind: 'office', tier: 'rare', name: 'Delegate to a Clerk', cost: 1, icon: '🧾', text: '3 favour: hire a clerk. +1 Grail work every meeting.', flavour: 'Delegation: doing nothing, but on purpose.',
      req: favour(3), play: (g) => { g.favour -= 3; g.clerks++; g.float('A clerk is hired', 'table'); } },
    minutes: { kind: 'office', tier: 'rare', name: 'Doctor the Minutes', cost: 1, icon: '🖊️', target: true, text: '3 favour: refuse a change request and +5 credit. Exhaust.', flavour: 'The minutes now record that everyone agreed with you, enthusiastically.', exhaust: true,
      req: all(needCR, favour(3)), play: (g, cr) => { g.favour -= 3; g.credit = Math.min(100, g.credit + 5); g.resolveCR(cr, 'refused', true); } },
    order: { kind: 'office', tier: 'common', name: 'Point of Order', cost: 0, icon: '🔔', target: true, text: 'Defer a change request. It comes back the same size.', flavour: 'Nobody knows the rules well enough to argue.',
      req: needCR, play: (g, cr) => { g.resolveCR(cr, 'deferred'); const d = g.deferred[g.deferred.length - 1]; if (d) d.sev -= g.has('wgwg') ? 0 : 1; } },
    hack: { kind: 'office', tier: 'special', name: 'Hack the Scrying Call', cost: 1, icon: '🔮', text: 'Scrying-mirror meetings only. Make yourself Host: every rival committee is muted (-5 quorum), +3 favour, +6 credit, and the first agenda item drops off the call (deferred, same size).', flavour: 'The password was "grail123". It is always "grail123".',
      req: (g) => (g.room().online ? null : 'Only works in a scrying-mirror meeting. Here you would just be shouting at a crystal ball.'),
      play: (g) => { g.say('You make yourself Host. The rivals are muted mid-sentence.', 'good'); g.float('YOU ARE NOW THE HOST', 'table', '#9be07a'); for (const r of g.rivals()) g.hitCommittee(r, 5); g.favour += 3; g.credit = Math.min(100, g.credit + 6); const cr = g.agenda[0]; if (cr) { g.resolveCR(cr, 'deferred'); const d = g.deferred[g.deferred.length - 1]; if (d) d.sev -= g.has('wgwg') ? 0 : 1; } } },
    original: { kind: 'office', tier: 'special', name: 'Unroll the Original Sketch', cost: 1, icon: '📜', text: 'Undo the most recent change to the Grail. Exhaust.', flavour: 'It still smells of turnip.', exhaust: true,
      req: (g) => (g.muts.length ? null : 'Nothing to undo yet.'), play: (g) => g.undoMutation() },
  };

  // The office meets in a different room each time. Some meetings are online, on the Royal Scrying Call.
  GP.ROOMS = {
    1: { key: 'hall', name: 'The Great Hall', online: false, sub: 'In person. Everyone brought a quill. Nobody brought an agenda.' },
    2: { key: 'scry', name: 'The Royal Scrying Call', online: true, sub: 'Online, by scrying mirror. "Canst everyone see my scroll?"' },
    3: { key: 'openplan', name: 'Open-Plan Scriptorium', online: false, sub: 'In person. Hot-desking: someone has taken your stool.' },
    4: { key: 'hybrid', name: 'Hybrid Moot', online: true, sub: 'Half the council is in a crystal ball. The other half talks over them.' },
    5: { key: 'garden', name: 'Away-Day in the Castle Garden', online: false, sub: 'In person. Trust falls, flipcharts, and mead.' },
  };
  GP.SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

  GP.STARTER = {
    // every act starts a fresh deck, plus a pack you open
    village: ['forage', 'forage', 'chop', 'chop', 'rant', 'rant', 'dream'],
    village2: ['forage', 'chop', 'chop', 'market', 'firewood', 'buildWorkshop', 'buildField'],
    // The heir's office deck is the family deck translated (see each card's office:), plus these.
    office: ['nod', 'nod', 'group', 'object'],
  };

  GP.REWARD_POOL = {
    // Act I is about the dream (Vision, followers); Act II about building (timber, coin, Grail work). Few cards are shared.
    1: ['sermon', 'sketch', 'windfall', 'buildHut', 'midnight'],
    2: ['buildHut', 'buildField', 'masterwork', 'market', 'firewood', 'feast', 'craftsman', 'elder', 'pilgrimage', 'crowd', 'alchemy'],
    3: ['precedent', 'takecredit', 'footnote', 'flatter', 'memo', 'clerk', 'minutes', 'order', 'alchemy', 'crowd'],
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
  GP.AGENDA_SIZE = [1, 1, 1, 1, 1]; // one new change request per meeting: fewer, bigger decisions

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
    gossip: { kind: 'curse', tier: 'curse', name: 'Gossip', cost: null, icon: '🗣️', office: 'gossip', text: 'Unplayable. End of turn in hand: -2 resolve.', officeText: 'Unplayable. End of turn in hand: -2 favour.', flavour: 'They say you talk to cups.', endInHand: (g) => { if (g.act === 3) { g.favour -= 2; g.float('-2 favour (Gossip)', 'table', '#ff9b8a'); } else g.hurt(2, 'Gossip'); } },
    debt: { kind: 'curse', tier: 'curse', name: 'Debt', cost: 1, icon: '📉', office: 'debt', text: 'Pay 2 coin to clear it. End of turn in hand: -1 coin, -1 resolve.', officeText: 'Pay 2 favour to clear it. End of turn in hand: -1 resolve.', flavour: 'The Abbey charges interest in prayers and coin.', exhaust: true,
      req: (g) => (g.act === 3 ? (g.favour >= 2 ? null : 'Needs 2 favour.') : g.res.coin >= 2 ? null : 'Needs 2 coin.'),
      play: (g) => { if (g.act === 3) g.favour -= 2; else g.res.coin -= 2; g.float('Debt paid', 'center', '#9be07a'); },
      endInHand: (g) => { if (g.res.coin) g.res.coin--; g.hurt(1, 'Debt'); } },
    plaguerat: { kind: 'curse', tier: 'curse', name: 'Plague Rat', cost: null, icon: '🐀', office: 'paperwork', text: 'Unplayable. End of turn in hand: -2 grain, -1 resolve.', flavour: 'He has a name. It is Gerald.', endInHand: (g) => { g.res.grain = Math.max(0, g.res.grain - 2); g.hurt(1, 'Plague Rat'); } },
    grudge: { kind: 'curse', tier: 'curse', name: 'Grudge', cost: null, icon: '😠', office: 'grudge', text: 'Unplayable. End of turn in hand: -2 resolve. Follows you between acts.', flavour: 'Somebody wrote your name in a small book.', endInHand: (g) => g.hurt(2, 'Grudge') },
    doubt: { kind: 'curse', tier: 'curse', name: 'Doubt', cost: null, icon: '😟', office: 'doubt', text: 'Unplayable. End of turn in hand: -1 resolve.', flavour: 'What if it was just a dream about a cup?', endInHand: (g) => g.hurt(1, 'Doubt') },
    paperwork: { kind: 'curse', tier: 'curse', name: 'Paperwork', cost: 1, icon: '🗂️', office: 'paperwork', text: 'Spend 1 to file it away (exhaust). End of turn in hand: -1 resolve.', officeText: 'Spend 1 to file it away (exhaust). End of turn in hand: -1 King\'s patience.', flavour: 'Form 7b, in triplicate, about Form 7a.', exhaust: true,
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
    midnight: [5, 5], hack: [6, 0], crowd: [5, 0], pilgrimage: [0, 4], alchemy: [0, 5], order: [0, 3], bet: [6, 0], moonshine: [0, 3], borrow: [0, 2], burn: [5, 0], confess: [0, 6],
    object: [5, 0], nod: [0, 4], group: [0, 3], worklate: [3, 0], lunch: [0, 5], precedent: [8, 0], takecredit: [6, 0], footnote: [2, 0],
    flatter: [0, 6], clerk: [2, 0], minutes: [6, 0], original: [10, 0], leak: [5, 0], feastleak: [0, 4], overpromise: [4, 0], underthecart: [6, 0], shred: [0, 3],
  };
  for (const k in COMBAT) { GP.CARDS[k].hit = COMBAT[k][0]; GP.CARDS[k].guard = COMBAT[k][1]; }

  GP.REWARD_POOL[1].push('bet', 'borrow', 'confess');
  GP.REWARD_POOL[2].push('moonshine', 'burn');
  GP.REWARD_POOL[3].push('leak', 'feastleak', 'overpromise', 'underthecart', 'shred');

  // Bosses. intents cycle in order; you always see the next one.
  GP.BOSSES = {
    elder: { name: 'Elder Dunstan of Lower Muckford', short: 'Elder Dunstan', sub: 'the village idiot, promoted', sprite: 'oaf', hp: 12, act: 1,
      intro: 'Elder Dunstan of Lower Muckford, the village next door, has decided your cup is his idea. He cannot spell "cup". He is here to argue about it.\n\nEvery bit of scheming you let slide makes him stronger now.',
      meet: 'Meet your rival: Elder Dunstan of Lower Muckford, the village next door. He once lost an argument to a duck. He has heard about your dream and decided it was his idea.\n\nEvery season he schemes. Everything he gets away with, he brings to your final showdown. Drag ⚔ cards onto him to undo it.',
      jokes: ['tried to milk a bull. Twice.', 'is building a Grail out of mud. It dissolved.', 'told your followers the sky is a lid.', 'counted his fingers, got eleven, and is very proud.', 'challenged a scarecrow to a duel, and lost.', 'is telling everyone your cup is a hat.', 'ate the map to Jerusalem.'],
      intents: [
        { type: 'attack', n: 4, text: 'Explains that the sky is a lid' },
        { type: 'curse', key: 'doubt', n: 2, text: 'Plants Doubt' },
        { type: 'attack', n: 7, text: 'Shouts about proper cups' },
        { type: 'drain', res: 'grain', n: 3, text: 'Eats your berries' },
      ] },
    collector: { name: 'The Reeve of Sinisterby', short: 'Sinisterby', sub: 'the left-handed village', sprite: 'lefty', hp: 14, act: 2,
      intro: 'Sinisterby, where everyone is left-handed and proud of it, has built its own Grail. It pours upwards. Their Reeve has come to prove theirs is the real one, before the King hears of either.\n\nEvery bit of scheming you let slide makes him stronger now.',
      meet: 'Meet your new rival: Sinisterby, the left-handed village over the hill, and its Reeve. They hold their spoons wrong on purpose. They have started building their own Grail, and it pours upwards.\n\nThey scheme every season. Drag ⚔ cards onto them to undo it.',
      jokes: ['Sinisterby is building a backwards Grail. It pours upwards.', 'They wrote your name in mirror-writing on every barn.', 'Their left-handed scythes cut your hedges, from the wrong side.', 'Sinisterby declared right hands "a passing fad".', 'Their smiths poached your timber, left-handedly.', 'They stitched a banner: GRAIL (BUT LEFTIER).', 'They sent a letter. It only makes sense in a mirror.'],
      intents: [
        { type: 'drain', res: 'coin', n: 99, text: 'Charges a left-hand toll' },
        { type: 'attack', n: 6, text: 'Mocks your right hand' },
        { type: 'curse', key: 'debt', n: 1, text: 'Sends a bill, written backwards' },
        { type: 'attack', n: 8, text: 'Throws a left hook' },
        { type: 'curse', key: 'paperwork', n: 2, text: 'Hands you mirror-written forms' },
      ] },
    chancellor: { name: 'Lord Konstantin Betko', short: 'Lord Betko', sub: 'posh, corrupt, and in charge of the Unveiling', sprite: 'posh', hp: 18, act: 3,
      intro: 'Lord Konstantin Betko has never done a day of work, but his hair has. At the Grand Unveiling he stands between you and the cloth, ready to unveil it himself, with some last-minute improvements. Win, or he takes all the credit.',
      meet: 'Meet Lord Konstantin Betko: Keeper of the Royal Grail Budget, Chairman of four committees, owner of the finest hair in the kingdom. It takes two servants and a jar of goose fat to hold it up. He has never finished a sentence that did not end in "for my cousin".\n\nHe schemes at every meeting. Everything he gets away with, he brings to the Grand Unveiling. Drag ⚔ cards onto him to undo it.',
      jokes: ['had his quiff re-lacquered at the Crown\'s expense.', 'gave the Contract for Cups to his cousin.', 'moved the Grail budget into a "consultancy" he owns.', 'asked if the Grail could be renamed the Betko Cup.', 'billed the Treasury for four hundred combs.', 'lost a vote, then found it again under his hair.', 'brought his own mirror to the meeting. Looked in it the whole time.'],
      intents: [
        { type: 'cr', text: 'Proposes a last-minute change' },
        { type: 'attack', n: 7, text: 'Questions your competence' },
        { type: 'curse', key: 'paperwork', n: 2, text: 'Demands the forms, again' },
        { type: 'attack', n: 10, text: 'Gives a speech about his hair' },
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
    { key: 'offsite', acts: [3], title: 'A Strategy Offsite Is Announced', text: 'Three days in a castle to "align on the vision". Attendance is voluntary, and the vision will be aligned with or without you.',
      options: [
        { label: 'Attend', text: '-4 resolve, +3 favour. You keep it small.', go: (g) => { g.hurt(4, 'the offsite'); g.favour += 3; } },
        { label: 'Skip it', text: 'The Strategy Offsite forms as a rival committee.', go: (g) => g.addCommittee('offsite') },
      ] },
    { key: 'newcouncil', acts: [2], title: 'The Neighbours Want a Say', text: 'The next village over has heard about your Grail and would like to be consulted. Regularly.',
      options: [
        { label: 'Invite them in', text: 'Gain a free Charter: Village Council card.', go: (g) => g.addCard('ch_council') },
        { label: 'Ignore them', text: 'They gossip about you. Add a Gossip to your deck.', go: (g) => g.addCurse('gossip', 'The neighbours talk.') },
      ] },
    { key: 'whisper', acts: [3], title: 'Office Gossip', text: 'There is a rumour going around that the Grail was somebody else\'s idea. It is true. It was yours.',
      options: [
        { label: 'Spread it', text: '+8 credit. Add a Gossip.', go: (g) => { g.credit = Math.min(100, g.credit + 8); g.addCurse('gossip'); } },
        { label: 'Stay professional', text: '+4 resolve.', go: (g) => g.heal(4) },
      ] },
  ];

  // ---------- v0.5: committees ----------
  // Committees sit on the table and act every turn. Yours are engines; rivals drive drift and curses.
  // Rival committees have hp (their quorum). Argue (⚔) them down, vote them out, defund them, or take them over.
  const per = (n, f) => (g, c) => { c.t = (c.t || 0) + 1; if (c.t % n === 0) f(g, c); };
  GP.COMMITTEES = {
    // yours
    dreamers: { side: 'you', name: 'Circle of Dreamers', icon: '🌙', office: 'ethics', text: 'Each turn: +1 Vision, and +3 🛡 against Trouble or a boss.', flavour: 'They meet at night and agree about everything.',
      end: (g) => { if (g.act < 3) g.addVision(1); }, start: (g) => { if (g.fight || g.trouble) g.guard += 3; } },
    council: { side: 'you', name: 'Village Council', icon: '🏛️', office: 'tea', text: 'Each turn: +2 grain, +1 resolve.', flavour: 'Minutes are taken by the only person who can write.',
      end: (g) => { g.res.grain += 2; g.heal(1); } },
    mill: { side: 'you', name: 'Mill Guild', icon: '⚙️', office: 'pr', text: 'Each turn: +1 coin, and every field makes +1 more grain.', flavour: 'Grinding, mostly each other.',
      end: (g) => { g.res.coin += 1; g.res.grain += g.buildings.field; } },
    debate: { side: 'you', name: 'Debating Society', icon: '🗯️', office: 'debate', text: 'Each turn: 3 ⚔ at the boss or Trouble (else the weakest rival).', flavour: 'Undefeated, mainly because nobody else turns up.',
      end: (g) => g.autoHit(3, 'Debating Society') },
    steering: { side: 'you', name: 'Steering Committee', icon: '🧭', office: 'steering', text: 'The first card you play each turn costs 0.', flavour: 'It steers. Where is not in its remit.' },
    ethics: { side: 'you', name: 'Ethics Board', icon: '⚖️', office: 'ethics', text: 'Start of turn: burn one curse in your hand.', flavour: 'Shocked, every week, by something new.',
      start: (g) => { const c = g.hand.find((x) => GP.CARDS[x.key].kind === 'curse'); if (c) { g.burn(c); } } },
    sayno: { side: 'you', name: 'Committee for Saying No', icon: '🙅', office: 'sayno', text: 'Your first Object each meeting costs no favour or patience.', flavour: 'Its mission statement is one word long.' },
    wgwg: { side: 'you', name: 'Working Group on Working Groups', icon: '♾️', office: 'wgwg', text: 'Deferred items come back the same size. Deferring gives +2 more favour.', flavour: 'It has been reviewing itself since 1309.' },
    cups: { side: 'you', name: 'Subcommittee on Cups', icon: '🏆', office: 'cups', text: 'Each turn: +1 Grail work (needs the Workshop before the office). Every 3rd turn: adds Paperwork.', flavour: 'Finally, specialists.',
      end: (g, c) => { if (g.act === 3 || g.buildings.workshop) g.addProgress(1); per(3, (gg) => gg.addCurse('paperwork', 'The Subcommittee on Cups filed a report.'))(g, c); } },
    pr: { side: 'you', name: 'Department of Credit', icon: '📯', office: 'pr', text: 'Each meeting: +4 credit. Before that: +1 coin each turn.', flavour: 'It exists to remind people whose idea it was.',
      end: (g) => { if (g.act === 3) { g.credit = Math.min(100, g.credit + 4); g.float('+4 credit', 'table'); } else g.res.coin += 1; } },
    tea: { side: 'you', name: 'Tea Rota', icon: '🫖', office: 'tea', text: 'Each turn: +1 favour (office) and +2 resolve.', flavour: 'The most powerful body in the kingdom.',
      end: (g) => { if (g.act === 3) g.favour += 1; g.heal(2); } },

    // rivals
    tithe: { side: 'rival', hp: 12, name: 'Abbey Tithe Board', icon: '⛪', text: 'Each turn: -2 grain, -1 coin.', flavour: 'God wants ten percent. The Abbot wants the rest.', takeover: 'council',
      end: (g) => { g.res.grain = Math.max(0, g.res.grain - 2); g.res.coin = Math.max(0, g.res.coin - 1); } },
    gossips: { side: 'rival', hp: 10, name: 'The Gossip Circle', icon: '🗣️', text: 'Every 3rd turn: adds a Gossip to your deck.', flavour: 'They meet at the well. They know.', takeover: 'tea',
      end: per(3, (g) => g.addCurse('gossip', 'The Gossip Circle has been talking.')) },
    oldelders: { side: 'rival', hp: 14, name: 'Old Village Elders', icon: '👴', text: 'Every 3rd turn: adds Doubt to your deck.', flavour: 'They have seen many madmen. You are their favourite.', takeover: 'dreamers',
      end: per(3, (g) => g.addCurse('doubt', 'The Old Elders sigh at you.')) },
    riskboard: { side: 'rival', hp: 16, name: "Pettifog's Risk Board", icon: '⚠️', text: 'Each meeting: every agenda item grows by 1 drift.', flavour: 'Everything is a risk. Especially you.', takeover: 'sayno',
      meeting: (g) => { for (const cr of g.agenda) cr.sev++; if (g.agenda.length) g.say('The Risk Board assesses the agenda. Everything on it got riskier.', 'bad'); } },
    audit: { side: 'rival', hp: 14, name: 'The Audit Office', icon: '🔍', text: 'Every 2nd turn: adds Paperwork to your deck.', flavour: 'It audits the audits.', takeover: 'ethics',
      end: per(2, (g) => g.addCurse('paperwork', 'The Audit Office requests a form.')) },
    brand: { side: 'rival', hp: 12, name: 'Brand Council', icon: '🛡️', text: 'Each turn: -4 credit.', flavour: 'It owns the colour red.', takeover: 'pr',
      end: (g) => { g.credit = Math.max(0, g.credit - 4); g.float('-4 credit (Brand Council)', 'table', '#ff9b8a'); } },
    offsite: { side: 'rival', hp: 18, name: 'Strategy Offsite', icon: '🧳', text: 'Each meeting: every change request on the agenda grows by 1 drift.', flavour: 'Held in a castle. Nobody has returned.', takeover: 'steering',
      meeting: (g) => { for (const cr of g.agenda) cr.sev++; g.say('The Strategy Offsite makes every agenda item bigger.', 'bad'); } },
    lastminute: { side: 'rival', hp: 10, name: 'Subcommittee on Last-Minute Changes', icon: '⏰', text: 'Shields the Chancellor. While it sits, he raises change requests.', flavour: 'It meets five minutes before everything.', shield: true, takeover: 'wgwg' },
    forms: { side: 'rival', hp: 10, name: 'Subcommittee on Forms', icon: '📋', text: 'Shields the Chancellor. While it sits, he hands out Paperwork.', flavour: 'Its forms have forms.', shield: true, takeover: 'ethics' },
  };
  GP.SEATS = 3;

  const seat = (g) => (g.yours().length < GP.SEATS ? null : `All ${GP.SEATS} seats are taken.`);
  const charter = (key, cost, extra) => Object.assign({ kind: 'village', tier: 'rare', cost, icon: '📜', name: 'Charter: ' + GP.COMMITTEES[key].name, text: 'Seat the ' + GP.COMMITTEES[key].name + '. ' + GP.COMMITTEES[key].text, flavour: GP.COMMITTEES[key].flavour, charter: key, exhaust: true,
    req: seat, play: (g) => g.addCommittee(key) }, extra || {});
  const needRival = (g, t) => (t && t.side === 'rival' ? null : 'Drop this on a rival committee.');
  Object.assign(GP.CARDS, {
    ch_dreamers: charter('dreamers', 1, { office: 'ch_ethics' }),
    ch_council: charter('council', 1, { act: 2, office: 'ch_tea' }),
    ch_mill: charter('mill', 1, { act: 2, office: 'ch_pr' }),
    ch_debate: charter('debate', 2, { office: 'ch_debate' }),
    ch_steering: charter('steering', 1, { office: 'ch_steering' }),
    ch_ethics: charter('ethics', 1, { kind: 'office' }),
    ch_sayno: charter('sayno', 1, { kind: 'office' }),
    ch_wgwg: charter('wgwg', 1, { kind: 'office' }),
    ch_cups: charter('cups', 1, { kind: 'office' }),
    ch_pr: charter('pr', 1, { kind: 'office' }),
    ch_tea: charter('tea', 1, { kind: 'office' }),
    // working the table
    convene: { kind: 'village', office: 'convene', tier: 'common', name: 'Convene', cost: 1, icon: '🔔', text: 'All your committees act now.', flavour: 'Everyone bring a chair.',
      play: (g) => g.convene() },
    quorum: { kind: 'village', office: 'quorum', tier: 'common', name: 'Quorum', cost: 1, icon: '🙋', text: '4 ⚔ for each committee you have, at a rival or the boss.', flavour: 'All in favour? All of you. Lovely.', rival: true,
      play: (g, t) => g.hitTarget(4 * g.yours().length, t) },
    vote: { kind: 'office', tier: 'common', name: 'Call a Vote', cost: 1, icon: '🗳️', target: 'rival', text: 'Dissolve a rival committee. Costs favour equal to a third of its quorum.', flavour: 'Ayes to the left. Nobody move.',
      req: (g, t) => needRival(g, t) || (g.favour >= Math.ceil(t.hp / 3) ? null : `Needs ${Math.ceil(t.hp / 3)} favour.`), play: (g, t) => { g.favour -= Math.ceil(t.hp / 3); g.dissolve(t, 'voted out'); } },
    rally: { kind: 'village', office: 'vote', tier: 'common', name: 'Rally the Villagers', cost: 1, icon: '🔥', target: 'rival', text: 'Dissolve a rival committee if you have followers equal to a third of its quorum.', flavour: 'Torches optional. Pitchforks encouraged.',
      req: (g, t) => needRival(g, t) || (g.followers.length >= Math.ceil(t.hp / 3) ? null : `Needs ${Math.ceil(t.hp / 3)} followers.`), play: (g, t) => g.dissolve(t, 'chased out of town') },
    defund: { kind: 'village', office: 'defund', tier: 'common', name: 'Cut Their Budget', cost: 1, icon: '✂️', target: 'rival', text: '2 favour: a rival committee loses 8 quorum.', flavour: 'Their biscuits are the first to go.',
      req: (g, t) => needRival(g, t) || (g.act === 3 ? (g.favour >= 2 ? null : 'Needs 2 favour.') : g.res.coin >= 2 ? null : 'Needs 2 coin.'),
      play: (g, t) => { if (g.act === 3) g.favour -= 2; else g.res.coin -= 2; g.hitCommittee(t, 8); } },
    coopt: { kind: 'village', office: 'coopt', tier: 'rare', name: 'Take It Over', cost: 2, icon: '🎩', target: 'rival', text: 'A rival committee with 8 quorum or less becomes yours (needs a free seat).', flavour: 'Same people, new letterhead.',
      req: (g, t) => needRival(g, t) || (t.hp <= 8 ? (seat(g)) : 'Its quorum is still above 8.'), play: (g, t) => g.takeOver(t) },
    poach: { kind: 'village', office: 'poach', tier: 'common', name: 'Poach a Member', cost: 0, icon: '🪝', target: 'rival', text: 'A rival committee loses 4 quorum. +2 favour.', flavour: 'We have better biscuits.',
      req: needRival, play: (g, t) => { g.hitCommittee(t, 4); if (g.act === 3) g.favour += 2; else g.addFollower('peasant', 'defected from a rival committee.'); } },
  });
  for (const k of ['vote', 'defund', 'coopt', 'poach', 'convene', 'quorum']) if (!GP.CARDS[k].office || GP.CARDS[k].kind === 'office') GP.CARDS[k].office = k;
  GP.CARDS.vote.office = 'vote'; GP.CARDS.rally.office = 'vote';
  Object.assign(COMBAT, { convene: [0, 3], quorum: [0, 0], vote: [0, 0], rally: [0, 0], defund: [0, 0], coopt: [0, 0], poach: [0, 0] });
  for (const k in GP.CARDS) if (GP.CARDS[k].charter) { GP.CARDS[k].hit = 0; GP.CARDS[k].guard = 3; }

  GP.REWARD_POOL[1].push('ch_dreamers', 'ch_debate', 'convene');
  GP.REWARD_POOL[2].push('ch_council', 'ch_mill', 'ch_steering', 'convene');
  GP.REWARD_POOL[3].push('ch_ethics', 'ch_sayno', 'ch_wgwg', 'ch_cups', 'ch_pr', 'ch_tea', 'ch_steering', 'convene', 'quorum', 'vote', 'defund', 'coopt', 'poach');
  // ---------- v0.10: Trouble ----------
  // Every season (and every meeting) one Trouble turns up. It strikes at the end of the season unless you deal with it.
  // Drag a card onto it to FIGHT: the card's ⚔ drives it off, its 🛡 blocks the harm. Tapping a card instead uses its normal effect.
  // hp 0 = can't be driven off, only blocked. dmg 0 = harmless, but its "fail" still happens unless you drive it off.
  const lose = (k, n) => (g) => { const l = Math.min(g.res[k], n); if (l) { g.res[k] -= l; g.float(`-${l} ${k}`, 'center', '#ff9b8a'); } };
  const vis = (n) => (g) => { if (n > 0) g.addVision(n); else if (g.vision > 0) { g.vision = Math.max(0, g.vision + n); g.float(`${n} vision`, 'sky', '#ff9b8a'); } };
  const fav = (n) => (g) => { g.favour += n; g.float(`${n > 0 ? '+' : ''}${n} favour`, 'table', n > 0 ? '#9be07a' : '#ff9b8a'); };
  const cred = (n) => (g) => { g.credit = Math.max(0, Math.min(100, g.credit + n)); g.float(`${n > 0 ? '+' : ''}${n} credit`, 'table', n > 0 ? '#9be07a' : '#ff9b8a'); };
  GP.TROUBLES = {
    // act 1: the exile
    goat: { acts: [1], name: 'A Goat Eats Your Sketches', icon: '🐐', hp: 3, dmg: 4, failText: '-1 Vision', winText: '+2 grain (goat milk)', fail: vis(-1), win: (g) => g.gain('grain', 2) },
    wolves: { acts: [1, 2], name: 'Wolves at the Hut', icon: '🐺', hp: 5, dmg: 6, failText: '-2 grain', winText: '+2 grain', fail: lose('grain', 2), win: (g) => g.gain('grain', 2) },
    hecklers: { acts: [1], name: 'Hecklers from Your Old Village', icon: '🍅', hp: 4, dmg: 5, failText: '-1 Vision', winText: '+1 Vision', fail: vis(-1), win: vis(1) },
    rain: { acts: [1, 2], name: 'Endless Rain', icon: '🌧️', hp: 0, dmg: 6, failText: '-1 timber', winText: '', fail: lose('timber', 1), win: () => {} },
    doom: { acts: [1], name: 'A Doom-Monger', icon: '💀', hp: 6, dmg: 5, failText: 'a Doubt joins your deck', winText: '+2 Vision', fail: (g) => g.addCurse('doubt', 'The Doom-Monger got to you.'), win: vis(2) },
    frost: { acts: [1, 2], season: 'Winter', name: 'Bitter Frost', icon: '❄️', hp: 0, dmg: 7, failText: '-2 grain', winText: '', fail: lose('grain', 2), win: () => {} },
    // act 2: the village
    bandits: { acts: [2], name: 'Bandits on the Road', icon: '🗡️', hp: 7, dmg: 5, failText: '-3 coin', winText: '+3 coin', fail: lose('coin', 3), win: (g) => g.gain('coin', 3) },
    fire: { acts: [2], name: 'Fire in the Thatch', icon: '🔥', hp: 0, dmg: 8, failText: '-2 timber', winText: '', fail: lose('timber', 2), win: () => {} },
    children: { acts: [2], name: 'Children in the Workshop', icon: '🧒', hp: 4, dmg: 4, failText: '-1 Grail work', winText: '+2 timber', fail: (g) => { if (g.progress > 0) { g.progress--; g.float('-1 Grail work', 'workshop', '#ff9b8a'); } }, win: (g) => g.gain('timber', 2) },
    pigs: { acts: [2], name: 'The Pigs Have Escaped', icon: '🐖', hp: 5, dmg: 5, failText: '-3 grain', winText: '+3 grain', fail: lose('grain', 3), win: (g) => g.gain('grain', 3) },
    conman: { acts: [2], name: 'A Con Man Selling "Shares"', icon: '🎩', hp: 6, dmg: 0, failText: 'a follower runs off with him', winText: '+3 coin', fail: (g) => { if (g.followers.length > 1) { const f = g.followers.pop(); g.say(`${f.name} bought a share and left to "manage the investment".`, 'bad'); g.fx.push({ type: 'leave', id: f.id }); } }, win: (g) => g.gain('coin', 3) },
    abbot: { acts: [2], name: "The Abbot's Collector", icon: '⛪', hp: 6, dmg: 5, failText: '-2 coin', winText: '+2 coin', fail: lose('coin', 2), win: (g) => g.gain('coin', 2) },
    // act 3: the office (some only in certain rooms)
    blame: { acts: [3], name: 'Pettifog Blames You for the Delays', icon: '👉', hp: 6, dmg: 5, failText: "-1 King's patience", winText: '+2 favour', fail: (g) => { g.patience--; g.float("-1 King's patience", 'throne', '#ff9b8a'); }, win: fav(2) },
    replyall: { acts: [3], name: 'A Reply-All Scroll', icon: '📜', hp: 7, dmg: 4, failText: 'a Paperwork joins your deck', winText: '+3 favour', fail: (g) => g.addCurse('paperwork', 'Everyone replied to all.'), win: fav(3) },
    icebreaker: { acts: [3], rooms: ['hall', 'garden'], name: 'Mandatory Ice-Breaker', icon: '🧊', hp: 0, dmg: 5, failText: '-1 favour', winText: '', fail: fav(-1), win: () => {} },
    stool: { acts: [3], rooms: ['openplan'], name: 'Someone Took Your Stool', icon: '🪑', hp: 4, dmg: 4, failText: '-2 favour', winText: '+2 favour', fail: fav(-2), win: fav(2) },
    mute: { acts: [3], rooms: ['scry', 'hybrid'], name: 'Thou Art on Mute', icon: '🔇', hp: 5, dmg: 4, failText: '-6 credit', winText: '+6 credit', fail: cred(-6), win: cred(6) },
    frozen: { acts: [3], rooms: ['scry', 'hybrid'], name: 'Thy Mirror Hath Frozen', icon: '🥶', hp: 0, dmg: 6, failText: '-2 favour', winText: '', fail: fav(-2), win: () => {} },
    trustfall: { acts: [3], rooms: ['garden'], name: 'Trust Fall', icon: '🤸', hp: 0, dmg: 7, failText: '-2 favour', winText: '', fail: fav(-2), win: () => {} },
    consultant: { acts: [3], name: 'The Consultant Asks "What Problem Are We Solving?"', icon: '🤔', hp: 7, dmg: 5, failText: '-5 credit', winText: '+5 credit, +1 favour', fail: cred(-5), win: (g) => { cred(5)(g); g.favour++; } },
  };

  // when rival committees show up
  GP.RIVAL_SCHEDULE = { 1: {}, 2: {}, 3: { 1: 'riskboard', 2: 'audit', 4: 'brand' } };

  // ---------- v0.11: the stripped-down economy ----------
  // Acts I and II have only three things to count: grain (everyone eats), followers (the Act I goal) and Grail work (the Act II goal).
  // Timber, coin and Vision are gone. These definitions replace the older ones above.
  (function () {
    const C = GP.CARDS;
    const grain = (n) => (g) => (g.res.grain >= n ? null : `Needs ${n} grain.`);
    const shop = (g) => (g.buildings.workshop ? null : 'Needs the Grail Workshop.');
    const set = (k, o) => { C[k] = Object.assign({}, C[k], o); };
    set('forage', { text: '+3 grain. +1 more per field.', play: (g) => g.gain('grain', 3 + (g.buildings.field || 0), 'forest') });
    set('chop', { text: 'Draw 1. +1 grain.', flavour: 'Firewood for the stew. The stew is mostly firewood.', play: (g) => { g.drawCards(1); g.gain('grain', 1, 'forest'); } });
    set('rant', { text: '-2 grain: a follower joins (they are hungry).', req: grain(2), play: (g) => { g.gain('grain', -2); g.addFollower('peasant', 'was strangely convinced.'); } });
    set('dream', { text: '+3 resolve. Draw 1.', play: (g) => { g.heal(3); g.drawCards(1); } });
    set('sermon', { text: '-3 grain: two followers join.', req: grain(3), play: (g) => { g.gain('grain', -3); g.addFollower('peasant', 'stepped into the mud with you.'); g.addFollower('peasant', 'brought a friend.'); } });
    set('sketch', { text: 'Draw 2.', play: (g) => g.drawCards(2) });
    set('windfall', { text: '+4 grain. Exhaust.', play: (g) => g.gain('grain', 4, 'forest') });
    set('midnight', { text: '+5 resolve. Draw 1. Exhaust.', play: (g) => { g.heal(5); g.drawCards(1); } });
    set('buildField', { text: 'A field: +3 grain every season. Exhaust.', exhaust: true, req: null, play: (g) => g.build('field') });
    set('buildWorkshop', { text: 'Needs 3 followers. Unlocks Grail work. Adds 2 Hammer at It. Exhaust.', req: (g) => (g.followers.length >= 3 ? null : 'Needs 3 followers to build it.'), play: (g) => { g.build('workshop'); g.addCard('hammer'); g.addCard('hammer'); } });
    set('hammer', { text: '+1 Grail work.', req: shop, play: (g) => g.addProgress(1) });
    set('masterwork', { text: '+2 Grail work.', req: shop, play: (g) => g.addProgress(2) });
    set('market', { icon: '🧺', text: '+1 grain per follower (up to 5).', flavour: 'Swapping turnips with people who also grow turnips.', play: (g) => g.gain('grain', Math.max(1, Math.min(5, g.followers.length)), 'village') });
    set('craftsman', { text: '-3 grain: a craftsman joins. Craftsmen add Grail work by themselves.', req: all(room, grain(3)), play: (g) => { g.gain('grain', -3); g.addFollower('craftsman', 'brought their own hammer.'); } });
    set('pilgrimage', { text: 'A follower joins. +2 resolve.', req: room, play: (g) => { g.addFollower('peasant', 'walked back from the pilgrimage with you.'); g.heal(2); } });
    set('crowd', { text: 'For each other card played this turn: +2 grain.', play: (g) => { const n = (g.tf.count || 1) - 1; if (!n) return g.float('Nobody is whipped up yet.', 'center'); if (g.act === 3) { g.favour += n; g.credit = Math.min(100, g.credit + 2 * n); g.float(`+${n} favour, +${2 * n} credit`, 'table'); } else g.gain('grain', 2 * n, 'village'); } });
    set('alchemy', { text: 'Exhaust every curse in your hand. Each one: +3 resolve, draw 1.', play: (g) => { const cs = g.hand.filter((c) => C[c.key].kind === 'curse'); if (!cs.length) return g.float('No curses in hand. Wasted wisdom.', 'center'); for (const c of cs) { g.hand = g.hand.filter((x) => x !== c); g.deck = g.deck.filter((x) => x !== c); g.exhausted.push(c); } const n = cs.length; g.heal(3 * n); if (g.act === 3) g.favour += 2 * n; g.say(`Lessons learned from ${n} mistake${n > 1 ? 's' : ''}.`, 'good'); g.drawCards(n); } });
    set('debt', { text: 'Pay 2 grain to clear it. End of turn in hand: -1 grain, -1 resolve.', req: (g) => (g.act === 3 ? (g.favour >= 2 ? null : 'Needs 2 favour.') : grain(2)(g)), play: (g) => { if (g.act === 3) g.favour -= 2; else g.res.grain -= 2; g.float('Debt paid', 'center', '#9be07a'); }, endInHand: (g) => { if (g.res.grain) g.res.grain--; g.hurt(1, 'Debt'); } });
    set('bet', { text: 'Toss a turnip: +6 grain, or a Hangover joins your deck.', play: (g) => { if (g.rng() < 0.5) { g.gain('grain', 6, 'village'); g.say('The bet paid off!', 'good'); } else g.addCurse('hangover', 'You lost the bet, then drank about it.'); } });
    set('moonshine', { text: '-2 grain: +6 resolve. A Hangover joins your deck.', play: (g) => { g.gain('grain', -2); g.heal(6); g.addCurse('hangover'); } });
    set('borrow', { text: '+6 grain. A Debt joins your deck.', play: (g) => { g.gain('grain', 6, 'village'); g.addCurse('debt'); } });
    set('burn', { text: 'Lose a field: +7 resolve. Exhaust.', play: (g) => { g.buildings.field--; g.heal(7); } });
    // committees that used the old resources
    Object.assign(GP.COMMITTEES.dreamers, { text: 'Each turn: +1 resolve, and +3 🛡 against Trouble or a boss.', end: (g) => { if (g.act < 3) g.heal(1); } });
    Object.assign(GP.COMMITTEES.mill, { text: 'Each turn: every field makes +2 more grain.', end: (g) => { g.res.grain += 2 * g.buildings.field; } });
    Object.assign(GP.COMMITTEES.pr, { text: 'Each meeting: +4 credit.', end: (g) => { if (g.act === 3) { g.credit = Math.min(100, g.credit + 4); g.float('+4 credit', 'table'); } } });
    // events
    const ev = (k) => GP.EVENTS.find((e) => e.key === k);
    Object.assign(ev('monk').options[2], { text: '+4 grain. Gain a Grudge.', go: (g) => { g.gain('grain', 4); g.addCurse('grudge', 'The monk prays against you, specifically.'); } });
    Object.assign(ev('geese').options[1], { text: '-3 grain. The geese respect you: a goose joins as a follower.', go: (g) => { g.res.grain -= 3; g.addFollower('peasant', 'is technically a goose.'); } });
    Object.assign(ev('relic').options[0], { label: 'Buy one (3 grain)', req: grain(3), go: (g) => { g.res.grain -= 3; if (g.rng() < 0.7) g.addCard('midnight'); else g.addCurse('doubt', 'It was a turnip.'); } });
    Object.assign(ev('storm').options[0], { text: '-3 grain.', req: grain(3), go: (g) => { g.res.grain -= 3; } });
    Object.assign(ev('storm').options[1], { text: '-6 resolve. Someone is impressed: a follower joins.', go: (g) => { g.hurt(6, 'the storm'); g.addFollower('peasant', 'saw you shouting at the sky and approved.'); } });
    Object.assign(ev('witch').options[0], { label: 'Lift a curse (2 grain)', req: (g) => (g.res.grain >= 2 ? (g.deck.some((c) => C[c.key].kind === 'curse') ? null : 'You have no curses.') : 'Needs 2 grain.'), go: (g) => { g.res.grain -= 2; g.removeCurse(); } });
    // Trouble that used the old resources
    const T = GP.TROUBLES, lose = (n) => (g) => { const l = Math.min(g.res.grain, n); if (l) { g.res.grain -= l; g.float(`-${l} grain`, 'center', '#ff9b8a'); } };
    const leave = (g) => { if (g.followers.length) { const f = g.followers.pop(); g.say(`${f.name} left with them.`, 'bad'); g.fx.push({ type: 'leave', id: f.id }); } };
    Object.assign(T.goat, { failText: '-2 grain', fail: lose(2) });
    Object.assign(T.hecklers, { failText: 'a follower leaves', winText: '+3 resolve', fail: leave, win: (g) => g.heal(3) });
    Object.assign(T.rain, { failText: '-2 grain', fail: lose(2) });
    Object.assign(T.doom, { winText: '+4 resolve', win: (g) => g.heal(4) });
    Object.assign(T.bandits, { failText: '-4 grain', winText: '+4 grain', fail: lose(4), win: (g) => g.gain('grain', 4) });
    Object.assign(T.fire, { failText: '-1 Grail work', fail: (g) => { if (g.progress > 0) { g.progress--; g.float('-1 Grail work', 'workshop', '#ff9b8a'); } } });
    Object.assign(T.children, { winText: '+2 grain', win: (g) => g.gain('grain', 2) });
    Object.assign(T.conman, { winText: '+4 grain', fail: leave, win: (g) => g.gain('grain', 4) });
    Object.assign(T.abbot, { failText: '-3 grain', winText: '+3 grain', fail: lose(3), win: (g) => g.gain('grain', 3) });
    // the Reeve of Sinisterby takes grain, not coin
    GP.BOSSES.collector.intents[0] = { type: 'drain', res: 'grain', n: 4, text: 'Charges a left-hand toll' };
    // pools: no more huts or firewood
    for (const a of [1, 2]) GP.REWARD_POOL[a] = GP.REWARD_POOL[a].filter((k) => k !== 'buildHut' && k !== 'firewood');
    GP.STARTER.village2 = ['forage', 'forage', 'chop', 'market', 'rant', 'buildWorkshop', 'buildField'];
    // leftovers that still spoke of coin, timber or Vision
    set('midnight', { name: 'Midnight Revelation' });
    ev('relic').options[0].text = 'Gain the rare card Midnight Revelation. Probably.';
    set('defund', { req: (g, t) => needRival(g, t) || (g.act === 3 ? (g.favour >= 2 ? null : 'Needs 2 favour.') : grain(2)(g)), play: (g, t) => { if (g.act === 3) g.favour -= 2; else g.res.grain -= 2; g.hitCommittee(t, 8); } });
    delete C.buildHut; delete C.firewood;
    GP.COMMITTEES.tithe.text = 'Each turn: -3 grain.';
    GP.COMMITTEES.tithe.end = (g) => lose(3)(g);
    const jk = GP.BOSSES.collector.jokes; jk[jk.indexOf('Their smiths poached your timber, left-handedly.')] = 'Their reapers poached your grain, left-handedly.';
    for (const k of Object.keys(C)) if (C[k].charter) { const cm = GP.COMMITTEES[C[k].charter]; C[k] = Object.assign({}, C[k], { text: 'Seat the ' + cm.name + '. ' + cm.text }); }
  })();
})(typeof window !== 'undefined' ? window : globalThis);
