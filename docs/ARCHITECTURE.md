# Architecture

How the code fits together, as of 9 December 2026 (four regions built, v1 in playtest). The design is in `docs/SPEC.md`; this file is about the code that serves it. Keep it true: a new module, a new layer rule or a new region-specific exception belongs here.

## 1. Layers

| Layer | Folder | May import | Rule |
| --- | --- | --- | --- |
| Content | `content/` | — | JSON data only: every species, place, person, errand, letter, legend, line of text and tuning number |
| Content code | `src/content/` | `sim/` | The zod schemas, the validator (`assemble.ts`) and the loaders |
| Simulation | `src/sim/` | `content/` types | Pure: no DOM, no `Math.random`, no `Date.now`. Time and an `Rng` are passed in |
| State | `src/state/` | `sim/`, `content/` | The save, its reducers and the rules that read it. Runs in Node |
| Scenes | `src/scenes/` | `state/`, `sim/`, `platform/` | Canvas 2D: the scene engine and the fishing interaction |
| UI | `src/ui/` | everything above | Preact panels and cards over the canvas |
| Platform | `src/platform/` | — | The only code that touches browser APIs: storage, clock, audio, assets, install |
| Dev | `src/dev/` | — | The console harness `T`, loaded only by the dev server |

`sim/`, `state/` and `content/` run in Node too, which is how the tests, `npm run sim` and `npm run pace` play the game without a browser.

## 2. Boot and the frame

1. `src/main.tsx` loads the content (`loadBrowser.ts`: Vite inlines every JSON file at build, then `assembleContent` parses and cross-checks it), the save (`platform/storage.ts`: IndexedDB, falling back to localStorage) and the art manifest.
2. The save is brought up to date by `migrate` (section 7), or a new game starts.
3. A `Store` is made, with the content, the system clock, the device time zone and a debounced saver.
4. `ui/App.tsx` renders and creates the scene `Engine` on the canvas. The engine runs one `requestAnimationFrame` loop. Each frame it draws the location's painting (or a placeholder painter until the art loads), then runs and draws a `Fishing` interaction if the place has castable water.

`window.game` and `window.engine` are there for the console, and in dev so is the harness, `window.T`.

## 3. State and actions

**One state.** `GameState` in `src/state/state.ts` is everything the save holds. Nothing else persists.

**One way to change it.** A reducer is `(draft, ctx, ...args) => result`, where `ctx` is `{ content, now, deviceTz }`. `store.act(fn, ...args)` clones the state with `structuredClone`, runs the reducer on the clone, then, after every action:

- `checkLessons`: a lesson may have just been learned,
- `checkThoughts`: the castaway may have something to say,
- `checkLetters`: a letter may be waiting in town,

then commits the clone, saves, and tells listeners. `store.run` is the same for reducers that return `GameEvent[]`, which are also broadcast to the UI: toasts, item gains, pages, reveals, lessons, thoughts, scenes, the ending. `App.tsx` queues the cards so only one shows at a time.

`ctx.now` is the system clock plus the debug panel's offset (`state.debug.timeOffsetMs`), so moving the clock in the debug panel moves the whole game.

**Where the reducers are.**

| Module | Holds |
| --- | --- |
| `actions.ts` | Inventory helpers, the hotspot condition strings, the rig, travel, gathering, bottles, the catch pipeline (cast, bite, land, lose, taken, keep, release), crafting, the camp, traps, the raft, equipment, and errand progress (`on*Quests`) |
| `port.ts` | The market, shops, the orders board, and taking and handing in errands |
| `talk.ts` | Conversations: first meetings, remarks, topics, errand scenes, letters |
| `legends.ts` | Legend stages, signs witnessed, hooked, lost and landed, the other castaway's list |
| `museum.ts` | Donating and preserving, wings, the trophy wall, badges |
| `lessons.ts` | Lessons, and `holds()`, the condition evaluator most systems share |
| `thoughts.ts` | Story thoughts and saying the next goal out loud |
| `goals.ts` | The next goal, derived from state every time and never stored |
| `known.ts` | The guide's whole observations (`noteObs`) and "What do I know?" |
| `travel.ts` | Which regions and places are open: boats, charts, the flood pulse, seasonal zones |
| `daily.ts`, `companions.ts`, `tutorial.ts`, `sources.ts` | The word of the day, companions' lines, the opening walkthrough, where an item is found |

## 4. Content

`content/` is parsed through the schemas in `src/content/schema.ts`, then `assembleContent` (`src/content/assemble.ts`) builds one `Content` object and checks what a schema cannot:

