# Napkin Runbook

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-12-09] The standing rules (layers, tuning, content, writing, saves, pushing, decisions) live in `CLAUDE.md`**
   Do instead: read `CLAUDE.md` first; keep this file for tool, browser-pane and library gotchas, and move any rule that is about the game itself into `CLAUDE.md`.
2. **[2026-12-09] v1 is in playtest; health work comes before new features**
   Do instead: work through the "Known weak spots" in `docs/ARCHITECTURE.md` in their order, and never break the save Andy is playing on.
3. **[2026-11-16] The built-in browser pane is usually hidden, so `requestAnimationFrame` and CSS animations stall**
   Do instead: drive the game with the dev harness (`await T.start(); await T.fast(60)`, `T.until('fight')`, `T.set(d => …)`), and take a throwaway screenshot before the real one because the first lags a frame.
4. **[2026-11-18] In the hidden pane, CSS animations that start at opacity 0 never finish, so screenshots show blank text**
   Do instead: before a screenshot, inject a style setting `animation:none;opacity:1` on the animated elements (thought cards: `.tcard p`).
5. **[2026-12-05] The dev save shows a "Back to the water" title card whenever the pane comes back, covering any card under it**
   Do instead: click "Back to the water" before a screenshot; to see screens no content uses yet, push test entries into `game.store.content` in the page, then remove them and what they left in the save with `T.set`.
6. **[2026-11-16] Harness and tool output can be enormous**
   Do instead: return counts and short summaries from page scripts, never raw logs or whole state.
7. **[2026-12-09] A replay in the browser is not repeatable across reloads, so it cannot prove a refactor changed nothing**
   Do instead: prove scene changes in Node with `npm run golden` (clock and `Math.random` pinned, drawing hashed), and condition or state changes with a probe that runs the save fixtures through the old and new code.
8. **[2026-12-20] A hotspot's x and y are fractions of the painting, not the screen, and a guess lands on the wrong building**
   Do instead: read `--fit-ox`, `--fit-oy`, `--fit-sx`, `--fit-sy` from `.hotspots`; a point shows at canvas left + width × (ox + x·sx), canvas top + height × (oy + y·sy). Invert that from a zoomed screenshot, then look at the marker against its neighbours' labels.
9. **[2026-12-20] The pane's dev save is shared, and fish injected with `T.set` need real fields**
   Do instead: copy `JSON.stringify(game.store.state)` to a localStorage key before changing it, and restore it with `T.set` at the end. Give a fish a real grade (`small`, `average`, `large`, `trophy`, `record`), or every price shows NaN.
10. **[2026-12-22] Names declared in one page script are gone in the next, and a missing one stops a whole batch**
   Do instead: put helpers on `window` (`window.H = {…}`) and call them from there; a full page reload clears them.

## Research Workstream
1. **[2026-11-17] FishBase and SeaLifeBase pages read fine through web-fetch; sealifebase.se often resets the first request**
   Do instead: fetch summary pages in batches of 3-5 species per web-fetch call, retry once on ECONNRESET, and follow the "Length-weight" link for the LWR table when the Bayesian set misses the record weight by more than 30%.
2. **[2026-11-17] FishBase Bayesian length-weight sets are TL-based and often miss the record weight**
   Do instead: compute W at max length against the IGFA record (or FishBase max weight) for every set, and log the chosen set and its deviation in the species `sources[].supports` and the region dossier.

## Shell & Command Reliability
1. **[2026-11-16] Project path contains a space**
   Do instead: always double-quote the project path in shell commands.
2. **[2026-12-09] macOS `sed` has no `\b` and its `-i` needs an argument**
   Do instead: use `perl -pi -e` for word-boundary edits across files, or a short Python script that asserts each match is unique.

3. **[2026-12-22] `npm run golden` plays its six scenes one after another**
   Do instead: when it is run often, play each scene in its own process at the same time and join the prints in the same order.
4. **[2026-12-22] Maritime Safety Queensland's web pages refuse automated reading, but its tide PDFs download**
   Do instead: fetch the PDF by its direct address (linked in decisions entry 143), and read its text with PDFKit through `osascript`. Its columns come out in mixed order, so check each day against the book's hourly heights.
5. **[2026-12-25] The built-in browser refuses every service worker, and a click by position needs a fresh screenshot after each new site**
   Do instead: ignore "An unknown error occurred when fetching the script" there, and check `dist/sw.js` by reading it. Click by `ref`, or take the screenshot first.

## Domain Behavior Guardrails
1. **[2026-12-20] Anything that differs per build (a date, a commit) in bundled code changes the service worker on every push**
   Do instead: the SW's cache name hashes the built file names, so a per-build value makes every phone download the whole game again. Stamp versions from the source (a date set by hand) or a chunk's own hash (`import.meta.url`), and check by building twice around a docs-only change and comparing `dist/sw.js`.

2. **[2026-11-16] Toolchain is newer than most examples (Vite 8, Vitest 4, TS 7, Preact 11, zod 4)**
   Do instead: check the installed package's types before using an API from memory.

3. **[2026-11-16] Preact 11 does not add `px` to numeric inline styles**
   Do instead: write `style={{ width: '48px' }}` or a template string, never a bare number (0 and unitless props excepted).
4. **[2026-11-16] suncalc v2 has named exports and nullable sun times**
   Do instead: `import { getTimes } from 'suncalc'` and handle `times.sunrise === null`.
5. **[2026-11-16] tsx resolves `foo.node` as a native addon**
   Do instead: never name a TypeScript module `*.node.ts`; use `loadNode.ts`.
6. **[2026-12-05] The guide's strips cannot say "at the Cut at night"; only `obs` can**
   Do instead: any new way to catch, lose or see an animal calls `noteObs` (`src/state/known.ts`) with place, phase, month and bait, as well as writing the strips.

## User Directives
Andy's standing directives are in `CLAUDE.md` ("Working with Andy" and "Before pushing").
