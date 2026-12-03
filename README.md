# Grail Pending

A medieval bureaucracy management sim. The King wants the Holy Grail; you run the Royal Office of Sacred Procurement. Put the right people together and they work wonders, but they also invent forms, hire assistants and found committees. Build the Grail before Royal Patience runs out.

This is **prototype v0.2**: placeholder pixel art, two factions (Villagers and Knights), one Grail recipe.

## Play

Live build: https://meskadas-bot.github.io/grail-pending/ (updates on every merge to `main`).

No build step. Open `index.html` in a browser (double-clicking works), or serve the folder:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Add `?seed=123` to the URL to replay a specific run.

## How it plays

- **Start from nothing.** An empty meadow, one Mad Peasant, and the Grail as a vision in the sky that only he can see.
- **Build by drag and drop.** Drag a building card onto the meadow (or click a card, then a spot). Idle people come and build it.
- **People live their own lives.** They choose jobs, eat from the stores, sleep in their huts, forage, gamble and gossip. Drag a person onto a building to *nudge* them there; Mad Wat may ignore you.
- **Generations.** Spare food draws newcomers. Couples sharing a Hut have children; children grow up, move out and have their own. The old pass on. A year is about a minute; the Grail takes several generations.
- **Promotions and falls.** Peasants become Craftsmen and Master Artisans by crafting; a Training Yard turns them into Squires, then Knights and Aristocrats. Idle Knights gamble into Drunkards; overworked Villagers become Rebels.
- **Then the bureaucracy.** Building the Town Hall gets the King involved. He sends the recipe and a deadline (Royal Patience), a decree arrives every year, and every building gets paperwork that slows work and adds Red Tape. Audit it, abolish the fluff, keep the load-bearing forms. Combos of people work faster but spawn more paperwork and clerks, who eat and take up beds but never work.
- **The recipe is discovered as you go.** Building the Goldsmith, Gem Setter and Royal Chancery reveals the workshops for their sub-parts. Assemble the Grail at the Grail Altar before Royal Patience runs out.

Controls: drag and drop, click to inspect, Space to pause, 1x / 2x / 4x / 8x speed.

## Code

| File | What it holds |
| --- | --- |
| `js/data.js` | People types, buildings (including the Grail recipe tree), processes, combos, decrees, barks |
| `js/sim.js` | The simulation (`GP.Game`), no DOM, runs in Node |
| `js/sprites.js` | Placeholder pixel sprites drawn from text maps |
| `js/render.js` | Canvas meadow, buildings, people, drag and drop |
| `js/ui.js` | Side panel, modals, sounds |
| `js/main.js` | Boot and main loop |
| `tools/simtest.js` | Headless balance check: a greedy bot plays many runs (`node tools/simtest.js 40`) |
| `tools/bundle.js` | Builds a single-file `dist/grail-pending.html` for sharing |

Design doc: see the project's Claude Doc "Holy Grail Bureaucracy: Game Design Doc".
