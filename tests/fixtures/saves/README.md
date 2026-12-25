# Save fixtures

Saves as earlier builds wrote them. `tests/saves.test.ts` loads every file here and requires that it migrates to the current version, names only content that exists, survives a round trip through a save code, and can still be played. A change that breaks one of these breaks a real player's save: fix it with a migration in `src/state/state.ts`. Do not edit or delete the fixture.

| File | Save version | Written by | How |
| --- | --- | --- | --- |
| `v3-island-launched.json` | 3 | `acae7c2`, 18 November 2026 | That build's pacing bot (`scripts/lib/paceBot.ts`), seed 1, played until the raft launched |
| `v4-island-launched.json` | 4 | `7f8498d`, 5 December 2026 | The same |
| `v5-island-launched.json` | 5 | `989b727`, 6 December 2026 | The same |
| `v6-island-launched.json` | 6 | `52137f7`, 9 December 2026 | The same |
| `v6-island-midway.json` | 6 | `52137f7`, 9 December 2026 | The same, stopped after 60 minutes of play |
| `v7-phone-rio-negro.txt` | 7 | The live site, 20 December 2026 (a build from `97f8959` to `1898c83`) | Andy's playtest save, copied from his phone at the Rio's lagoon: the island, the Cayes and the Rio, with people, errands, letters and legends. Checked before adding: no notes or other hand-typed text |
| `v8-island-launched.json` | 8 | `501362b`, 25 December 2026 | That build's pacing bot, seed 1, played until the raft launched |

To make one from an older build, check that commit out in a git worktree, link `node_modules` into it, and run its own pacing bot with `runPace(content, 1)`; write `result.state` as JSON.

## A save from a phone

A real save is the best fixture: it holds what the bots never do. In the game, Settings (the clock, top right) → "Copy save code" gives a code starting `CA1.`. Put it in a `.txt` file here, named for its version and where the player had got to.

The repo is public. Before adding a phone save, decode it and check the `notes` field (the player's own notes on places) and anything else typed by hand, and clear what should not be published.
