# The fly-fishing prototype

*Finished, 20 December 2026: the toy was built and played in two rounds, Andy said no, and it was removed (decisions entries 136 and 140). Kept for the record; do not work from it.*

A brief for one build session, 11 December 2026. Written by the planning session for a session that starts fresh.

## Why this exists

Every region so far has a signature that changes when or where you fish, or what a fish is worth: crafting, the market, the flood pulse, the runs. None changes what the thumb does. Fishing still plays as it did at M0, with bait, lure and sight casting.

The next region is likely to be New Zealand's South Island, with fly fishing as its signature. Fly fishing would be the first change to the thumb since the island. It would also pay back in two built regions: 33 occurrences already favour a fly, among them bonefish, permit and tarpon on the Cayes flats and the trout and salmon of Alaska. The game has one fly, sold only on the Spit.

Before a region's story is built on it, we need to know one thing: **is drifting a fly with one thumb, on a phone, fun?** This is the M0 gate again. Build the smallest toy that answers it, put it on Andy's phone, and stop. If it fails, the Great Barrier Reef, with real tides as its signature, is the fallback, and nothing else is lost.

## What to build

A standalone page, `fly.html`, served beside the game at the same site, linked from nowhere in the game. On it is one river pool with placeholder shapes, a few trout, and the cast, drift, rise, hook and fight.

| Part | Where | Rule |
| --- | --- | --- |
| The drift model | `src/sim/drift.ts` | Pure, as all of `src/sim/` is: no DOM, no `Math.random`, no `Date.now`. It decides where the fly is, how much the line drags it, what a mend does, and whether a fish rises, refuses or spooks. It is meant to carry into the real build, so write it to that standard, with tests in `tests/drift.test.ts`. |
| The toy scene | `src/toys/fly/` | Draws on a canvas context it is given, as `src/scenes/` does, and handles touch. |
| The page's entry | `src/toys/fly/main.ts`, and `fly.html` at the root | Wires up the canvas and pointer events, as `src/main.tsx` does for the game. Add `fly.html` to the build's inputs in `vite.config.ts`. |
| The tuning numbers | A `fly` block in `content/balance.json` | Read through `content.balance` like every other number. The toy's tuning panel (below) changes them in memory only. |
| The fight | `src/sim/fight.ts`, unchanged | Use the real fight with the game's balance, so the fight compares fairly with the rest of the game. For the thin line (tippet), try a low-power rig first, before adding anything to the fight. |

### Hard limits

- **Andy's save is not touched.** The page shares an origin with the game, so it must not read or write IndexedDB or localStorage. It makes no `Store`, and it keeps nothing between visits.
- **The game does not change.** Nothing in `src/scenes/fishing/`, `src/state/` or `src/ui/` changes, nor any content but the new `fly` block in `balance.json`. Record `npm run golden` before you start and show that it is identical at the end.
- **If the toy needs changes to the game's code to work, stop and tell Andy** rather than make them.
- **No art, no content records, no people, no save fields, no new method in `METHODS`.** The toy can borrow a species record (the rainbow trout, `oncorhynchus-mykiss`) for its size and fight, and a silhouette from `src/scenes/silhouettes.ts`.

## The real thing, for the design

This is upstream dry-fly fishing, the way it is done on the clear rivers of New Zealand's South Island.

- **Trout hold in a feeding lane,** facing upstream, usually on a seam where fast water meets slow. In clear water you can see them.
- **You cast upstream of a fish,** so the fly lands a little above it, in its lane, and floats down to it on the current. A fly or line landing on the fish spooks it. "Lining" a fish means the line falls across it.
- **Drag** is the fly moving faster or slower than the water it floats on. It happens when the line lies across currents of different speeds: the faster current pulls a belly into the line, and the belly pulls the fly, which leaves a small wake. Trout refuse a dragging fly.
- **A mend** is a flick of the rod that lifts the belly and lays it back upstream, buying a few more seconds of natural drift.
- **The rise.** The fish tips up and takes the fly from the surface, leaving a ring. Strike too soon and you pull the fly out of its mouth. With big browns, guides tell you to wait about a second before lifting.
- **A refusal.** The fish comes up, looks at the fly, and turns away: the fly was wrong, or it dragged.
- **The hatch.** Insects come off the water and fish start rising to them. Then matching the fly to the insect matters most. Summer in New Zealand also brings cicadas, which fall on the water on warm, windy days.

## The interaction, to start from

One thumb, no new buttons, in portrait. These proposals are a starting point, not a script: change what does not feel right, and write down why.

