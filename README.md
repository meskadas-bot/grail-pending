# Grail Pending

A medieval bureaucracy saga, played with cards. A madman dreams of the Holy Grail and gets thrown out of his village. He starts his own, the King steals the idea, and his heir has to finish it inside the Royal Grail Initiative, one meeting at a time.

This is **prototype v0.11**: the whole story as a roguelike deckbuilder (about 25 minutes). The art is procedural pixel art painted in code.

## Play

Live build: https://meskadas-bot.github.io/grail-pending/ (updates on every merge to `main`).

No build step. Open `index.html` in a browser (double-clicking works), or serve the folder:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Add `?seed=123` to the URL to replay a specific run.

The village goes through the seasons (spring blossom, summer butterflies, autumn leaves and geese, winter snow), one per turn. The office meets in a different room each meeting: the Great Hall, the Royal Scrying Call (a medieval Teams meeting, with camera tiles, mutes and a frozen raven link), the Open-Plan Scriptorium, the Hybrid Moot (half the council in a crystal ball) and an Away-Day in the Castle Garden. Reaching the office gives you **Hack the Scrying Call**, which only works in the online meetings.

### On a phone

Open the live build and turn the phone sideways. On Android it goes fullscreen and locks to landscape on the first tap. To get it as an app with its own icon, use **Add to Home Screen** (Safari's Share menu on iPhone, Chrome's menu on Android). Installed, it launches fullscreen in landscape and works offline.

Touch controls: tap a card to zoom it so you can read it, tap again to play it. Drag a card onto an agenda item or a rival committee to target it (the lifted card floats above your finger). Tap an agenda item, a committee or a counter to read its small print full size. Tap the little Grail for the chronicle.

## How it plays

Every decision is a card. You draw 5 a turn and spend energy (candles) to play them. The banner at the top always says how to reach the next act.

- **Only three things to count in Acts I and II:** resolve (your health), grain and followers (plus Grail work in Act II). Everyone eats 1 grain a season. Grain left in store after eating powers you: keep 3 and you get +1 energy every other season, keep 6 and it's +1 every season (gold candles). The grain is not used up.

- **Use it or fight with it.** Every turn some **Trouble** turns up (wolves, endless rain, bandits, a Reply-All Scroll, "Thou Art on Mute"). Click a card to use its normal effect, or drag it onto the Trouble to fight: its ⚔ drives the Trouble off for a reward, its 🛡 blocks the blow it strikes at the end of the turn. A card does one or the other, never both. The red strip at the bottom of a card is a Fight button too.
- **A rival in every act.** Elder Dunstan of Lower Muckford (a moron), the Reeve of Sinisterby (the left-handed village) and Lord Konstantin Betko (posh, corrupt, magnificent hair). Each one schemes every turn, and all of it becomes extra strength when you face him as the act's boss. Drag ⚔ cards onto him to undo his scheming early.
- **A fresh deck each act.** Each act starts with its own starter deck and a pack of face-down cards: hover to see how rare each one is, click to open it (rares land with a loot-drop chime). Once they are open, click any you don't want to leave them out. In the office you also pick two habits from your old decks.
- **Act I, The Exile** (6 seasons at most). Gather 4 followers, then out-argue Elder Dunstan. He comes after 6 seasons anyway, stronger if you are not ready.
- **Act II, The Village** (6 seasons at most). Build the Grail Workshop, reach 4 Grail work, beat the Reeve of Sinisterby.
- **The Acquisition.** The King seizes your two best cards and most of the credit. You answer with a card: sign, protest, or hide the original sketch.
- **Act III, The Office.** Five meetings, each with one change request and some office Trouble. Each agenda item shows what Nod (accept), Object (refuse) and Working Group (later, bigger) do, and what happens if you ignore it: it passes and the Grail drifts. Rival committees sit here too. Then the Grand Unveiling against Lord Betko.
- **Scope Drift.** Each accepted change rewrites the Grail: wood, a handle, a lid, no jewels, the royal crest, bucket-sized, legs, and finally "more horse".
- **Curses, committees, events.** Curses clog your hand and some hurt at the end of a turn. Charter cards seat your own committees, which act every turn. Random events offer choices between seasons and meetings.
- **Endings.** The True Grail, The Stolen Grail, The Committee Grail (a Wooden Tankard, a Butter Churn, a Horse...), The Shed, or The Dream Fades (resolve runs out).

Music: sleazy seventies funk in a General MIDI style for the exile, the village and the bosses (swung sixteenths, wah-wah guitar, tremolo Rhodes, a sliding bass and a breathy sax), and eighties synth mixed with harpsichord in the office. M mutes it.

Controls: click a card to use it, drag it onto the Trouble, the boss or the rival to fight. Drag answer cards onto agenda items. Keys: 1 to 9 use a card, E ends the turn, C opens the Grail and chronicle drawer, M mutes the music, Esc cancels.

## Code

| File | What it holds |
| --- | --- |
| `js/data.js` | Cards, change requests, rivals, endings, tuning |
| `js/sim.js` | The rules (`GP.Saga`), no DOM, runs in Node. Also `GP.grailName` |
| `js/sprites.js` | Placeholder pixel sprites drawn from text maps |
| `js/backdrop.js` | Painted pixel backdrops (sky, clouds, mountains, the King's castle, meadow, office), generated once at half resolution |
| `js/render.js` | The animated scene (hut, village, office) and `GP.drawGrail`, which draws the Grail from its change list |
| `js/ui.js` | HUD, hand, Trouble and rival panels, agenda, packs, chronicle, modals |
| `js/sfx.js` | Sound effects synthesised live: card draws, plays, fights, pack openings, stingers |
| `js/main.js` | Boot and animation loop |
| `js/music.js` | Original loops per situation, synthesised live with Web Audio in an old General MIDI style: funk for acts I and II and bosses, synth plus the older harpsichord minuet for the office. `GP.Music.render(name, secs)` renders a tune offline for listening tests |
| `js/mobile.js` | Phones: fullscreen and landscape lock on first touch, the "turn sideways" notice, service worker registration |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installable web app: offline cache (network first, so new versions show straight away), fullscreen landscape launch, home-screen icons |
| `tools/simtest.js` | Headless balance check: a bot plays many sagas with several office strategies (`node tools/simtest.js 200`) |
| `tools/deaths.js` | Where the bot's sagas break down, and what costs the most resolve |
| `tools/bundle.js` | Builds a single-file `dist/grail-pending.html` for sharing |
| `tools/make-icons.js` | Draws the app icons with the game's own Grail renderer (needs Playwright) |

Design doc: see the project's Claude Doc "Holy Grail Bureaucracy: Game Design Doc" (section "Direction update: the Grail Saga").
