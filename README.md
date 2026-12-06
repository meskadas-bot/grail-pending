# Grail Pending

A medieval bureaucracy saga, played with cards. A madman dreams of the Holy Grail and gets thrown out of his village. He starts his own, the King steals the idea, and his heir has to finish it inside the Royal Grail Initiative, one meeting at a time.

This is **prototype v0.8**: the whole story as a roguelike deckbuilder with a committee table (about 25 minutes). The art is procedural pixel art painted in code.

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

Every decision is a card. You draw 5 a turn and spend energy to play them; the scene above the cards shows what happens.

- **Act I, The Exile.** A hut, a campfire and Odo the Mad. Forage, chop wood, rant at passers-by and dream. Gather 3 followers and 3 Vision. Followers do their own thing each season (farm, nap, gamble, wrestle geese).
- **Act II, The Village.** Ten winters later. Build the Grail Workshop, plough fields, hire craftsmen and hammer at the Grail. Every two seasons you add a new card to the deck.
- **The Acquisition.** When the Grail is half made, a herald arrives. The King seizes your two best cards and most of the credit. You respond with a card: sign, protest, or hide the original sketch.
- **Act III, The Office.** Odo dies; the heir joins the Royal Grail Initiative as Junior Under-Clerk. Their office deck is the family deck translated (Forage becomes Lunch with a Rival, Rant becomes Object, Ask the Elder becomes Cite Precedent, and so on). Each of the 5 meetings brings change requests from the King's experts. Answer them with cards: Object, Nod Along, Refer to a Working Group, Cite Precedent. **Anything left unanswered passes in silence.**
- **Scope Drift.** Each accepted change rewrites the Grail, live, on the Master Plan: wood, a handle, a lid, no jewels, the royal crest, bucket-sized, legs, and finally "more horse".
- **Resolve and bosses.** Resolve is your health. Each act ends with a boss who shows what they will do next turn: the Village Elder, the Royal Tax Collector, and the Lord Chancellor at the Grand Unveiling. Cards carry ⚔ (argue) and 🛡 (composure) values on top of their normal effect. Run out of resolve and the dream fades.
- **Curses.** Hangover, Gossip, Debt, Plague Rat, Paperwork, Grudge and Doubt clog your hand, and several hurt you if they are still in hand at the end of a turn. Risky cards (Tavern Bet, Moonshine, Borrow from the Abbey, Leak to the Town Crier) pay now and curse you later. Refused rivals may slip you a Grudge. Curses follow the family into the office.
- **Committees.** The table has 3 seats for your committees. Charter cards seat them, and each one acts every turn: the Village Council feeds people, the Steering Committee makes your first card free, the Committee for Saying No makes refusals free, and the Debating Society argues for you. Rival committees form too (the Abbey Tithe Board, the Gossip Circle, Pettifog's Risk Board, the Audit Office, the Brand Council). Drag ⚔ cards onto them to argue them down, or Call a Vote, Rally the Villagers, Cut Their Budget, Poach a Member or Take It Over. The Lord Chancellor hides behind two subcommittees that you have to break first.
- **Events.** Random events between seasons and between meetings, each a choice: a wandering monk, rats, the Goose Uprising, a relic seller, a hedge witch, a royal audit, a vacancy. Some let you remove cards from your deck.
- **Endings.** The True Grail (little drift, you keep the credit), The Stolen Grail (little drift, the King keeps it), The Committee Grail (a Wooden Tankard, a Butter Churn, a Horse...) The Shed (refuse so much that the King cancels the project), or The Dream Fades (run out of resolve).

Controls (desktop): click a card to play it (or drag it into the scene). Drag cards onto agenda items or rival committees to target them. Keys: 1 to 9 play a card, E ends the turn, C opens the Grail and chronicle drawer, M mutes the music, Esc cancels.

## Code

| File | What it holds |
| --- | --- |
| `js/data.js` | Cards, change requests, rivals, endings, tuning |
| `js/sim.js` | The rules (`GP.Saga`), no DOM, runs in Node. Also `GP.grailName` |
| `js/sprites.js` | Placeholder pixel sprites drawn from text maps |
| `js/backdrop.js` | Painted pixel backdrops (sky, clouds, mountains, the King's castle, meadow, office), generated once at half resolution |
| `js/render.js` | The animated scene (hut, village, office) and `GP.drawGrail`, which draws the Grail from its change list |
| `js/ui.js` | HUD, hand, agenda, Grail panel, chronicle, modals, sounds |
| `js/main.js` | Boot and animation loop |
| `js/music.js` | Original loops per act (exile waltz, village jig, office minuet, boss march), synthesised live with Web Audio in an old General MIDI style |
| `js/mobile.js` | Phones: fullscreen and landscape lock on first touch, the "turn sideways" notice, service worker registration |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installable web app: offline cache (network first, so new versions show straight away), fullscreen landscape launch, home-screen icons |
| `tools/simtest.js` | Headless balance check: a bot plays many sagas with several office strategies (`node tools/simtest.js 200`) |
| `tools/bundle.js` | Builds a single-file `dist/grail-pending.html` for sharing |
| `tools/make-icons.js` | Draws the app icons with the game's own Grail renderer (needs Playwright) |

Design doc: see the project's Claude Doc "Holy Grail Bureaucracy: Game Design Doc" (section "Direction update: the Grail Saga").
