# Grail Pending

A medieval bureaucracy management sim. The King wants the Holy Grail; you run the Royal Office of Sacred Procurement. Put the right people together and they work wonders, but they also invent forms, hire assistants and found committees. Build the Grail before Royal Patience runs out.

This is **prototype v0.1**: placeholder pixel art, two factions, one recipe, one 15-day run.

## Play

No build step. Open `index.html` in a browser (double-clicking works), or serve the folder:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Add `?seed=123` to the URL to replay a specific run.

## How it plays

- **Drag people onto workstations.** Each station makes one part of the Grail, and only some people can do each job. A red ✗ means "not my department".
- Parts flow up the recipe tree: 6 sub-parts → Golden Bowl, Jewelled Stem, Royal Approval → the Grail.
- **Processes** (the little scrolls on each desk) add work and **Red Tape**, which slows everything. Abolish them, but **audit** first (1 audit per day): two are secretly load-bearing, and a royal decree will demand them later. Abolish a required one and the King's inspector rejects that station's parts until you reinstate it.
- **Combos** make people far faster, and also spawn new processes and Annex staff:
  - Knightly Escort: Knight + Squire + any Villager
  - Masterful Collaboration: 2 Craftsmen / Master Artisans
  - Many Hands: 3 Peasants
  - Chivalric Paperwork: Aristocrat + Knight (certified parts please the King more)
- **Promotions and falls.** People promote by working (Squire → Knight → Aristocrat, Peasant → Craftsman → Master Artisan). Idle Knights gamble and fall to Drunkard; overworked Villagers fall to Rebel. Rest villagers in the courtyard.
- **Each evening** the ledger settles wages and upkeep. Every second morning a royal decree arrives.
- Win by assembling the Grail before Royal Patience hits zero. Finished top parts add days.

Controls: drag and drop, click to inspect, Space to pause, 1x / 2x / 4x speed.

## Code

| File | What it holds |
| --- | --- |
| `js/data.js` | Characters, stations (recipe tree), processes, combos, decrees, barks |
| `js/sim.js` | The simulation (`GP.Game`), no DOM, runs in Node |
| `js/sprites.js` | Placeholder pixel sprites drawn from text maps |
| `js/render.js` | Canvas map, animation, drag and drop |
| `js/ui.js` | Side panel, modals, sounds |
| `js/main.js` | Boot and main loop |
| `tools/simtest.js` | Headless balance check: a greedy bot plays many runs (`node tools/simtest.js 40`) |
| `tools/bundle.js` | Builds a single-file `dist/grail-pending.html` for sharing |

Design doc: see the project's Claude Doc "Holy Grail Bureaucracy: Game Design Doc".