- every id a record names exists,
- every rumour and clue a reward grants is said in a beat,
- the gear ladder (`ladder.ts`): prices rise with stats, one price per item, every tier opens something,
- the legend rules: two routes per clue dimension, three sign kinds, landed remarks,
- the fixed points of the region contract (the rest is in `tests/regions.test.ts`),
- the flood pulse leaves a bank to cast from at every water level.

The same function runs in the browser at boot, in `npm run validate`, in the build and in every test, so content that loads in a test loads in the game. `npm run validate` (and so the build) also runs the writing lint (`scripts/lib/writing.ts`), and with `WRITING_STRICT` on it fails on the lint's errors. Tuning numbers are in `content/balance.json`, read as `content.balance`.

The whole of `content/` is inlined into the JavaScript bundle, research and art-prompt fields included (section 9).

## 5. Conditions

Content says "only when" in five ways. They overlap, and section 9 lists bringing them together as debt.

| Language | Defined | Evaluated | Used by |
| --- | --- | --- | --- |
| Hotspot strings: `"flag:x"`, `"!has:y"`, `"quest:z\|took:w"` | `Hotspot.showIf`, `hideIf` | `cond()` in `state/actions.ts` | Hotspots on scenes |
| Unlock conditions: flag, lesson, boat tier, chart, water level, item | `Condition` in `schema.ts` | `holds()` in `state/travel.ts` | Regions and locations |
| Player conditions: stats, counts, held, caught, clue, visited, away, carrying, letter, legend stage, `since` a talk or visit, phase, weekday, day | `LessonCond` in `schema.ts`, in groups (`when: LessonCond[][]`, any group all holding) | `holds()` in `state/lessons.ts`; `whenHolds()` in `state/talk.ts` for groups | Lessons, thoughts, remarks, topics, letters, companions, and an errand's `when` (whether it is offered) |
| World conditions: phase, month, water, moon, date, weekday, hours | `WorldCond` in `schema.ts`, in groups | `whenWorld()` in `sim/events.ts` | Zones, water events, takers, signs, a catch goal's `when` |
| Errand goal fields: species, place, phase, moon, grade, gear, companion, kept, flesh and more | `QuestGoal` in `schema.ts` | `on*Quests` in `state/actions.ts` | Errand progress |

## 6. Simulation

| Module | What it decides |
| --- | --- |
| `catch.ts` | Which fish could be here now, one weighted draw for this rig and bait, its size and grade, the wait before a bite, sight-casting reactions, legend chances |
| `fight.ts` | The fight: one control (hold to reel), tension, stamina, line capacity, cover, a legend's stages. Steppable, so the simulator can fight thousands of fish |
| `events.ts` | Water events and takers, and `whenWorld` |
| `legends.ts` | Which signs can show and how often |
| `runs.ts` | Alaska's salmon runs: a curve over the real calendar, drawn per year |
| `water.ts` | The flood pulse: the river's level by month, and which zones and paintings go with it |
| `time.ts` | Local time, sun phases and the moon from epoch ms and a time zone |
| `world.ts` | Things that run on timestamps: regrowth, traps, the drying rack, crafting checks |
| `simulate.ts` | The balance simulator behind `npm run sim` and the sim tests |
| `rng.ts` | The seeded random stream; the save keeps its state in `rng` |

## 7. Saves

- `SAVE_VERSION` and `MIGRATIONS` in `state/state.ts`: each entry upgrades a save from version N to N + 1.
- After the migrations, repair passes run on every load and are safe to repeat: `notePlaces`, `noteHistory`, `notePeople`, and `inferObs` for the guide.
- Last, any top-level field a newer build added is filled from `newGame`, and nested objects are merged over their defaults. So a new field with a default needs no migration; a change in meaning or shape does.
- Content ids live in saves: inventory, `everHeld`, quests, guide entries, people, letters, lessons, thoughts, legends. Renaming or removing one needs a migration.
- Save codes (export and import) are `CA1.` plus base64 JSON, and go through `migrate` on the way in.

## 8. Scenes and UI

- `scenes/engine.ts`: the canvas, the loop, light for the hour, fitting the art to the screen (`fit.ts`), rebuilding the fishing interaction when the water or the season changes the zones.
- `scenes/fishing.ts`: the whole fishing interaction in one class (section 9): the touch, casting, waiting, nibbles and the bite, the fight, lure retrieves, swimmers to sight-cast to, water events, legend signs and the duel, companions' lines, and all of their drawing.
- `scenes/silhouettes.ts`: creature shapes drawn in code, used for swimmers on the water and as placeholders.
- `scenes/painters*.ts`: placeholder paintings for every location, shown until the real painting loads. `light.ts` shades both for the time of day.
- `ui/App.tsx`: the screen: the canvas, hotspots, the top bar, the nav, and the queue of cards. `panels.tsx` (bag, rig, craft, camp, map, settings, debug), `port.tsx` (market, shops, board, people, museum), `guide.tsx` (field guide, journal, "What do I know?"), `cards.tsx` (reveal, haul, page, lesson, scene, thought, ending), `coach.tsx` (the opening walkthrough), `bits.tsx` (shared pieces), `hooks.ts` (`useGame`, `useGameState`, `useTick`).