1. **The view looks upstream.** The angler stands at the tail of a pool, and the current flows toward them, from the top of the screen to the bottom. Far water is near the horizon, as in the game's scenes, using the same perspective (`yOf` in `src/scenes/fishing/scene.ts`). There are three lanes of current: a fast tongue in the middle and slower water on each side. Their speeds and edges should be visible, as foam lines or a texture on the surface.
2. **Cast** with the game's slingshot: drag back and release, with the landing marker. The line lies on the water from the rod to the fly. If the fly or line lands on a fish, it spooks and leaves its lane for a while.
3. **The drift.** The fly floats toward the angler at the speed of its lane. Where the line crosses a faster lane, a belly grows. Past a threshold the fly drags, and the drag should be seen, as a wake and a fly moving off the lane's line, and also heard.
4. **Mend** with a quick flick of the thumb upstream. It resets the belly. A mend that is too big, or too frequent, nudges the fly: a small cost.
5. **Slack is automatic at first.** In the real thing you gather line as the fly comes back. Start without that. Add hold-to-gather only if the drift feels too passive, and then make it work like the lure's speed band, so the game's touch stays one language.
6. **The rise.** When a fish rises to the fly, tap to set the hook. Too soon and the fly is pulled away ("too quick"), too late and the fish spits it. Use a window, like the bite's, that opens after a short pause. Try a pause of about half a second.
7. **A refusal** shows the fish coming up and turning away, with no text. It teaches drag and the wrong fly without a lesson card.
8. **The fight** is the game's fight, on a light-line rig.
9. **Flies.** Three, picked from a small chooser: a mayfly dry that matches the hatch, a dry of the wrong size or colour, and a cicada. **The hatch** switches on and off every few minutes, and the panel can switch it too. During a hatch, fish rise often and only to the matching fly. Outside it they rise rarely, to the cicada most of all.
10. **The fish.** Two or three trout hold at visible stations in different lanes. Each takes only a fly that drifts into a small window just upstream of it, in its lane. That keeps clear of the shadow-fish trouble in the playtest notes, where fish notice the bait from too far away and lock on.

### The tuning panel

Make a panel, opened from a corner of the page, so Andy can tune on the phone:

- **Sliders** for the lane speeds, how fast drag builds, how far a mend goes, the hook pause and window, each fish's window, and the chances of a rise on a clean drift, on a dragging one, and with the wrong fly.
- **Live counts:** casts, clean drifts as a share, rises, refusals, spooks, hooks and landings, per ten minutes.
- **A "copy numbers" button** that puts the current values on the clipboard, so Andy can paste them into a note.
- **The build's version and date** on the panel, so he knows which version he is playing. The game's service worker serves pages from its cache first, so after a deploy the old toy can show until the page is reloaded.

## Checks

- **Drift tests** (`tests/drift.test.ts`): a clean drift raises a feeding fish most of the time; a dragging drift rarely does; the wrong fly during a hatch mostly gets refusals; landing on a fish spooks it.
- **Three simulated players through the pure drift model:** one who mends well, one who mends sometimes, and one who never mends. Print rises per ten casts for each. Skill should matter clearly, but the player who never mends should still see a rise every few casts. The game is chill, and the drift must not be fiddly.
- **`npm run golden`** identical before and after.
- **`npm run build` and `npm test`** pass.

## Playing it on the phone

- **On the home Wi-Fi:** the dev server already listens beyond the Mac (`server.host` in `vite.config.ts`), so `http://<the Mac's address>:5183/fly.html` works on the phone while `npm run dev` runs. Use this while tuning.
- **Anywhere:** a push to `main` deploys `fly.html` with the game. **Ask Andy before pushing.**

## Docs

- `docs/DECISIONS.md`: the next entry (127). Say that a prototype page outside the game tests the fly before the next region is chosen, and why. List the `fly` balance block under "Schema additions".
- `docs/ARCHITECTURE.md`: add `src/toys/` to the layer table. It may import `sim/` and `content/`, never `state/` or `ui/`, and its entry may touch the DOM, as `main.tsx` does.
- No change to `docs/SPEC.md`: the game does not change.

## What not to build

These come later, if the toy passes:

- the region, its people, story and content
- a `fly` method in the catch model
- fly tying
- nymphing under an indicator
- a hatch calendar
- flies for sale in the Cayes or Alaska

## What decides it

Andy plays the toy over a few days. His notes go in `docs/PLAYTEST-NOTES.md` under a "Fly prototype" heading, with these questions:

1. Can he see when the fly drags, without being told?
2. Does a good drift feel like his doing, without being fiddly?
3. Do the rise and the pause before the strike make his heart jump?
4. Would he fish this way for an hour in a region, next to bait and lure?

| Answer | What happens |
| --- | --- |
| Yes | Plan New Zealand around it. |
| Almost | One round of tuning, then ask again. |
| No | The Great Barrier Reef and tides, and the toy is removed. |

## When the session is done

Report to Andy in a few lines:

- the address to open
- how to play: cast, mend, strike
- what to try first
- where the panel is
- the golden comparison, and the build and test results
