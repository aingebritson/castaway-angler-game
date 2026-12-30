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
| Sound | `src/sound/` | `sim/rng.ts` | Pure: numbers and an `Rng` in, samples out. No Web Audio, no `Math.random`. Only the sound trial uses it so far (decisions entry 148) |
| Platform | `src/platform/` | `sound/`, `sim/rng.ts` | The only code that touches browser APIs: storage, clock, audio, assets, install |
| Dev | `src/dev/` | — | The console harness `T`, loaded only by the dev server |
| Toys | `src/toys/` | `sim/`, `sound/`, `content/`, `scenes/`, the reducers in `state/`, and `platform/` but for its storage | Trial pages beside the game, linked from nowhere in it (decisions entry 143). Never `state/store.ts`, `platform/storage.ts` or `ui/`: a toy shares the game's origin, so it makes no `Store` and touches neither IndexedDB nor localStorage. `tests/tide-trial.test.ts` and `tests/sound-trial.test.ts` walk each page's imports to hold it to that. Its entry touches the DOM, as `main.tsx` does |

`sim/`, `state/` and `content/` run in Node too, which is how the tests, `npm run sim` and `npm run pace` play the game without a browser. So does `sound/`, which is how its sounds are measured and drawn by someone who cannot hear them (section 8).

## 2. Boot and the frame

1. `src/main.tsx` loads the content (`loadBrowser.ts`: Vite inlines every JSON file at build, then `assembleContent` parses and cross-checks it), the save (`platform/storage.ts`: IndexedDB, falling back to localStorage) and the art manifest.
2. The save is brought up to date by `migrate` (section 7), or a new game starts.
3. A `Store` is made, with the content, the system clock, the device time zone and a debounced saver.
4. `ui/App.tsx` renders and creates the scene `Engine` on the canvas. The engine runs one `requestAnimationFrame` loop. Each frame it draws the location's painting (or the placeholder until the art loads), then runs and draws a `Fishing` interaction if the place has castable water.

`window.game` and `window.engine` are there for the console, and in dev so is the harness, `window.T`.

## 3. State and actions

**One state.** `GameState` in `src/state/state.ts` is everything the save holds. Nothing else persists.

