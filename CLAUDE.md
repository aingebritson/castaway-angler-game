# Castaway Angler: working rules

A fishing and crafting web game for the iPhone Home Screen: TypeScript, Vite, Preact menus over plain Canvas 2D scenes, and JSON content validated with zod. No backend, no accounts. The repo is public and every push to `main` deploys to GitHub Pages.

## Read first

| For | Read |
| --- | --- |
| What the game is and must be | `docs/SPEC.md` (the region contract and checks are in section 14, the process for making a region in section 12) |
| How the code fits together, and its known weak spots | `docs/ARCHITECTURE.md` |
| Why the build differs from the spec | `docs/DECISIONS.md`, starting from its "In force" index |
| Every line anyone says | `docs/WRITING.md` |
| What Andy noticed in play | `docs/PLAYTEST-NOTES.md` |
| Tool, browser-pane and library gotchas | `.claude/napkin.md` |

`docs/archive/` holds finished plans. Code and content cite them by section ("improvement spec 12.2"), so they stay, but do not work from them.

## Code rules

1. **`src/sim/` is pure.** No DOM, no `Math.random`, no `Date.now`: pass an `Rng` and epoch milliseconds in. Every new sim function gets a Vitest test.
2. **Only `src/platform/` touches browser APIs.** `src/sim/`, `src/state/` and `src/content/` also run in Node, for the tests, the simulator and the pacing bot.
3. **State changes only through reducers.** A reducer is `(draft, ctx, ...args) => events`, run by `store.act` or `store.run`. UI and scenes never write to `store.state`. Time is `ctx.now`, which carries the debug clock; never `Date.now`.
4. **Tuning numbers go in `content/balance.json`**, read through `content.balance`. Back a tuning change with `npm run sim` output (and `npm run pace` for the island).
5. **A region is content and art.** Never branch on a region, place, person or species id in code: put the difference in content. Before adding engine code for a region, reuse the goal types, conditions and events that exist. If new engine work is truly needed, log it in `docs/DECISIONS.md` and land it with tests before content uses it. `docs/ARCHITECTURE.md` lists the places that still break this rule.
6. **The save is the player's, and Andy is playtesting on his phone.** A new top-level field with a default in `newGame` needs no version bump, because `migrate` fills it on load. Changing the meaning or shape of a saved field, or renaming or removing a content id a save can hold (items, quests, species, people, letters, lessons, thoughts, legends), needs a migration in `src/state/state.ts`, a `SAVE_VERSION` bump and a test. Saves written by earlier builds are in `tests/fixtures/saves/`, and `tests/saves.test.ts` must keep loading every one: never edit a fixture to make it pass.
7. **The fishing scene has a fingerprint.** `npm run golden` plays six scenes in Node and prints a hash of the play and of the drawing. Before a change to `src/scenes/` that should not change how fishing plays or looks, record it, and compare after.

## Content and writing rules

- Every species, occurrence, water event and taker cites `sources`. Run `npm run validate` after touching `content/`.
- Everything people, the castaway and the earlier castaway's pages say follows `docs/WRITING.md`. After touching people, errands, letters, thoughts, pages, legends or companions, run `npm run lint:writing` and clear every finding but a likely saying.
- Andy's notes on story and characters are direction, not script: adjust freely and record what changed in `docs/DECISIONS.md`.
- Drafts in `research/` are not content. Once a record moves into `content/`, delete its draft so there is one copy.

## Before pushing

```bash
npm run build
```

```bash
npm test
```

`npm run build` validates content (which fails on writing errors), typechecks and builds. Keep private details out of commits: the repo is public.

## Keeping the docs true

- A departure from the spec gets the next numbered entry in `docs/DECISIONS.md`, with the reason. If it replaces an earlier entry, mark that one "(Superseded by N.)" and update the "In force" index at the top.
- When a change alters how the game works, update the `docs/SPEC.md` section it touches in the same change, so the spec describes the game as it is now. New content fields also go in the schema list at the bottom of `docs/DECISIONS.md`.
- A new module, a new layer rule or a new region-specific exception goes in `docs/ARCHITECTURE.md`.
- Notes from play go in `docs/PLAYTEST-NOTES.md`; once acted on, they move to `docs/DECISIONS.md`.
- A plan for a large piece of work can be its own file in `docs/`. When it is finished, move it to `docs/archive/` with a line at the top saying so.

## Working with Andy

- Keep building past milestone gates rather than stopping at each one (decisions entry 1). Stop for Andy where a step decides story or character.
- Dev server: `npm run dev`, on port 5183. In the browser console, `T` is the dev harness (`src/dev/harness.ts`) and `game` holds the store and audio.
