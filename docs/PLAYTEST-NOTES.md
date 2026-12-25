# Playtest notes

Things noticed while playing, to explore and maybe fix later. These are not yet decisions; when one is acted on, it moves to `DECISIONS.md` and comes off this list.

Each note says what Andy saw. Where it has been looked into, *Cause* says what the code does, and *Ideas* lists options for whoever takes it on.

## To explore

### Cards
- **The "New species" ribbon is broken on the catch card** (25 December 2026, with a screenshot of a tripletail at the Drop). It is off centre and hard to read: a small teal blob at the top of the painting, with white words spilling out of it over the pale background.
  - *Cause.* Two styles share the name `new` in `src/ui/styles.css`. The ribbon is `.banner.new`. The coral dot for something not yet heard (decisions entry 135, 20 December) is a plain `.new`, so its 12 px size, round shape and absolute position reach the ribbon too. The same thing happens to every ribbon with that class: "A message in a bottle", "Trap hauled" and "Learned something" (`src/ui/cards.tsx`). "Personal best", "Protected" and "Legendary" are not affected.
  - *Ideas.* Give the dot a name of its own, such as `.unheard`, and leave the ribbon alone. Then look at all four cards at phone size, and at the dots on a door, a portrait and a button. Check for any other bare one-word class that could do the same.

### Legends
- **Old Gold out of season is a wall, and he holds the way to Alaska** (25 December 2026). Andy has cast a popper more than 500 times without a bite from him, and asked whether 1 in 200 is per cast or per bite: "those are very different things, i seem to only get a bit in the lagoon mouth maybe 10-20% of the time".
  - *Cause.* Per bite, and only for a bite in the lagoon mouth. `rollBite` in `src/state/catching.ts` draws for a legend when something strikes, in the zone the lure is in at that moment. The mouth starts at 0.82 of the way out and the best rods reach 0.99, so a popper leaves it in about two seconds. The spec (section 5, "Best times, not windows") says "each cast has his chance". That is close to true on bait, where nearly every cast ends in a bite. It is far off on a lure in a thin, far zone, which is Old Gold and Old Ironjaw.
  - *Measured* in the real scene, with the rig in the 20 December phone save, by day in December, ten hours of nonstop fishing for each way of reeling:

    | How the popper is worked | Casts that get a strike in the mouth |
    | --- | --- |
    | Pulsed slowly | 21% |
    | Pulsed at a middling speed | 19% |
    | Pulsed fast | 16% |
    | Button held down (too fast for a popper once it is up to speed) | 9% |

    At 19% he takes about 1 cast in 1,050. After 500 casts, 62% of players would still not have had him. It averages about 3.7 hours of nonstop fishing, and one player in ten needs more than 8. The spec promises "over two hours out of season". In October the same fishing gets him about every 14 minutes, where the spec says 7.
  - *Why it matters.* Hooking him once is the only way to the list's fourth line, and so to Alaska. His best months are September to November. Anyone who reaches the river in the other nine meets this, and nothing in the game says how long it takes.
  - *Ideas.*
    1. **Make it per cast, as the spec says.** One draw for each cast worked through his water on his bait, whether or not anything else strikes.
    2. **Let the chance climb.** The game already does this for bottles (entry 10). With 1 in 200 per cast, climbing after the first hundred, half of players have him by about 120 casts, nine in ten by 175, and nearly everyone by about 200. Count casts already made: the save has `counts['cast:rio-lagoon/lagoon-mouth']` (257 on 20 December).
    3. Keep the season worth waiting for: at his best he should still come about ten times sooner. Measure both in the real scene, on a lure and on bait, since every legend shares the rule. `npm run sim` does not show the lure leaving the zone.
    4. Another way to the fourth line that doesn't need him at all. With the first two this may not be needed.

### Art
- **Moving sighting silhouettes look janky.** The dolphin is the worst. Underwater sightings are less bad but still not great. Turns and the dolphin's roll are now smoothed (decision 87). Look again in play; if they still jar, the next step is painted art for the moving shapes, or showing only a splash or wake for dolphins.

## Working well (keep)
- **The economy at the port.** No real complaints after playtesting; leave prices and earnings alone when reworking the port's pacing.
- **Fish tire.** At first you can only hold them on the line, but keep at it and they tire until you can reel them in. It's a neat trick; don't lose it in any fight tuning.
