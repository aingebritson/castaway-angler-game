# Playtest notes

Things noticed while playing, to explore and maybe fix later. These are not yet decisions; when one is acted on, it moves to `DECISIONS.md` and comes off this list.

Each note says what Andy saw. Where it has been looked into, *Cause* says what the code does, and *Ideas* lists options for whoever takes it on.

## To explore

### v1 playtest, continued (17 and 18 December 2026, the Cayes and the Rio Negro)

#### Story

- **The schooner is a big part of the story, but does it do anything?** (Claude's note, from looking into the sloop; Andy agreed it's a good point.)
  *Cause:* the schooner is the raft man's turtling schooner, wrecked on the island's reef in 1946. In play she is three things:
  - **A station on Wreck Beach** before the raft leaves. It only says "Too far to swim, and the current is wrong. With a real boat…", a promise nothing keeps (`src/ui/App.tsx`).
  - **Mr Alvarez's fourth errand, "The wreck":** go back to Wreck Beach and see her. It pays 150 coins, two rumours and Ironjaw's *where* clue.
  - **Castillo's fourth errand:** bring up her bell from the weed, for 250 coins. It leads into the tin and the list.
  She is never a place to fish, and the bell does nothing once it is handed over.
  *Ideas:*
  - **Keep the "real boat" promise:** make the wreck a fishing spot the skiff can reach, since the skiff already goes back to the island. A wreck is real structure, and big snapper and grouper hold on wrecks. It would also give the island a reason to be visited after the raft.
  - **Put the bell somewhere it is seen:** in the museum's Cayes wing, or at Tobias's.
  - **At the least, cut the "With a real boat…" line,** so the game does not promise what it never gives.
  - This is story-shaped, so it is Andy's call. It is the same kind of work as the sloop's offshore spot (decisions entry 127).

### Art
- **Moving sighting silhouettes look janky.** The dolphin is the worst. Underwater sightings are less bad but still not great. Turns and the dolphin's roll are now smoothed (decision 87). Look again in play; if they still jar, the next step is painted art for the moving shapes, or showing only a splash or wake for dolphins.

### Fly prototype (`fly.html`, from 20 December 2026)

Decisions entry 136. Nothing played yet. Notes go here, with these questions from `docs/FLY-PROTOTYPE.md`:

1. Can he see when the fly drags, without being told?
2. Does a good drift feel like his doing, without being fiddly?
3. Do the rise and the pause before the strike make his heart jump?
4. Would he fish this way for an hour in a region, next to bait and lure?

## Working well (keep)
- **The economy at the port.** No real complaints after playtesting; leave prices and earnings alone when reworking the port's pacing.
- **Fish tire.** At first you can only hold them on the line, but keep at it and they tire until you can reel them in. It's a neat trick; don't lose it in any fight tuning.
