# Playtest notes

Things noticed while playing, to explore and maybe fix later. These are not yet decisions; when one is acted on, it moves to `DECISIONS.md` and comes off this list.

## To explore

### Art
- **Moving sighting silhouettes look janky.** The dolphin is the worst. Underwater sightings are less bad but still not great. Turns and the dolphin's roll are now smoothed (decision 87). Look again in play; if they still jar, the next step is painted art for the moving shapes, or showing only a splash or wake for dolphins.
- **More hand-made art.** The map and the rod are ready for art: prompts for `map/*` and `rod/*` are in `art/prompts.md`, and the game uses each image as soon as it is ingested. Until then the code drawings stay; the rod's drawing is improved.

## Working well (keep)
- **The economy at the port.** No real complaints after playtesting; leave prices and earnings alone when reworking the port's pacing.
- **Fish tire.** At first you can only hold them on the line, but keep at it and they tire until you can reel them in. It's a neat trick; don't lose it in any fight tuning.
