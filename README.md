# Grail Pending

A medieval bureaucracy saga, played with cards. A madman dreams of the Holy Grail and gets thrown out of his village. He starts his own, the King steals the idea, and his heir has to finish it inside the Royal Grail Initiative, one meeting at a time.

This is **prototype v0.3**: a thin, playable version of the whole story (about 15 minutes), placeholder pixel art.

## Play

Live build: https://meskadas-bot.github.io/grail-pending/ (updates on every merge to `main`).

No build step. Open `index.html` in a browser (double-clicking works), or serve the folder:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Add `?seed=123` to the URL to replay a specific run.

## How it plays

Every decision is a card. You draw 5 a turn and spend energy to play them; the scene above the cards shows what happens.

- **Act I, The Exile.** A hut, a campfire and Odo the Mad. Forage, chop wood, rant at passers-by and dream. Gather 3 followers and 3 Vision. Followers do their own thing each season (farm, nap, gamble, wrestle geese).
- **Act II, The Village.** Ten winters later. Build the Grail Workshop, plough fields, hire craftsmen and hammer at the Grail. Every two seasons you add a new card to the deck.
- **The Acquisition.** When the Grail is half made, a herald arrives. The King seizes your two best cards and most of the credit. You respond with a card: sign, protest, or hide the original sketch.
- **Act III, The Office.** Odo dies; the heir joins the Royal Grail Initiative as Junior Under-Clerk. Their office deck is the family deck translated (Forage becomes Lunch with a Rival, Rant becomes Object, Ask the Elder becomes Cite Precedent, and so on). Each of the 5 meetings brings change requests from the King's experts. Answer them with cards: Object, Nod Along, Refer to a Working Group, Cite Precedent. **Anything left unanswered passes in silence.**
- **Scope Drift.** Each accepted change rewrites the Grail, live, on the Master Plan: wood, a handle, a lid, no jewels, the royal crest, bucket-sized, legs, and finally "more horse".
- **Endings.** The True Grail (little drift, you keep the credit), The Stolen Grail (little drift, the King keeps it), The Committee Grail (a Wooden Tankard, a Butter Churn, a Horse...) or The Shed (refuse so much that the King cancels the project).

Controls: click a card to play it (or drag it into the scene); cards that target an agenda item go onto that item. Keys: 1 to 9 play a card, E ends the turn, Esc cancels.

## Code

| File | What it holds |
| --- | --- |
| `js/data.js` | Cards, change requests, rivals, endings, tuning |
| `js/sim.js` | The rules (`GP.Saga`), no DOM, runs in Node. Also `GP.grailName` |
| `js/sprites.js` | Placeholder pixel sprites drawn from text maps |
| `js/render.js` | The animated scene (hut, village, office) and `GP.drawGrail`, which draws the Grail from its change list |
| `js/ui.js` | HUD, hand, agenda, Grail panel, chronicle, modals, sounds |
| `js/main.js` | Boot and animation loop |
| `tools/simtest.js` | Headless balance check: a bot plays many sagas with several office strategies (`node tools/simtest.js 200`) |
| `tools/bundle.js` | Builds a single-file `dist/grail-pending.html` for sharing |

Design doc: see the project's Claude Doc "Holy Grail Bureaucracy: Game Design Doc" (section "Direction update: the Grail Saga").