**One way to change it.** A reducer is `(draft, ctx, ...args) => result`, where `ctx` is `{ content, now, deviceTz }`. `store.act(fn, ...args)` clones the state with `structuredClone`, runs the reducer on the clone, then, after every action (`checkBoards` first, for whatever waits on the blackboard's lines):

- `checkLessons`: a lesson may have just been learned,
- `checkThoughts`: the castaway may have something to say,
- `checkLetters`: a letter may be waiting in town,
- `checkOwnList`: a line of the castaway's own list may be due to be written or marked,

then commits the clone, saves, and tells listeners. `store.run` is the same for reducers that return `GameEvent[]`, which are also broadcast to the UI: toasts, item gains, pages, reveals, lessons, thoughts, scenes, the ending. `App.tsx` queues the cards so only one shows at a time.

`ctx.now` is the system clock plus the debug panel's offset (`state.debug.timeOffsetMs`), so moving the clock in the debug panel moves the whole game.

**Where the reducers are.**

| Module | Holds |
| --- | --- |
| `actions.ts` | Nothing of its own: it re-exports the five below, so the UI, the scenes and other modules import reducers from one place |
| `core.ts` | What every reducer shares: `Ctx`, `GameEvent`, `Reveal`, the clock and dice, the bag, the log, the rig and equipment, travel, the journal's pins and notes |
| `conditions.ts` | The one condition language: `holds()`, `whenHolds()`, `hotspotVisible()` and `worldAt()` (section 5), and `sayable()`, the lines of a list that can be said now |
| `catching.ts` | The catch pipeline: cast, bite, land, lose, taken, junk, sightings and refusals, then keep, release or cut for bait |
| `camp.ts` | Pickups (a bottle opens, a crate breaks), gathering, bottles and pages, crafting, cleaning, traps, the raft. Preserving: the island's drying rack and each town's smokehouse are one rack, read from content by `rackAt` (a `cure` hotspot, or a place with a fire); each slot records the place it hangs in (`RackSlot.at`) and cures on that place's clock |
| `errands.ts` | Errand progress (`on*Quests`), with one matcher for a fish against a catch errand, landed or kept (`catchMatches`); what belongs to one visit to a place, cleared on leaving (`leaveQuests`); minutes spent somewhere (`passTime`, called by `App.tsx` every five seconds while an errand waits on it) |
| `port.ts` | The market, shops, the orders board, and taking and handing in errands. A kept fish's price now (`priceNow`: its grade, its age and the cooler, or its cure), and its freshness for the UI (`freshness`, `curedWord`) |
| `questions.ts` | Questions in a talk: which answer is right (`judge`), the quiz made from the field guide (`makeQuiz`), and the errands that rest on them. `answer` returns the beats that follow, so the card needs no rules of its own |
| `boards.ts` | The blackboard: whose each line is (worked out from the guide, never saved), the rival's morning, lines rubbed out, the smallest fish |
| `lists.ts` | The castaway's own list, and when the other castaway's stops promising more |
| `talk.ts` | Conversations: what plays as a person opens (a first meeting and the errand after it), what the player chooses to hear (errands, remarks, topics, reporting back), the dot rule (`newsFor`), their line, letters |
| `legends.ts` | Legend stages, which legends are still in the water, his one chance on each cast and the casts counted for him (`drawLegend`, `castsFor`), signs witnessed, hooked, lost and landed, the other castaway's list |
| `museum.ts` | Donating and preserving, wings and the things on show in them beside the jars (`exhibitsOnShow`, `Region.exhibits`), a wing left whole by a change of content (`syncWings`, on load), the trophy wall, badges |
| `lessons.ts` | Lessons: when one opens, what teaches it |
| `thoughts.ts` | Story thoughts and saying the next goal out loud |
| `goals.ts` | The next goal, derived from state every time and never stored |
| `known.ts` | The guide's whole observations (`noteObs`) and "What do I know?" |
| `travel.ts` | Which regions, places and zones are open: boats, charts, the flood pulse, seasonal zones; and why not, in the castaway's words (`lockReason` for a place, `zoneLock` for a zone, `whyNoCast` for a place with no water to cast into now, `closedWater` for closed water in sight of open water); which places are only for looking at (`lookOnly`); the tide in words for the map (`tideLines`) |
| `seasons.ts` | Closed seasons in the guide's words: what is closed now and when it opens, or when it closes next |
| `daily.ts`, `companions.ts`, `tutorial.ts`, `sources.ts` | The word of the day, companions' lines, the opening walkthrough, where an item is found |

## 4. Content

`content/` is parsed through the schemas in `src/content/schema.ts`, then `assembleContent` (`src/content/assemble.ts`) builds one `Content` object and checks what a schema cannot:

- every id a record names exists,
- every rumour and clue a reward grants is said in a beat,
- the gear ladder (`ladder.ts`): prices rise with stats, one price per item, every tier opens something,
- the legend rules: two routes per clue dimension, three sign kinds, landed remarks,
- the fixed points of the region contract (the rest is in `tests/regions.test.ts`),
- the flood pulse leaves a bank to cast from at every water level, and the tide does at every state,
- nothing needs one state of the tide, and no closed season keeps an errand waiting longer than `balance.closures.errandWaitDays` (`possible.ts`, which also checks the closed seasons' own records, and that a blackboard has the lines an errand asks for on every day),
- a question can be answered, a goal adds up, a line on a blackboard can be beaten (`asks.ts`),
- water nobody may fish (`Zone.noFishing`) has nothing in it that needs fishing, and no castable water beyond it,
- a place that some days has nowhere to cast says why, and when it opens (`Zone.closed`),
- where one zone can close beside another that stays open, each says where in the painting its water is (`Zone.painted`),
- a hole in the ice is one to a place, inside the painting, with nothing in it that needs open water (`Zone.hole`).

The same function runs in the browser at boot, in `npm run validate`, in the build and in every test, so content that loads in a test loads in the game. `npm run validate` (and so the build) also runs the writing lint (`scripts/lib/writing.ts`), and with `WRITING_STRICT` on it fails on the lint's errors. Tuning numbers are in `content/balance.json`, read as `content.balance`.

The whole of `content/` is inlined into the JavaScript bundle, but not the research and art-prompt fields the game never shows: the build strips sources (a species keeps its source titles, for the field guide), design notes and the notes the art prompts are written from (`src/content/research.ts`, applied by a plugin in `vite.config.ts`). The browser assembles with `research: false`; everywhere else `assembleContent` requires them.

## 5. Conditions

Content says "only when" in one language, `Cond` in `schema.ts`, judged by `holds()` in `state/conditions.ts` (decisions entry 126). A condition is about the world or about the player:

- **The world's part** (`WorldCond`): phase, month, water, tide, moon, date, weekday, hours. The simulation judges these alone, with no player (`worldHolds` and `whenWorld` in `sim/events.ts`), so zones, water events, takers, a legend's signs and a catch errand's `when` take only these.
- **The player's part**: stats, counts, held, kinds, at, hookless, day, pages, know, flag, quest, met, caught, clue, visited, away, carrying, letter, legend, recipe, boat. With `not`, and `since` (a talk or a visit) for what people say.

The world's part is judged where the player is, or, for an unlock, at the place it opens (`Scope` in `conditions.ts`). A `when` is groups: any one group, all holding. Lessons, thoughts, remarks, topics, letters, companions, errands' `when`, a legend's sign's `after`, hotspots (`Hotspot.when`), the unlocks of regions, places and zones, and a line in a list that waits (`{ say, when }`, decisions entry 134) all use it. `assembleContent` checks every id a condition names.

Errand goals are not conditions: `QuestGoal` fields say what fish counts, and `catchMatches` in `state/errands.ts` checks one against them (section 9, item 2).

## 6. Simulation

| Module | What it decides |
| --- | --- |
| `catch.ts` | Which fish could be here now, one weighted draw for this rig and bait, its size and grade, the wait before a bite, sight-casting reactions, legend chances, and what a fish finder shows (the counts and the big mark); what a fish is worth (`fishValue`) and how its price falls with age (`freshStep`, `freshMult`, `freshLeftMs`) |
| `fight.ts` | The fight: one control (hold to reel), tension, stamina, line capacity, cover, a legend's stages. Steppable, so the simulator can fight thousands of fish |
| `events.ts` | Water events and takers, and `whenWorld` |
| `legends.ts` | Which signs can show and how often; how many casts he takes to come (`castsToHook`) |
| `runs.ts` | Alaska's salmon runs: a curve over the real calendar, drawn per year |
| `water.ts` | The flood pulse: the river's level by month, and which zones and paintings go with it or with the tide (`tideAt` reads a place's tide from content); `castBands`, each castable zone's band of cast distance as the scene reads it, and `waterBands`, the same with the water nobody may fish |
| `limits.ts` | Legal sizes: the region's and the place's own together |
| `board.ts` | A blackboard's lines: when one is beaten, and which the rival may take back and by how much |
| `closures.ts` | Closed seasons: whether a kind is closed in a region on a day, when it opens, and when it closes next (`Region.closures`) |
| `tide.ts` | The tide from epoch ms and a place's figures: height, the last and next high and low, and the state read against them (`tideReader`, `tideNow`); what it is doing in words (`tideWords`); which way it is going, and whether that is too close to a turn to tell (`tideWay`); the wet it leaves on a pile (`wetMark`); how long a player at one hour waits for each state (`longestWaits`, behind `scripts/tide-waits.ts`). The figures are content (`Location.tide`, `Region.tide`); no place has any yet, so only the tide trial shows one |
| `pools.ts` | Who is out in the tide pools at one low water (`whoIsOut`): the same low, player and notebook always give the same animals. Only the tide trial uses it so far; `scripts/pool-odds.ts` prints how long a notebook takes to fill |
| `time.ts` | Local time, sun phases and the moon from epoch ms and a time zone |
| `world.ts` | Things that run on timestamps: regrowth, traps, crafting checks (the rack's timing is in `state/camp.ts`) |
| `simulate.ts` | The balance simulator behind `npm run sim` and the sim tests; what a zone's junk is worth an hour (`junkValue`, an expectation that draws no dice) |
| `rng.ts` | The seeded random stream; the save keeps its state in `rng` |

## 7. Saves

- `SAVE_VERSION` and `MIGRATIONS` in `state/state.ts`: each entry upgrades a save from version N to N + 1.
- After the migrations, repair passes run on every load and are safe to repeat: `notePlaces`, `noteHistory`, `notePeople`, and `inferObs` for the guide.
- Last, any top-level field a newer build added is filled from `newGame`, and nested objects are merged over their defaults. So a new field with a default needs no migration; a change in meaning or shape does.
- Content ids live in saves: inventory, `everHeld`, quests, guide entries, people, letters, lessons, thoughts, legends. Renaming or removing one needs a migration. A migration may name the ids it moves (migration 5 the river's people, migration 6 the zone that became the Drop's open blue); it is the one place code may.
- Save codes (export and import) are `CA1.` plus base64 JSON, and go through `migrate` on the way in.
- `tests/fixtures/saves/` holds saves as earlier builds wrote them, one or more for each save version from 3; `tests/saves.test.ts` makes every one migrate, name only content that exists, round-trip through a save code and still play. A fixture is never edited to make it pass: a failure there is a broken save on a phone. Its README says how to add a save from a phone.

## 8. Scenes and UI

- `scenes/engine.ts`: the canvas, the loop, light for the hour, fitting the art to the screen (`fit.ts`), rebuilding the fishing interaction when the water or the season changes the zones. It keeps two lists: the zones the player can fish, and all that the date and the water leave open, which the painting follows. With nothing to cast into, it gives the reason (`whyNoCast`) on arrival and on a tap (entry 149). A change that comes while the line is out waits until it is in (entry 143). It needs only part of the store (`SceneStore`), and a trial page can give it its own fishing class and painter (`EngineParts`); the game gives it neither.
- `scenes/fishing/`: the fishing interaction. `scene.ts` is the `Fishing` class: its state, the screen's geometry, the touch, and the line from the cast to the landing (casting, waiting, nibbles and the bite, the fight, lure retrieves, landing and losing), the duel and the companion's lines. Its other parts are functions of the scene: `swimmers.ts` (fish to sight-cast to, animals passing), `events.ts` (water events, a legend's signs, his follow and his take) and `draw.ts` (everything on the canvas). `types.ts` holds what they share. No other module writes the scene's state. A cast distance is a rule (reach, the start of a fight, a lure's time in a zone); `yOf` turns it into a place on the screen, evenly out to the horizon, or, where the zones are placed in the painting, within each zone's own water (entry 152). Where the one open zone is a hole (`Zone.hole`), `scene.hole` is its place on the screen: letting the line down skips the aim, the line, the drops and the rings keep to it, and `draw.ts` paints no fish (entry 153). The scene's logic runs in Node: `tests/fishing-scene.test.ts` drives it by touch, and `npm run golden` fingerprints its play and drawing for changes that should change neither.
- `scenes/piles.ts`: the wet on a place's piles while the tide falls (`scene.piles`), drawn by the engine over the painting.
- `scenes/silhouettes.ts`: creature shapes drawn in code, used for swimmers on the water and as placeholders.
- `scenes/placeholder.ts`: what a place looks like until its painting loads: the sky for the hour, the scene's water polygon as water, plain ground. The same for every place. `light.ts` shades it and the paintings for the time of day.
- `ui/App.tsx`: the screen: the canvas, hotspots, the top bar, the nav, and the queue of cards. `panels.tsx` (bag, rig, craft, camp, map, settings, debug), `port.tsx` (market, shops, board, people, museum), `guide.tsx` (field guide, journal, "What do I know?"), `cards.tsx` (reveal, haul, page, lesson, scene and its questions, thought, ending), `blackboard.tsx` (the board, and the button to it on its keeper's panel), `lists.tsx` (the castaway's list, with the other castaway's behind it), `coach.tsx` (the opening walkthrough), `bits.tsx` (shared pieces), `hooks.ts` (`useGame`, `useGameState`, `useTick`), `reading.ts` (how long a toast stays up).
- `toys/tide/`: the tide trial at `tide.html` (decisions entries 143 and 145), a second page in the build. `trial.ts` holds the flat's content, its store in memory, the clock the buttons move, and who is out in the pools; `flat.ts` is the ground (what is wet, where a cast can land, where the pools are); `fishing.ts` is the game's `Fishing` with those limits; `draw.ts` paints it. `pool.ts` is one look into a pool, with what a finger does and no drawing, so the tests can play it; `poolArt.ts` paints it; `animals.ts` lists the twelve with their lines and sources, `animalArt.ts` draws them, and `sketch.ts` turns one into a notebook drawing. `main.ts` is the page's entry. In dev, `tideStep(seconds)` in the console plays it in a hidden browser pane.
- `toys/sound/`: the sound trial at `sound.html` (decisions entry 148), the third page in the build. `list.ts` is everything on the page, with its number, and turns the marks into text; `story.ts` is the timing of a whole catch; `main.ts` is the page's entry. Its "Old" buttons play the game's own `platform/audio.ts`.

**The new sound code**, which only the trial loads until Andy has listened:

- `sound/dsp.ts` (noise, filters, mixing, loops), `models.ts` (a bubble, a struck thing, a gust, drops, a plucked string, a whistle) and `level.ts` (how loud a sound is, on a phone's speaker and on headphones) are the tools. `catch.ts`, `places.ts`, `menus.ts` and `tunes.ts` are the sounds.
- `sound/score.ts` plays a background: a quiet bed that repeats, and over it separate sounds, each with its own wait. `BACKGROUNDS` in `places.ts` is named by kind of place. Which place sounds like which will be content's business (`CLAUDE.md`, code rule 5).
- `sound/bank.ts` lists every sound with its loudness, and makes any of them from a `Job`, which is plain data. The same job always gives the same sound.
- `platform/soundWorker.ts` makes jobs off the main thread. `platform/soundboard.ts` keeps and plays them, and is meant to take over from `audio.ts`. Its `touch` is called on every touch, because an iPhone starts sound only from one and can lose it after a phone call.
- `npx tsx scripts/sound-check.ts [folder] [effects|places]` measures every sound and, given a folder, writes each as a WAV with pictures of them all. `scripts/lib/listen.ts` holds the measuring, and the tests use it too.

## 9. Known weak spots

From the code and docs review of 9 December 2026. The rest of what it found was done in decisions entries 125 (real-save tests, region ids in code, the research drafts, the two catch matchers, the size of `actions.ts`) and 126 (the fishing scene split, one placeholder, one condition language, the research out of the bundle, test names and helpers), and a save from Andy's phone was added on 20 December 2026 as `tests/fixtures/saves/v7-phone-rio-negro.txt`. A fix should leave behaviour unchanged unless it says otherwise, and the checks in `CLAUDE.md` must pass after it; record `npm run sim` and `npm run pace` output first and compare after (and `npm run golden` for the fishing scene).

1. **Errand goals still grow one feature per errand.** `QuestGoal` has 26 types, 13 used by a single errand and 5 by none until the reef is built (entry 196), and catch goals take 32 options. One matcher checks a fish against them, landed or kept (entry 125), but each new errand still tends to add a field. Reuse before adding. Fields that only say when an errand counts (a catch goal's `moon`, `phase`, `months`) could become a `when` in the one condition language (section 5).
2. **Older tests build their own player and clock.** `tests/helpers.ts` has the shared ones (`content`, `ctxAt`, `equip`, `arriveInCayes`); move a test file onto them when it is next touched.

## 10. A new region

Content and art, per `docs/SPEC.md` sections 12 and 14:

- `content/regions.json` (the region, its signature, its arrival spot and rig, its passage, its town goal, any badges of its own), `content/locations/<region>.json`, `content/species/<region>.json`, `content/occurrences/<location>.json`
- people, errands, letters, thoughts, rumours, companions, shops, items and recipes in the shared files
- its legend and named fish in `content/legendaries.json`
- art through `npm run art:prompts` and `npm run art:ingest`
- `research/<region>/` from `research/_template/`

Engine work, if the region's signature mechanic needs it, comes first, with tests, and is logged in `docs/DECISIONS.md` (Alaska's was entry 113). No code names a region, place, person or species, outside the island's opening, which is bespoke by design (the walkthrough, the raft and the island's tools in `tutorial.ts`, `goals.ts`, `camp.ts` and `panels.tsx`); keep it so (`CLAUDE.md`, code rule 5). A look the scene draws rather than paints is content too: `scene.surf`, `Species.surfacing` for an air-breather, `Item.tint` for a rod or float. `tests/regions.test.ts` holds the new region to the contract from its first day.
