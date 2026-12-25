# Castaway Angler

A fishing and crafting game for the iPhone Home Screen. You wake up shipwrecked with an old fishing pole; you fish, gather and craft your way off the island, then sail on to real places and real species.

No timers, no hunger, no death. The island runs on your phone's clock: fish at dusk and the dusk fish are there.

Play it at **https://aingebritson.github.io/castaway-angler-game/** (on iPhone: Share → Add to Home Screen).

## Docs

| File | What it is |
| --- | --- |
| [docs/SPEC.md](docs/SPEC.md) | The design: pillars, systems, the region contract and how a region is made |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the code fits together, and what a new region needs from it |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Every departure from the spec and why, as a numbered log |
| [docs/WRITING.md](docs/WRITING.md) | The standard for every line people, the castaway and the pages say |
| [docs/PLAYTEST-NOTES.md](docs/PLAYTEST-NOTES.md) | Things noticed in play and not yet acted on |
| [docs/archive/](docs/archive/) | Finished plans: the improvement spec and the Alaska plan |
| [CLAUDE.md](CLAUDE.md) | Working rules for building the game with Claude Code |

## Play

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints on your phone (same Wi-Fi), or in a desktop browser at phone width. On iPhone, use Share → Add to Home Screen to play full screen and keep the save.

- **Cast:** drag back and let go, like a slingshot.
- **Bait:** wait for the float to go under, then tap.
- **Fight:** hold to reel, let go when the gauge runs red.
- **Lure:** hold to retrieve, pulse to keep the speed in the green band.
- **Sight cast:** land the bait ahead of a silhouette, not on it. Tap a silhouette to sketch it in the field guide.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Validate content, typecheck, build to `dist/` |
| `npm run preview` | Serve the built `dist/` |
| `npm test` | Every test: the simulation, each system, the region contract and a scripted playthrough from waking up to launching the raft |
| `npm run typecheck` | TypeScript, no build |
| `npm run validate` | Check every content file against its schema and cross-references, with a one-line writing summary |
| `npm run lint:writing` | The writing lint's full report (`docs/WRITING.md`); fails on any finding but a likely saying |
| `npm run pace` | Pacing simulator: plays the island at human speed and prints when each lesson and milestone arrives |
| `npm run sim -- --location rocky-point --rig starter --casts 10000 --at 2027-01-15T16:00Z` | Balance simulator: catch distribution, fight time, coins per hour |
| `npm run legend-odds -- old-gold river-master-popper 2026-12-26T15:00Z` | How many casts and minutes a legend takes, played in the real fishing scene |
| `npm run art:prompts` | Write a prompt sheet for every asset still on a placeholder |
| `npm run art:ingest` | Check, trim and convert images from `art/inbox/` and update the manifest |
| `npm run icons` | Re-render the app icon |

## Layout

| Folder | Holds |
| --- | --- |
| `content/` | Every species, place, person, errand, letter, legend and line of text, and `balance.json` for tuning. Data only. |
| `src/content/` | The content schemas (zod), the validator and the loaders for the browser and for Node |
| `src/sim/` | Catch model, fight model, sun and time, traps, crafting checks. Pure TypeScript: no DOM, no `Math.random`, no `Date.now`. |
| `src/state/` | One serialisable game state, its reducers, save codes and migrations |
| `src/scenes/` | Canvas scenes: the scene engine, the fishing interaction (`fishing/`), silhouettes, and the placeholder for art not yet loaded |
| `src/ui/` | Preact menus over the canvas |
| `src/platform/` | Storage, clock, audio, install: the only code that touches browser APIs |
| `src/dev/` | The dev harness (`T` in the browser console), loaded only by `npm run dev` |
| `scripts/` | Simulator, validator, writing lint, pacing bot, art pipeline |
| `tests/` | Vitest |
| `research/` | Per region: the dossier, sources, story brief and voice sheets. `_template/` starts a new region. |
| `art/` | The style bible, prompt sheets and the inbox for new images (not shipped) |
| `public/` | What ships as is: the art, its manifest, icons and the web app manifest |

## Debug panel

Settings (the clock, top right) → Debug panel: move the clock, jump to a phase, grant items, change the random seed, travel anywhere.

## Sources and licences

Species facts draw on FishBase and SeaLifeBase (CC BY-NC 4.0: facts cited, no text or photos copied), the IUCN Red List, government fisheries agencies such as NOAA Fisheries and the Alaska Department of Fish and Game, and the Florida Museum. All descriptions are original. Every species, occurrence, water event and taker cites its sources in `content/`, with the full lists in `research/<region>/sources.md`. A reference not yet checked against its source is marked `pending-review`, and the validator counts them; none are left.
