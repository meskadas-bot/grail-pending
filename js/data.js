// Grail Pending: static game data.
// Everything here has been approved by the Committee for Static Data (pending).
(function (root) {
  const GP = (root.GP = root.GP || {});

  GP.CONFIG = {
    year: 60,               // seconds of game time per year at 1x
    childUntil: 1.5,        // years
    elderFrom: 6,
    deathFrom: 7,           // after this, death becomes likely each year
    walkSpeed: 80,          // px per second
    hungerRate: 5,          // per second; eat at 70
    energyRate: 3.5,        // per second; sleep under 20
    startFood: 12,
    patienceYears: 14,      // Royal Patience once the King is involved
    auditsPerYear: 2,
    reinstateCost: 10,      // gold
    redTapeMax: 100,
    unitsPerPart: 2,        // sub-parts needed per top part
  };

  // Map grid (screen px). Ground starts under the sky.
  GP.GRID = { x0: 32, y0: 108, cell: 64, cols: 14, rows: 8 };
  GP.CAMPFIRE = { col: 6, row: 4 };

  // People. tier 0 = fallen, clerks never work.
  GP.TYPES = {
    peasant:    { name: 'Peasant',        faction: 'villagers', tier: 1, power: 1.0, quality: 1, promoteTo: 'craftsman', xp: 4, fallTo: 'rebel' },
    craftsman:  { name: 'Craftsman',      faction: 'villagers', tier: 2, power: 1.5, quality: 2, promoteTo: 'artisan', xp: 8, fallTo: 'rebel' },
    artisan:    { name: 'Master Artisan', faction: 'villagers', tier: 3, power: 2.0, quality: 4 },
    rebel:      { name: 'Rebel',          faction: 'villagers', tier: 0, power: 0.8, quality: 1, worksAs: ['peasant', 'craftsman'] },
    squire:     { name: 'Squire',         faction: 'knights',   tier: 1, power: 1.0, quality: 1, promoteTo: 'knight', xp: 4, fallTo: 'drunkard' },
    knight:     { name: 'Knight',         faction: 'knights',   tier: 2, power: 1.5, quality: 2, promoteTo: 'aristocrat', xp: 8, fallTo: 'drunkard' },
    aristocrat: { name: 'Aristocrat',     faction: 'knights',   tier: 3, power: 1.2, quality: 3 },
    drunkard:   { name: 'Drunkard',       faction: 'knights',   tier: 0, power: 0.7, quality: 1, worksAs: ['squire', 'knight'] },
    clerk:      { name: 'Clerk',          faction: 'office',    tier: 1, power: 0,   quality: 0 },
  };

  GP.TYPE_BLURB = {
    peasant: 'Does the actual work. Becomes a Craftsman with experience. Burns out into a Rebel if never rested.',
    craftsman: 'Skilled hands, strong opinions about chisels.',
    artisan: 'Best quality in the realm.',
    rebel: 'Overworked once too often. Strikes for a while, then works grudgingly.',
    squire: 'Trained at the Training Yard. Gambles when bored.',
    knight: 'Fights dragons, fills in Dragon Incident Reports.',
    aristocrat: 'Makes everyone at the same building work 25% harder just by watching.',
    drunkard: 'Lost at dice. Wobbly, and 10% likely to make a masterpiece by accident.',
    clerk: 'Spawned by the bureaucracy. Eats, sleeps, carries scrolls between buildings. Does not work. Adds Red Tape.',
  };

  GP.NAMES = {
    first: ['Wat', 'Hodge', 'Mags', 'Ethel', 'Piers', 'Tom', 'Gertie', 'Bart', 'Agnes', 'Cuthbert', 'Mildred', 'Osric', 'Edith', 'Godric', 'Maud', 'Alfric', 'Joan', 'Wulf', 'Isolde', 'Ralph', 'Beatrix', 'Hugh', 'Cecily', 'Odo', 'Rohesia', 'Simkin', 'Emma', 'Aldous', 'Juliana', 'Fulk'],
    knightly: ['Sir Cumference', 'Sir Loin', 'Sir Render', 'Sir Vey', 'Sir Plus', 'Sir Cuit', 'Sir Charge', 'Sir Tificate', 'Dame Lotta', 'Sir Reptitious', 'Dame Age', 'Sir Kus'],
    clerk: ['Clerk Pettifog', 'Clerk Inkwell', 'Clerk Quill', 'Clerk Ledger', 'Clerk Rubberstamp', 'Clerk Formsby', 'Clerk Triplicate', 'Clerk Memo'],
  };

  // Buildings. kind: res (makes a resource), house, train (promotes), hall, grail (recipe tree)
  // unlock(g) returns null when buildable, or the reason it is locked.
  GP.BUILDINGS = {
    woodcutter: { name: "Woodcutter's Hut", kind: 'res', res: 'wood', rate: 0.35, cap: 2, cost: {}, work: 12, makers: 'any',
      blurb: 'Workers chop wood. Wood builds almost everything.' },
    field:      { name: 'Field', kind: 'res', res: 'food', rate: 0.55, cap: 3, cost: { wood: 5 }, work: 12, makers: 'any',
      blurb: 'Workers grow food. Spare food attracts newcomers and lets families grow.' },
    hut:        { name: 'Hut', kind: 'house', cap: 0, beds: 4, cost: { wood: 10 }, work: 18,
      blurb: 'Homes 4 people. Couples living together have children when food is plentiful.' },
    quarry:     { name: 'Quarry', kind: 'res', res: 'stone', rate: 0.25, cap: 2, cost: { wood: 15 }, work: 20, makers: 'any',
      unlock: (g) => (g.population() >= 4 ? null : 'needs 4 people'), blurb: 'Workers cut stone for sturdier buildings.' },
    workshop:   { name: 'Workshop', kind: 'res', res: 'gold', rate: 0.15, cap: 2, cost: { wood: 20, stone: 10 }, work: 25, makers: 'villagers', input: { wood: 0.15 },
      unlock: (g) => (g.has('quarry') ? (g.population() >= 5 ? null : 'needs 5 people') : 'needs a Quarry'), blurb: 'Villagers craft goods from wood and sell them for gold. Experience here turns Peasants into Craftsmen.' },
    mine:       { name: 'Gold Mine', kind: 'res', res: 'gold', rate: 0.2, cap: 2, cost: { wood: 20, stone: 15 }, work: 25, makers: 'any',
      unlock: (g) => (g.has('quarry') ? null : 'needs a Quarry'), blurb: 'Workers dig gold. The Grail is, after all, golden.' },
    yard:       { name: 'Training Yard', kind: 'train', cap: 3, cost: { wood: 20, stone: 15 }, work: 25, makers: 'any',
      unlock: (g) => (g.population() >= 6 ? null : 'needs 6 people'), blurb: 'Peasants who train here become Squires; Squires become Knights. Knights are needed for gems, dragons and approvals.' },
    townhall:   { name: 'Town Hall', kind: 'hall', cap: 0, cost: { wood: 35, stone: 30, gold: 10 }, work: 45,
      unlock: (g) => (g.population() >= 8 ? (g.has('workshop') && g.has('yard') ? null : 'needs a Workshop and a Training Yard') : 'needs 8 people'),
      blurb: 'Makes the dream official. The King charters the Office, reveals the Grail recipe, and starts counting. Paperwork begins.' },

    // The Grail tree. Revealed after the Town Hall, one layer at a time.
    smelter:  { name: 'Smeltery', kind: 'grail', makes: 'refinedGold', parent: 'goldsmith', cost: { wood: 15, stone: 15 }, work: 25, cap: 3,
      makers: ['peasant', 'craftsman', 'artisan'], unitWork: 25, inputs: { gold: 4 }, blurb: 'Refines gold for the Golden Bowl.' },
    engraver: { name: 'Engraver', kind: 'grail', makes: 'rim', parent: 'goldsmith', cost: { wood: 15, stone: 15 }, work: 25, cap: 3,
      makers: ['craftsman', 'artisan'], unitWork: 30, inputs: { gold: 2, stone: 2 }, blurb: 'Engraves the rim. Craftsmen only.' },
    questboard: { name: 'Gem Quest Board', kind: 'grail', makes: 'gems', parent: 'setter', cost: { wood: 20, stone: 10 }, work: 25, cap: 3,
      makers: ['squire', 'knight'], unitWork: 30, inputs: { food: 4 }, blurb: 'Knights and Squires ride off to find rare gems. Provisions required.' },
    forge:    { name: 'Forge', kind: 'grail', makes: 'shaft', parent: 'setter', cost: { wood: 15, stone: 20 }, work: 25, cap: 3,
      makers: ['craftsman', 'artisan', 'knight'], unitWork: 30, inputs: { wood: 3, stone: 2 }, blurb: 'Tempers the stem shaft.' },
    dragonoffice: { name: 'Dragon Office', kind: 'grail', makes: 'cert', parent: 'chancery', cost: { wood: 20, stone: 10 }, work: 25, cap: 3,
      makers: ['squire', 'knight', 'aristocrat'], unitWork: 25, inputs: { wood: 2 }, blurb: 'Certifies the Grail is dragon-free. Requires knights to have looked.' },
    weaver:   { name: 'Weaver', kind: 'grail', makes: 'cushion', parent: 'chancery', cost: { wood: 15, stone: 5 }, work: 20, cap: 3,
      makers: ['peasant', 'squire'], unitWork: 25, inputs: { food: 3 }, blurb: 'Weaves a velvet cushion to present the Grail on.' },
    handlery: { name: 'Handle Works', kind: 'grail', makes: 'handles', parent: 'goldsmith', cost: { wood: 15, stone: 10 }, work: 20, cap: 3, decreeOnly: true,
      makers: ['peasant', 'craftsman', 'artisan'], unitWork: 20, inputs: { gold: 2 }, blurb: 'Handles. By royal decree.' },
    goldsmith: { name: 'Goldsmith', kind: 'grail', makes: 'bowl', parent: 'altar', cost: { wood: 25, stone: 25, gold: 10 }, work: 35, cap: 3,
      makers: ['craftsman', 'artisan'], unitWork: 45, needs: { refinedGold: 'u', rim: 'u' }, blurb: 'Makes the Golden Bowl from Refined Gold and an Engraved Rim.' },
    setter:   { name: 'Gem Setter', kind: 'grail', makes: 'stem', parent: 'altar', cost: { wood: 25, stone: 25, gold: 10 }, work: 35, cap: 3,
      makers: ['knight', 'craftsman', 'artisan'], unitWork: 45, needs: { gems: 'u', shaft: 'u' }, blurb: 'Sets Rare Gems into the Tempered Shaft: the Jewelled Stem.' },
    chancery: { name: 'Royal Chancery', kind: 'grail', makes: 'approval', parent: 'altar', cost: { wood: 25, stone: 25, gold: 10 }, work: 35, cap: 3,
      makers: ['knight', 'aristocrat'], unitWork: 45, needs: { cert: 'u', cushion: 'u' }, blurb: 'Issues Royal Approval, given a Dragon-free Certificate and a Velvet Cushion.' },
    altar:    { name: 'Grail Altar', kind: 'grail', makes: 'grail', parent: null, cost: { wood: 30, stone: 40, gold: 20 }, work: 50, cap: 3,
      makers: ['knight', 'craftsman', 'artisan', 'aristocrat'], unitWork: 80, needs: { bowl: 1, stem: 1, approval: 1 }, blurb: 'Where the Holy Grail is finally assembled.' },
  };
  GP.BUILD_ORDER = ['woodcutter', 'field', 'hut', 'quarry', 'mine', 'workshop', 'yard', 'townhall',
    'goldsmith', 'smelter', 'engraver', 'handlery', 'setter', 'questboard', 'forge', 'chancery', 'dragonoffice', 'weaver', 'altar'];

  GP.ITEMS = {
    refinedGold: 'Refined Gold', rim: 'Engraved Rim', gems: 'Rare Gems', shaft: 'Tempered Shaft', cert: 'Dragon-free Certificate',
    cushion: 'Velvet Cushion', handles: 'Ornamental Handles', bowl: 'Golden Bowl', stem: 'Jewelled Stem', approval: 'Royal Approval', grail: 'The Holy Grail',
  };
  // Which building makes each item.
  GP.MAKER_OF = {};
  for (const [k, b] of Object.entries(GP.BUILDINGS)) if (b.makes) GP.MAKER_OF[b.makes] = k;

  // Processes: once the Town Hall exists, every building gets one.
  GP.PROCESSES = {
    fellingPermit: { name: 'Timber Felling Permit',            work: 0.15, rt: 2, desc: 'Each tree must consent in writing.' },
    harvestForm:   { name: 'Harvest Declaration (in triplicate)', work: 0.15, rt: 2, desc: 'Declares the harvest before, during and after the harvest.' },
    occupancy:     { name: 'Certificate of Occupancy',          work: 0,    rt: 2, desc: 'Confirms the hut is occupied. By the people occupying it.' },
    rockRegistry:  { name: 'Rock Registry',                     work: 0.15, rt: 2, desc: 'Every rock is numbered. Rock 4,112 is missing.' },
    assay:         { name: 'Assay Ledger',                      work: 0.2,  rt: 3, desc: 'Gold is weighed, recorded, then weighed again for luck.' },
    guildCharter:  { name: 'Guild Charter Renewal',             work: 0.15, rt: 2, desc: 'Renewed every Tuesday, for reasons.' },
    jousting:      { name: 'Jousting Risk Assessment',          work: 0.2,  rt: 3, desc: 'Risk: being hit by a lance. Mitigation: duck.' },
    committee:     { name: 'Committee for Committee Reduction', work: 0.1,  rt: 4, desc: 'Has met 40 times. Has reduced 0 committees. Has founded 2.' },
    requisition:   { name: 'Requisition Slip',                  work: 0.15, rt: 2, desc: 'Each slip needs two other slips to approve it.' },
    dragonReport:  { name: 'Dragon Incident Report',            work: 0.2,  rt: 3, desc: 'Filed even when no dragon was involved. Especially then.' },
    dragonAbsence: { name: 'Proof of Dragon Absence',           work: 0.25, rt: 3, desc: 'Proving a negative, one notarised shrug at a time.' },
    threadCount:   { name: 'Thread Count Audit',                work: 0.15, rt: 2, desc: 'Every thread counted. Then the counters counted.' },
    notarisation:  { name: 'Goblet Notarisation',               work: 0.2,  rt: 3, desc: 'A notary confirms the bowl is, legally, a bowl.' },
    provenance:    { name: 'Gem Provenance Affidavit',          work: 0.2,  rt: 3, desc: 'Where did this gem come from? "A cave" is no longer acceptable.' },
    waxSeal:       { name: 'Triple Wax Seal',                   work: 0.1,  rt: 2, desc: 'One seal for the King, one for the Queen, one for the seal.' },
    finalFinal:    { name: 'Final_Final_Approval_v2',           work: 0.1,  rt: 2, desc: 'Supersedes Final_Approval and Final_Final_Approval_v1 (lost).' },
    // Spawned by combos
    stable:        { name: 'Stable Upkeep',                     work: 0.05, rt: 2, desc: 'Horses must be fed. Hay must be requisitioned. Requisitions must be fed.' },
    form27b:       { name: 'Form 27B-Grail (Quality Attestation)', work: 0.2, rt: 3, quality: 0.5, desc: 'Attests that quality was attested. Does nudge quality up.' },
    grievance:     { name: 'Grievance Ledger',                  work: 0.1,  rt: 2, viceMult: 0.5, desc: 'Villagers write complaints instead of burning out. Overwork builds half as fast here.' },
    notaryDesk:    { name: 'Notary Desk',                       work: 0.25, rt: 4, desc: 'Every certified part passes through. Certified parts please the King more.' },
    efficiencyBoard: { name: 'Efficiency Review Board',         work: 0.15, rt: 5, desc: 'Formed by decree to review efficiency. Reviewing takes time.' },
  };
  // The process each building gets when the bureaucracy arrives.
  GP.BUILDING_PROCESS = {
    woodcutter: 'fellingPermit', field: 'harvestForm', hut: 'occupancy', quarry: 'rockRegistry', mine: 'assay', workshop: 'guildCharter',
    yard: 'jousting', townhall: 'committee', smelter: 'requisition', engraver: 'requisition', questboard: 'dragonReport', forge: 'requisition',
    dragonoffice: 'dragonAbsence', weaver: 'threadCount', handlery: 'requisition', goldsmith: 'notarisation', setter: 'provenance', chancery: 'waxSeal', altar: 'finalFinal',
  };
  // Processes a decree can make secretly required (building kind -> process).
  GP.REQUIRABLE = [
    ['field', 'harvestForm'], ['mine', 'assay'], ['questboard', 'dragonReport'], ['dragonoffice', 'dragonAbsence'],
    ['weaver', 'threadCount'], ['goldsmith', 'notarisation'], ['setter', 'provenance'], ['chancery', 'waxSeal'], ['woodcutter', 'fellingPermit'],
  ];

  // Combos, checked against the people working at one building.
  GP.COMBOS = [
    { key: 'escort', name: 'Knightly Escort', desc: 'Knight + Squire + any Villager at one building', speed: 2.0, spawnProcess: 'stable', processEvery: 2, spawnClerk: 4,
      test: (ts) => ts.includes('knight') && ts.includes('squire') && ts.some((t) => GP.TYPES[t].faction === 'villagers') },
    { key: 'guild', name: 'Masterful Collaboration', desc: '2 Craftsmen or Master Artisans at one building', speed: 1.5, quality: 1, spawnProcess: 'form27b', processEvery: 2,
      test: (ts) => ts.filter((t) => t === 'craftsman' || t === 'artisan').length >= 2 },
    { key: 'hands', name: 'Many Hands', desc: '3 Peasants at one building', speed: 2.0, spawnProcess: 'grievance', processEvery: 3, spawnClerk: 6,
      test: (ts) => ts.filter((t) => t === 'peasant').length >= 3 },
    { key: 'chivalry', name: 'Chivalric Paperwork', desc: 'Aristocrat + Knight at one building', speed: 1.3, certify: true, spawnProcess: 'notaryDesk', processEvery: 1,
      test: (ts) => ts.includes('aristocrat') && ts.includes('knight') },
  ];

  // Decrees, one per year once the King is involved.
  GP.DECREES = {
    tithe:     { title: 'The Royal Tithe', text: 'The King takes a quarter of your gold "for safekeeping". It is being kept very safely, elsewhere.' },
    joust:     { title: 'Mandatory Royal Joust', text: 'All Knights, Squires and Drunkards drop their tools for a joust. Betting is encouraged (+25 vice).' },
    efficiency:{ title: 'Efficiency Drive', text: 'The King has noticed inefficiency. An Efficiency Review Board has been formed to notice it further.' },
    handles:   { title: 'The Grail Must Have Handles', text: 'The King saw a jug at a banquet. The Golden Bowl now also needs Ornamental Handles, made at a new Handle Works.' },
    mead:      { title: 'The Brotherhood of the Lance', text: 'Knights have unionised. They now eat twice as much ("a Brotherhood marches on its stomach").' },
    census:    { title: 'Royal Census', text: 'Every villager must be counted, twice. Two Census Clerks move in. They will leave when the census is done. The census is never done.' },
    falcon:    { title: 'The King Has a New Falcon', text: 'His Majesty is distracted for a while. Royal Patience +2 years.' },
  };

  GP.BARKS = {
    nudge: ['Right away!', 'Is there a form for this?', 'On it.', 'If you insist.', 'I was told there would be mead.'],
    ignore: ['The Grail told me to go elsewhere.', 'No. The clouds said no.', 'Later. I am communing.'],
    mad: ['A golden cup! In the SKY!', 'It speaks to me. It says "build".', 'My grandchildren will drink from it!', 'Does nobody else SEE it?', 'Grail. Grail. Grail.'],
    promote: { craftsman: 'My own chisel! Finally!', artisan: 'Every piece a masterpiece.', squire: 'I have a sword now. Mostly for buttering.', knight: 'I shall now be called Sir. By everyone. Always.', aristocrat: 'Fetch me a title. And someone to say it.' },
    fall: { drunkard: "I'd like to thank the dice.", rebel: 'Down with... whoever is up!' },
    gamble: ['Double or nothing!', 'Dice, anyone?', 'I feel lucky.', 'Just one more round.'],
    tired: ['My back...', 'Is it a holy day yet?', 'I dream of rest.'],
    arrive: ['Is this where the soup is?', 'I heard there was a dream here.', 'Nice meadow. Any forms to fill?'],
    child: ['Wheee!', 'Tag, you are a serf!', 'When I grow up I want to be a form.'],
    clerk: ['Sign here. And here.', 'This is irregular.', 'I will need that in writing.', 'Have you tried Form 9?'],
    starving: ['So... hungry...', 'Is grass food?'],
    rejected: 'Rejected! Missing the proper paperwork.',
    masterpiece: 'Oops. Masterpiece.',
  };
})(typeof window !== 'undefined' ? window : globalThis);