## 9. Known weak spots

From the code and docs review of 9 December 2026, in the order to fix them. Each fix should leave behaviour unchanged unless it says otherwise, and the checks in `CLAUDE.md` must pass after each.

1. **No test loads a real save.** The migration tests use saves built in the test. Before any refactor, export save codes from the phone and add them to `tests/` as fixtures that must load and play.
2. **Region-specific code.** These name a region, place, person or species in code, so a new region misses them without any check failing:
   - `state/goals.ts`: `stage()` lists boats by id and knows none of Alaska's (`travel.ts` already has `boatTier`).
   - `state/museum.ts`: the grand slam's three species and the island badge; badges in general are code, not content.
   - `ui/panels.tsx`: the island's and the river's maps drawn in SVG, now only fallbacks, since every region has a painted map.
   - `ui/App.tsx`: the raft lands at `port-esperanza` by id.
   - `scenes/engine.ts`: `SEA_LEVEL` sets the surf sound by painter id.
   - `scenes/fishing.ts`: river dolphins drawn by species id; rod colours chosen by id substring.
   - `content/assemble.ts`: a clue from a page is counted as the island's.

   The island's opening is bespoke by design (the walkthrough, the raft and the island's tools in `tutorial.ts`, `goals.ts`, `actions.ts` and `panels.tsx`); that is not debt. The rest should move into content, with a test that runs every region through the same checks.
3. **Research drafts duplicate content.** `research/alaska/records/` copies Alaska's species, occurrences and runs, and has already drifted from `content/`. `scripts/check-alaska-records.ts` exists only for those drafts. Delete both.
4. **Errand goals grow one feature per errand.** `QuestGoal` has 21 types, 13 used by a single errand, and catch goals take 28 options. A landed fish and a kept fish are checked by two separate lists of filters (`onCatchQuests` and `onKeepQuests`), so a "kept" goal ignores filters such as `phase` and `with`; no errand combines them yet. One matcher for a catch against a goal, used by both, closes that. `catchAny.grade` is a loose string.
5. **`state/actions.ts` is a catch-all** of 1,200 lines. It splits along the table in section 3: inventory and conditions, the catch pipeline, the island (gathering, bottles, camp, traps, raft), and errand progress.
6. **`scenes/fishing.ts` is one class of 2,100 lines**, untested, and holds the feel of the game. Split it into the cast-to-landing state machine (pure enough to test), swimmers and sight casting, water events and legend signs, and drawing. Record `npm run sim` and `npm run pace` output first, and do it between playtests.
7. **Placeholder painters.** About 1,700 lines of painted-in-code scenery now show only until the art loads, and each region has added a file. One generic placeholder (sky, water from the scene's own `waterPolygon`, ground) would do; the horizon can come from the water polygon, as it already does once art loads.
8. **Five condition languages** (section 5). "Time of day", "weekday", "flag" and "holds an item" each exist in two or three of them, and the hotspot strings cannot be checked by the schema. Converge on one player-and-world condition shape.
9. **Smaller:**
   - The bundle is 1.6 MB (409 kB gzipped), and about 45% of the content in it is research and art-prompt fields the game never shows (`sources`, `designNotes`, `visualNotes` and the like). Strip them at build.
   - Tests are named for when they were written (`playtest-fixes`, `spine`, `river`) rather than what they cover, and each file builds its own player and clock. Shared helpers in `tests/` would help.
   - Importing a save code in `ui/panels.tsx` uses `Date.now()` rather than the store's clock.
   - `Occurrence.conditions` (moon, tide, weather) is in the schema, but no content uses it and nothing reads it. Use it or remove it.

## 10. A new region

Content and art, per `docs/SPEC.md` sections 12 and 14:

- `content/regions.json` (the region, its signature, its arrival spot and rig, its passage), `content/locations/<region>.json`, `content/species/<region>.json`, `content/occurrences/<location>.json`
- people, errands, letters, thoughts, rumours, companions, shops, items and recipes in the shared files
- its legend and named fish in `content/legendaries.json`
- art through `npm run art:prompts` and `npm run art:ingest`
- `research/<region>/` from `research/_template/`

Engine work, if the region's signature mechanic needs it, comes first, with tests, and is logged in `docs/DECISIONS.md` (Alaska's was entry 113). Until section 9's item 2 is done, also check the places it lists. `tests/regions.test.ts` holds the new region to the contract from its first day.
