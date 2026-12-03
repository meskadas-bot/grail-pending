// Grail Pending: static game data.
// Everything here has been approved by the Committee for Static Data (pending).
(function (root) {
  const GP = (root.GP = root.GP || {});

  GP.CONFIG = {
    dayLength: 45,          // seconds of game time per day at 1x
    startPatience: 15,      // days the King will wait
    startGold: 60,
    stipend: 25,            // royal stipend per day
    auditsPerDay: 1,
    reinstateCost: 15,
    severance: 8,
    staffSeverance: 10,
    redTapeMax: 100,
  };

  // Character types. tier 0 = fallen.
  GP.TYPES = {
    squire:     { name: 'Squire',         faction: 'knights',   tier: 1, power: 1.0, quality: 1, wage: 2, promoteTo: 'knight',     xp: 3, fallTo: 'drunkard' },
    knight:     { name: 'Knight',         faction: 'knights',   tier: 2, power: 1.5, quality: 2, wage: 4, promoteTo: 'aristocrat', xp: 6, fallTo: 'drunkard' },
    aristocrat: { name: 'Aristocrat',     faction: 'knights',   tier: 3, power: 1.2, quality: 3, wage: 7 },
    drunkard:   { name: 'Drunkard',       faction: 'knights',   tier: 0, power: 0.7, quality: 1, wage: 1, worksAs: ['squire', 'knight'] },
    peasant:    { name: 'Peasant',        faction: 'villagers', tier: 1, power: 1.0, quality: 1, wage: 2, promoteTo: 'craftsman',  xp: 3, fallTo: 'rebel' },
    craftsman:  { name: 'Craftsman',      faction: 'villagers', tier: 2, power: 1.5, quality: 2, wage: 4, promoteTo: 'artisan',    xp: 6, fallTo: 'rebel' },
    artisan:    { name: 'Master Artisan', faction: 'villagers', tier: 3, power: 2.0, quality: 4, wage: 7 },
    rebel:      { name: 'Rebel',          faction: 'villagers', tier: 0, power: 0.8, quality: 1, wage: 1, worksAs: ['peasant', 'craftsman'] },
  };

  GP.TYPE_BLURB = {
    squire: 'Eager. Carries things. Gambles when bored.',
    knight: 'Fights dragons, fills in Dragon Incident Reports.',
    aristocrat: 'Makes everyone nearby work 25% harder by watching. Demands a Herald.',
    drunkard: 'Lost at dice. Cheap, wobbly, and 10% likely to make a masterpiece by accident.',
    peasant: 'Does the actual work. Gets overworked if never rested.',
    craftsman: 'Skilled hands, strong opinions about chisels.',
    artisan: 'Best quality in the realm. Insists on a Hallmark Registry.',
    rebel: 'Overworked once too often. Strikes, then works for less and halves the wages of fellow villagers on the same station.',
  };

  GP.NAMES = {
    knights: ['Sir Cumference', 'Sir Loin', 'Sir Render', 'Sir Vey', 'Sir Plus', 'Sir Cuit', 'Sir Charge', 'Sir Tificate', 'Sir Kus', 'Dame Lotta', 'Sir Reptitious', 'Dame Age'],
    villagers: ['Wat', 'Hodge', 'Mags', 'Ethel', 'Piers the Lesser', 'Old Tom', 'Gertie', 'Bartholomew', 'Agnes', 'Cuthbert', 'Mildred', 'Osric'],
  };

  // Recipe tree. needs = sub-parts consumed per unit made.
  GP.STATIONS = {
    grail:    { name: 'Grail Assembly',        short: 'Grail',     makers: ['knight', 'craftsman', 'artisan', 'aristocrat'], work: 150, needs: { bowl: 1, stem: 1, approval: 1 }, parent: null, kind: 'grail' },
    bowl:     { name: 'Golden Bowl',            short: 'Bowl',      makers: ['craftsman', 'artisan'],            work: 90, needs: { gold: 3, rim: 3 },       parent: 'grail', kind: 'part' },
    stem:     { name: 'Jewelled Stem',          short: 'Stem',      makers: ['knight', 'craftsman', 'artisan'],  work: 90, needs: { gems: 3, shaft: 3 },     parent: 'grail', kind: 'part' },
    approval: { name: 'Royal Approval',         short: 'Approval',  makers: ['knight', 'aristocrat'],            work: 90, needs: { cert: 3, cushion: 3 },   parent: 'grail', kind: 'part' },
    gold:     { name: 'Refined Gold',           short: 'Gold',      makers: ['peasant', 'craftsman', 'artisan'], work: 50, needs: {}, parent: 'bowl', kind: 'sub' },
    rim:      { name: 'Engraved Rim',           short: 'Rim',       makers: ['craftsman', 'artisan'],            work: 50, needs: {}, parent: 'bowl', kind: 'sub' },
    gems:     { name: 'Rare Gems',              short: 'Gems',      makers: ['squire', 'knight'],                work: 50, needs: {}, parent: 'stem', kind: 'sub' },
    shaft:    { name: 'Tempered Shaft',         short: 'Shaft',     makers: ['craftsman', 'artisan', 'knight'],  work: 50, needs: {}, parent: 'stem', kind: 'sub' },
    cert:     { name: 'Dragon-free Certificate', short: 'Cert',     makers: ['squire', 'knight', 'aristocrat'],  work: 50, needs: {}, parent: 'approval', kind: 'sub' },
    cushion:  { name: 'Velvet Cushion',         short: 'Cushion',   makers: ['peasant', 'squire'],               work: 50, needs: {}, parent: 'approval', kind: 'sub' },
    // Only appears if the King decrees handles.
    handles:  { name: 'Ornamental Handles',     short: 'Handles',   makers: ['peasant', 'craftsman', 'artisan'], work: 50, needs: {}, parent: 'bowl', kind: 'sub', decreeOnly: true },
  };
  GP.STATION_ORDER = ['grail', 'bowl', 'stem', 'approval', 'gold', 'rim', 'gems', 'shaft', 'cert', 'cushion', 'handles'];

  // Processes: extra steps on a station. work = extra work fraction per unit.
  GP.PROCESSES = {
    requisition:   { name: 'Requisition Slip (in triplicate)', work: 0.15, rt: 2, desc: 'Each slip needs two other slips to approve it.' },
    dragonReport:  { name: 'Dragon Incident Report',           work: 0.20, rt: 3, desc: 'Must be filed even when no dragon was involved. Especially then.' },
    committee:     { name: 'Committee for Committee Reduction', work: 0.10, rt: 4, desc: 'Has met 40 times. Has reduced 0 committees. Has founded 2.' },
    dragonAbsence: { name: 'Proof of Dragon Absence',          work: 0.25, rt: 3, desc: 'Proving a negative, one notarised shrug at a time.' },
    threadCount:   { name: 'Thread Count Audit',               work: 0.15, rt: 2, desc: 'Every thread counted. Then the counters counted.' },
    notarisation:  { name: 'Goblet Notarisation',              work: 0.20, rt: 3, desc: 'A notary confirms the bowl is, legally, a bowl.' },
    provenance:    { name: 'Gem Provenance Affidavit',         work: 0.20, rt: 3, desc: 'Where did this gem come from? "A cave" is no longer acceptable.' },
    waxSeal:       { name: 'Triple Wax Seal',                  work: 0.10, rt: 2, desc: 'One seal for the King, one for the Queen, one for the seal.' },
    finalFinal:    { name: 'Final_Final_Approval_v2',          work: 0.10, rt: 2, desc: 'Supersedes Final_Approval and Final_Final_Approval_v1 (lost).' },
    // Spawned by combos and promotions
    stable:        { name: 'Stable Upkeep',                    work: 0.00, rt: 2, upkeep: 2, desc: 'Horses must be fed. Hay must be requisitioned. Requisitions must be fed.' },
    form27b:       { name: 'Form 27B-Grail (Quality Attestation)', work: 0.20, rt: 3, quality: 0.5, desc: 'Attests that quality was attested. Does nudge quality up a bit.' },
    grievance:     { name: 'Grievance Ledger',                 work: 0.10, rt: 2, viceMult: 0.5, desc: 'Villagers write complaints instead of burning out. Overwork builds half as fast here.' },
    notaryDesk:    { name: 'Notary Desk',                      work: 0.25, rt: 4, desc: 'Every certified part must pass through. Certified parts please the King more.' },
    hallmark:      { name: 'Hallmark Registry',                work: 0.15, rt: 3, quality: 0.5, desc: 'The Master Artisan insists every piece is registered. Fair, honestly.' },
    efficiencyBoard: { name: 'Efficiency Review Board',        work: 0.15, rt: 5, desc: 'Formed by decree to review efficiency. Reviewing takes time.' },
  };

  // Processes present at the start of every run.
  GP.START_PROCESSES = {
    gold: ['requisition'], gems: ['dragonReport'], shaft: ['committee'], cert: ['dragonAbsence'],
    cushion: ['threadCount'], bowl: ['notarisation'], stem: ['provenance'], approval: ['waxSeal'], grail: ['finalFinal'],
  };
  // Which starting processes a decree may make secretly required.
  GP.REQUIRABLE = [
    ['gold', 'requisition'], ['gems', 'dragonReport'], ['cert', 'dragonAbsence'],
    ['cushion', 'threadCount'], ['bowl', 'notarisation'], ['stem', 'provenance'], ['approval', 'waxSeal'],
  ];

  // Spawned staff (non-working bureaucrats).
  GP.STAFFERS = {
    stablehand: { name: 'Stablehand',                  wage: 3, rt: 2, desc: 'Feeds the horses. Knights work 10% faster.' },
    steward:    { name: 'Shop Steward',                wage: 3, rt: 2, desc: 'Negotiates breaks. Villager overwork builds 30% slower everywhere.' },
    herald:     { name: 'Herald of Titles',            wage: 4, rt: 3, desc: 'Announces the Aristocrat everywhere. Top parts give +1 extra day of Patience.' },
    census:     { name: 'Census Clerk',                wage: 3, rt: 4, desc: 'Here until the census is done. The census is never done.' },
    assistant:  { name: 'Assistant to the Regional Squire', wage: 2, rt: 3, desc: 'Assists. Whom? Unclear.' },
  };

  // Combos. Checked against everyone on a station (even people who can't work there).
  GP.COMBOS = [
    {
      key: 'escort', name: 'Knightly Escort', desc: 'Knight + Squire + any Villager',
      speed: 2.0, spawnProcess: 'stable', processEvery: 2, spawnStaff: 'stablehand', staffAt: 4,
      test: (ts) => ts.includes('knight') && ts.includes('squire') && ts.some((t) => GP.TYPES[t].faction === 'villagers'),
    },
    {
      key: 'guild', name: 'Masterful Collaboration', desc: '2 Craftsmen or Master Artisans',
      speed: 1.5, quality: 1, spawnProcess: 'form27b', processEvery: 2,
      test: (ts) => ts.filter((t) => t === 'craftsman' || t === 'artisan').length >= 2,
    },
    {
      key: 'hands', name: 'Many Hands', desc: '3 Peasants',
      speed: 2.5, spawnProcess: 'grievance', processEvery: 3, spawnStaff: 'steward', staffAt: 6,
      test: (ts) => ts.filter((t) => t === 'peasant').length >= 3,
    },
    {
      key: 'chivalry', name: 'Chivalric Paperwork', desc: 'Aristocrat + Knight',
      speed: 1.3, certify: true, spawnProcess: 'notaryDesk', processEvery: 1,
      test: (ts) => ts.includes('aristocrat') && ts.includes('knight'),
    },
  ];

  // Decrees. 'require' decrees are generated per run from REQUIRABLE.
  GP.DECREES = {
    austerity: { title: 'Royal Austerity Measures', text: 'To cut costs, the Ministry of Savings has hired four new accountants. Your daily stipend drops by 6 gold.' },
    joust:     { title: 'Mandatory Royal Joust', text: 'All Knights, Squires and Drunkards drop their tools and head to the courtyard. Betting is, of course, encouraged (+25 vice).' },
    efficiency:{ title: 'Efficiency Drive', text: 'The King has noticed inefficiency. An Efficiency Review Board has been formed to notice it further.' },
    handles:   { title: 'The Grail Must Have Handles', text: 'The King saw a jug at a banquet. The Golden Bowl now also needs 2 Ornamental Handles.' },
    payrise:   { title: 'The Brotherhood of the Lance', text: 'Knights have unionised. They insist it is a "Brotherhood". Knight-faction wages +1.' },
    census:    { title: 'Royal Census', text: 'Every worker must be counted, twice. A Census Clerk joins the Annex until the census is done.' },
    falcon:    { title: 'The King Has a New Falcon', text: 'His Majesty is distracted for a while. Royal Patience +2 days.' },
  };
  GP.DECREE_DAYS = [2, 4, 6, 8, 10, 12];

  GP.BARKS = {
    assign: ['Right away, sire!', 'Is there a form for this?', 'On it.', 'Who signs my timesheet?', 'I was told there would be mead.', 'Reporting for duty-ish.'],
    wrong: ['Not my department.', 'That is above my pay grade. Or below it.', 'I lack the certification.', 'I will just stand here, then.'],
    promote: { knight: 'I shall now be called Sir. By everyone. Always.', aristocrat: 'Fetch me a Herald. And a title. And a Herald for the title.', craftsman: 'My own chisel! Finally!', artisan: 'Every piece must be hallmarked. EVERY piece.' },
    fall: { drunkard: "I'd like to thank the dice.", rebel: 'Down with... whoever is up!' },
    gamble: ['Double or nothing!', 'Dice, anyone?', 'I feel lucky.', 'Just one more round.'],
    tired: ['My back...', 'Is it a holy day yet?', 'I dream of forms.'],
    rejected: 'Rejected! Missing the proper paperwork.',
    masterpiece: 'Oops. Masterpiece.',
  };
})(typeof window !== 'undefined' ? window : globalThis);
