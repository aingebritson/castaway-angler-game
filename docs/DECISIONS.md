# Decisions and departures from the spec

Each entry records where the build departs from `docs/SPEC.md`, and why.

## In force

The log runs in the order decisions were made and is never renumbered. For how the game works now, read `docs/SPEC.md` and `docs/ARCHITECTURE.md`; this log says why. Every entry is still in force unless it is listed below.

**Superseded**, and marked so in place. Read the later entry instead: 9 by 47; 21 by 141; 22 by 27; 48 and 50 by 59; 55 by 61; 56 by 60; 136 by 140.

**Changed in part.** Read the later entries with these:

| Entry | Later | What changed |
| --- | --- | --- |
| 2 | 35 to 43, 78, 106 | Every source reference has since been checked against its source |
| 5 | 126 | One placeholder for every place, in place of the painters |
| 18 | 91, 105 | Gear prices are set by the gear ladder, from the simulator |
| 19 | 71 | Nets, traps and bait animals for the river |
| 20 | 31, 86, 97 | Tag and release with Dr Reyes; the Cayes people rewritten, Delphine with errands of her own |
| 26 | 51, 61 | The note follows the lessons, and a goal is said out loud only when it matters |
| 27 | 99, 100, 102, 104, 115 | Four legends and the named fish; a legend let go stays in the world |
| 30 | 91 | Big-game prices set by the gear ladder |
| 33 | 94 | Specimens can be preserved where they are caught |
| 45 | 126 | The horizon comes from the water polygon before the art loads, too |
| 65 | 74, 104 | Old Gold built, then rewritten with the river |
| 70 | 138 | The finder also shows a big mark where a legend could take now |
| 72 | 127 | The sloop opens the Drop, an offshore place of its own |
| 75 | 87, 121, 126 | Painted art in place of the placeholders and the map; one placeholder for every place |
| 79 | 80, 82 | The rarity target is the species quota |
| 86 | 88, 126, 134 | Porto Mariuá introduces itself the same way; hotspot conditions are the one condition language; an errand scene as a door opens introduces too |
| 93 | 135 | Opening a person plays only a first meeting and the errand after it; remarks, later errands and the ending's follow-on wait to be chosen; the word of the day is the line, not a card |
| 99, 100 | 132, 146 | A legend's hour is his best, not a window; he has one chance on each cast, whether or not anything bites, and it climbs after a hundred casts without him |
| 101 | 107, 110, 194 | The list has a fourth line, Alaska's, and that is the last: later lines are on the castaway's own list |
| 102 | 146 | A named fish's chance is 6.5% a cast, and climbs too |
| 118 | 149 | The Lake's own painting is the ice, and its open water has one of its own, so the weeks between show ice too |
| 129 | 134 | Every kind of line, not only those that wait, names a townsperson only once met; a line in a list may wait |
| 105 | 109 | What the castaway wants after the river is settled |
| 113 | 126 | The unlock `item` is `carrying` with `why` |
| 132 | 146 | Out of his hour a legend's chance also climbs, at a fifth of the speed |
| 138 | 146 | A long hunt out of season is no longer 1 strike in 200: it climbs. The mark's rule stands |
| 138 | 153 | At a hole in the ice, the finder's reading and its mark show between drops, since nobody aims there |
| 139 | 141 | Wreck Beach's daily salvage is gone: her coins and sea glass come up at the wreck |
| 140 | 142 | The reef's signature is settled: real tides |
| 142 | 144 | The theme's words, the turtle's promise, the reader, the wharf's thief and the crocodile; the tides are tried and stay |
| 145 | 147 | The trial's mantis shrimp gives way to a shallower one, and seven of the twelve get new lines, in the real build |
| 142 | 194 | The theme belongs to the ranger's thread and the raft man's, not to all five people |
| 144 | 194 | The region uses the real tide, not the smoother one |
| 143 | 193 | The tide model is no longer the trial's alone: a place or region carries its figures as content |
| 98 | 193 | A legend that breaks off in a stage of his own cover is said to break off in that cover, not in the water's |
| 195 | 196 | A thief's warning is set place by place: six seconds is longer than most fights near the shore |
| 143 | 145 | The creatures to tap at low water give way to pools to look into; one button goes to the next low and one to the next high |

When an entry replaces an earlier one, mark the earlier one "(Superseded by N.)" and add it here; when it changes one in part, add a row.

**Sections:** process and technology, 1 to 6; design and content, 7 to 16; the first port, 17 to 23; the opening, 24 to 26; depth and collection, 27 to 34; research, 35 to 46; learning to fish and thoughts, 47 to 63; the Rio Negro, 64 to 82; the playtest notes, 83 to 90; the improvement spec, 91 to 106; Alaska, 107 to 123; health, 124 to 126; the sloop's offshore spot, 127; the first v1 playtest fixes, 128 to 135; the fly prototype, 136; making the promises pay, 137 to 139; the fly prototype's verdict, 140; the guide's place and the wreck's dot, 141; the Great Barrier Reef, 142; the tide trial, 143; the tide trial's verdict and the research's calls, 144; the tide pool round, 145; a legend's odds and the ribbon, 146; the pool animals, 147; the sound trial, 148; the first Alaska playtest fixes, 149 to 153 and 190 to 192; the reef's engine, 193; the reef's story and what comes after it, 194 and 195; the rest of the reef's engine, 196. New content fields are listed by entry at the end, under "Schema additions".

## Process

1. **Built past the M0 gate in one go.** The spec says to stop after M0 for a play test. Andy asked for continuous building instead ("don't just stop at M0"), so M0 and M1 landed together, with M2 following. The M0 play test on a real iPhone has **not** happened; casting and fight feel are tuned by simulator and by a scripted bot, not by a thumb. Expect to retune `balance.json` after the first real session.
2. **Research ran from model knowledge, not live sources.** Species lengths, length-weight parameters, behaviour and conservation status were written from memory of FishBase, SeaLifeBase, IUCN and agency pages. Every `SourceRef` therefore carries `accessed: "pending-review"`, and the validator reports the count. The research workstream's review step (spec section 12, step 7) still has to verify them against the live pages. Treat every number as plausible, not checked.

## Technology

3. **Plain Canvas 2D instead of Phaser 4.** The spec allows this fallback. All scene art is either a static background image or drawn in code, the fishing interaction is custom, and the game has no physics, tilemaps or sprite sheets for an engine to help with. Canvas keeps the bundle at about 110 kB gzipped and removes the risk of building on a months-old major version. `scenes/` is the only layer that would change if this is reversed.
4. **Audio is synthesised with WebAudio** and arrived in M1 rather than "after M1". It ships no files. It is a placeholder for the CC0 asset sheet in spec section 13.
5. **Item icons fall back to emoji glyphs**, not generated silhouettes with labels. Specimens and scenes fall back to art drawn in code (`scenes/silhouettes.ts`, `scenes/painters.ts`). Everything still resolves through the manifest in `public/art/manifest.json`.
6. **The service worker is a 30-line Vite plugin** in `vite.config.ts` rather than a PWA library: it precaches every built file and serves cache-first.

## Design

7. **Night without a torch limits you to the shallows; it does not stop fishing.** The spec's stage 0 wall is "night is too dark". Because the island runs on the phone's clock, a player who only plays in the evening would otherwise be unable to fish until the torch, which needs fish bones. Without a light you can fish the first zone only, the hook window is 30% shorter, hand-gathering in tide pools is blocked and no silhouettes are visible. The torch lifts all of that.
8. **The observed grid is four strips** (time of day, month, water, bait) rather than a four-dimensional grid. Each cell is filled when caught under that condition, dashed when a rumour names it. Water and bait columns show only zones the player has fished and bait types they have held, so the columns themselves do not leak where a fish lives.
9. *(Superseded by 47.)* **Recipes are worked out by handling materials.** A recipe is a silhouette once one ingredient has been held, and known once every ingredient and tool has been held. Journal pages reveal recipes early. This replaces "pages reveal others" as the only route and guarantees nothing is locked behind a random bottle.
10. **Bottles have a pity timer for every page**, not only the bearing: if a page is available, a bottle is guaranteed within 12 casts (6 for the bearing), and the first wrack-line pick each day is a bottle. Pages arrive in order.
11. **The catch basket holds 12.** This makes "sorting the catch" a real choice, as the spec asks, without survival pressure.
12. **Small fish redraw before they steal.** A fish below the hook's window is re-drawn; the bait is stolen only if every draw was too small. A literal reading (any small fish steals) lost the bait on half of all casts with a bone hook.
13. **The island sits off Belize** (17.3°N 87.6°W, sun maths in `America/Belize`), which makes bonefish, permit and tarpon in one lagoon honest.

## Content

14. **Island species list changed from the seed list.** Caribbean reef octopus (*Octopus briareus*) replaces common octopus: it is the nocturnal reef species of the region. Added yellowfin mojarra (a common flats fish for sight casting), spotted moray (a night fish), Sally Lightfoot crab and the Puerto Rican sand crab (so the bait itself is a field guide entry). Total: 15 fish, 6 other creatures, 3 sightings.
15. **Bar jack is lure-only and permit is sight-only** in the game; both will take a blind bait in reality. Recorded in each occurrence's `designNotes`.
16. **Spotted moray maximum is capped at 120 cm** (larger lengths are reported) so the length-weight curve stays near the record weight.

## First port (M2)

17. **The port region is "The Cayes"**, a lightly fictional Belize fishing town (Port Esperanza) with four spots: the Town Pier (no boat needed, so coins can be earned on arrival), Mangrove Creek, Patch Reef and the Cut (all need the skiff). Fourteen new species; the island's species reappear where they really would.
18. **Prices are set from simulator output with a human factor of about 0.35.** The bot lands a fish every 15 seconds; a person also walks to the market, re-baits and misses bites. The pier simulates at 1,500 to 2,000 coins an hour, taken as about 650 for a player, which puts the first shop rod (420) at roughly 40 minutes. This is the least certain number in the game and needs real play to check.
19. **The cast net reuses the gathering system.** Throwing it on the sardine school is a tool-gated hand-gather; the field guide records the method as "by hand". A true net method is reserved in the schema for crab pots and nets in M3.
20. **Two people sell as well as talk.** Marisol runs the tackle shop and Mr Alvarez the boatyard; their errands appear at the top of their shop. Old Tobias is the old salt. Delphine at the fish market buys the catch and has no chain yet. The biologist and tag-and-release wait for M4.
21. *(Superseded by 141.)* **The wreck is reachable after the island** by skiff, as a daily salvage node on Wreck Beach. It is a hook for a later quest, not yet a scene.
22. *(Superseded by 27.)* Legendaries were wired but unplaced at the end of M2.
23. **The orders board names species the player may not have caught**, shown as silhouettes. This is a deliberate small leak: an order is a rumour that a fish exists.

## Opening (after Andy's first play, 2026-11-17)

24. **A guided opening replaces being dropped on the beach.** Three short story cards, then coach marks walk the player through one action at a time: the rod, three sand fleas, the map, Rocky Point, a cast (with an animated drag demo), the wait, the strike, keeping the fish and the field guide. The beach shows only the hotspot being taught and the bottom bar appears when there is somewhere to go. The step is derived from state, so wandering off just points the player back; "Skip tutorial" is always there.
25. **The first catch is rigged to succeed.** Until the first fish is landed the wait is three seconds, there is always a nibble first, the bite is always a landable fish, and the strike window is at least 2.2 seconds. This bends the catch model for one cast, on purpose.
26. **The "Thinking" note now rings the relevant hotspot in gold** when you are at the right place, so later goals ("loose stones at Rocky Point") point at the exact thing to tap.

## Depth and collection (M4, M5)

27. **Two legendaries, one per region so far.** *Old Ironjaw*, a 160 cm great barracuda off the Rocky Point drop-off (day, November to March, a spoon), and *the Bishop*, a 236 cm tarpon in the mouth of the Cut (dusk, June to August, big tides, live sardine or plug). Every condition is a clue earned from a person or a museum wing and shown as a checklist on the log's Legends page; nothing reveals a condition the player has not been told. A legendary can be caught once; losing the fight writes the story and leaves him in the water. Both are protected or kept by the existing rules (the Bishop is a tarpon, so he is released).
28. **Reels now have line capacity**, which the spec listed but the fight model ignored: a fish that out-pulls the rig strips line until the spool is empty, and a bigger reel buys time. Without it, any fish stronger than the rig was lost in seconds, so no fight could last the 60 to 120 seconds the spec asks of a legendary.
29. **Legendaries carry a stamina multiplier** (`fight.staminaMult`). Tuned with the bot: the Bishop takes about 78 seconds on the top rig and is unwinnable below it; Ironjaw is roughly a coin flip in about a minute on the graphite rig and easy on the offshore rod. The bot plays a perfect, steady game, so a person will lose more of these.
30. **Big-game gear** (a 30-strength rod and line and a lever-drag reel) appears at Marisol's only after Tobias's last errand. Prices are first guesses.
31. **Tag and release.** Dr Imani Reyes appears once the skiff is bought and runs four errands. Her tagging kit pays for every protected animal released (25 coins × (1 + length in metres)). Releasing ordinary fish still pays nothing, as before.
32. **Moon and tide are computed, weather is not.** The moon phase is real; tides are simply "spring" near new and full moon and "neap" otherwise. Weather from the spec's M4 is not built.
33. **The museum** has a wing per region of every kept species (protected animals, sightings and bait creatures are excluded because they cannot be kept). Donating takes the biggest one in the basket. A finished wing pays 40 coins per specimen and reveals any legendary clue sourced from it. The aquarium and livewell are not built.
34. **Badges** are fourteen, derived from state except "grand slam", which is latched when bonefish, permit and tarpon are caught on the same local day.

## Research (spec section 12)

35. **The island species records were checked against live sources on 17 November 2026.** Details are in `research/castaway-island/dossier.md`. Several length-weight sets were replaced so that weight at maximum length lands within 30% of the record. Maximums changed for schoolmaster (now 79.1 cm FL), bar jack, bonefish (down to 80 cm FL), permit (up to 122 cm FL), spiny lobster, queen conch and Sally Lightfoot crab. Queen conch is now IUCN Near Threatened. The spotted moray is no longer absent by day. Occurrence records are still unchecked. 
36. **Bonefish and permit stay sellable**, Andy's call on 17 November 2026, although Belize law (SI 114 of 2009) makes them catch-and-release only. Selling them keeps both in the museum wing and on the orders board. The departure is recorded in each occurrence's `designNotes`, and the field guide carries the real rule as a fact. Tarpon stays release-only.
37. **The island occurrence records were checked on 17 November 2026**, and every island source is now dated (details in the dossier).
    - Bonefish, great barracuda and houndfish are now the same in every month. Belize guides report no season for the first two, and nothing was found for the third.
    - Permit, tarpon and mutton snapper keep their seasons, reshaped to Belize guide reports and the Gladden Spit spawning months.
    - Yellowtail now leans harder to night, mutton snapper bites through the day, and tarpon bite more by day.
    - Bonefish take cut bait more often.
    - Two rumours were rewritten so that they are true of real fish.
    - Old Ironjaw's November to March window no longer matches any barracuda season, and is kept as a design choice.
38. **Independent review of the island data (spec step 7), 17 November 2026.** Three reviewer agents checked every rare and epic record and a 30% sample of the rest. Confirmed errors were fixed:
    - Permit's length-weight parameters now fit its fork-length measure, and its maximum is back to 110 cm.
    - Bar jack, ghost crab and sand crab facts and rumours were corrected.
    - The sand crab was resized.
    - Ironjaw's season clue no longer claims a barracuda migration.
    - Doubtful claims were reworded and source notes trimmed to what each page says.
    Details are in the dossier.
39. **Island rumours checked against the data and the real animals.** All pass. The spiny lobster gains a second rumour and the bottlenose dolphin gets two, carried by journal pages 7 and 4, so every rare and epic island species has two. The permit's "only crab" lines are softened, both in the Cut rumour and on journal page 8.
40. **The Cayes species records were checked against live sources on 17 November 2026** (details in `research/belize-cayes/dossier.md`).
    - Several length-weight sets were replaced so that weight at maximum length lands within 30% of the record. White grunt still misses, against an implausible 4.4 kg FishBase weight.
    - Maximums changed for gray snapper (89 cm), Nassau grouper (122 cm), cero (90 cm FL) and blue crab. Crevalle jack moves to a total-length measure (124 cm TL).
    - Fourteen unsourced or contradicted facts were corrected.
    - Nassau grouper stays release-only, which is stricter than Belize's April to November slot fishery.
    - The Cayes occurrence records were checked separately (entry 41).
41. **The Cayes occurrence records were checked on 17 November 2026**, and every source in the game's content is now dated.
    - King mackerel now peaks in spring (April to June), as Belize sources report; the winter peak was Florida's.
    - Nassau and black grouper are the same in every month: a lagoon patch reef is not a spawning site, and no Belize source gives a season.
    - Island species carry the island's corrected values.
    - Two rumours changed to match: the king mackerel rumour now names spring, and the Nassau grouper rumour keeps its story but no longer marks winter months.
    - The lobster occurrence now states that Belize's 1 March to 30 June closed season is not modelled.
42. **Independent review of the Cayes data (spec step 7), 17 November 2026.** Three reviewer agents checked every rare and epic Cayes record and a 30% sample of the rest. Details are in the Cayes dossier.
    - One error was fixed: the sardine's "loose scales" fact.
    - Doubtful values were corrected: snook level all year; Nassau grouper and mutton snapper scarcer on the patch reef while adults are at spawning sites; grunts and schoolmaster mostly by day on reefs and roots; crevalle jack neutral by day; lobster level all year; blue crab up in the rainy season.
    - Where the same species and habitat are on the island, the island data was changed to match.
43. **Cayes rumours checked against the data and the real fish.** All 31 rumours that touch the Cayes pass the data check, and every rare or epic species at the port has two obtainable rumours.
    - Seven were rewritten because they overstated reality: jacks against the sea wall, cero at dawn, black grouper at dusk, hogfish and crab, the snook and blue crab hyperbole, and Nassau grouper going back "by law" (Belize allows them in season, so it now says there are too few left).
44. **Art style: field-guide watercolour**, after the bake-off on 17 November 2026 (Andy's scores: watercolour 35, cartoon 34, gouache 28, out of 40). The style bible is `art/style.md`; three reference images are in `art/reference/`, and three more are listed there to make. The bake-off images stay out of git.
    - **ChatGPT for every asset type.** Its cut-outs came out with clean transparency, which settles most of the image-tool question. Midjourney's watercolour drifted toward realism; it stays an option only for scenes ChatGPT can't get right.
    - **Every bake-off scene had the wrong layout for casting**: deep water at the sides or the bottom, and the horizon too high. `art:prompts` now writes each scene's layout from its data: where the water starts, its cast zones from near to far, where its tap spots go and which spots to keep clear.
    - `art:prompts` builds every prompt from text blocks in `art/style.md`, so the bible is the one place to edit the style. `art:ingest` also accepts `scene_beach.png` as well as `scene__beach.png`.
45. **Real scene art sets its own horizon**, 18 November 2026. Image models ignore exact heights, so the scene prompt asks for a horizon about a third of the way down, and the scene data is fitted to the image afterwards. When a scene has real art, the engine takes the horizon from the top of its `waterPolygon`; placeholder scenes keep the painter's horizon. The cast zones are measured from that line, so they move with it.
    - Rocky Point uses the third version, generated from these prompts with the references uploaded (852 × 1846, not upscaled yet). It was picked from three candidates. Its horizon is at 0.23, measured from the image, and it is the scene reference in `art/style.md`.
    - Each scene in the prompt sheet also gets a Midjourney prompt of about 50 words, because Midjourney weights the first words and misreads "do not".
    - **Scene data is in art coordinates on every screen shape** (`src/scenes/fit.ts`). The art is cover-fitted and centred, so a wider screen crops its top and bottom and a narrower one its sides. The engine maps the horizon through the same fit, and publishes it as `--fit-*` CSS variables that place the hotspot buttons. Buttons are clamped clear of the top bar and the nav, which matters on an iPhone SE, where the bottom of the art sits behind the nav. Checked at 375 × 812 (no crop), 375 × 667 (horizon 0.29), the 520 × 1024 iPad frame (0.31) and a wide 520 × 768 window (0.25). Placeholder scenes are unchanged.
46. **Every scene has real art**, 18 November 2026: the nine remaining scenes from Andy's ChatGPT batch, all 852 × 1846, so no phone crops them. Each scene's data was fitted to its image.
    - Horizons were measured from the images: 0.23 for the beach, lagoon, town pier, patch reef and the Cut. Mangrove Creek is 0.31, where the open water meets the far bank.
    - Tap spots were moved onto the things they name where the art put them elsewhere. Port Esperanza's market, orders board, tackle shop, museum and boatyard are painted about 20% higher than the old spots, and Old Tobias's spot was in the water; all six moved. The grove's coconuts and vines moved, the camp's fire moved onto the painted stone ring, and the pier's sardines moved onto the painted school.
    - The first Cut had a sport-fishing boat on its horizon and the first Mangrove Creek a splash by the roots. Both were redone as edits of the same images with only that detail removed, so their horizons and tap spots stand.

## Learning to fish (after Andy's second play, 18 November 2026)

47. **Lessons replace "hold the ingredients, know the recipe".** Andy found the island a firehose: the knife in five minutes, the bamboo rod in fifteen, everything craftable at once, and no explanation of what a hook size, float, sinker or lure is for. Fifteen island lessons now carry the progression (`content/lessons.json`). Each waits for something that happens while fishing (the rusty hook wearing out, missed bites, a cast that falls short, line parting at the reef edge, a fish ignoring bait to chase a flash), then shows a card in three parts: what just happened, in the castaway's voice; how it works, in plain words for someone who has never fished; and what it now lets you make, with where to find the parts. Learned lessons are kept under Know-how in the journal. This departs from spec section 6 ("a recipe appears as a silhouette once the player holds one of its ingredients"); recipes are now only known once a lesson, a page or a person teaches them.
48. *(Superseded by 59.)* **Lessons come one at a time.** Each has a fallback that needs only time spent fishing, so a player who never misses a strike still learns about floats; and at least ten casts separate one lesson from the next, except cut bait, which follows the knife at once.
49. **The island opens up with the lessons.** Camp appears with the first lesson, the palm grove with the knife, and the lagoon once you have caught six kinds. Gather spots appear when you have a use for them (stones and vines with the knife, coconuts with cord, bamboo with the rod, feathers with the lure). The shell hook is no longer known from the first second, but losing the rusty hook teaches it at once, so the "never stuck" rule holds.
50. *(Superseded by 59.)* **Pages arrive alongside the player.** Each journal page waits for a number of lessons and now carries story and rumours only; the bone needle and the raft are still learned from the last two pages. The bottle pity timer went from 12 to 25 casts.
51. **The "Thinking" note follows the lessons**: make what you have just learned, naming the missing part and where it is (ringed in gold when you are there), and otherwise the hint for the next lesson. The Rig menu says what each slot is for, and the first lesson walks the player to the workbench.
52. **Pacing is measured by a bot that plays at human speed** (`npm run pace`, and the playthrough test). It is charged eight seconds of overhead per cast, two and a half seconds per tap, six per walk and twenty to read each card. It plays forty-minute sessions with nine-hour breaks, so daily restocks happen as they would for a person. Median over five runs: knife at 11 minutes of play, bamboo rod at 63, raft launch at about 3 hours 20 minutes. A person who explores and reads will be slower. The test fails if the knife comes before 8 minutes, the bamboo rod before 40, or the launch outside 110 to 240 minutes.
53. **Coconuts were the bottleneck** that held up the bamboo rod: the grove now holds four, regrowing every 12 minutes rather than three every 20.

## Thoughts and the other castaway (after Andy's third play, 18 November 2026)

54. **The castaway's own thoughts carry the story.** Andy wanted the island to feel like a light, mostly plotless story about someone with nothing to do but fish, and the persistent "Thinking" box at the top of the screen felt odd. The box is gone. In its place, thought cards drift up from the bottom of the screen at quiet moments, in the castaway's voice (`content/thoughts.json`, 28 thoughts). They mark what changes in their days: finding the rod ("Not a boat. Not a radio. A fishing rod."), the first fish, the first night, the second morning, ten, fifty and a hundred fish, the knife, the fire, the bamboo rod, the first page from the other castaway, the bearing, and the finished raft. The refrain is "When in doubt, cast it out." No talking-animal guide: the reason to keep fishing is the castaway's own.
55. *(Superseded by 61.)* **The next goal is only said out loud when it matters.** Goals now have a stable key and a nudge: "I have everything for a shell hook" comes up at once; a recipe still missing a part comes up after six casts spent fishing instead of gathering; a lesson's hint after twenty. Each comes back at most three more times, thirty casts apart. A lesson card counts as having said it. The gold ring on the hotspot and the dot on the map stay. The current goal is always at the top of the journal as "On my mind".
56. *(Superseded by 60.)* **Thoughts are spaced six casts apart**, never in the same moment as a lesson card, and wait until nothing is on the line and no other card or menu is open. Thoughts that belong straight after their cause (the rod, the first fish, the first page, the bearing, the finished raft) skip the gap. They are logged in the journal under Thoughts. Saves from before this get every thought they would already have had marked as had, so a returning player is not flooded.
57. **The pages say who wrote them.** Andy's first page, titled "Day 3", read as if it were his own day 3. The page card now says it is a message in a bottle and labels the page "From the other castaway's journal". The first page opens with "The handwriting is not mine. Somebody else was stranded here, before me." A thought follows it, and later thoughts come back to the other castaway, who never signs a name. The journal labels pages "Their journal".
58. **The castaway counts days by the calendar** (`days.n`, from the local day at the island), so thoughts can say "Still here" on the second morning and compare the player's time with the other castaway's seventy-one days.

## One thing leads to another (after Andy's fourth play, 25 November 2026)

59. **Every lesson has a cause, and is taught the moment it happens.** Andy found the story random: a page would mention knives, a similar thought would come minutes later, and the knife recipe later still. There are no more timers or cast gaps.
    - A lesson opens once its prerequisites are learned and what they taught has been made (`after`). From then on it waits for a trigger, and its counts start from the moment it opened, so it follows from what the player does with what they just made.
    - Each trigger has its own words for what happened, so the card always describes the real cause. Two examples: keeping four fish with nothing to cut them, or two missed bites with no float.
    - Every lesson also has a fallback trigger that only needs fishing, with honest words of its own, so the "never stuck" rule holds.
    - The rusty hook now gives out on the fifth fish, which teaches hooks. Making the knife teaches cut bait, and making the bone hook frays the old line, which teaches cord. Dusk, night and torch lessons follow casting in the dark rather than the clock.
60. **The other castaway's pages teach.** Ten of the sixteen island lessons come on a page: the knife, float, sinker, lagoon, bamboo rod, lure, torch, traps, smoking, and the bearing.
    - When such a lesson's trigger happens, the very next cast reels in a bottle. Its card tells what had just happened, then shows the page, then explains the idea and what it unlocks. Each page's text was rewritten to say exactly what it teaches.
    - Pages come in order, each lesson requiring the one before. They no longer wash up in the wrack or on a pity timer; a bottle that comes up when no page is due is empty.
    - The bone needle moved to the smoking page and the raft to a new "A way off" lesson on the last page. The last page waits until the drying rack is made and a new kind of fish is caught, with seven kinds of fish in all.
61. **Thoughts follow events, straight away.** No thought waits for a gap.
    - Each story thought has one cause: picking up the rod, the first fish, the first hook you made, nightfall, a new morning, a page, the tenth, fiftieth and hundredth fish, a fish that throws the hook, the campfire, the bamboo rod, the hull, the finished raft.
    - Thoughts about a page come with that page.
    - Thoughts that repeated a lesson card (the knife, the torch at night, the pulped bottle) were cut.
    - The next goal is said out loud only when something prompts it, and only once each:
      - the last part for a recipe comes to hand ("I have everything for…");
      - you walk into the place where a missing part is;
      - a raft part is finished.
62. **Pace without timers** (bot, median of five): knife at 9 minutes of play, bamboo rod at 53, raft launch at about 2 hours 40. That is faster than before at the end, because nothing waits on a cast count any more. Each lesson asks for a little more of its event instead: four kept fish, two missed bites, three long casts, six casts at the reef edge.
63. **Kinds means kinds of fish; the guide lists a fish only where it has turned up.**
    - "Kinds" (the three-kinds thought, the lagoon and last-page lessons, the bearing count) counts fish only. Crabs gathered for bait, lobster, octopus, conch and animals only seen no longer count. The bearing asks for seven, which is what eight with the sand crab used to mean.
    - In the field guide, each place shows an animal only if it was caught, seen or told of there. A French grunt caught at Rocky Point stays blank at the lagoon until it turns up there. Sightings now note the place. Anything known with no place on record yet goes under "Place not yet known".
    - Empty cells say "nothing on record", not "not yet": no one can prove a fish is not somewhere.

## Rio Negro research (region 2, 25 November 2026)

64. **The Amazon region is anchored at Barcelos on the middle Rio Negro** (Andy's choice, 25 November 2026). Barcelos is at 0.975°S 62.924°W, time zone `America/Manaus`.
    - The 38 species records in `content/species/rio-negro.json` are researched against FishBase, the 2019 Rio Negro basin checklist, and the record and status sources in `research/rio-negro/`. They have no occurrences yet; those wait for the build to define the locations and the flood-pulse zones.
    - Peacock bass stay sellable (Andy's choice, 25 November 2026), although Amazonas defines sport fishing as catch-and-release. A field guide fact on each species discloses it, as with bonefish (entry 36).
    - The arapaima is release-only.
65. **The Rio Negro legendary is drafted, not built:** *Old Gold*, a 95 cm speckled peacock bass in breeding colours, at the mouth of the lagoon, by day, September to November, on a popper. The spawn rule, clues and lore are in `research/rio-negro/dossier.md`. He goes into `content/legendaries.json` once the M3 build defines the lagoon and its lagoon-mouth zone and the people who give his clues. The speckled peacock bass's in-game maximum is lowered from FishBase's 99 cm to 90 cm, so he is just above the normal range (Andy, 25 November 2026). Whether he is released is still open.

## Wider world: the Rio Negro (M3, 25 November 2026)

66. **The Rio Negro is playable.** The port is *Porto Mariuá*, a lightly fictional river town at Barcelos, named after Mariuá, the village Barcelos grew from. It has five spots:
    - **Town Waterfront**: no boat needed, so coins can be earned on arrival. A matapi spot, and a sardinha school for the cast net.
    - **Main River**: canoe.
    - **Island Lagoon**: canoe. It has a dip-net stream for cardinal tetras.
    - **Flooded Forest**: canoe, and only while the water is up.
    - **Upriver Rapids**: the river boat.

    All 38 researched species now have occurrence records (100 records). Each is placed by its habitat codes in the 2019 basin checklist, and its `designNotes` say so. Phase and month values are game readings, marked `low` confidence (`medium` for the peacock bass and the sightings). The independent review (spec section 12, step 7) has not been run on these records yet.
    - The rare and epic species are payara, tambaqui, redtail catfish, jaú, electric eel, caparari and speckled peacock bass (rare at some spots), plus arapaima and piraíba (epic). Each has two rumours, all given by Porto Mariuá's errands.
    - Jaraqui come only from the cast net, because they rarely take a hook. Cardinal tetras come only from the dip net, and go into the bag as a bag of live fish to sell.
    - Sardinha and river prawns are bait animals (`gathersAs`). Peacock bass stay sellable (settled in entry 64).
67. **The flood pulse is a content-model defect, now fixed.** The spec says high and low water change which zones exist, but zones had no way to depend on the calendar. Five additions:
    - `Region.water` gives the level for each month: rising January to March, high April to July, falling in August, low September to December.
    - `Zone.water` lists the levels at which a zone exists. The Main River's sand beach exists at low and falling water, and its drowned bank at rising and high. The forest's "under the canopy" zone exists only at high water.
    - Location unlock `{ type: 'water' }`: the Flooded Forest can only be reached from January to August.
    - `scene.backgrounds` gives one picture per level. The Main River has a low-water view.
    - `Region.waterNotes` is a line for the map about what the water is doing now.

    The validator requires that, at every level, an open place has a castable zone at the bank. The scene rebuilds its zones when the month turns. In late November the forest is closed, and the map says it floods again about January. That is the real river, so the giant tambaqui are a January-to-August catch. No errand needs a forest fish.
68. **Boats belong to their waters (content-model defect).** Boat tier was global, so the Belize skiff would have opened river spots. `Item.boat.waters` now limits a boat to the regions it can be used in. The raft, skiff and sloop are Caribbean boats. Porto Mariuá sells a canoe with a rabeta (tier 1, 600 coins) and a river boat (tier 2, 6,000 coins), which goes two days upriver to the rapids.
69. **The passage is an item, so it needed no engine change.** Mr Alvarez's fifth errand ("Further than the reef": own a spinning reel) puts a *Passage to the Rio Negro* (a `chart` item, 2,500 coins) on the boatyard's list. The region unlocks on holding it, both ways. The unused `Region.passage` price stays unused. `Region.voyage` is new: the crossing's text, shown on the voyage card and written to the log the first time. Rio Negro rumours reach the Cayes only through Alvarez's teaser about a fish that breathes air.
70. **The fish finder works (content-model defect).** `minGear.requiresFinder` was in the schema, but nothing read it. A fish finder (tier 1, 3,200 coins at Casa do Pescador) is now needed to catch the piraíba in the deep channel and the redtail and jaú in the plunge pool. With one aboard, each zone label says how many kinds are below at that hour and month, and how many are not yet in the field guide. The spec's silhouettes in deep zones and the second finder tier are not built. A finder does not make fish bite; the game uses it for knowing where to anchor, and the occurrences' `designNotes` say so.
71. **Nets, traps and bait animals.**
    - `GatherNode.method: 'net'`: the dip net draws on the net pool, and the field guide records the method as "net". The cast net still counts as by hand (entry 19).
    - The matapi is a palm-stem prawn trap. Trap hauls and rod catches of bait animals now go into the bag. Before, a trap ignored `gathersAs`, and a rod-caught bait fish said "Into the bait bag" but added nothing. That never showed in the Cayes, because no bait animal there was caught by rod or trap.
72. **Stages and the sloop.** Stage 5 (Skipper) now also comes from the passage or the river boat. Stage 6 (Voyager) comes from the passage plus a fish finder. The sloop still opens nothing; its description no longer promises passages. An offshore Cayes spot for it is a follow-up. *(Done: entry 127.)*
73. **Prices for region 2, from the simulator.** On arrival gear (glass rod, mono, small hook, earthworms), the waterfront sims at about 2,000 coins an hour, the same as the Cayes pier on deckhand gear. On graphite gear, the lagoon mouth with a prop bait and the rapids with live sardinha sim at 6,000 to 6,600 an hour, against 4,000 to 5,900 at the Cut. The deep holes on big-game gear sim at 8,000 to 10,000 an hour, because big catfish are valuable. The flatwhiskered catfish's value went from 14 to 9 coins, because it is common there. Piranhas take most cut bait, as they do on the real river.
74. **Old Gold is built from the research draft (entry 65).** The 95 cm speckled peacock bass bites at the lagoon mouth by day, September to November, on a popper.
    - His clues come from Seu Raimundo (where), Seu Bené (when), Joelma (bait) and the Rio Negro museum wing (season).
    - The lagoon's speckled peacock occurrence gives day at least as strong as dawn, and peaks in his months, so the field guide agrees with his clues.
    - `staminaMult` 2.5: the bot lands him every time in about 57 seconds on the graphite popper rig, and never on a glass rod with a jig. That is just under the spec's 60 to 120 seconds. Offshore gear overpowers a 14 kg fish.
    - The legendary-size test now allows up to 10% over the species maximum, because the spec says "just above the normal range".
    - He can be kept (Andy's choice, 25 November 2026): the player chooses, as with any sellable fish, so legendaries need no release flag.
75. **Placeholder art and the map.** `scenes/paintersRio.ts` draws the town and the five spots in blackwater colours, with beaches at low water and trunks in the river at high water. The map has a river placeholder and a line saying what the water is doing. `art:prompts` describes a river scene as blackwater with a far bank of forest, not a blue sea, and writes one prompt per water-level background, each listing only the zones at that level. Art for the six scenes, the low-water Main River, 38 specimens, 12 items and five portraits is still to come.
76. **Errands point at the right town.** With two ports, the "Thinking" note sent a finished Cayes errand to Porto Mariuá. It now prefers the current region's errands, and points a finished one at the town of whoever set it. A player whose rig has no bait off the island is told to buy some in town, not to dig sand fleas.

77. **The Rio Negro occurrence pass moves the flood calendar to the Barcelos gauge** (research, 25 November 2026). The build used Manaus timing. Chao's Project Piaba review (2001) gives the Barcelos gauge for 1967 to 1998: high June to August, lowest October to December. `Region.water` is now rising January to May, high June to August, falling September, low October to December. The beach, the drowned bank and the forest keep their months; only the canopy zone moves, to June to August.
    - Water-following month curves moved one month later with it. New seasons from species sources: the jaraqui run (December to February), the matrinxã run, the cardinal tetra's low-water season, a mild low-water peak for the big catfish and the river dolphin, and peacock bass lethargic in rising water.
    - Time of day: peacock bass peak by day (9 am to 3 pm), except on the sandbars at dawn and dusk; stingrays at night; giant otters by day; black piranha at dawn and dusk, with night 0.6 so piranhas do not steal most live baits after dark.
    - Two rumours and Old Gold's season clue were reworded for the calendar. Coins per hour move under 10% almost everywhere. 69 of 100 records stay low confidence; `research/rio-negro/dossier.md` lists what has no source.

78. **The Rio Negro review (spec step 7) is done** (25 November 2026). Three independent agents checked every rare and epic species (9), their 18 occurrences, rumours and Old Gold, and a seeded 30% of the rest (9 species, 25 occurrences). Four errors were fixed: *P. punctifer* is renamed the spotted tiger shovelnose (surubim), because caparari is *P. tigrinum*; the electric eel's weight set now gives 5.7 kg at 149 cm, not 23.5 kg; a misquoted turtle study; and the pacu's hooked fin belongs to the female. Doubtful points corrected include tambaqui nurseries (whitewater, not black), piraíba night feeding (softened; no source), the speckled peacock's colour phases, and the jaú record (51.48 kg). Tambaqui stays sellable (Andy's choice, 25 November 2026) despite its 2026 national Vulnerable listing, which a field guide fact discloses, as with bonefish (entry 36). Details are in `research/rio-negro/dossier.md`.

79. **Rio Negro step 8: the rarity target is out of reach at the current weights** (research, 28 November 2026). A grid of simulator runs over every spot, river rig, water level and phase gives the region 70/28/3/0.1 (common/uncommon/rare/epic share of bites) against the spec's 70/22/7/1; the Cayes give 68/26/6/0 by the same method. With global weights of 100/30/8/1.5, a pool needs nearly equal numbers of species per tier to hit the target, while the spec's own 12/9/6/3 quota gives 79/18/3/0.3. Weights of about 100/42/20/6 would fit, but raised Caribbean coins per hour by 5 to 20% in a test, so `balance.json` is unchanged and the choice is open (Rio Negro dossier, open question 8). Four data changes were made on their own evidence: tambaqui epic in the Flooded Forest, the speckled peacock rare in the rapids' eddies, a new rare redtail in the deep main channel (fish finder), and a new epic arapaima at the lagoon margin.

80. **The rarity target is the species quota, not the bite shares** (Andy's choice, 28 November 2026). Spec section 12, step 8 says to adjust "until the pool hits the rarity targets in section 5". Those targets now mean the selection quota: about 12 common, 9 uncommon, 6 rare and 3 epic per 30 fish. Each species is counted once, at its easiest tier anywhere in the region, because that is how hard it is to add to the collection. The section 5 shares (70/22/7/1 of bites) are a guide, and the base weights stay at 100/30/8/1.5 (entry 79). This settles the castaway-island dossier's open question 4.
    - Counted this way: Rio Negro 14/13/3/3 of 33 fish (quota scaled: 13/10/7/3, so 4 rare short); Belize Cayes 10/12/3/0 of 25 (scaled 10/8/5/3: no epic, 2 rare short); Castaway Island 7/6/1/1 of 15 (scaled 6/5/3/2: 2 rare short).
    - The tarpon is the only Cayes epic (at the Town Pier), and it is rare in Mangrove Creek and the Cut, so it counts as rare.

81. **Four rare species fill the Rio Negro quota** (research, 28 November 2026). The ripsaw catfish (cuiu-cuiu) on the beach and in the open lagoon, the sailfin pimeloid (jandiá) at the rapids, the discus ray (aramaçá) at the channel edge, release-only because it is Critically Endangered, and the dorado catfish (dourada) in the plunge pool with the fish finder. An independent review corrected the ripsaw catfish's time of day, the dourada's appearance and name, and the jandiá's name. Each is placed by the checklist's habitat codes and has two rumours from Porto Mariuá's errands. The region is now 14/13/7/3 of 37 fish (scaled quota 15/11/7/4). The species count in `tests/rio.test.ts` is 42.

82. **Rare and epic species for the Cayes and the island** (research, 28 November 2026), to meet the species quota (entry 80). The Cayes gain the cubera snapper (epic, the Cut), goliath grouper (epic, patch reef deep), bull shark (epic, creek and harbour), dog snapper (rare, patch reef) and wahoo (rare, blue water): 10/12/5/3 of 30 fish. The island gains the dog snapper, the Nassau grouper (both rare) and the cubera snapper (epic) at Rocky Point: 7/6/3/2 of 18. Each has rumours from Cayes errands or the other castaway's pages. Coins per hour move by under 2.5%. The goliath and bull shark stay sellable (Andy's choice, 28 November 2026), being Vulnerable but not legally protected in Belize. The sanity cap in `tests/sim.test.ts` rises to 400 kg at maximum length for them. An independent review corrected the cubera's months (a dip while adults spawn elsewhere, not a peak at ordinary reefs), one false shark rumour and several smaller points.

## Working through the playtest notes (28 November 2026)

83. **Lost fish, lost lures and passers-by** (Andy's playtest notes).
    - A fish lost on the line, or one that looks at the bait and turns away, is noted in the guide at the place it happened. Old saves take that place from the journal, which always recorded it.
    - When the last lure goes, the rig falls back to hook and bait. The bait/lure switch also stays visible while the rig is on lure.
    - One appearance of an animal is one sighting, however often it is tapped.
    - Animals that are only seen (sharks, rays, turtles, dolphins, manatees, otters) no longer spawn with the cruising fish in sight zones. They come only as an occasional passer-by: at most one on screen, the first after a minute or so, then 1½ to 3½ minutes apart.
84. **Records are rare, trophies uncommon** (Andy's playtest notes: a record sergeant major on the rusty hook).
    - A record is now a fish within 1.5% of the largest of its kind ever recorded. It was the top 0.5% of the size spread, which was too easy for some species and out of reach for others. A trophy is now the top 3%; it was the top 5%.
    - Bigger hooks and baits still find bigger fish, but at 40% of their old pull (`balance.size.shiftMult`). With a bone hook and cut bait, a quarter of island catches had been trophies, and at the Cut nearly a third.
    - Fish that overflow the species maximum now land between 92% and 100% of it, not 96% to 100%.
    - Now (40,000 bites per rig): records 0.1% on the starter rig and up to 0.6% on the best ones; trophies 3% to 11%.
    - Large fish now sell for 1.9 times the base value (was 1.5), trophies for 4 times (was 3) and records for 8 (was 5). Coins per hour stay within 5% of before on every rig checked (starter 805, toolmaker 1215, angler 2283, deckhand at the patch reef 5309, skipper at the Cut 4144), so the economy Andy liked is unchanged.
85. **Stones, the basket, the bag and the map** (Andy's playtest notes).
    - Loose stones never run out, like sand fleas and shells: there are always some, and the pile refills every 4 minutes up to 5.
    - The catch basket at camp is gone. It only opened the bag's Catch tab, and fish are cleaned there. The hint for a fish bone or cut bait now points at the bag.
    - In the bag, items on the end of the line are labelled "on rig", replacing the unexplained green dot. A lure no longer counts while you are fishing bait.
    - A fish turning down the bait shows a fish, not an eye-roll.
    - A place waiting on something not yet learned stays off the map until it opens, like a resource not yet found. Places closed for a reason you can see (a better boat, other water) still show, locked, and say why.
86. **Port Esperanza introduces itself one person at a time** (Andy's playtest notes: the port threw too much at once).
    - You land with only the boatyard to go to. The arrival thought ends on the harbourmaster watching you tie up.
    - Each place appears because of the one before, with a thought that says how:
      - Alvarez's first errand sends you to Delphine's market.
      - Your first sale gets you sent up the street to Marisol's tackle shop.
      - Finishing his errand brings in the orders board.
      - Marisol's first errand done, Old Tobias waves you over from the end of the pier.
      - Tobias's trophy errand sends you to Abena Castillo's museum.
      - Reyes still comes with the skiff.
    - Errands now arrive one person at a time instead of three at once.
    - A thread of story runs through it. The castaway asks Alvarez whether anyone else came in on a raft. Tobias half-knows the handwriting on the pages. The wreck turns out to be the other castaway's ship (the old rod is "the ship's rod" from the pages). Tobias's last errand ends it: the other castaway made the crossing, decades ago. The thoughts wait for each other, so it is told in order whichever errand finishes first.
    - New: thought condition `quest` (taken, or `done`); hotspot conditions `took:<quest>` and `a|b`, now validated; event flags `sold`, `filledOrder` and `donated`. A place that was already in use in an old save stays visible.
    - Buildings are still painted in the scene from the start; only their tap targets wait (`art:prompts` keeps them).
87. **The map and the rod get art slots; silhouettes move more gently** (Andy's playtest notes).
    - New asset types `map/<region>` (a painted chart under the pins) and `rod/<rod>` (the stiff lower half of each rod, painted along the frame's diagonal so the game can line it up). `art/style.md` has their prompt blocks and references, `art:prompts` writes nine prompts (three maps, six rods), and `art:ingest` accepts `map__` and `rod__` files. Until the art comes, the old drawings stay.
    - The drawn rod is now tapered and ink-outlined like the painted art, with guides, a grip, and a reel when the rig has one, placed where the toolbar does not hide it.
    - Side-view silhouettes narrow through a turn instead of flipping in one frame, and sway less. Dolphins roll more slowly and fade in and out at the surface instead of popping up.
88. **Porto Mariuá introduces itself the same way** (Andy, 28 November 2026, after entry 86).
    - You arrive with only the boat landing, and the town goal points there.
    - Raimundo's first errand sends you to Dona Socorro's floating market. Your first sale on the river sends you to Joelma's Casa do Pescador. Finishing Raimundo's errand brings in the orders board. Dr Prado still comes with the canoe. Seu Bené calls across from the next floating house once you bring in your first tucunaré.
    - The river had no thoughts of its own; it now has eight. They cover the arrival, each introduction, the pirarucu breathing beside the canoe, and Bené's jaraqui. That evening the castaway writes to Alvarez, who asked for a story, and mentions the lagoon mouth where something gold is said to live (Old Gold).
    - Sales and filled orders now also set a per-region flag (`sold:<region>`, `filledOrder:<region>`), so selling in the Cayes does not open the river town early. Hotspot conditions accept values containing colons.
89. **Top gear holds every fish** (Andy's playtest, 4 December 2026: every bull shark and pirarucu hooked on the best gear was lost).
    - Measured on the big-game rod, line and lever reel, the bot (which fights perfectly) landed 41% of bull sharks and 92% of pirarucu. Bull sharks pulled harder than the rig past about 230 cm, and a quarter grew longer than the large steel hook (260 cm), which counts as hopeless. Pirarucu sat near the limit, where a person has little margin. Goliath grouper, piraíba and tarpon were also overmatched at their largest.
    - Seven species get a smaller `strengthFactor`, so the largest one ever rolled pulls 0.9 of the best rig (cubera snapper, goliath grouper, wahoo, bull shark, tarpon, pirarucu, piraíba). The large steel hook now holds fish to 400 cm. On the offshore rod (strength 14) the giants are still real fights and the biggest are still overmatched, so the last rod upgrade is what makes them sure.
    - Legendaries keep their own pull: `fight.pullMult` (new, optional) multiplies a legendary's ratio. The Bishop's 1.41 keeps him above the best rig, as before.
    - A test now fails if any fish outgrows the best rig or the biggest hook.
90. **A straightened hook says so** (Andy, 4 December 2026: he had never noticed a hook straighten).
    - A fish longer than the hook holds was lost like any overmatched fish ("far too strong", "the line parted", "not with this gear"), which pointed at the rod when the hook was the cause.
    - Now the strike says "It is far too big for this hook…", and the loss says "The hook straightened. That fish was too big for the <hook>." The journal says it opened out the hook and a bigger one is needed.
    - A straightened hook comes back bent but kept: the line did not part, so no tackle is lost.

## Improvement spec (docs/archive/IMPROVEMENT-SPEC.md)

91. **The gear ladder** (work package 1; Andy, 3 December 2026: the offshore rod and braid cost more than the big-game gear that replaces them, so nobody would buy them).
    - Big-game tackle now waits for the offshore rod as well as Tobias's last errand. Until then Marisol's shop shows the rod, line and lever reel dimmed, and she says why.
    - Prices come from the simulator (`tests/gear.test.ts`). Each tier's kit is earned on the tier below at its best Cayes place, averaged over the four times of day and four seasons, at the human factor in entry 18. Each tier must take at least 5% longer to earn than the one before.

      | Kit | Was | Now | Hours to earn |
      | --- | --- | --- | --- |
      | Deckhand: glass rod, mono | 600 | 600 | 0.8 |
      | Skipper: graphite rod, heavy mono, spinning reel | 5,100 | 5,100 | 3.0 |
      | Offshore: offshore rod 7,500, braid 3,200 | 13,000 | 10,700 | 3.3 |
      | Big game: rod 16,000, line 6,000, lever reel 6,000 | 14,500 | 28,000 | 3.6 |

    - Spec section 8 asks each tier to take about twice the play time of the one before. Held to that, the offshore kit would cost about 19,000 and the big-game kit about 110,000, against Andy's note, so the rule here is only that each tier takes longer than the last.
    - The improvement spec guessed 7,900 for the offshore kit. That was too low: on skipper earnings it would have been quicker to earn than the skipper kit. The offshore tier cannot go much below 10,400 without breaking the ladder. If it still feels dear in play, look at the human factor (entry 18) rather than this tier.
    - The offshore rod's job is now said. It is the only rod that reaches the Cut's blue water (range 0.99 against the zone's 0.98), and wahoo and king mackerel there need a tier-4 rod. Its description and the zone's note both said "a bigger boat", which was wrong: the skiff is enough.
    - The validator now fails when, within a slot (rod, line, reel, hook), better gear costs no more than worse; when one item has two prices without a `priceNote`; or when a rod or line opens nothing the one below cannot. "Opens" means a zone only it reaches, a species gated to its tier, or a fish (at its common or largest size, or a legendary with its `pullMult`) that only it holds.
    - New rig preset `offshore-live`. `master-spoon` is relabelled "Offshore", since it is offshore gear.

92. **What do I know?** (work package 2; Andy, 3 December 2026: "I am going to fish the Cut at night, what do I know is there? Or I am going to use a plug, what do I know that catches?").
    - Each guide entry keeps `obs`: one record per catch with place, time of day, month and bait together, its count and the longest caught. A fish lost on the line, a shape tapped on, and a fish that refused the bait are kept too, as seen: a lost fish with the bait it took, the other two with no bait, since turning a bait down says nothing of what it takes. A missed strike records nothing; nobody saw what it was.
    - Rumours are not stored as records. They are read from `fillsCells` each time, one record for each combination of what they name, so a fix to a rumour's text reaches old saves.
    - The strips stay as they were and are still written. The view also reads them, each cell a record of one field, so saves from before keep everything they knew. On loading such a save, a species whose strips each hold one caught value gets the whole record back; with several values, a strip cannot be tied to one catch and is left open.
    - The region tab is always part of the filter. A rumour that names no place holds in every region the animal lives in, as the "Place not yet known" row already did. A strip cell for time, month or bait counts in a region only when every catch on record was there: 19 species live on the island and in the Cayes.
    - "On record together" is one record matching every choice. "On record, not together" is every choice met by some record in the region, none by all. A sighting or rumour that matches everything but the bait and names none is listed there too, as the spec asks, but only when a place, time or month is chosen as well: otherwise "a plug, anywhere" would list every rumour in the region.
    - Animals that are only ever seen (dolphins, turtles, the manatee, the nurse shark and stingray, the giant otter) are left out: they are not fished for.
    - The shortcut: when idle, each zone's name sits on its water at the left as a small tag, after the first four casts. Tapping one opens the view on that zone, now, with the bait on the line; month stays on "any", since one month's records are thin. Tags step aside for hotspot buttons and their labels, and are not drawn if there is no room.
    - The fruit bait type was labelled "Coconut", wrong for jauari fruit on the Rio; it is "Fruit" now. The prop bait had no label.

93. **Conversations** (work package 3). Everything people say is a scene of beats, played on one card over the screen: the first meeting, remarks, errand offers and endings, topics, letters, and the museum's party. Built as `src/state/talk.ts`; tests in `tests/talk.test.ts`. Where it differs from the spec's text:
    - Opening a person, shop, market or museum plays at most one of: the first meeting, or the best remark that holds. Then the errand on offer, if it has not been heard. A first visit is only the meeting; a remark waits for the next visit. Handing in an errand plays its ending and then the next offer, with no remark in between.
    - The card plays over the open panel rather than before it, so the stock is already there when it closes, with no button to reach it.
    - `since` does not read the journal. At each talk, and on leaving a person's town, the save notes which of that person's `since` conditions hold then (`people[id].talkHeld`, `visitHeld`). A `since` condition holds when its inner condition holds now and did not then; with no note yet, it holds whenever the inner one does. So a condition that held, lapsed and holds again does not count as new: what a person notices is that something is true that was not.
    - `away` reads `trips[region]` (`leftAt`, `backAt`), set when travel crosses regions. Back in the region, it is how long the last trip lasted; still away, how long it has been so far, so a letter can be written to someone who has not come back.
    - `legend` is left for package 8, which defines the stages.
    - Letters are read as they arrive: one per action, in a town (a `port` location) of any region, the first whose time has come. Any reward is paid on delivery. A letter is kept in the log under its own filter.
    - Two speakers are not people: `me` (the castaway) and `stranger` (somebody not named). The museum's party is now a scene: the castaway notes who is talking, and a stranger says the clue.
    - Rumours and clues are said in a beat and stamped as they are said ("→ Field guide: snook, where and when", "→ Old Ironjaw: bait"); the stamp names the fish only once it has been caught. The page card stamps each rumour the same way, so every page says what it grants by construction, and the validator's page check is that. Errand endings were converted by adding each rumour's and clue's own text as a beat after the closing line; the words themselves wait for packages 6 and 10.
    - Toast rule: coins and things still toast ("Mr Alvarez pays you 40 coins."). Rumours, clues, recipes and flags arrive without one.
    - Saves from before: `people` is filled from the `met:` flags and the errands on record, so no one meets the player twice and no errand is offered again. `letters` and `trips` start empty.

94. **The museum from anywhere** (work package 4; Andy's note 3: donating meant carrying a fresh fish to Port Esperanza, and Old Gold's season clue needed a trip back from the Amazon). Built in `src/state/museum.ts`; tests in `tests/museum.test.ts`. Where it differs from the spec's text, or fills it in:
    - Castillo's first errand, "One of each kind", asks for one fish donated in person, so the player sees the museum before carrying jars. It needed a new errand goal, `donate`, counted by either way of giving. The kit is reusable: preserving uses up nothing.
    - "Preserve for the museum" shows on the catch card and, as "Preserve", in the bag's Catch tab, for a kind in some wing that the museum does not yet have. Protected animals, bait creatures and sightings are never offered. A trap haul goes to the basket, and is preserved from there.
    - A finished wing pays nothing on the spot. It sets the flag `wing:<region>`, and Castillo's letter `wing-<region>` arrives in the next town of any region, with the payment and the season clue written into it. Payments stay at 40 coins a specimen, now written in each letter (720, 1,200 and 1,320 coins). The validator holds that every wing has such a letter from the curator, waiting for that flag and paying, and that a clue sourced `museum:<region>` is said in it.
    - "A letter thanks the player for the first specimen" means the first one preserved: one given in person is thanked to her face. The party is her remark `party-<region>` the next time the museum is opened.
    - Saves from before (version 5): a save that has donated has Castillo's first errand marked done and gets the kit by post (letter `kit-by-post`). Wings already finished keep what they paid then: their letters and party remarks are marked as had. A save that never donated is unchanged.
    - The region rule is already in section 16 of the improvement spec. Its legend check ("nothing from another region") lands with package 8: Old Ironjaw lives on the island and is named in port by design, and package 8 decides how that meets the rule.
    - The kit's art is a placeholder (its glyph) until the next art pass; its prompt notes are in `items.json`.

95. **The writing standard** (work package 5). The house rules, the voice sheet template and the lint are in `docs/WRITING.md`; the template is `research/_template/people.md`; the lint is `scripts/lib/writing.ts`, run by `npm run lint:writing`, summarised by `npm run validate` and run in full in CI. Tests in `tests/writing.test.ts`. Where it differs from the spec's text, or fills it in:
    - The people's own voice sheets are not written here. They are step 3 of each region's process (section 16.2), and section 10.2 says Andy decides the Cayes from its sketches, so they open packages 6 and 10. The castaway's sheet, which no region owns, is drafted here (`research/castaway.md`) from the 42 thoughts already in the game, with what is still open marked for Andy.
    - Speakers: each person (their scenes, idle lines, letters and shop notes), the castaway (`me`: thoughts, `think` beats, region voyages), the earlier castaway (`pages`) and the stranger. Interface text, lessons, species and place descriptions, and the neutral text of rumours and clues are not voices and are not linted.
    - Likely sayings are a heuristic for a person to judge: short present-tense claims with no pronoun, no past tense, no name or place after the first word, that open with "Every", "Nothing", "Never" and the like, or put a general noun (sea, tide, fish, hook) before a verb, or have the shape "a … is a …".
    - Shared phrases are the longest run of five or more words two lines share, once per pair of lines; runs made only of small words are left out. Between speakers they are errors once `WRITING_STRICT` is turned on, after packages 6 and 10; within one speaker, warnings.
    - Names shown too early checks people and legends by name only. A line knows its speaker, their region and every region earlier in `regions.json` order, what every group of its conditions guarantees, and, for an errand, the errands before it in the chain. A scene that says a legend's clue may name that legend. The pages are not checked: they are where the island's legend is named.
    - The lint also reports long beats and errands outside 60 to 200 words (rule 8), which the spec's tooling list leaves out.
    - Baseline today: 20 phrases shared between speakers, 11 repeated by one, 28 likely sayings, no names too early, 5 errands outside their length. Packages 6 and 10 bring the shared phrases to none.

96. **Before package 6: the earlier castaway and the Cayes cast** (Andy's answers of 5 December 2026). His notes on the cast are directions, with freedom to adjust; he left the backstory to Claude. Written up as `research/earlier-castaway.md`, `research/belize-cayes/story.md` and `research/belize-cayes/people.md`, which supersede the sketches in improvement spec 10.2.
    - **The earlier castaway** is Old Tobias's father, long dead. His name is never said; the reveal is Tobias calling him Papa, at the end of the Cayes thread. The list in the tobacco tin (spec 13.1) is adopted as the spine across regions. Backstory: a nineteen-year-old Caymanian deckhand, only survivor of a turtling schooner wrecked on the island in 1946, who rafted to Port Esperanza, stayed, and died there in 1989. Tobias cut the line on the Bishop in 1968, and his father never spoke of it.
    - **The cast**: Tobias is the region's proverb-speaker, chanting call-and-answer aphorisms, then rambling. Alvarez wants to give the yard to his niece Lucía, who does not want it, to make up for buying it cheap from her bankrupt father. Marisol keeps every fisherman's numbers and does not fish. Reyes is attached to particular tagged fish, the Bishop above all. Castillo's museum is built on the earlier castaway's leftovers, and she sees the castaway as new history. Delphine knows what everyone wants before they do, and talks Alvarez into selling the sloop.
    - Adjusted from the notes and sketches: Alvarez's ledger of boats goes, so that Marisol is the one record-keeper; he knows every boat's history instead. Castillo and Delphine are cousins. Delphine's chain is four errands and Castillo's five.
    - **Knowing the hand**: Tobias knows it from the name Ironjaw on page 6, Castillo from the crossed sevens.
    - **Old Ironjaw and the region rule**: the island and the Cayes count as one region for him. The island has nobody to talk to, and being met on the island and named in port is his story.
    - **The daily word** is Tobias's in the Cayes. The river's is package 10's to settle.
    - **Errands reshaped for rule 9** keep their rewards and what they open; only their goals and words change. Where a shape needs a new goal type, `people.md` lists it for package 6 to build.

97. **The Cayes on the conversation engine** (work package 6). The six Cayes people are rewritten from their voice sheets, and each of the island's ten pages gains a person. Letters, thoughts and Tobias's daily word are new. Content is in `people.json`, `quests.json`, `letters.json`, `thoughts.json` and `pages.json`. The engine changes are in `src/state/talk.ts`, `port.ts`, `actions.ts`, `museum.ts` and `daily.ts`. Tests are in `tests/errands.test.ts`. Where it differs from the spec's text, or fills it in:
    - **Counts**: each person has 16 to 18 remarks and 6 to 8 topics. Alvarez and Castillo have five errands each; the others have four.
    - **New errand goals**:
        - `sell` { count, sameDay }. Smoked fish never count. `sameDay` compares the local day a fish was caught with the local day it is sold.
        - `orders` { count }: orders filled from the board.
        - `lose` { count, locationId, minCm }: fish lost on the line. Missed bites do not count.
        - `heard` { personId, topic }: met when that topic is asked, or at once if it was asked before the errand was taken.
        - `donate` gains `speciesId` (one kind) and `regionId` (kinds in that region's wing). Both count what is already on the shelves when the errand is taken.
        - `catchAny.moon` lists moon steps.
        - `deliverFish.to` hands the fish over at that person's door. Their scene is the errand's `handover`, heard as `given:<quest>`. The errand then waits to be reported to whoever gave it.
    - **A hand-over takes the visit's remark**, as a first meeting does.
    - **Remark `unless`**: groups of conditions that stop a remark the story has moved past. Alvarez's "the sloop is for Lucía" stops once Delphine's lunch errand is taken.
    - **Topic `reward`**: paid the first time the topic is asked. Tobias gives the tin this way.
    - **Shop stock `requiresQuest`**: the item is on show but "Not for sale.", with the keeper's `lockedNote`, until the errand is done. The sloop waits on Delphine's "Sunday lunch".
    - **Pickup hotspots** give any item once, with its description in the log. The schooner's bell shows in the weed once Castillo's fourth errand is taken.
    - **Counters**:
        - `trip:<region>`: coming into a region from another.
        - `catch:<region>`.
        - `landed:<legend>` and `lost:<legend>`.
        - `lostBig` and `lostBig:<region>`: a fish of grade large or above, one too big for the hook, or a legend.

      Cayes remarks use the region forms, so the island and the river do not set them off. Old saves get `landed:<legend>` from `legendariesCaught`.
    - **The daily word** (`Person.daily`):
        - Templates come in two lists: big tides (moon steps 7, 0, 1, 3, 4 and 5, the Bishop's days) and small. The slots are {moon}, {phase}, {fish} and {place}.
        - {fish} and {place} are filled only from kinds the player has caught that are in season in a Cayes spot that month. A template whose slots cannot be filled is skipped. The validator holds that each list has a line with neither slot.
        - One day in three on average (`rumourEvery`) he adds an opening in his voice, then, as a beat of its own, a rumour the player has not heard. This is the one place a rumour keeps its neutral text. A place name drops its capital "The" in the middle of a sentence.
        - The word is seeded by save, person and local day. He says it at the first talk of the day. For the rest of the day it shows in place of his idle line, and it is not kept with what he has said.
    - **Errands**: they keep their rewards and what they open (entry 96), except these, which are new:
        - Castillo's errands 2 to 5: 80, 150 and 250 coins, then the flag `theList`.
        - Delphine's errands 1 to 4: 30, 80, 60 and 100 coins.
        - Reyes's second errand, now "The big tide".

      Marisol's sizes come from common lengths: a 30 cm gray snapper and a 60 cm crevalle jack.
    - **Castillo's wing letters and party remarks** are now in her voice.
    - **Rumours and clues are said in each speaker's own words**, and the guide keeps the neutral text. A test that held the opposite now checks this.
    - **The writing lint**:
        - The Cayes and the island have no phrases shared between speakers, and no Cayes person has a beat over two sentences or 35 words.
        - Six shared phrases remain, all between river speakers, or between a river speaker and a river thought. They are package 10's.
        - Castaway thoughts from before this package keep their length.
        - `WRITING_STRICT` stays false until package 10.
    - **The bell thought** waits on Castillo's errand as well as on the bell, so the island's thought test, which plays by fishing alone, leaves it out.
    - **Playtest** of the first hours in port, from a fresh arrival with the dev harness. It found these, now fixed:
        - Delphine's first meeting said "by lunch" at any hour.
        - An idle line of Alvarez's put a second sloop on the slip.
        - Marisol's years did not add up. She painted the board in 1995, as a girl; the shop and the weigh slips date from 2009.
        - The skiff was said to be rowed, but it has an outboard.
        - The orders-board thought reported Alvarez saying something the player never hears.
        - The sloop thought came before Alvarez offers the sloop. It now waits for the purchase.
        - Alvarez's Lucía remark could play after the lunch.
    - **Voice test** (spec 16.4): one reviewer agent saw only the voice sheets and the 476 Cayes lines, shuffled and without speakers. It attributed 460 correctly (96.6%):

      | Person | Correct |
      | --- | --- |
      | Castillo | 100% |
      | Marisol | 99% |
      | Reyes | 98% |
      | Tobias | 97% |
      | Delphine | 97% |
      | Alvarez | 90% |

      Six of Alvarez's misses were taken for Castillo: both speak without contractions. Those misses were his river letters and remarks, which have no boat in them. Those lines and three of Tobias's tips now carry their speaker's marks: a boat with a history, and "boy".

98. **The fishing moment** (work package 7). Water events, steering out of cover, fights by rarity, takers, a companion, reveal-card notes and variety at the first spots. The engine is in `src/sim/events.ts`, `fight.ts`, `catch.ts` and `simulate.ts`, `src/state/companions.ts` and `actions.ts`, and `src/scenes/fishing.ts` and `silhouettes.ts`. Content is in the location files (`events`, `takers`, `structure`, `scene.openWater`), `companions.json`, `thoughts.json` and the occurrences. Tests are in `tests/fishing.test.ts`. Where it differs from the spec's text, or fills it in:
    - **Water events**:
        - There are 25, across all eleven locations: 6 boils, 5 schools, 4 each of birds, rollers and nervous water, and 2 tailing.
        - `when` uses the world conditions (phase, month, water level, moon). Tide is not modelled, so the moon stands in for it.
        - `boost.tags` name kinds by family: jacks, mackerels, snappers, grunts and baitfish.
        - The first time each event shows, the castaway notes it in the journal and a toast (`first`, linted as the castaway).
        - Events are drawn in open water. `scene.openWater` gives, for the pier and Mariuá, the image's open-water span near and far. Elsewhere they show in the middle of the screen.
        - The sim's bot casts into an event whenever one is showing, and `npm run sim` reports events an hour for the whole spot.
        - The pier has a fifth event: fish under the pier light at night.
    - **Steering and cover**:
        - Structure is on 18 of the 29 castable zones.
        - A fish that seeks cover drifts toward it by the zone's `pull` (`coverDrift` 1.4) while it has strength. Sliding the thumb pulls it back (`steer` 3), but only while reeling, and it strains the line by up to 15% (`steerStrain`).
        - In the cover, the line parts with a chance each second (a mean of `coverS`, 10 s), not after a fixed time. The fixed timer cut 60 to 90% of fights the player did not steer. Now about 12 to 37% of unsteered fights in cover are cut, and 0 to 3% of steered ones.
        - The loss says "Broke off in the pilings".
    - **Fights by rarity**:
        - A fresh fish holds against the reel (`hold` 0.95, fading between energy 0.78 and 0.62), so even a small uncommon fights for a few seconds before it comes. `reelSpeed` rose from 0.2 to 0.26, so a tired fish comes quickly.
        - Given slack, a running fish takes line at 1.5 times. A fish the rod's match or more takes it steadily. A lesser fish that is not running holds still while fresh.
        - `autoLandRatio` fell from 0.25 to 0.18, so at least half of the pier's landings are fights (58 to 66% on arrival gear).
        - Stamina was retuned for nine kinds. Gray snapper, yellowtail and schoolmaster go to 6; tambaqui goes from 40 to 75 to sit among the epics; six more river fish come down.
        - Kingfish in the Cut's blue water is uncommon, not common, since a king is never a few seconds' fight.
        - Mean fight lengths on home gear: common 4.8 s, uncommon 10.6, rare 18.8, epic 31.2.
        - Old Gold on the graphite popper still lands, in about 52 s.
    - **Takers**:
        - Barracuda on the island's and the Cayes' reefs and the pier. Bull shark at dusk and night at the pier, the creek and the Cut. Goliath grouper in the patch reef's deep water. The boto at Mariuá and in the channel. Black piranha everywhere on the river.
        - Each has a chance per second of fight (0.003, or 0.004 for the piranha) and a prey size range. A take can come during a fight or a quick landing.
        - At the pier by day, about one fight in 43 to 48 is taken.
        - "Half came back" is told in the journal. With a knife, the front half makes one cut bait.
        - The fish counts as lost. The counts are `taken`, `taken:<region>` and `taken:<taker>`. The first take in each region is a thought.
    - **Companions**:
        - The first is Tobias at the Town Pier, from dawn to dusk, once the player has met him. The spec had him first on the skiff for the Bishop (package 9). Raimundo's canoe is package 10's, and the open question of whether he is hired or always there stays open.
        - At most one line every 40 s. Arriving, a trophy or record, a loss and a legend may speak after 12 s.
        - Nothing is said mid-fight except as a legend is hooked and as the fight ends.
        - The last seven lines said are avoided while there is another.
        - Cues run from the most particular: a line about the kind itself beats one about it being new.
    - **The reveal card** shows "N cm short of your best" (within 3 cm or 15%), the order it would fill and its pay, "Not yet in the museum" (once the museum is known) and the companion's line.
    - **Variety at the first spots**:
        - The pier gained schoolmaster, squirrelfish, yellowtail, bar jack, yellowfin mojarra, mutton snapper and cero. Rocky Point and Mariuá had night and bait weights eased.
        - All three spots pass in every phase, with the worst share now about 33%. Each change carries a dated design note.
        - Cero is now rare at the pier, so Tobias gives a second cero rumour in his first errand.
        - The island lagoon's tarpon have a size floor (`minCm` 90). A rare 60 cm juvenile could otherwise be landed on island gear, which the spec rules out.
    - **Silhouettes** (spec 15): dolphins roll in pods of one to three with a fin height true to the kind, and the boto mostly alone, low and pink. Giant otters swim heads-up in groups and dive on a cycle, with a side-on otter shape for the guide.
    - **Sources**: the events and takers carry sources marked `pending-review`, as entry 2 describes. The validator now counts 43.

99. **Before package 8: legend seasons, released legends and their portraits** (Andy's answers of 6 December 2026).
    - **Seasons are best times**, not hard windows (spec 12.3). Out of season a legend still bites, far less often, and his signs show all year. The game runs on the real calendar, so a hard window could mean a wait of months: the Bishop's June to August, for a player who starts in December. The off-season multiplier is set in the sim against the spec's legend check: in season he comes within about an hour at his spot, and out of season within about a month of daily play. Clues say "best in…": Ironjaw's "never in the heat" and Castillo's season letter are reworded.
    - **Released legends stay in the world.** Keeping one ends his story, with the mount on the trophy wall and the museum's specimen. Releasing one gives a plaque with his measurements, and his signs go on. He can be hooked and duelled again. A later landing earns a remark and a journal line, never the first landing's rewards twice.
    - **Every legend gets a painted portrait** (`legend/<id>`), made in Andy's next art pass. Package 8 adds the prompt to `art:prompts`, and the framed species art stands in until the picture comes.
    - Claude's calls, unless Andy objects. Tobias knowing the hand is already in place from package 6 (entry 96), so package 8 builds on it. Ironjaw's own take is the island's first predator take. The validator's sign and route rules are strict for Ironjaw and warnings for the Bishop and Old Gold until package 9.

100. **The legend arc, with Old Ironjaw (work package 8, 6 December 2026).** Built as spec section 12 says, with the departures below. The stages and the choice are in `src/state/legends.ts`, the sign odds in `src/sim/legends.ts`, the signs and the duel in the fishing scene, and the card, plaque and guide block in the UI. The rules are in `src/content/assemble.ts` and the tests in `tests/legends.test.ts`.
    - **Stages** are worked out from a per-legend record (`legends` in the save): when he was heard of, signs witnessed, hooked, lost, landed, his fate and his first landing. No save version bump: an older save that landed a legend is given a record on load, landed once and kept, because his story ended there in the old game.
    - **Signs**:
        - A sign's first words are lines on a thought card, not a Scene: the castaway is alone when he shows himself.
        - A sign teaches its clue only once his name is known, and only when that condition held as it happened. A sign seen before he is named still counts for *seen*.
        - Ironjaw's signs all wait for the bamboo rod. Shadow, jump and swirl show at the Rocky Point drop-off: the shadow by light, the jump in full day, the swirl at any hour. The follow and the take are at the reef edge, by light. The shadow teaches *where*, the jump *when*, the swirl *season* and the follow *bait*.
        - His take does not count as the island's `taken:` lost fish: it is his sign, not a stranger. The Rocky Point barracuda taker is removed, so the only long grey thing that takes a fish there is him. The prey must be under 40% of his length.
        - With his water in view, the first sign comes in about 4 minutes by day and 9 at night.
    - **Best times**: `offSeasonMult` is 0.05, not the spec's 0.15. At 0.15 an out-of-season Ironjaw comes in under an hour, so the season would mean nothing. At 0.05: about 7 minutes of fishing in season, about 140 out of it.
    - **The duel**:
        - The light darkens to a vignette, the island hush comes down and a low drone comes up, and at the first jump his name is written across the water, letter by letter.
        - His fight runs in four stages: a run, jumps that show the hooks, a sulk along the reef edge (cover on the right, to be steered off) and a second wind. The castaway says a line at each.
        - A legend can't be landed before his last stage: until then the line holds him at least 0.22 of the way out. Without that he was landed in 35 s, before he had jumped. With stamina ×3 and a reef pull of 1.5, top gear lands him 94% of the time in about 93 s, and only 36% without steering. On graphite he always takes all the line, as before.
        - *Hooked* remarks are said as *lost*: every hook ends in a loss or a landing, and the landing has its own.
    - **Afterward**:
        - Keep him is still offered on a later landing of a released legend, and ends his story then.
        - A legend landing updates the species personal best, like any catch.
        - The plaque goes under his kind's wing in the museum. A kept legend is framed on the trophy wall.
        - The validator's *landed* rule wants a remark that holds whichever his fate: Reyes and Castillo have their own for a released Ironjaw.
        - Letters to people in other regions wait for packages 9 and 10, when there are other regions' people who know him.
    - **Where legends show**: zone labels get ✦ once *where* is known, and ✦✦ when every known condition holds now. The second needs at least one known condition besides *where*. The log's tabs are now Everything, Pinned, Catches, Stories, Rumours and Know-how, and the Legends tab is gone: the legend shows in its species' guide entry.
    - **Writing**: the lint knows legend conditions (his name is not said before he is heard of), and gathers sign words, story words and the fight's stage lines as the castaway's. The jump's taught words were reworded after the playtest: he came up in full daylight, not at midday.
    - **Art**: the `legend/<id>` rule, the prompt block and the style sheet's legend portrait are in place. Until Andy's pictures come, the species art stands in a frame on a pale wash.

101. **Before package 9: Old Gold's place, named fish art and the list's length** (Andy's answers of 6 December 2026).
    - **Old Gold moves to package 10**, with the river's named fish. The Rio Negro has a dossier and sources, but no story brief or voice sheets yet. Old Gold's arc needs a remark from every river person, Raimundo's canoe and Prado's survey, so writing it now would mean writing it twice. The canoe question (Raimundo always there, or hired per trip) stays with package 10. Package 9 is now the Bishop, the named fish of the island and the Cayes, and the list.
    - **Named fish get no portraits.** They use their species art in a plainer frame than a legend's, and their size and story do the rest. Andy's art pass stays at the three legend portraits.
    - **The list has three lines for now**: Old Ironjaw, the Bishop and Old Gold. A later region's line is written when that region is built, so the list promises nothing the game cannot keep. Until region 3 exists, the river cannot end with a reason to go on: the region contract (spec 16.1) excuses the newest region from that one row.
    - Claude's calls, unless Andy objects:
        - **Tobias at the Cut**: once his last errand is done, he rides in the skiff at the Cut at dusk, as he keeps company at the Town Pier. If he is aboard when the Bishop is landed, he tells the true story of 1968 in the boat; if not, on the pier.
        - **The Bishop's landing**: Reyes's 1998 tag shows in his back on the card. Keeping him costs nothing with Reyes; she, Marisol, Castillo and Delphine each react to the choice, as `research/belize-cayes/story.md` has it.
        - **Named fish**: one or two conditions each, from one person's story, with an ordinary fight. Keep or let go as for legends, and one let go can be met again. A place on the trophy wall, no museum plaque. The island's are the landlord moray in the Rocky Point pools and one more; the Cayes' are the snook at Delphine's cleaning table and one more.
        - **The Bishop's words**: his season clue says "best in" June to August, like Ironjaw's. His lore's "forty years" becomes sixty, to match Tobias's 1968.
        - **The Bishop's gear**: he needs the Cayes' best gear, tuned in the sim as Ironjaw was.

102. **The story spine: the Bishop, named fish and the list (work package 9, 6 December 2026).** Built as spec section 13 says, with entry 101's scope and the departures below. Named fish and the list are in `src/state/legends.ts`, the rules in `src/content/assemble.ts`, and the tests in `tests/spine.test.ts`.
    - **The Bishop is release-only.** Tarpon are a protected kind in the game (`conservation.releaseOnly`), so he can only be let go. This replaces "Keeping him costs nothing with Reyes" in entry 101. The rule is general: a legend of a protected kind gets a "Protected" banner, no keep words and one button, "Let him go". The validator wants no `keep` or `kept` story for such a legend, and a *landed* remark only for *released*.
    - **His arc**:
        - Signs at the channel mouth: a shadow and a follow by light, a jump at dusk, a roll at any hour, and a big-tide shadow by light.
        - Every person in the Cayes has a remark for when he is seen. Tobias's *landed* remark tells the true 1968 story.
        - On the card, story words show the 1998 tag in his back.
        - Season clue: "best in the months the mangoes drop, June to August", in his clue and in Castillo's wing letter.
    - **His fight**: jumps, a run for the sea, a turn for the reef on the left to be steered off, and one last jump.
        - Stamina ×1, not Ironjaw's ×3. At ×2 he took over three minutes. Pull ×1.41 instead.
        - On master gear he is landed 94% of the time in about 98 s when steered, and 34% when not.
        - With his water in view at dusk he is hooked in about 6 minutes of fishing in season, and about 129 out of it.
        - A tarpon does not seek cover, so the channel mouth's reef only matters in his reef stage, as tuned.
    - **Tobias at the Cut** is a companion at dusk once his fourth errand is done, with lines when the Bishop is hooked (`legend:the-bishop`), landed (`land:the-bishop`) and lost (`lost:the-bishop`). These cues are said whatever the gap since his last line.
        - If he is aboard when the Bishop comes in, he tells 1968 on the card, and the game counts `landed:the-bishop:tobias`. In town he then says only that it was the true one (`bishop-told`), and the long telling (`bishop-landed`) is not said again.
        - After the playtest he got lines for a fish cut off on the reef and one taken by a shark, the usual losses at the Cut. With only his two plain *lost* lines, he repeated one four times in four minutes.
    - **Named fish** (`tier: 'named'`), four of them:

      | Fish | Kind | Where | When | Told by |
      | --- | --- | --- | --- | --- |
      | Deacon | sergeant major, 24 cm | Rocky Point shallows | by day | page 2, which already used the name |
      | The Landlord | spotted moray, 130 cm | Rocky Point shallows | at night | page 7 |
      | The Customs Man | snook, 110 cm | Town Pier pilings | at night | Delphine's topic |
      | The Harbourmaster | black grouper, 140 cm | the patch reef's deep ledge | dawn and dusk | Alvarez's topic |

        - The Harbourmaster is a black grouper, not the cubera snapper of the notes: cubera don't occur at the patch reef in the game.
        - **A named fish bites only once he has been heard of.** He is one person's story, so meeting him before the story would make him an ordinary fish with a name. Legends still bite before they are named.
        - Each bites at 0.05 a cast. The spawn's empty `months` and `rig` mean any month and any bait, and his conditions are exactly his clues.
        - Fights are ordinary, tuned to the gear of their place:

          | Fish | Gear | Time | Notes |
          | --- | --- | --- | --- |
          | Deacon | anything | about 4 s | |
          | The Landlord | bamboo | about 15 s | pull ×0.6 |
          | The Customs Man | glass rod | about 20 s | pull ×0.6; fails on arrival gear |
          | The Harbourmaster | offshore rod | about 35 s | pull ×0.8; fails on graphite |

        - The Landlord also has one sign, a take at night, so a fish lost to something in the rocks can be him.
        - Named fish get a plain "Named fish" banner and a wood frame. A kept one goes on the trophy wall, smaller and without the ✨. They get no museum plaque and no map pin, and they don't count for the legend badge or `legendariesCaught`.
        - The validator holds a named fish to:
            - one or two clues, with his conditions equal to his clues;
            - one teller;
            - a *landed* remark from that teller, if the teller is a person.
    - **Clue sources** `page:<id>` (the page's new `clues`, stamped on the page card) and `person:<id>` (a beat with that clue in one of the person's scenes).
    - **The list** is the folded sheet in Tobias's tobacco tin, which he hands over in Castillo's fifth errand. It was already in the game, read aloud by Castillo. The tin now `reads: 'list'`: selected in the bag, it shows his three lines in his order.
        - The two fish that beat him come first, then a rule, then the one he only heard of. Under them is a faint line: "More lines below, in pencil, too faint to read."
        - Under each line the player's pencil says what became of that fish: kept, let go, or hooked and lost.
        - Holding the list counts as having heard of each fish on it.
        - The validator allows a list line on legends only, with one order number each, and wants an item that reads it.
    - **Added to the story** (Andy to confirm): the Bishop's line on the list ends "The boy cut the line. The boy did right." Tobias never read the list. A new remark (`tin-read`) has the castaway read him that line, and he asks for it twice. Alvarez gets a remark (`list-passage`) connecting the list's third line to the river his freighter man described, once his passage errand is done. It stops once the player has been to the river.
    - **Fixed in the playtest** (from package 8): the *lost* remarks for Ironjaw and the Bishop, six people each, were still said after a later landing. One lost and then landed heard "You're the thirty-second…" on the next visit. Each now has `unless landed:<id>`, and the validator wants that of any remark about losing a legend.
    - **Writing**: the lint gathers the list lines and `story.landed`. The new and reworded lines keep it at its baseline of 6 shared phrases and 1 repeated, all in Rio Negro text that package 10 rewrites.
    - **Art**: the `legend/<id>` portrait rule and prompt cover tier `legend` only, so Andy's pass stays at three.

103. **Before package 10: the river's cast, the canoe and the daily word** (Andy's answers of 6 December 2026). His notes on the cast are directions, with freedom to adjust, as in entry 96. Package 10 writes them up as `research/rio-negro/story.md` and `research/rio-negro/people.md`, which supersede the sketches in improvement spec 14.
    - **The cast**:
        - **Seu Raimundo** has a strong sense of humour. He is lighthearted, friendly and gregarious, and keeps the game from getting too serious.
        - **Joelma** is the best guide in the business, and she knows it, and so do her clients. They are very rich, and she has made herself rich too, at least by the standards of a small Amazon sport-fishing town.
        - **Seu Bené** is warm, open and welcoming. His family is big, and he will make it a little bigger for anyone who shows a little kindness. Kindness is not common in the rich, cutthroat world of sport angling.
        - **Dr Luísa Prado** could have been a standout academic and chose instead to be a tireless community organiser. She left home for her education and came back, because she cares about the people and the river.
        - **Dona Socorro** is Bené's wife. She dislikes foreigners for what they represent, though she knows their money and angling tourism keep the town going. She is cold to outsiders, and warms slowly, only to people who show they care about the locals and not just the biggest catch.
    - **Bené and Socorro share one house**: his open door and her closed one. The player eats at Bené's table long before Socorro speaks to them. Her errands are her warming, earned by what the player does for the town rather than for a trophy. Written so that her dislike is understood, not a caricature. Joelma, local and made rich by foreigners, is a third view in the same argument.
    - **Raimundo rides in the canoe** by day at the river's canoe spots once the player has met him, with no fee. He goes home at dark, so night on the river is the castaway's alone.
    - **The river's daily word** is Raimundo's: river and weather talk, with jokes.
    - **The town has mixed roots**, Baré among them, as Barcelos and the upper Rio Negro are largely Indigenous country. One of the cast is plainly of Baré descent, written lightly and only from what sources support, with nothing invented about ceremony or belief. The themes in Andy's sketches (who the river and its fish are for, the money sport fishing brings and what it costs) get sources too: the dossier gains notes on the town's people, the sport-fishing economy and community fisheries management before the cast is written.
    - Claude's calls, unless Andy objects:
        - **The river's link to the list**: Bené's late father was the cook off the banana boat in 1953 who told the earlier castaway about Old Gold, mirroring Tobias's father.
        - **Named fish**: one of Bené's, and one more chosen from the dossier.
        - **Portuguese**: a sprinkling of words and names, never a whole sentence the player has to translate.
        - **Letters** go both ways between the Cayes and the river.

104. **The Rio Negro rewritten, with Old Gold (work package 10, 7 December 2026).** Built as spec section 14 says, with entry 103's cast and the departures below. The story brief and the voice sheets are `research/rio-negro/story.md` and `research/rio-negro/people.md`. The dossier gains a section on the town's people, money and fisheries, with its sources. Errand goals are in `src/state/actions.ts`, letters in `src/state/talk.ts`, and the tests in `tests/river.test.ts`.
    - **The cast as written**:
        - **Seu Raimundo** calls the castaway "Belize", runs the morning news as Rádio Raimundo, and has a joke for everything except the boto.
        - **Joelma** owns the Casa do Pescador and prices everything in reais, out loud.
        - **Seu Bené** talks in dates and meals, and his table seats fourteen.
        - **Luísa Prado** is Baré on her mother's side, with two sourced Nheengatu words (*purãga ara*, *katu*) and nothing about ceremony or belief. She left a doctorate in its third year, so she is Luísa Prado, not Dr: a departure from entry 103 that follows Andy's note ("could have been a standout academic"). The hotspot is labelled "Luísa Prado", and Raimundo calls her Doutora to annoy her.
        - **Dona Socorro** sells fish at the floating market and buys the castaway's without looking at them. Her three errands warm her to a chair at her table.
    - **22 errands, none of them a Cayes shape** (spec 14):

      | Person | Errands |
      | --- | --- |
      | Raimundo (6) | three fish at the waterfront, two at dawn in the channel, a butterfly peacock at the fallen tree, a fish the boto takes, two at the rapids, two in the igapó: all with him aboard |
      | Joelma (4) | a butterfly peacock on her prop bait; all three peacock bass in one local day; a 60 cm speckled peacock on a popper; a piraíba in the channel |
      | Bené (6) | three jaraqui; four fish of three kinds for Sunday lunch; two speckled peacock for the small ones; one fish of 80 cm for the Cardinal's supper (the Cardinal is a team at the town's ornamental fish festival); four jauari fruit; a 60 cm tambaqui for his eightieth |
      | Prado (3) | the pirarucu count, four sightings of the rollers at the lagoon; three speckled peacock from three different waters; 400 reais for the ice machine |
      | Socorro (3) | three pieces of rubbish out of the river; four fish no better than average; two fish on the bamboo rod |

        - New goal fields: `with` (a companion aboard), `lure`, `rod`, `distinctZones`, `regionId` and `maxGrade` on catch goals, and `kinds` on `deliverFish`. New goals: `taken`, `slam`, `sight`, `junk`, `pay`. The test checks that no two river errands share a shape.
        - Gates: the canoe is for sale after raimundo-1 and the riverboat after raimundo-4. Bené's door opens after raimundo-1 and Prado's after raimundo-2.
        - **Raimundo watches first**: he will not sell the canoe until he has watched three fish landed. Spec 14 said "not a harbourmaster who watches you fish". He does watch, from the canoe beside you, and the castaway's thought makes it his joke on Alvarez's rule. After that he is a companion, as the spec asks.
    - **Raimundo in the canoe**: a companion at all five river spots at dawn, day and dusk, once met. He goes home at dark.
        - Each spot has lines for the water events that happen there.
        - New companion cue `event:<event id>`, said before the event kind's own cue. The igapó's fruit fall is of kind `boil` and needed lines of its own.
        - The validator checks that a cue's event happens at that spot.
        - He has lines for Old Gold hooked, landed and lost at the lagoon, and for the Neighbour and the Dentist landed.
    - **The daily word** is Rádio Raimundo. It is picked by where the river's water stands this month (`Person.daily.water`), not by the moon.
    - **Remarks and topics**: 13 to 15 remarks and 5 or 6 topics each, including five remarks on Old Gold per person.
    - **The cook**: Bené's topic "The cook off a banana boat" opens once bene-1 is done and the list has told of the gold fish.
        - His father Zé cooked on the banana boats from 1950 and came home on 14 June 1955.
        - The topic sets the flag `the-cook`, which brings a thought and Tobias's letter.
        - **Added, and confirmed by Andy (entry 105)**: Tobias was five in 1953 and remembers the cook coming to the raft with a parrot that swore in Spanish.
    - **Old Gold**, a 95 cm speckled peacock bass. He can be kept, as the kind is not protected.
        - Clues: *where* from raimundo-3, *when* from bene-3, *bait* from joelma-3, and *season* from prado-2, her census of where the big ones lie (spec 13.3). Castillo's wing letter no longer carries a clue: Tobias visits the wing instead.
        - Signs: a boil under the fallen tree at dawn, day or dusk (teaches *where*); a noon jump (*when*); a crowded shadow in the open lagoon at falling and low water (*season*); a follow on the lure (*bait*); and a take.
        - **Departure**: his signs come by daylight only, not at any hour as the legend test in spec 16.1 has it, because a peacock bass feeds by day. The test asks for a sign within 10 minutes at dawn, day or dusk, in any month.
        - With everything holding he is hooked in about 7 minutes of fishing in season (September to November), and in about 133 out of it.
        - **His fight**: stamina ×2.5; a run, jumps, a dive into the fallen tree on the right (pull ×1.5) to steer him out of, and a last dive (pull ×0.8).
            - On the river master popper rig he is landed 94% of the time in about 87 s when steered, and 37% when not. On the skipper's popper rig the rate is 75%, and he spools it about a fifth of the time.
            - The tree dive first came halfway through the fight. Unsteered, that let him be landed only 3% of the time, so it moved later.
    - **Named fish**, both from people:

      | Fish | Kind | Where | Bait | Told by | Fight |
      | --- | --- | --- | --- | --- | --- |
      | The Neighbour | tambaqui, 100 cm | under the jauari palm at the igapó's forest edge, when the forest is flooded | jauari fruit | Bené (bene-5) | pull ×0.5: on the skipper's fruit rig 95% in about 42 s steered, 2% not, as he makes for the timber |
      | The Dentist | payara, 105 cm | the plunge pool below the rapids | live sardinha | Joelma's topic | pull ×0.8: on the skipper's live rig 100% in about 17 s |

        - The Neighbour's pull went from ×0.8 to ×0.6 to ×0.5, because he kept spooling the skipper's rig.
    - **Letters both ways** gain `after` (days in the post). A letter is posted the first time its conditions hold, as `mail` in the save, and delivered at a town once the days have passed, one per action.

      | Letter | When it is posted | Days |
      | --- | --- | --- |
      | `alvarez-reply` | bene-1 done | 3 |
      | `delphine-river` | the first fish sold on the river | 3 |
      | `marisol-river` | a fish taken by the boto | 2 |
      | `reyes-river` | prado-1 done | 2 |
      | `tobias-cook` | the cook flag | 2 |
      | `tobias-gold` | Old Gold landed (with Delphine's postscript) | 2 |

        - Castillo's wing letter is rewritten, so all six Cayes people write to the river.
    - **20 river thoughts**: the arrival, the five introductions, the beats as they come, Old Gold's stages, and leaving. The ones about Old Gold do not name him, since they can hold before his name is known.
    - **The writing lint is strict** (`WRITING_STRICT`). It fails on shared phrases, repeats, names shown too early, errands outside 60–200 words, and a new check: beats over two sentences or 35 words (rule 8).
        - All three regions are clean on every count, down from entry 102's 6 shared phrases and 1 repeat.
        - 16 older beats on the island and in the Cayes were folded to two sentences.
        - The river voyage is trimmed, and "nine days" is dropped as unsourced.
        - A companion cue naming a legend now counts his name as known.
    - **The voice test** (spec 16.4):
        - The river alone: 93.2%, lowest Raimundo at 89.7%.
        - Both towns, 1,045 lines in two halves: 91.8%, lowest Bené at 81.2%. 11 Rio lines were taken for Cayes speakers. They were rewritten, and a retest got 10 of the 11 right. The eleventh, Joelma's, was rewritten again, and in a 40-line blind retest it was right, with no line taken for the other town (36 of 40 overall).
        - One Cayes line, a Tobias companion line, was taken for Raimundo in the first retest. That direction is outside the acceptance, and the line is unchanged.
    - **Old saves**: save version 6. The river's errands are rewritten under the old ids, so a v5 save drops its river quest records and those people's offer and done marks. The fish, gear, coins, clues, flags and the canoe it earned all stay. The player starts the river's errands again, and the people still know them.
    - **Fixed in the playtest**:
        - The `the-rio-board` thought said the canoe was sold at raimundo-1. The sale is now its own thought, `the-canoe`, on holding the canoe.
        - Socorro's meeting said she weighed and paid. She only looks at the fish now.

105. **After package 10: prices, the river's calls and the castaway** (Andy's answers of 7 December 2026).
    - **Gear prices** come from the balance simulator, as entry 91 set them, not from the improvement spec's first proposal. Nothing changes in content. Improvement spec 18's last open decision is closed.
    - **Package 10's calls stand**: Tobias remembering the cook at the raft in 1953, Old Gold's signs by daylight only, and Raimundo watching three fish before he sells the canoe (entry 104).
    - **What the castaway wants after the river** waits for the next region's build, where the list's faint line gets its region and its fish.
    - **The castaway never names the storm or the ship.** The voice sheet (`research/castaway.md`) adds it to "Never says". No text in the game names either today.

106. **The 42 pending source references are checked** (research, 7 December 2026). They backed the water events and takers added in the fishing-moment work, plus one Rocky Point occurrence. No cited page fully supported its claim as written, so each `supports` now says only what its page says, and each is dated.
    - Better sources were added where the page fell short:
      - The Florida Museum on tarpon rolling to gulp air and bonefish tailing.
      - NOAA and McCallister et al. (2025, ICES) on bull sharks, barracuda and goliath grouper taking hooked fish.
      - Wikipedia on piranhas eating catches and scavenging.
      - *Zoologia* (2012) on botos stealing fish from nets. This is a search excerpt; SciELO did not respond.
      - Águas Amazônicas on matrinxã fruit and the apapá's diet.
      - The AFS abstract on arapaima breathing.
      - Goulding and Carvalho on tambaqui fruit.
      - An outfitter's page on payara in rapids.
      - IGFA on peacock bass feeding.
    - Where nothing supports a detail, the supports text says so. Birds over jacks, cero and wahoo are a game reading.
    - The Rocky Point French grunt record had a duplicate FishBase entry, now removed; its night feeding was already cited to the Florida Museum.
    - No game values changed, and the validator no longer warns about pending references.

## Region 3: Alaska (planning, 7 December 2026)

107. **Alaska's framing** (Andy's answers of 7 December 2026, on `docs/archive/ALASKA-PLAN.md` section 3).
    - **Two real seasons.** Winter has fishing of its own and the salmon runs arrive in summer, on the real calendar. Research must show winter can carry a full season; if it cannot, Andy hears so before the build commits (plan section 6).
    - **The theme is staying and leaving.** People who came north and stayed, seasonal workers who leave every September, and the Dena'ina who were always there. The castaway, who keeps leaving places, is asked whether they will stop.
    - **The legend is a giant halibut**, a female, the first "she" among the legends. A king salmon can be a named fish.
    - **The fourth line comes from a magazine clipping** folded in the tin: a huge fish on an Alaskan dock, with a skipper named in the caption. The Alaska link is that person or their family, and someone in town has the same photograph on the wall.
    - Still open for Andy: how the faint line is read on the river (plan 3.4), what the castaway wants now (3.5) and the cast (3.6).

108. **The region standard (work package 11, 7 December 2026; step 0 of the Alaska plan).** Improvement spec section 16 is now in `docs/SPEC.md`. The region contract and the automated checks are in section 14. The process, the templates and the voice test are in section 12, now "Research and writing". The rest of improvement spec section 17 is in sections 1, 2, 4, 5, 7, 8, 9, 11 and 15. The contract is tested by `tests/regions.test.ts`, which runs over every region in order.
    - **What the test checks**, where the contract can be counted:
        - **Story**: `research/<region>/story.md` with the template's headings, a dossier and sources. The legend has a line on the list. The way in is a chart sold in an earlier region's shop, or the `launched` flag.
        - **People**: 3 to 5, each with a voice sheet, 10 or more remarks and 4 or more topics. Two with 6 or more errands, one companion, one daily word.
        - **Legend**: one. Each clue has a giver and a sign that teaches it. Three kinds of sign, a duel of two or more stages, and a *landed* remark from every person in his regions.
        - **Named fish**: two or three.
        - **Fishing**: a signature of its own, three kinds of water event, structure on half the castable zones, a taker, and an arrival spot in the region.
        - **Gear**: after the first region, the arrival rig's rod, line, reel and hook are sold or made in an earlier one.
        - **Museum**: the wing's letter, and two obtainable rumours for every rare and epic kind. This check moved here from `tests/port.test.ts` and `tests/rio.test.ts`.
        - **Thoughts**: one for arriving and one for leaving, one for each person met, and the legend's stages.
        - **Writing**: the lint is strict and clean.
        - A last check fails once a fourth region is added, to say that the river then owes a reason to go on (Alaska plan, section 1).
    - **Left to the writing review**: copied roles and errand shapes, the thread's shape, and the voice test. Socorro and Delphine are both labelled "Fishmonger". Each town's market needs a keeper, and their stories and errands differ (entry 103), so the label stands unless Andy says otherwise.
    - **Exceptions, written into the contract**:
        - The island has no people. A region without a town must be the first, with ten or more pages. The island and the Cayes count as one region for Old Ironjaw (entry 96).
        - Castillo keeps the museum for every region, so she is left out of the Cayes' head count, which would otherwise be six. She still counts for errands, remarks and topics.
        - A legend's stages are answered by his own words: a sign's first lines, the `story.lost` thoughts and the landing card. A thought can add to them, but none of the three legends needed one.
        - A thought counts as an introduction when it waits on the person's errands or names them.
    - **What the test found missing, now added**:
        - The island's story brief, `research/castaway-island/story.md`. It was written after the fact, from the pages and entries 96 to 100.
        - In the Cayes, no one had six errands. Andy chose two sixth errands, each with a new shape:
            - **Alvarez's sixth, "Something from the island."** It is offered after Delphine's Sunday lunch, where he learned that Lucía wants Mexico City. She leaves on the Chetumal bus and asks for a hook the castaway makes by hand from a shell off the island. He gives her her father's chisels and tells her the yard will keep. 150 coins. *Added; confirmed by Andy (entry 109).*
            - **Castillo's sixth, "His room."** She would rather not copy the list onto the room's wall until one of its lines has the castaway's pencil under it: a legend on the list landed or lost. She copies both hands onto one sheet and hangs it under the ship's bell. 200 coins. *Added; confirmed by Andy (entry 109).*
        - Two Cayes thoughts. "The tag" comes after Reyes's first errand, so she has an introduction. "A berth" is the Cayes' leaving thought, once the river passage is held.
    - **New goals and fields**:
        - The goal `craft` counts only what is made after the errand is taken, and the thing is handed in.
        - The goal `list` counts lines pencilled. A line that was already pencilled counts at once.
        - `Quest.when` holds an errand back until something done elsewhere holds. Until then the person has nothing to ask.
        - `Region.signature` is a line, never shown. `Region.arrival` is the first spot and a rig preset; `tests/fishing.test.ts` reads its arrival-variety spots from it.
        - `Thought.marks` names the arrival and leaving thoughts.
    - **Templates**: `research/_template/dossier.md` and `story.md` are new, and `people.md` now points to the contract.
    - The new lines pass the strict lint. They were not put through a voice test.
    - The improvement spec is finished. Its packages are recorded in SPEC section 14 as one milestone, between the Amazon and Alaska.

109. **Alaska's cast, the castaway's turn and the real-or-game calls** (Andy's answers of 7 December 2026, on the dossier's open questions and plan sections 3.4 to 3.6).
    - **The cast is four.** Andy's notes are directions, with freedom to adjust, as in entries 96 and 103:
        - **The set-net matriarch.** A real grievance with the government: her family's east-side set-net beach has had no season since 2023. Local colour; the archetypal Western rugged individualist. Written so the grievance is understood, as Socorro's dislike is.
        - **The king-crab skipper, now a halibut charter captain.** The keeper of the lore, and superstitious: he mixes fact and legend until you cannot tell which is which.
        - **The mail plane pilot.** Transient by trade, which serves the theme.
        - **The seasonal worker.** Comes up for the commercial fishing every summer and does not care about Homer or Alaska: they are here for money to take home. They also show the commercial fishing industry, which matters far more here than in the first two regions.
        - **No Kenaitze character.** Andy found it the least convincing role. It would repeat the river's Indigenous thread, and the town is small and the skipper carries most local knowledge. The dossier's sourced Dena'ina history stays available to the story brief as history and place.
    - **The castaway** comes to finish the list, and Alaska is the first place they think about staying. **They do not stay**; that can be the story. At the end the castaway is the raft man now, and wants a list of their own: that is the reason to go on after Alaska. This settles entry 105's open question.
    - **The faint line** is read on the river: Bené's granddaughter Rosa photographs it on her phone and turns up the contrast.
    - **The clipping's skipper** is invented, not a real record holder, and is still alive, in their eighties, in town.
    - **The halibut legend** is about thirty years old, about 2.4 m and 200 kg, on the legendary pull.
    - **The closed Kenai kings** show on the daily count, and nobody may fish for them. The legal kings are the Spit lagoon's hatchery fish and the bay's winter kings.
    - **Selling stays, as a disclosed departure** (as for bonefish, entry 36). Andy asked whether shipping fish to the Lower 48 to sell would be a lawful middle ground. It is not: Alaska bars buying, selling or bartering sport-caught fish (5 AAC 75.015); the Northern Pacific Halibut Act bars selling sport-caught halibut anywhere; and the Lacey Act reaches fish sold across state lines in breach of such laws (NOAA has prosecuted a Virginia restaurant over 73 lb of sport-caught Alaska halibut). Shipping your own catch home to eat is lawful and common. Andy does not want a new economy or non-fishing work.
    - **"Bright fish fetch more" is dropped.**
    - **The anchor** is a lightly fictional town on the Homer Spit, with the Kenai River up the road.
    - **Confirmed:** the two sixth errands in the Cayes from entry 108, Alvarez's "Something from the island" and Castillo's "His room".
    - **Claude's calls, unopposed:** a winter arrival starts at the harbour floats and nearshore, with a small boat early; the crab ground opens by month, and some winters stays shut; the night quota is relaxed for this region; the Lake is a disclosed composite; burbot is dropped unless sourced to a place, and cockles wait for ADF&G; steelhead and rainbow trout are one species; Socorro's and Delphine's "Fishmonger" label stands.
    - **Research owed:** Homer detail for the seasonal worker (dossier question 12), now that the role is chosen.

110. **Alaska's story brief: Andy's answers** (7 December 2026, on the ten choices in `research/alaska/story.md`; all as recommended). The brief is revised to match.
    - The man in the 1976 clipping is the skipper in town, now eighty-four. The raft man posted one letter in his life, to him, in 1977; the skipper keeps it.
    - The legend is **the Hatch Cover**. Keep or release is chosen at the boat, with the skipper holding the harpoon; no gun is shown. Keeping her settles whether she is his fish (her ear stone says thirty-one); letting her go leaves it open.
    - The skipper offers the castaway the boat and the shack; the matriarch's silent asking is a remark.
    - The seasonal worker is a man from the Philippines, in Homer all year (salmon in summer, cod in winter). **Research owed** before his voice sheet: Homer's processing workforce and whether its plant runs in winter. Without a winter plant, this returns to Andy.
    - The pilot is a woman. Placeholder names: Marlys Halvorsen (the matriarch), Augie Brandt (the skipper), Kit Delaney (the pilot).
    - The skipper's superstitions stay light. The daily word is the matriarch's: the count in season, the tide book and the ice in winter.

111. **Alaska's seasonal worker, after research** (Andy's answers of 7 December 2026, on dossier question 12).
    - **In Homer all year by staying through the gaps.** The one sourced winter plant on the Spit works Pacific cod January to March and sockeye June to August. In the gaps he takes odd work on the dock (custom processing for charter clients, to source), because two flights home cost more than the gap. Each season is his "last", until the end of his story, when he flies home with the money.
    - **His road: California, Dutch Harbor, then Homer.** No source documents Filipino plant workers in Homer. Kodiak and Dutch Harbor are largely Filipino, and most Filipino plant workers today arrive by way of other states. He came through a cousin in California, worked seven years in Dutch Harbor's plants, and moved to the small Homer plant two years ago. His Homer years are an invention, disclosed. The nearest Filipino community is Kodiak, where he goes for Simbang Gabi in December.
    - His voice sheet is written: Rodel Bautista (placeholder), with three errands (a fish under the midnight sun, a white king, the box home).

112. **Alaska's fishing design** (step 5 of the Alaska plan, 7 December 2026; Claude's calls, for Andy to skim). The design is `research/alaska/fishing.md`.
    - **The runs are the signature.** Each run is a curve over the real calendar by the day. Each year draws its own strength and timing, the same for every player, and pinks keep the two-year clock. The Kenai's sonar count is posted on the Spit and read in Marlys's daily word. The Kenai kings are counted and seen rolling, and never bite.
    - **No tide engine.** The moon stands for the tide (big tides at new and full, neaps at the half-moons). Tide waits for the Great Barrier Reef.
    - **"Bright fish fetch more" is dropped.** No source supports it, and selling is already a departure.
    - **Five spots:** the Spit, the Bay, the River, Anchor Point and the Lake. The Lake is a disclosed composite. The winter arrival rests on the harbour floats, with a cheap skiff as the fallback.
    - **The Hatch Cover's duel** is tuned to the Bishop's ratio (1.13 on the big-game rig): about 100 s, and the pinnacle can cut the line.
    - **Augie stays ashore on Wednesdays**, when charter anglers may not keep halibut. That is how Marlys's "Alone" errand works.
    - **Tanner crab opens every winter** in the game; the real openings depend on the survey. This is disclosed in the guide.
    - **The king crab is gone from the pots.** None has been caught in the bay survey since 2005.
    - **Steelhead and rainbow are two records** with one scientific name.
    - **Five small changes to the approved errand drafts** are listed in the design's section 11. *Andy approved all five, 7 December 2026.*

113. **Alaska's engine (step 6 of the Alaska plan, 7 December 2026).** The pieces in the fishing design's section 10, built and tested before any Alaska content exists (`tests/runs.test.ts`, `tests/alaska-engine.test.ts`).
    - **The runs** (`src/sim/runs.ts`). While a run holds its zones, its weight replaces the occurrence's month weight there. Outside its days its fish are gone from those zones; elsewhere they keep their months. Each year draws a strength (×0.6 to ×1.4) and a shift (up to five days) from the year and the run alone, so every player has the same year. Odd years are weaker where `oddYears` says so (pinks). A counted run posts a figure every day, seeded by the date. A daily word with `count` lines reads yesterday's figures, run by run, while a counted run is passing, and the tides otherwise. A closed run is counted and never bites, and the validator holds that.
    - **Days of the year ignore 29 February**, so a date is the same day every year.
    - **Zones with seasons and locks.** A zone's `when` takes it away out of season (the Anchor River mouth, the lake's ice), and its `unlock` needs something of the player's (Marlys's skiff). A place can wait on an item and say why.
    - **A catch errand's new fields** are all checked as the fish is landed, except `kept` and `flesh`, which count when it is kept. `withinH` counts from when the errand was taken; `countOver` reads the posted figure, which is yesterday's; `daysOpen` counts from the date its zone opens; `scan` counts each zone cast into with a finder aboard.
    - **White flesh** is rolled when a fish of a kind with a white share is kept, and a named fish can fix it. A white one gets a toast.
    - **A fish over a place's size limit** goes back, with the limit on its card.
    - **Not yet built, coming with the content (step 7):** the count board hotspot, the guide's "running now" mark, and the salmon head from cleaning a kept salmon.

114. **Alaska after research step 4** (Andy's answers of 7 December 2026, all as recommended, on dossier questions 9, 15 and 16).
    - **Marlys's beach is between Ninilchik and Kasilof**, where the set nets really have been closed since 2023 (the Upper Subdistrict, 5 AAC 21.200). Anchor Point, in the open Lower Subdistrict, is the game's spot; its nearshore zone stands for her beach, disclosed.
    - **Her seine errand is mending a seine that never fished.** The Board allowed set-netters a beach seine on 1 May 2026, only above a late-run king forecast of 14,250; 2026's was 12,718, and no seine fished. The errand is a `craft`.
    - **The night and dawn-or-dusk quota is relaxed for Alaska** to the fish with a source: 2 night and 3 dawn or dusk, against 4 and 4. Almost no night in summer is part of the place. Disclosed.
    - White kings came out at about one in five (step 4), so Rodel's errand runs as drafted.

115. **Alaska built (step 7 of the Alaska plan, 7 December 2026; Claude's calls, for Andy to check in step 8).** Kachemak Bay is in the game: Homer and five fishing places, 43 species, four people with their errands, the Hatch Cover and two named fish, letters both ways, thoughts, and the river's way out.
    - **The river's way out.** Once Old Gold has been hooked, Bené's topic "Rosa's telephone" reads the faint fourth line and finds the clipping; Joelma's topic "A flight north" books the ticket; the Casa do Pescador then sells the passage (3,000). Leaving thought "A ticket north". The region tripwire now names Alaska, which owes the next region a reason to go on.
    - **The Hatch Cover is 220 cm, about 165 kg**, not the design's 240 cm and 215 kg: a legend may be at most 1.1 times its species' pool maximum (halibut 200 cm). Her duel keeps its numbers with pull ×1.16 and stamina ×1.35: ratio 1.13 on the big-game rig, the bot wins 86% in 120 s, and she can't be landed on the offshore rod. Rodel's lines about her weight say a hundred and sixty-odd kilos.
    - **The Senator always goes back.** A legend or named fish over its place's size limit (`keepMaxCm`) can't be kept; the validator and the keep choice both know.
    - **Disclosed simplifications.** The Fishing Hole is closed between its king and coho runs (10 to 20 July). The Lake is a composite of the peninsula's lakes, open water April to November and through the ice December to March. Marlys's beach is Anchor Point's nearshore zone (entry 114).
    - **Balance.** Arrowtooth flounder, big skate and the octopus under the floats are uncommon, not rare, so each rare fish keeps its two rumours. At the Spit's beach, pollock, starry flounder, Pacific cod and red Irish lord had their month weights evened so no fish passes 35% of bites in any season. The bear takes about one fight in 46 on the middle river in summer, and none in winter. A halibut over 100 kg comes about one in 38 on the big bait.
    - **Engine pieces finished.** The count board (Homer's hotspot: yesterday's sonar figures and every run in now), the guide's "Running now" mark, and a salmon head from cleaning a kept salmon (`Species.cleanGives`). A legend's list line can stay faint until a flag (`list.faint`). The validator checks a run against all its species' occurrences, lets an event that carries nothing (kings rolling) through, and knows the count's daily slots.
    - **Tests.** `tests/alaska.test.ts`: the Hatch Cover's duel and signs, the big halibut, the Spit's events (20 or more an hour in summer; 13.8 in January), the bear, and the count board's figures.

116. **Alaska's writing review (step 8 of the Alaska plan, 8 December 2026).** Three independent reviewer agents: two blind voice tests and one review of the house rules, conditions and facts. Fixes are in; the key scenes are gathered for Andy in `research/alaska/key-scenes.md`.
    - **The voice test, Alaska alone** (441 lines): 86.2%. Kit 91.5%, Rodel 87.0%, Augie 85.4%, Marlys 81.8%.
    - **The voice test, three towns** (669 lines, 45 a speaker at most): 86.1%, lowest Marlys 73.3% and Augie 75.6%. Some misses were real copying: Augie's long-cast and lost-fish lines had the shape of Raimundo's companion lines, Rodel's Ghost line was Raimundo's tree, and "I'm just saying" was shared by three people. About 50 Alaska lines were rewritten to their sheets' marks. A retest on a fresh shuffle got 84.9% (Kit 95.6%, Marlys 86.4%, Augie 73.3%), one line under the bar; Augie's short lines were sharpened again, and a third reviewer on the same lines got 87.3% (Kit 95.6%, Augie 86.7%, Marlys 84.1%, Rodel 82.2%; lowest overall Joelma 75.6%), which passes.
    - **Conditions and facts fixed:**
        - Rodel leaves after his last errand: his hotspot and his market are hidden, and a plant dock with no keeper sells fish (the validator lets a market stand without a person).
        - Augie learns who wrote the letter (new topic "Who wrote it", flag `raft-told`), as his sheet says, and his boat offer (augie-6) and Tobias's hatch letter wait for it.
        - Hatch Cover remarks no longer assume the finder or the pinnacle; her story lines no longer need Augie aboard; the hatch-heard thought waits for Augie; Augie's first meeting lets the castaway know her name already, from the list; the ending needs the offer first and names the raft man.
        - Augie's 1976 fish is 241 lb dressed (it outweighed the Hatch Cover at 412); the letter is stamped Belize (renamed in 1973); halibut go deep in winter rather than being "shut"; the Ghost missed the weigh-in rather than being refused for his colour; Rodel's box is twenty kilos throughout; Kit's drift-boat line matches Marlys's.
        - House rules: no "man" for the castaway; reaction slots no longer share openers; Augie has no sayings; Rodel doesn't explain his jokes; nobody in Alaska cries and blames the wind (Raimundo's beat); Marlys says "next year" back to Kit, the tie the brief asked for.
    - **For Andy (not changed):**
        - Rodel's first errand (one fish between midnight and three in June) is an "N fish at night" shape, which Tobias's "The other shift" already uses; rule 9 allows it once.
        - Kit's first errand (three fish in three hours) is a third opening test, after Alvarez's and Raimundo's.
        - The Hatch Cover is the third legend with an old hook in her jaw, after Old Ironjaw and the Harbourmaster.
        - Augie is again the old man who lost the legend long ago (Tobias's father and the Bishop); Rodel keeps the market (Delphine, Socorro); Augie's crane echoes Tobias's "One for the wall".
    - **Already in the game, all regions:** a legend's "hooked" remarks almost never show, because every hook ends at once in a loss or a landing, which hides them.

117. **Andy's calls on the writing review** (8 December 2026, on entry 116's five points; all as recommended).
    - **Rodel's "Off shift" stays**, as a rule 9 exception: it is the midnight sun, set by the clock, not the night phase.
    - **Kit's opening test stays**, as a pattern: every town opens with a test of the newcomer, each with its own condition.
    - **The Hatch Cover keeps Augie's hook**, her proof; the line that set her hook beside the castaway's ("my hook's mark sits beside the rusted one"), which echoed Old Ironjaw, is cut.
    - **The echoed roles and the crane errand stay.** All of these are listed in `docs/WRITING.md` section 6, Known exceptions.

118. **Alaska's art prompts (step 9 of the Alaska plan, 8 December 2026; Claude's calls).** `art/prompts.md` now carries 72 Alaska assets: seven scenes, 44 specimens, 15 items, four portraits, the Hatch Cover's portrait and the map of Kachemak Bay. Five older placeholders are still listed too.
    - **A scene says what it looks out over.** `scene.view` is `sea` (the default), `river` or `lake`; a flood-pulse region's places are rivers, as before. The prompt's layout, its look and its Midjourney words follow the view. Each region and view has its own look (`LOOK` in `scripts/art-prompts.ts`): the Kenai is milky glacier turquoise, the Lake is still and dark, the Bay is green-grey under snow mountains.
    - **The Lake has a winter painting.** `scene.zoneBackgrounds` maps a seasonal zone to its own art, shown while that zone is open: the Lake shows `scene/the-lake-ice` while "through the ice" is open. The validator wants each one as an asset and each key a zone of that place. The summer painting no longer lists the ice spot, and the winter prompt has its own frozen look.
    - **Prompt fixes found on the way, in every region:** a legend's background line no longer says "him" (the Hatch Cover is female); place names stay capitalised in common names ("Pacific halibut") and habitats ("a fishing town … Kachemak Bay"); map pins give their figures as well as the band, since two Alaska pins share each of two bands; and the Midjourney sky is said once.
    - **The palette** is in `art/style.md` (Alaska palette), with where to set each `waterPolygon`. It is a first draft, to be set from the first batch as the river's was.
119. **Portrait review: four river faces to redo, and prompts that keep the cast apart** (8 December 2026, Andy's go-ahead). The Rio Negro portraits were painted on 2 December; the prompts were rewritten with the voice sheets on 7 December, so four show the first draft of their person. The redo prompts are in `art/redo-portraits.md` (now `art/redo.md`) (`npm run art:prompts -- portrait/<id>` prints any one).
    - **Redo:** Socorro (painted grinning under a floral scarf; she is the one who does not smile at a foreigner), Prado (painted as a biologist; she is a Baré organiser), Joelma (painted in her thirties in a sun hat, a twin of Marisol; she is the river's richest guide) and Bené (a twin of Tobias; the new prompt puts him on his porch with a great-grandchild). Raimundo, Alvarez, Tobias, Castillo, Reyes and Delphine stay.
    - **Prompt changes, so the faces differ:** too many smiled the same closed smile, and four women had glasses pushed up on their heads. Marisol now has never fished, so she holds a weigh slip instead of wearing pliers, has her reading glasses on a cord, and does not smile (an optional redo). Delphine is sixty-one and caught mid-sentence. Joelma's sunglasses hang on her collar; Prado wears hers.
    - **Alaska, before its art:** Augie's cap is green, not the faded red of Raimundo's, and Rodel wears a hairnet, not a knit cap like Kit's.
120. **Alaska's portraits are in, Marlys painted twice** (8 December 2026, Andy's go-ahead). Kit, Augie and Rodel match their prompts. Marlys came back in a knit cap like Kit's and the red plaid shirt and suspenders Augie got, although her prompt asked for neither. Her prompt now says so outright: bare-headed, a man's navy wool coat (not brown canvas, which is Kit's jacket), no plaid, no suspenders, no hat, and a flat, narrow-eyed look. Her second painting, from that prompt, is the one in the game.
121. **Alaska's scenes and map are in, and the data is fitted to them** (8 December 2026). Seven scene paintings (the Lake with its winter twin) and the region map. Every water line was measured where the far shore or far bank meets the water: the Spit 0.26, the Bay 0.28, Anchor Point 0.28, the Kenai 0.32, the Lake 0.34 (both paintings agree, so one line serves summer and ice; the ice hole sits in the water). Homer's tap spots moved onto the painted plant door, notice board (count board on its left, orders board on its right), tackle-shed window and trailered boat; the Spit's float edge onto the harbour float; the Bay's pot onto the nearer of the two painted buoys. `openWater` now follows the open sea at the Spit, the Bay (clear of the headland and the rock stack) and Anchor Point. On the map, the Kenai marker moved onto the river, the Lake's into the lake and the Bay's off the island's rocks onto open water. Marlys's garage and the four people keep their spots on Homer's gravel: the painting has no garage, so that tap spot stands on open ground. Anchor Point's painting has a gravel bar across the middle distance; casts land on it as if it were water, which reads as fishing the river mouth.
122. **Art review: every asset looked at again** (8 December 2026, Andy's go-ahead). All 284 shipped images, at full size and at the size the game shows them (32 pixels in the bag, the circle crop for people). The redo prompts, each with why, are in `art/redo.md`.
    - **Fixed here, no new painting:** the Pacific halibut, southern rock sole and arrowtooth flounder are right-eyed, so with the eyed side showing they face right; the specimen prompt's "facing left" had drawn all three as left-eyed fish. Their inbox originals are flipped. The starry flounder stays: in Alaska it is left-eyed. Seu Bené's portrait has a great-grandchild on the right, so the circle crop centres on his face (`Person.portraitFocus`).
    - **To redo:** the Hatch Cover (four eyes, a grouper's head, no lateral-line arch, mirrored; Andy spotted it after the first pass called it fine); the ticket north (readable writing, including a phone number in Homer's real exchange, because its notes asked for one); the big-game rod in hand (no reel, though it fishes with the lever reel); the small and large steel hooks and the heavy mono (the same as their neighbours in the bag; the large hook is a circle hook by its description); the bone needle (vanishes at 32 pixels). Optional: Anchor Point (it shows the bay's glaciers over clear water; the beach faces silty Cook Inlet and Mount Iliamna) and the brown bear (hair-by-hair fur that breaks the outline).
    - **Prompt changes so these do not come back:** a species or legend whose notes say right-eyed is asked to face right; a rod can carry `Item.handNotes` for its in-hand painting, in place of its icon's notes; a place can carry `scene.look`, its own look in place of its region's and of the sea's clear-blue default.
    - **Kept:** every other scene, the other three legends and maps, the other specimens and portraits. The offshore rod's painted gold lever reel stays although its preset uses a spinning reel: every rod painting carries a fixed reel whatever is rigged (the old rod shows one before the player owns a reel).
    - **The redos are in** (9 December 2026). All nine came back right on the first try and are in the game: the Hatch Cover with two eyes and her head to the right, a ticket with no writing anyone can read, the big-game rod with its lever reel, a bronze small hook and a dark circle hook beside the silver medium one, yellow heavy mono, a threaded bone needle, the brown bear in clean outline, and Anchor Point looking west across silty Cook Inlet at Iliamna. Anchor Point's water line moved to 0.27, where the volcanoes meet the water, and its open water widened to the whole inlet far out (0.08 to 0.92) and the river clear of the fireweed close in (0.4 to 0.95). Its painting still has a gravel bar across the middle distance, as entry 121 says of the first one.
123. **M3 is built; the playtest is still to come** (9 December 2026, Andy's go-ahead). The Amazon and Alaska are in, every one of the game's assets has its art, and `tests/regions.test.ts` holds all three regions to the region contract. What is left is step 10 of the Alaska plan: Andy plays it.
    - **Alaska's engine work, logged as content-model defects**, as M3's "done when" asks (the river's were entries 67, 68 and 70). The content could not say these things until the engine learned them (entries 113, 115, 118 and 122):
        - Fish came and went only by month. A salmon run is days long, differs from year to year and is counted at a sonar. Now `Region.runs`.
        - A zone could follow the water level (entry 67) but not the date or something the player owns. Now a zone's `when` and `unlock`.
        - A catch errand could not ask for a time window, the count, a fish kept, or its flesh. Now the errand fields in entry 113.
        - A kind could not differ within itself (white kings) or be over a legal size. Now `Species.flesh` and `keepMaxCm`.
        - A kept fish gave nothing back when cleaned. Now `Species.cleanGives` (the salmon head).
        - A legend's line on the list could not stay faint until a flag. Now `list.faint`.
        - A place could not change its painting with the season or say what it looks out over. Now `scene.zoneBackgrounds`, `scene.view` and `scene.look`.
    - **The fish finder stays as built.** Entry 70 left out two things from the spec: silhouettes in deep zones and a second finder tier. No region needs either, so neither is part of M3. They wait for a region that does.
    - **Every source is checked.** The brown bear's length was the last reference pending review. Wikipedia gives 1 to 2.8 m head and body, so its 150, 200 and 280 cm stand. Six Alaska animals had their IUCN status "not checked" and now show it in the guide. The beluga, humpback whale, harbour seal and brown bear are Least Concern, the orca is Data Deficient and the sea otter is Endangered.

## Health (9 December 2026)

124. **A code and docs review before building further** (Andy's go-ahead, 9 December 2026). v1 is in playtest, and the review looked for whatever would make the next region harder to build. Its findings, in the order to fix them, are the "Known weak spots" in `docs/ARCHITECTURE.md`.
    - **Docs.** `docs/ARCHITECTURE.md` (how the code fits together) and `CLAUDE.md` (the standing rules, moved out of the napkin) are new. The improvement spec and the Alaska plan are finished, so they move to `docs/archive/` with a line at the top saying so. `docs/SPEC.md` is kept as the description of the game as it is now: its status, Alaska's row on the roadmap, the stack (Canvas, not Phaser), the working agreement and the open decisions are brought up to date. This log gains the "In force" index at the top.
    - **A town's first goal is content.** Arriving in Homer, the castaway had the Rio Negro's thought, about the river and the waterfront, because `state/goals.ts` knew only the Cayes and "everywhere else". Each region with a port now has `Region.townGoal`: the validator requires it, the writing lint reads it as the castaway's words, and `tests/regions.test.ts` checks it in every town. The Cayes line is reworded, because the lint found it shared "the pier is free to fish" with Mr Alvarez's first meeting.

125. **The review's safe cleanup** (Andy's go-ahead, 9 December 2026): the first five "Known weak spots" in `docs/ARCHITECTURE.md`. Each step was checked against `npm run sim` at five places and `npm run pace` over five seeds, recorded first: the output is the same to the character after every step.
    - **Saves from earlier builds are tested.** `tests/fixtures/saves/` holds five saves, written by the pacing bot of the build that made each save version from 3 to 6, and `tests/saves.test.ts` makes each one migrate, name only content that exists, survive a save code, and take an action and a trip. A save from Andy's phone is the fixture still wanted; the fixtures' README says how to add one and what to check before it goes into a public repo.
    - **Alaska's research drafts are deleted.** Every record in `research/alaska/records/` was already in `content/`, and 23 of them (6 species, 17 occurrences) had changed there since, so the drafts and `scripts/check-alaska-records.ts` go, and `content/` is the one copy (as `CLAUDE.md` asks).
    - **Region ids out of code.** The museum's grand slam and "Know your island" are `Region.badges`, each a `sameDay` set or `everyAnimal`; the save keeps its `badge:slam` flag. The surf's loudness is `scene.surf`, the boto's and tucuxi's look at the surface is `Species.surfacing`, and rod and float colours are `Item.tint`. The raft lands at the next region's port by `order` (`landfall` in `state/travel.ts`). A clue from a page is counted to the first region rather than to the island by name. The map's three drawn fallbacks, shown only while a region has no painted map, are one plain one with the region's name.
    - **The rank counts every region's boats.** The player's rank (the workbench and settings) named the boats and the river passage, so Alaska's skiffs and its passage did not count. It now goes by boat tier and by any chart held, as section 7's ladder describes: a tier-1 boat makes a Deckhand, a tier-2 boat or a passage a Skipper, a passage and a fish finder a Voyager. The rank is shown, never stored.
    - **One matcher for a catch errand.** A fish landed and a fish kept were checked by two lists of filters, so an errand counting only kept fish ignored `phase`, `with`, `zoneId`, `grade` and the rest. Both now go through `catchMatches`, with the counting (each bait, zone or kind once) in `countCatch`. The three errands that count kept fish (augie-5, augie-6, rodel-2) use only filters both lists had, so none plays differently. `catchAny.grade` and `maxGrade` are now one of the five grades rather than any string.
    - **`state/actions.ts` is split** into `core.ts` (the context, events, inventory, log, rig, travel, journal), `catching.ts` (the catch pipeline), `camp.ts` (pickups, gathering, bottles, crafting, the camp, traps, the raft) and `errands.ts` (errand progress). `actions.ts` re-exports all four, so nothing that imported it changes.

126. **The review's bigger refactors** (Andy's go-ahead, 9 December 2026): "Known weak spots" 3 to 6 in `docs/ARCHITECTURE.md`. After each step `npm run sim` and `npm run pace` gave the same output to the character, and two more checks were recorded first and gave the same after: `npm run golden` (below), and a probe that put 1,080 states (each save fixture in several variants, at several times and places) through every function that judges a condition. No save changes.
    - **The fishing scene is split.** `scenes/fishing.ts`, one class of 2,100 lines, is `scenes/fishing/`: the scene with its line from the cast to the landing (`scene.ts`), swimmers and sight casting (`swimmers.ts`), water events and a legend's signs (`events.ts`) and the drawing (`draw.ts`). `tests/fishing-scene.test.ts` drives the line by touch in Node: casting, a tap that is not a cast, a missed bite, a catch to its card, a fish pulled free, a lure retrieve. `npm run golden` plays six scenes in Node (the island, the Cayes, a lure, the river, Alaska, night) with the clock and the dice pinned, a bot casting, fighting and landing, and prints a fingerprint of the play and of every drawing call.
    - **One placeholder.** Four painter files, about 1,700 lines, drew each place in code until its painting loaded. Every place now has the same one: the sky for the hour, the scene's own water polygon as water, plain ground. The horizon comes from the water polygon before the painting loads as well as after, rather than from a painter's own line; it can still shift a little when the painting arrives, since the painting is cropped to fit the screen and the placeholder is not. A place with no polygon keeps 0.42 of the screen. `scene.painter` goes.
    - **One condition language.** "Only when" was said five ways: lesson conditions (thoughts, remarks, topics, letters and companions used them too), the world's part, unlocks for regions, places and zones, hotspot strings (`showIf` and `hideIf`, such as `has:raft|know:edge`), and travel's own checker. Now there is one `Cond` in `schema.ts`, judged by `holds()` in `state/conditions.ts` (`docs/ARCHITECTURE.md` section 5). A hotspot's `when` is groups, as everywhere else, with `not` in place of `hideIf`. An unlock is a list of `Cond`, its world part judged at the place it opens: `lesson` is `know`, `item` is `carrying` with a `why` for the map, and a chart is `carrying`. `not`, `recipe` and `boat` are new kinds. The content check now checks every id in a hotspot's condition, which it never could in the strings.
    - **Research out of the bundle.** About 45% of the content in the game's bundle was sources, design notes and art-prompt notes the game never shows. The build strips them (`src/content/research.ts`), except a species' source titles, which the field guide shows: 1.6 MB to 1.07 MB, 409 kB to 303 kB gzipped. The game assembles content with `research: false`; `npm run validate`, the tests and the scripts still require all of it, so nothing in `content/` changes.
    - **Smaller.** Importing a save code uses the store's clock, which carries the debug clock, rather than `Date.now()`. `Occurrence.conditions` (moon, tide, weather), which nothing read and no content set, is removed. Tests are named for what they cover: `playtest-fixes` is `losses` (its map test moved to `conditions`), `spine` is `named-fish`, `river` is `rio-people`, `rio` is `rio-water`, `alaska-engine` is `seasons-and-limits` and `known` is `guide-records`. `tests/helpers.ts` holds the content, a clock, a rig in the bag and an arrival in the Cayes; seven test files use them so far.

## The sloop's offshore spot (18 December 2026)

127. **The Drop: open sea outside the reef, for the sloop** (Andy's go-ahead, 18 December 2026, "Go with all of it"; the brief was `docs/OFFSHORE-SPOT.md`, now in `docs/archive/`). Two playtest notes are settled by it. The sloop opened nothing (entry 72 left its offshore spot for later). The Cut's blue water was the last 2 percent of a cast, too thin for a lure: Andy cast for wahoo there a few dozen times and hooked nothing.
    - **The place.** The Drop (`the-drop`), open sea past the barrier reef, needs boat tier 2, so only the sloop reaches it. Belize charters speak of running out to "the drop-off". It has three zones, each a third of the cast. The wall (from 0) is reef structure, with cero, great barracuda and black grouper (rare here). The weed line (from 0.32) has dolphinfish, blackfin tuna, tripletail and wahoo, and sight casting for dolphinfish and tripletail. The open blue (from 0.64) has blackfin, big dolphinfish (90 cm and up), the offshore king mackerel, wahoo, sailfish and blue marlin. The silky shark is a sighting at the wall and in the open blue, and it is the taker there (hooked fish of 30 to 150 cm). Three water events: the frigatebirds, moved from the Cut with the castaway's line unchanged, over the open blue; a tuna boil in the open blue; and bait schooling under the weed for dolphinfish. The painting is on the placeholder until its art comes; its prompt is in `art/prompts.md`.
    - **The Cut's blue water is gone.** Its zone, its two occurrences and the birds moved out. The bull shark takes at the channel mouth only. The channel shoulder and the mouth sim exactly as before.
    - **The fish.** Five new kinds and one new sighting: dolphinfish, blackfin tuna, tripletail, sailfish (release-only), blue marlin (release-only) and the silky shark. The wahoo and the offshore king moved from the Cut. The Cayes now have 35 fish, the top of the quota, and 3 sightings. Belize lists billfish as sport fish, and its tournaments release every one, so both billfish are release-only, and Dr Reyes's tag pays for them. Yellowfin tuna is left out: it is seldom near the reef, it is not on Belize's sport fish list, and it would be a 36th fish. The sailfish needs the offshore rod and the marlin the big-game rod. The blue marlin stops at 330 cm (351 kg), because no fish may pass 400 kg and the big-game rig must hold every fish at its largest. The sailfish and the marlin have silhouettes of their own (`billsail` and `crest` dorsals in `scenes/silhouettes.ts`).
    - **The blue marlin's season is corrected.** The brief gave November to June. The Belize sources put it from about May or June to October, best in August and September, and the game follows them. The sailfish's season is uncertain: the sources give February to April, April to September, and April and May. The game peaks it from February to May. No Belize source gives the tripletail's months, so it follows the summer weed, with low confidence.
    - **The wahoo move behind the sloop** (Andy's call). Andy knows this lowers the Cayes' best earnings on paper. The old blue water simmed at about 12,000 to 14,000 coins an hour on the offshore rod with live bait. The Drop's best zone sims at about 7,900 to 8,300 (below). A player with the offshore rod but no sloop does best at the patch reef's deep ledge, at about 8,600.
    - **Alvarez sends the player out there** (Andy's call). His seventh errand, "Bring her home", comes once the sloop is held: catch a dolphinfish at the Drop. It pays off the thought in which he asks to visit her, without putting him aboard. Tobias is the Cayes' companion, and a region has one. He tells of Ernesto's summers at the weed line, and he waits at the slip. His done scene gives the marlin's season and pays 300 coins.
    - **Rumours.** Every rare and epic kind there has two that can be had. Sailfish: Dr Reyes (when) and Marisol (bait). Blue marlin: Alvarez's errand (when) and Delphine (bait). The wahoo keeps its two, Alvarez's fourth errand (when, now pointing at the Drop) and Marisol's first (bait); the black grouper and the king keep theirs. Reyes also tells of the tripletail at the weed, and Marisol of blackfin on a jig. Those topics wait on a tier-2 boat. Alvarez's wahoo line and the offshore rod's and sloop's descriptions now name the reef's outside, not the Cut.
    - **The museum reopens a finished wing.** Dolphinfish, blackfin and tripletail join the Cayes wing. The billfish and the shark do not, being release-only or a sighting. A player who finished the wing before this build finds three empty jars. Finishing it again pays nothing twice: no second letter, payment or journal line. It sets the new flag `wing-again:<region>`, and the toast says "complete again". The curator then has a short remark about the three new jars (Andy's call). This is a rule in `state/museum.ts`, for any region that gains kinds, with tests.
    - **Saves.** Version 7 (migration 6) moves every guide cell and observation from `the-cut/blue-water` to `the-drop/open-blue`. It drops that zone from the zones seen, and carries the birds' first sighting across. A wahoo already told of keeps its place. Migration 6 names the two zones, as migration 5 names the river's people; tested in `tests/guide-records.test.ts`, and every save fixture loads.
    - **Numbers.** Coins an hour from `npm run sim`, at 10:00 Belize time over 8,000 casts, January and then June:

      | At the Drop | Graphite, live bait | Graphite, plug | Offshore rod, live bait | Big-game, spoon | Big-game, live bait |
      | --- | --- | --- | --- | --- | --- |
      | The wall | 6,845 | 3,482 | 7,905 | 3,811 | 8,151 |
      | Weed line | 5,307 / 6,435 | 3,479 / 4,341 | 6,326 / 7,604 | 3,854 / 4,711 | 6,567 / 7,928 |
      | Open blue | 3,597 / 4,416 | 2,911 / 3,592 | 7,269 / 8,289 | 4,760 / 5,210 | 7,044 / 7,586 |

      On graphite the Drop is no better than the patch reef, and on the offshore rod it beats the Cut on graphite (4,500 to 4,700), so the sloop is rewarded without jumping the gear ladder. `tests/gear.test.ts` passes with the Drop among the Cayes. Every zone fishes with a lure: a plug stays 3 to 5 seconds in each zone on a full cast, where the old blue water gave it about a tenth of a second. `npm run pace` plays only the island and is the same as before. `npm run golden`: the island, Cayes, river, Alaska and night scenes play and draw as before. Their state hashes change only with the save version, which was checked by re-running them on version 6. The lure scene, at the Cut, changes because the Cut lost a zone and an event.
    - **Still open from those notes:** the Kenai's thin middle river, a check that every castable zone is wide enough for a lure, and trolling.
    - **The art is in** (19 December 2026). The Drop's painting and its six specimens. The blackfin tuna first came with the yellowfin's yellow finlets and golden fins, and the painting first put its weed line in the open blue's band, so the "Open blue" tag sat on the weed. Both went back to ChatGPT as edits of themselves and came back right. The Drop's water line is 0.27; with it the weed lies in the weed line's band and each zone's tag sits on its water. The zones were not moved.

## The first v1 playtest fixes (19 December 2026)

The six notes from Andy's v1 replay that needed no design call from him.

128. **The bait a fish took stays on record** (playtest note, 10 December 2026). Early on the island, kinds caught on sand fleas showed in the guide with no bait. Landing a fish used up the bait before the catch was recorded, so a fish on the last of a bait went down as caught on nothing. The same order dropped the bait from the personal best's rig, and from an errand that counts each bait: Augie's "Settle a bet" did not count a halibut on the last herring. `landFish` now reads what is on the line (`onTheLine` in `state/catching.ts`) before the bait goes, and `recordCatch` takes it. A `Reveal` carries the bait too, so an errand that counted each bait on kept fish would go by it.
    - **The other places bait is used up** record nothing after it. A fish lost reads its bait first, as before. A predator's take, a stolen bait and a missed strike put no bait on record.
    - **Saves already played are left as they are.** Every kind that takes bait takes more than one, so a catch on record with no bait cannot be filled in for sure.
    - Tested in `guide-records.test.ts` and `seasons-and-limits.test.ts`. `npm run golden`, `npm run sim` and `npm run pace` give the same output as before.

129. **Nobody is named before they are met** (playtest note, 10 December 2026). Delphine's remark on Old Ironjaw ("Tobias told Reyes and Reyes told me…") played before Andy had met either of them. Its conditions were right about the fish: one group, a sign of him seen (which can happen on the island) and his name heard. What was wrong was the two names. The writing lint let it through because it counted everyone in the speaker's own town as known, met or not.
    - **A `met` condition** (engine work): the player has met this person, so their first meeting has played (`people[id].heard` holds `meet`). The content check refuses one naming someone who is not a person. Tested in `conditions.test.ts`.
    - **The stricter lint.** In a line that waits on conditions of its own (a remark, a topic, a letter or a thought), a person of the line's own town is named only once those conditions show the player has met them. `docs/WRITING.md` section 4 lists what shows it. Apart from `met` and the person's errands, the lint works out from each town's hotspots who must be met before whom. In Port Esperanza every door waits on Alvarez, Tobias's on Marisol as well, and the museum's on Tobias. On the river every door waits on Raimundo. In Homer, Kit's and Augie's are open from the start. It also knows that a sale means the market's keeper, that holding the sloop means Alvarez, and that a visit means whatever opened the place. It knows what an errand's or a letter's scene has told the player by name. And a thought that comes as someone's door opens is the town introducing them (entries 86 and 88): "first coins" may name Marisol.
    - **What it found:** 74 lines besides Delphine's, in all three towns with people: 41 remarks, 17 topics, 9 letters and 7 thoughts (33 in Port Esperanza, 22 on the river, 25 in Homer). Each now waits on `met` for whoever it names (84 conditions, Delphine's two included). No words changed. Most are lines about a neighbour after a catch or a legend's stage. A few now come later than before:
      - Alvarez's topic on Delphine, Delphine's on Marisol, Bené's on Socorro, and Augie's and Marlys's on each other wait until the player has met the person they are about.
      - The Hatch Cover's clues from Kit, Marlys and Rodel, and Marlys's and Rodel's rumours, wait until the player has met Augie. He is in town from the start.
      - Tobias's letters wait until the player has met Delphine, who writes them for him. "The board" thought waits for her too.
      - Leaving the river ("a ticket north") waits for Bené, and the Hatch Cover's loss thought for Augie.
      - The Rio wing's letter, with its payment, is not held back, because the curator's own door waits on Tobias.
    - **Not covered** (covered since by entry 134). Meetings, errand scenes, idle and daily lines, shop notes and companions' bubbles cannot wait on a condition of their own, or introduce people on purpose ("Marisol sells a monofilament line on Front Street"). They keep the old rule: anyone in a town reached. So does what the castaway says after a legend (his story, his signs), which cannot wait either. The Hatch Cover's story names Augie and Marlys; Old Gold's names Raimundo and Bené. Those are left to the writing review.
    - Tests: `conditions.test.ts` and `writing.test.ts`. Four tests that played a town without meeting anyone now meet the people their lines name. `npm run golden`, `npm run sim` and `npm run pace` are unchanged.

130. **A water event's first words wait for a quiet line, and stay up to be read** (playtest note, 10 December 2026). The castaway's first words on a kind of water event were a toast the moment it showed, often mid-fight, and every toast lasted 3.6 seconds, whatever its length. The first words run up to 168 characters.
    - **Held.** `waterEventSeen` is now two reducers. `waterEventSighted` counts every sighting for an errand at once. `waterEventNoted` gives the first words (the flag, the count, the journal line and the toast). The fishing scene runs the second only while the line is idle or waiting, as Andy asked: between casts, or with the bait out and nothing on. Otherwise it holds the event until the line is quiet again. Not quiet means a fish on, a bite waiting to be struck, a cast in the air, a lure coming back, the line reeling in, a landing or a card. The companion's line for an event was already left out in a fight. Leave the place with words held and they are lost, so the next sighting of that event gives them.
    - **Read.** A toast stays up 1.2 seconds plus 65 milliseconds a character, at least 3.6 seconds and at most 12 (`src/ui/reading.ts`). Short toasts keep their 3.6 seconds. A water event's first words stay up 7 to 12 seconds.
    - Tests: `fishing-scene.test.ts` (an event that shows in a fight is noted once the line is quiet, once) and `rio-people.test.ts` (a sighting counts at once, the words come once). `npm run golden`: `phases`, `said` and `drawing` are unchanged at all six places. `state` changes at four: the cayes, lure, alaska and night runs. At each, a sighting's journal line comes a few seconds later, after the fight it showed in. `npm run sim` and `npm run pace` do not run the scene, and are unchanged.

131. **A sight fish sees the bait only close by, and gives up** (playtest note, 10 December 2026). A cruising fish noticed the bait at 3.6 of its own lengths as it landed, 2.6 while it waited and 3 on a retrieve, so the bigger the fish, the further off it saw. A 100 cm fish near the shore is a third of the screen long, so it locked on from across the screen. While it came, nothing else could bite, and a lure often outran it.
    - **Reach.** Each moment now reaches up to its old number of lengths, but no further than part of the screen's width. As the bait lands, that is 0.45, and never less than three lengths, so a cast one to three lengths ahead of any fish always works (spec section 4). While the bait waits, and on a retrieve, it is 0.2. The numbers are in `balance.sight`, with the chances (1, 0.75 and 0.9) that were in the code.
    - **Giving up.** A fish coming to the bait has the time it would take to swim the gap straight, and 1.5 seconds more. It also gives up once the bait is half a length further off than the closest it came: a lure outrunning it. Either way it goes back to cruising, and like any fish that has seen the bait once, it does not come again.
    - **The hold.** The bait's own bite and a lure's own strikes waited for as long as any fish was coming. Now they wait only while one is within a second of the bait (`balance.sight.holdS`).
    - Tests in `fishing-scene.test.ts`: a big fish sees a bait landed three lengths ahead; a waiting bait is seen no further than a fifth of the screen; a chase ends when the bait gets away, and when its time runs out; other bites wait only for the last second.
    - `npm run golden`: only the lure run, at the Cut's channel (a sight zone), changes. Its lure took 47 strikes of its own in twenty minutes where it had taken 33, and fish came to it from sight 3 times where they had 5. So 44 fish were landed where 34 had been, with 5 lost where 3 had been. The drawing changes with them. The Spit's floats are a sight zone too, but no fish came to the bait there in either run, so the alaska run is unchanged. `npm run sim` does not model the hold, so it already gave the lure its full strike rate. It and `npm run pace` are unchanged.

132. **Nothing depends on dawn or dusk** (playtest note, 10 December 2026). Raimundo's second errand needed two fish at dawn on the main river. The river's dawn is about 5 to 7:15 in the morning in Manaus, and earlier for a player in the Americas. Andy could never be awake for it, and his last four errands waited behind it. The Bishop took only at dusk and the Harbourmaster only at dawn or dusk, because a legend's time of day was a hard condition. The rule now, in the region contract (spec section 14): a time of day can make something better, but it is never the only time for it. No errand, legend, named fish, clue route or badge needs dawn or dusk. Night is allowed only where it is long all year.
    - **His hour is his best, like his season** (engine work, extending entry 99). `legendChance` needs only his place, his moon and his bait. Out of his time of day the chance is ×0.05 (`balance.legends.offPhaseMult`, the same cut as out of season, so the "when" clue keeps its worth). Out of both, it is ×0.0025. The validator refuses a multiplier of zero for either. `legendaryActive` still means everything at its best.
    - **No best time of dawn or dusk alone.** The Bishop's best hours are now dusk and night: tarpon feed on into the dark, as the note said. The Harbourmaster's are dawn, dusk and the night between. Their "when" clues say so: Tobias's is "From dusk, when the water goes copper, on into the dark", where it was "Only at dusk", and Alvarez's is "At the edges of the day, dawn and dusk, and through the night between". The Bishop's dusk jump still teaches the clue. No other line claims a time is the only one. (One did, and was missed here: Tobias's third errand ended "you go at dusk … Only then." Since 19 December it ends "Dusk best, but he feed on after dark, so don’t rush home.")
    - **Rádio Raimundo** (`raimundo-2`) is two fish on the main river with Raimundo aboard, at any hour he rides (dawn to dusk). His offer and his first line when it is done say first light is best, and the mist comes off the water then. They no longer need it to be first light. The errand keeps its id. Its saved progress is a count, which a goal without a phase only adds to, so a save holding it needs no migration.
    - **Checks.** The validator fails on an errand goal with `phase` dawn or dusk, and on a legend or named fish whose phases are only dawn or dusk. The region test checks each region's errands and fish. A night errand, or a fish whose best hours leave out the day, must be at a place with six hours of night or more in every month. Tobias's night errand, the Landlord, the Customs Man, the Bishop and the Harbourmaster all pass. Kachemak Bay has none, and in June its night is about four hours.
    - Tests: `legends.test.ts` (the cut by hour and by season, and what must still hold; the content check), `rio-people.test.ts` (Rádio Raimundo by day, with progress counted under the old errand), `regions.test.ts` (time of day). `npm run golden` and `npm run sim` are unchanged.
    - `npm run pace`: no legend or named fish was hooked in any run, before or after. The extra rolls for a legend out of his hour shift the random stream, though, and the island launch falls at the end of a forty-minute session, so a seed moves between 161 and 201 minutes. The median of the usual five seeds went from 201 to 161. Over 61 seeds it is 161 both before and after. Then 34 runs launched by 162 minutes before, and 38 after.

133. **No zone too thin to fish** (playtest note, 18 December 2026). A zone is a band of cast distance, and a lure comes straight back through it, at 0.015 to 0.11 of a cast a second in its speed band. In a band a few hundredths wide, a fast lure gets under a second. The Cut's blue water had been one of these (entry 127). The note found another at the Kenai, and the new check found two more.
    - **`castBands`** (`src/sim/water.ts`, tested) gives each castable zone's band as the scene's `zoneAt` reads it. Each runs from its own start to the next zone's, the first from the feet, the last to the far end of the water (1, as the best rods and a sinker reach). Two zones that start at the same distance leave the first one none. The retrieve's speed and end (`RETRIEVE_PER_S`, `RETRIEVE_END`) are now named in `src/sim/catch.ts`, for the scene and the sim alike. The scene moves no differently.
    - **The check.** The region test fails on any castable zone under 0.15 of a cast wide, on any day of the year, at that month's water and with the seasonal zones as they come and go.
    - **What it found, and the changes:**
      - The Kenai's middle river, where the Senator lives, ran from 0.3 to 0.35. The three reaches now start at 0.25, 0.4 and 0.7, so they are 0.4, 0.3 and 0.3 wide.
      - The Spit's Fishing Hole started at 0, as the harbour floats do. In its season the scene sent every short cast to the floats, so the Fishing Hole could not be fished at all, though the sim showed 136 fish an hour there. It now starts at 0.2, and the Spit's beach at 0.4 instead of 0.35. In season the floats, the Fishing Hole and the beach are 0.2, 0.2 and 0.6 wide; out of season the floats run to the beach. Every rod that reached the beach still does.
      - The patch reef's deep ledge started at 0.86, 0.14 wide. It now starts at 0.85, and the same rods reach it: the glass rod (0.84) reaches neither, and the glass rod with a stone sinker (0.88) reaches both.
    - **`npm run sim` reports a lure's pass** for each zone a lure rig can reach: a cast to the zone's far edge, brought back at the middle of the lure's speed band. It gives the seconds spent in the zone, the whole retrieve, and the strikes an hour taken in the zone. The sim's own catches-an-hour for a lure still assume the whole retrieve is in the zone, so this line is where a thin zone shows. With the middle river at 0.3 to 0.35, a bead got 1.7 seconds and 60 strikes an hour there, a fly 1.3 seconds and 61, a spoon 0.6 seconds and 45. Now they get 10 s and 175, 7.9 s and 178, and 3.6 s and 136. The upper river, now 0.7 to 1, falls from about 190 to 235 strikes an hour to 72 to 91 with a 0.92 rod. Its band is narrower now, and much of its retrieve passes through the reaches below.
    - **Left open, for Andy:** the patch reef's deep ledge passes the check, but a plug cast with the skipper's graphite rod (0.92) gets only 1.1 seconds there, 12 strikes an hour. Only the offshore rods reach far into it. Moving the ledge in would open it to shorter rods. As it is, it is for bait and the offshore rods. Trolling from the boat, the lure staying out in the blue, belongs to the reef's offshore work.
    - `npm run sim`: the new line in every lure run. The Kenai's middle and upper reaches start further out, so their fights start further out and their retrieves last longer: bead 136 and 132 catches an hour became 138 and 143, fly 129 and 124 became 135 and 134, and spoon 117 and 118 became 121 and 130. At the Spit, the Fishing Hole's and the beach's fights start further out too, at 134 and 227 an hour where they were 136 and 228. Other places are unchanged but for the new line.
    - `npm run golden`: only the alaska run, at the Spit, changes. Its bot fished the beach before and after, and landed the same 121 fish in the same order and sizes, each a second or two later. Its drawing changes with the Spit's bands: the zone tags, and the harbour floats' cruisers, which now keep to their narrower band in the Fishing Hole's season. `npm run pace` is unchanged.

134. **Nobody is named before they are met, in any line** (following entry 129). Entry 129 held remarks, topics, letters and thoughts to who the player has met. Everything else was left to the writing review: meetings, idle lines, the daily word, errand scenes, shop notes, companions' bubbles, and a legend's signs, card and story. All of it is held now. Read with all the evidence below, 39 lines named someone of their own town whom the player might not have met yet (51 counting Raimundo's bubbles at each of his five places): 11 in errand scenes, 2 meetings, 5 idle and daily lines, a shop note, 7 bubbles and 13 thoughts after a legend. Delphine's fourth errand was the clearest: "Marisol wants the line test, and Tobias says it's the biggest he's seen since sixty-eight. Reyes wants to know if it had a tag."
    - **A line in a list may wait** (engine work). A list line can be `{ say, when }`, said only while `when` holds (`sayable` in `state/conditions.ts`). This covers idle lines, a daily word's rumour openers, a companion's bubbles, and the thoughts of a legend's story: after each loss, and after he is kept, let go or landed again. The validator checks the conditions and keeps one plain line in each list, so there is always something to say. The exception is a companion's cue: with nothing it can say, the companion's next cue speaks instead.
    - **What the lint now counts as a meeting**, besides entry 129's list:
      - **An errand's place in its chain:** the errands before it are done, and whatever it waited on held.
      - **A scene that plays as someone's door opens:** the next errand's offer, as one is handed in, or the done scene of the errand that opens the door. Alvarez's second errand introduces Marisol this way, and Tobias's third introduces the curator.
      - **A legend's own water:** whatever opens it has happened. The patch reef needs a boat, and only Alvarez sells boats for the Cayes. The river's lagoon needs a canoe, and only Raimundo sells those.
      - **A shop's note** on stock kept off the shelf until a flag is set: whoever gives the flag. Tobias does, for the big-game gear.
      - **A legend's lore** on his landing card, printed above the card's own words: it introduces whoever it names. The thoughts after the card are the castaway's, and wait instead.
    - **No longer counted:** a done scene naming someone in passing. A scene's own names counted as heard before it played, so an errand's done scene could name anyone. Now it knows its offer's names, and whatever the errand guarantees.
    - **The fixes,** by conditions in all but two places:
      - **Ten errands wait** until whoever they name has been met (`met` on `Quest.when`):
        - Port Esperanza: Delphine's fourth (Marisol, Tobias and Reyes), Tobias's third (Delphine) and Reyes's second (Tobias).
        - Porto Mariuá: Bené's second (Socorro) and third (Joelma), Luísa's third (Socorro), Raimundo's fifth (Bené) and Socorro's first (Joelma).
        - Homer: Augie's second (Marlys) and Rodel's third (Kit).
        - None is held back once taken: `currentQuest` judges `when` only before then.
      - **Marlys's door** opens once Augie's first errand is taken, or once she has been met. Taking Kit's first errand used to open it as well, and she greets the player with "You're with Augie?".
      - **25 lines wait on `met`,** 37 entries counting Raimundo's five places:
        - Idle lines: Delphine's on Marisol, Augie's on Marlys and Rodel's on Augie.
        - Rumour openers: Tobias's on Delphine and Raimundo's on Bené.
        - Bubbles: Raimundo's on Joelma, Bené and Luísa, and Augie's on Kit and Marlys.
        - Thoughts after a legend: the Customs Man (2), Old Gold, the Neighbour, the Dentist, the Hatch Cover (4), the Ghost (3) and the Senator.
        - Four of those thoughts were a sentence about the fish followed by one about a person. Each is now two lines, and only the second waits. The four are Old Gold's "The lagoon mouth is only a fallen tree now.", the Hatch Cover's "The fourth line has my pencil under it." and "She sank to the ledge again.", and the Ghost's "He went back down.".
      - **Two lines are reworded,** where nothing can wait:
        - Delphine's first words: "So you're the raft! Alvarez told Front Street, Front Street told somebody's sister, the sister told me this morning, and here you are already, smaller than I heard." They were "Alvarez told Marisol, Marisol told her sister, her sister told me this morning…". Her market can open before the tackle shop.
        - Alvarez's note on the sloop, which shows from the first visit to the boatyard: "…The market disagrees, but the market disagrees with everybody." It was "Delphine disagrees, but Delphine disagrees with everybody."
    - **In play,** these errands, Marlys and the lines above come later for a player who has not yet met the person named, and no sooner for anyone. Delphine's last errand now comes once Reyes has been met, and Reyes's door waits on Alvarez's third errand. Tobias's third errand, which opens the museum, waits for Delphine.
    - **What the lint cannot check:** whether a line that introduces someone says who they are, and what a line implies about a meeting ("Bené said something about a long life"). Both stay with the writing review. So does a legend's lore, which is the narrator's.
    - **Saves.** No saved field changes. The fixtures are all island saves and hold no town errands. So the test builds a save that took each of the ten errands before it waited, and hands it in. `saves.test.ts` also checks that every fixture keeps the errands it holds.
    - Tests: `names-before-meetings.test.ts` (lines that wait, in each kind of list; the content check; the ten errands; Marlys's door), `writing.test.ts` (a name planted in each new kind of line, and each piece of evidence above) and `saves.test.ts`. `npm run golden`, `npm run pace` and `npm run sim` are unchanged (sim at the Town Pier, the river channel, the Spit and Kachemak Bay).

135. **Talking is chosen** (playtest note, 10 December 2026; the plan, decided by Andy on 19 December, is `docs/archive/TALK-REDESIGN.md`). Every visit to a shop in the Cayes played 5 to 7 lines before the shop showed: the word of the day once a day, anything handed over, the best remark that held, and the errand on offer. Each of the 15 people has 13 to 22 one-time remarks, 240 in all, so one was almost always waiting, and every trade cost a card. Andy found it an info-dump that made the story less fun, and suggested choosing whom to talk to, and what about. None of the 240 remarks carries a rumour or a clue or rewards anything, so making them optional loses words, never progress. Andy took all six of the plan's recommendations. This changes entry 93's first rule in part.
    - **What plays by itself:** a first meeting, then the errand that person has for you straight after it, if one is ready. A town's introductions chain through first errands (Alvarez's sends you to the market, Raimundo's to Socorro's), so a new town keeps moving. A fish carried to someone still changes hands as their door opens, with its scene. Nothing else plays as a person, shop, market or museum opens (`opening` in `state/talk.ts`).
    - **The buttons** (`PersonBlock` in `ui/port.tsx`):
      - "Anything I can do?" shows while an errand waits to be heard. It plays the offer, and the errand's title and "I will do it" follow (`hearOffer`).
      - "What's new?" plays the best remark waiting, as many times as remarks wait, and goes dark when none is left (`whatsNew`).
      - "Ask about" and "Said before" are as they were.
      - "Report back" plays the ending, and the next errand lights up and waits rather than following on, because the ending and the next offer together ran to about six lines (`reportBack`).
      - The words are plain interface text, the same for everyone, and the writing lint does not read them.
    - **The dot.** A coral dot marks something not yet heard, on the button, on the portrait and on the person's door in the town scene. It lights for an errand to hear or to report, a remark waiting and a topic not yet asked, as Andy chose. It also lights for a person not yet met, whose door would otherwise show nothing while their meeting waits behind it. The rule is one pure function, `newsFor` (and `hasNews`) in `state/talk.ts`, which the UI only reads. The map's region pin could use it later.
    - **The word of the day** is no longer a card. It was already the person's line all day, and now it is only that.
      - The saved line holds the whole word, so a rumour it carries is read in the line, stamped under it and granted as the line is set. The stamp is found by the rumour's own words in the line (`lineNow`).
      - It is set the first time the person is opened each local day once met, as before.
      - While an errand of theirs waits to be reported, their line asks for it (`Person.ready`) and the word waits. It is set as the errand is reported, so a rumour is never granted where it cannot be seen.
    - **The town goal** "Someone in town may have another errand." rings the door of the person with an errand not yet taken, one not yet heard first, rather than pointing at the port. It points at the port only when every errand left waits on something.
    - **A talk is chosen too.**
      - `lastTalkAt` is now when the player last heard anything from the person, rather than when they opened them.
      - "Since we last talked" (`talkHeld`) is noted as the player closes a person they heard something from (`parting`). A shop opened only to trade is not a talk.
      - It is noted at the close rather than at each line heard. Otherwise asking one "since" topic would spend another waiting beside it: Reyes's "Your permit" and "Your bonefish" can both be waiting.
      - Before, the note was taken on every opening, after the scenes, so the four topics that wait on "since" were spent before they could show: Marisol's "Your snook", Tobias's "Your tarpon" and Reyes's two. A probe on the old code confirmed it for "Your bonefish". They can be asked now.
    - **A remark said again.** `once: false` meant "every visit while it holds". With no visits playing remarks, it is new again on a later day: once anything has been heard from the person that day, it waits for the next. Only Augie's Wednesday remark uses it.
    - **Saves.** No field changes shape and no `heard` key changes, so there is no migration and no version bump. `lastTalkAt` keeps its timestamp. A word of the day saved by an older build holds only its first line, and shows as it is until the next day.
    - **Unchanged:** first meetings keep their order, so `met` and the introductions in entries 86, 88 and 134 work as before. Letters arrive as before. The island has no people, so its pacing does not move, and `npm run golden` is identical.
    - Tests:
      - `talk.test.ts`: a meeting and the first errand; a first errand that waits; nothing plays after the meeting; "What's new?" drains best first; a remark said again; the next errand waits after "Report back"; a talk ends as the player closes; the dot rule; the doors; the town goal.
      - `errands.test.ts`: the word of the day as the line; its rumour granted and stamped; the word waiting for a report.
      - `museum.test.ts`.

## The fly prototype (20 December 2026)

136. *(Superseded by 140.)* **A toy page tests the fly before a region is built on it** (the brief of 11 December 2026 was `docs/FLY-PROTOTYPE.md`, now in `docs/archive/`). Every region's signature so far changes when or where you fish, or what a fish is worth, and none changes what the thumb does. The next region is likely to be New Zealand's South Island, with fly fishing as its signature, and 33 occurrences in built regions already favour a fly. So one question comes before any story: is drifting a dry fly with one thumb, on a phone, fun? The answer comes from a page outside the game, `fly.html`, linked from nowhere in it, which Andy plays over a few days. His notes go under "Fly prototype" in `docs/PLAYTEST-NOTES.md`. If it fails, the Great Barrier Reef, with tides as its signature, is the fallback, and only the toy is removed.
    - **The page.** One pool, seen upstream from its tail, with three lanes of current: slow water on each side (0.35 and 0.4 m/s) and a fast tongue between (0.9 m/s), marked by foam lines. Three rainbow trout hold on stations: on the near seam, on the far seam across the tongue, and at the head of the pool. There are three flies: an olive dun that matches the hatch, a Royal Wulff, and a cicada. The hatch runs on a clock, 150 seconds on and 120 off. The trout borrow the rainbow trout's species record for their size and fight, and the fight is the game's, unchanged, on a light rig (`rig.power` 1.8, `capacity` 1.3).
    - **The drift model** is `src/sim/drift.ts`, pure, written to carry into a real build.
      - The line lies from the rod tip to the fly. Where it crosses water faster or slower than the fly's lane, slack drains in proportion to the difference (`drag.build`). Once it is gone the fly drags: it leaves its lane's line with a wake, and the river's hiss rises.
      - A mend lays slack back (`mend.slackM`, up to `maxSlackM`). One that is too big, or too soon after the last, nudges the fly and makes it twitch, which counts as drag.
      - Each trout takes only a fly in a small window upstream of its nose, in its lane (1.6 m long, 0.55 m each side). It never chases from afar, which keeps clear of the shadow-fish trouble fixed in entry 131.
      - A clean drift with the right fly is taken 80% of the time, a dragging one 6%, and the wrong fly 10%. A fly not taken is refused 85% of the time, so the trout shows it looked. With no hatch, half as many trout come up to refuse, and the cicada is taken most (`flies[].quiet`).
      - A fly landing within 0.45 m of a trout, or fly line within 0.35 m, spooks it for 40 seconds. The last 4.5 m, the leader, does not.
      - The strike window opens 0.5 seconds after the take and stays open 0.9 seconds (replaced in round two, below). Earlier pulls the fly away ("Too quick"), later misses ("Too late"), and a trout left alone spits the fly as the window closes.
    - **Three simulated players** cast alike and differ only in mending (`npm run fly:sim`, 6,000 casts each, seed 1). Rises per ten casts:

      | Hatch | Mends well | Sometimes | Never |
      | --- | --- | --- | --- |
      | On | 7.5 | 6.0 | 4.8 |
      | Off | 4.3 | 3.4 | 2.8 |
      | On its clock | 6.0 | 4.7 | 3.9 |

      Skill matters, and the player who never mends still sees a rise every two or three casts, so the drift is not fiddly. On the light rig the game's fight bot lands 94% of trout; 6% run out of line, and about a third pull harder than the rig.
    - **Changed from the brief's proposals,** after play and the numbers:
      - Trout are drawn 2.8 times life size (`pool.troutScale`). At life size a trout 15 m off was a sliver on a phone. Spooking measures from the drawn body, so what looks too close is too close.
      - The leader does not line a fish. Without it, casting above the near-seam trout from the tail lined it on most casts, and the simulated players spooked 2.7 fish per ten casts.
      - One quick flick up mends whichever way the belly lies. A real angler mends against the belly, but one thumb should not have to read it.
      - Dragging back during a drift picks the line up into the next cast, the slingshot again. A tap lifts the fly off.
      - Slack stays automatic. Nothing in play has asked for hold-to-gather yet.
      - The cast lands close to the marker (wobble 0.06). A landing error near the width of a trout's window made a good cast feel like luck.
      - One pair of window sliders serves all three trout, and the pool pauses while the panel is open.
    - **The tuning panel** opens from the gear at the top right. It has sliders for everything the brief names, plus spooking, the leader, the hatch's clock and the rig's power. It shows live counts per ten minutes, and "Copy numbers" copies the counts, what was changed and the whole block, to paste into a note.
      - Its version line is the game's version (the toy's own since round two), the date the toy last changed and the hash of the toy's built code. The date is set by hand in `src/toys/fly/main.ts`.
      - It is not a build date. The service worker's cache name hashes the names of the built files, so a date compiled into the toy would change the cache on every push, and every phone would download the whole game again.
      - Now the service worker changes only when the toy's code does: two builds with only a docs change between them give the same `sw.js`.
      - The service worker precaches the toy's script (about 38 kB) with the game. `fly.html` itself is cached on its first visit.
    - **Hard limits kept.**
      - The page makes no `Store` and touches neither IndexedDB nor localStorage, so Andy's save is safe on the same origin. The tuning lives in memory and is gone when the page closes.
      - Nothing in `src/scenes/`, `src/state/` or `src/ui/` changes. `npm run golden` is identical, and `content/` gains only the `fly` block in `balance.json`.
      - `Balance` names `fly` as optional, since zod drops keys its schema does not name.
      - `src/toys/` is a new layer (`docs/ARCHITECTURE.md`, section 1). `vite.config.ts` builds `fly.html` beside `index.html`.
    - Tests: `drift.test.ts` (18: the lanes, drag, mends, a clean drift against a dragging one, the wrong fly, windows, spooking, lining and the leader, the strike, the light rig, the hatch, and the three simulated players).
    - **Round two: forgiving (20 December 2026, after Andy's first play).** Andy played the toy on his phone: "man this SUCKS i do not enjoy it. i have not been able to catch a single fish, there seems to be a .0001 second window when its right to hook them". He also did not know what "mend" or "lift" meant, or what he was trying to do. Offered the choice between calling it and one forgiving round, he chose the round: the brief's "Almost".
      - **The cause was the strike rule.** The window opened half a second after the take, but a person taps as the trout moves, before it reaches the fly. A tap then was "Too quick", and the trout went away for 40 seconds. A trout coming up to refuse looked like one coming up to take, so the tap failed there too. The simulated anglers struck perfectly, so no check tried a person's timing. A trout takes 0.25 to 1.4 seconds after it starts up, so a tap 0.2 to 0.6 seconds after it starts was always too quick. Under round one's rule, the human striker below hooks none.
      - **The hook.** A tap hooks a trout from the moment it starts up to take the fly, before or after it reaches it, until it has held the fly 2.5 seconds. Then it lets go. `strike` is now `pauseS` 0 (a tap hooks from this long after the trout starts up) and `lateS` 2.5, in place of `windowS`. Both are on the panel.
      - **A miss costs nothing.** A trout that refuses, lets the fly go, or is struck too soon settles back on its station and can be tried again on the next drift. A tap while one refuses picks the fly up, and the trout turns away at once. Only a spook, a fight or a release sends a trout away.
      - **The cue.** As a trout starts up to take, before it reaches the fly, the water flashes with a bold ring, a bright rising note plays and the phone buzzes twice. The trout glows, and the hint becomes "Tap!". One coming up only to look gets none of it.
      - **Plain words.** The drift's hint is "Flick up to straighten the line" over "Tap to pick up the fly". Each fly says what it is for under its name (`flies[].note`): the Olive dun matches the mayflies, the Royal Wulff is the wrong fly, and the Cicada is for no hatch. A coach of three lines opens the page every time and is tapped away. Nothing is kept between visits.
      - **The human striker.** `humanTap` taps 0.2 to 0.6 seconds after a trout starts up, and every simulated angler now strikes with it. It hooks every rise in all nine rows of `npm run fly:sim`, and none under round one's rule. Rises per ten casts are as before, within noise.
      - **Version.** The panel shows the toy's own version, v0.4.0, and its date, both set by hand in `src/toys/fly/main.ts`.
      - Tests: `drift.test.ts` (20: the new strike rule; the human striker hooks at least 80% of takes; round one's rule against the same taps) and `fly-toy.test.ts` (4: the toy played by touch in Node. A person's tap hooks at every station; the cue comes before the trout reaches the fly; a trout left alone lets go and stays; tapping on a refusal costs nothing).

## Making the promises pay (20 December 2026)

137. **Crafting ends with the island; fish lose their price after a day; each town preserves its own way; each tackle shop sells a float and a sinker** (calls 1 to 4 of the plan `docs/PROMISES.md`, decided by Andy on 20 December 2026, "Go with all six"). Three notes from the v1 playtest of 10 December, moved here from `docs/PLAYTEST-NOTES.md`:
    - *Crafting is half-built after the island.* You craft on the island, then it stops, and you keep netting planks, shells and driftwood that have no use but selling. Andy: "Maybe a cleaner cut: crafting belongs to the island, and that part of the game ends when you leave." The spec promised a specialist path after the island (bait and lures from local materials, traps, repairs), and it was never built.
    - *Selling stale fish costs nothing.* Delphine talks about fresh fish a lot but pays the same for fish days old. Kept fish carried no age, and only an errand (`sameDay`) cared when a fish was caught.
    - *The coconut float and stone sinker last the whole game.* No shop sold a float, and the only shop sinker was Alaska's halibut weight.
    - **A clean cut for crafting.** The workbench stays at the island's camp. Off the island, junk tables net finds to sell, never materials:

      | Table | Where | Entries (weight) |
      | --- | --- | --- |
      | `harbour-junk` | the Town Pier | British Honduras cent 4, sea glass 2, message bottle 2, spoon 1 |
      | `cayes-lagoon-junk` (new) | the mangrove creek, the Cut's channel shoulder | cent 3, bottle 2, sea glass 1, jig 1 |
      | `cayes-reef-junk` (new) | the patch reef, the Cut's channel mouth, the Drop | sea glass 3, cent 3, bottle 2, old coin 1, jig 1 |
      | `river-junk` | every Rio Negro spot | piassava 5, réis coin 1, jig 1, spoon 1 |
      | `alaska-junk` | the Spit, Anchor Point, Kachemak Bay | beach coal 5, sea glass 2, bottle 2, glass float 1, jig 1 |
      | `kenai-junk` (new) | the Kenai and the lake | spoon 2, bead 2, salmon fly 1 |

      - New goods: `bh-cent` (6 coins), `reis-coin` (8), `piassava` (4), `glass-float` (30) and `beach-coal` (2). `old-coin` now reads "off a wreck". Research and sources: each region's `research/<region>/sources.md`, under "Preserving, tackle and finds off the hook".
      - The Cayes' ten zones that netted the island's own `reef-junk` and `lagoon-junk` now have tables of their own. The island's three tables (`reef-junk`, `lagoon-junk`, `beach-wrack`) are untouched, and so is a crate's beach-wrack pick.
      - The Kenai and the lake net tackle other anglers lost, not driftwood. A river fished that hard loses spoons, beads and flies.
      - Socorro's first errand still counts any river junk. Two pieces in eight are lures, what her words say the hotel boats leave.
    - **Freshness.**
      - A fish sells at full price for 24 hours from its catch (`KeptFish.at`). Then it sells at 60 percent for the next 24 hours, and at 40 percent after that, never less and never for nothing (`balance.economy.freshness`: `freshHours` 24, `stepHours` 24, `stale` [0.6, 0.4]). Fish never spoil or vanish.
      - A cooler adds 24 hours to the fresh window (`coolerHours`). Its description says so.
      - Preserved fish (smoked, salted or dried) keep their price, at `smokedMult` 1.6 times fresh, whatever their age. That includes a fish that was stale before it was cured.
      - **Why these numbers.** The plan's 60 and 40 percent are kept. Anyone who sells the day they fish loses nothing, so the fish coins an hour in `npm run sim` are identical everywhere. Holding fish is what costs. A full basket of twelve held overnight loses 40 percent of its worth, the price of 4.8 fresh fish. At the simulator's 100 to 240 catches an hour, that is 1.2 to 2.9 minutes of fishing, and 1.8 to 4.3 minutes for a basket two days old. That gives Delphine's words teeth without a countdown: the first pillar, chill, stays.
      - Orders and errands pay what they say, whatever the fish's age. An order's price is the deal, and errands that want fresh fish already say so (`sameDay`).
      - The market shows each fish's freshness ("Fresh for 9 h more", "Past its best, 60% of fresh", "Stale, 40% of fresh", or "Salted, keeps its price") and its price now. A line under the list explains the rule, built from the tuning. After the raft, the bag shows freshness too. The island has no market, so the rule changes nothing there.
      - **The grace period.** A save from an earlier build holds fish with no age the player knew about. Migration 7 gives every unsmoked fish in the basket and the larder `freshFrom`, the moment the save is first loaded. Each such fish counts its age from then, so it is fresh for a day from the update. It happens once: a fish caught later has no `freshFrom`, and loading again changes nothing. `tests/promises.test.ts` puts a five-day-old fish into every save fixture, including the phone save `v7-phone-rio-negro.txt` (which holds no fish of its own), and checks that it loads fresh, sells at full price, and goes stale on time.
    - **A smokehouse in each town** works as the island's rack does: put fish in, wait, collect them preserved into the larder (`station: 'cure'`, `Hotspot.cure`). Each is a hotspot on something painted that suits it, and its name, the word for its fish, its description and its sources are all content, so no code names a town.

      | Town | Hotspot | Fish come out | Opens after |
      | --- | --- | --- | --- |
      | Port Esperanza | Salting table 🧂, on the barrels at the fish market | Salted | Delphine's "Market day" (`delphine-1`), the errand that teaches same-day selling |
      | Porto Mariuá | Drying deck ☀️, the railed walk on the bank above the river | Salt-dried | Socorro's "What they leave" (`socorro-1`) |
      | Homer | Smokehouse 🔥, the grey shed at the end of the boardwalk | Smoked | The first sale in Alaska (`sold:alaska`) |

      - The Cayes and the river wait on an errand, not the first sale, because their first sale also opens the tackle shop, and each town introduces itself one door at a time (entries 86 and 88; `tests/port.test.ts`).
      - Each holds four fish for six hours (`balance.smokehouse`). Four fish cured gain at most 0.6 times the worth of four fish, small against 1,000 to 8,000 coins an hour. It is a choice, not a farm.
      - The island's rack is unchanged: it needs the drying rack and smokes in minutes (`balance.camp`). Clams and other molluscs are never hung, on the island or in town, as before.
      - Research: Ambergris Caye salted and sun-dried its catch for the Belize City market (Ambergris Today, read); pirarucu is opened into mantas, salted and dried in the sun, and has been traded so since the 1700s (Embrapa, Portal Amazônia, WWF); Alaska brines salmon and smokes it over alder (UAF Cooperative Extension, Alutiiq Museum).
    - **A float and a sinker in each tackle shop.** Each is cheap, bought once, and a little better than the island's coconut float (window +35%) and stone sinker (range +0.04), in the two numbers that exist (`float.windowBonus`, `sinker.rangeBonus`). Each float has its own colours on the water (`Item.tint`).

      | Shop | Float | Sinker |
      | --- | --- | --- |
      | Marisol's Tackle | Cork float, red over white: +40%, 12 coins | Split shot: +0.05, 8 coins |
      | Casa do Pescador | Balsa float, orange tip: +45%, 18 coins | Olive sinker (*chumbada oliva*): +0.06, 12 coins |
      | The Spit's tackle shop | Slip bobber, yellow top: +50%, 25 coins | Twist-on sinker: +0.07, 15 coins |

      - Buying one rigs it when it beats what is on the line. Before, a bought sinker was never rigged. The halibut weight (+0.01, kept for the bottom) now goes on only when the line has no sinker at all.
      - The gear ladder still validates, with the best sinker at +0.07 in its "opens" check (`content/ladder.ts`).
      - A buriti-pith float for the river was considered and dropped: no source was found for it.
    - **Saves: version 8** (migration 7, `MIGRATIONS[v](s, now)` now takes the load moment).
      - `KeptFish.freshFrom`: the grace period above. Without it, every fish already in a save would be days old at once, and a basket kept on Andy's phone would sell at 40 percent the moment the build landed.
      - `KeptFish.curedAt`: the town whose smokehouse cured a fish, so the larder and the market can say "Salted" or "Salt-dried" rather than "Smoked". Island fish have none and stay "Smoked".
      - `RackSlot.at`: the place a rack slot hangs in. With a rack in each town, a fish hung in Homer must not be collected at the island's camp, and it cures on Homer's clock (six hours), not the island's (minutes). Every slot in an older save was on the island's rack, so the migration sets `at: 'camp'`.
    - **Checks, before and after.**
      - `npm run sim` (fish coins an hour identical in every zone): what junk adds an hour is now printed (`junkValue`, an expectation that draws no dice). Totals change by −0.6 to +2.0 percent: the Town Pier +1.1 and +1.0, the patch reef +1.3, the mangrove creek +1.4, Porto Mariuá's moorings +1.9, the Spit's harbour floats +2.0, Kachemak Bay's bluffs +1.9; the Kenai −0.4 to −0.6, since its tackle is gear worth nothing at market. The island's Rocky Point and lagoon: 0.0.
      - `npm run pace`: identical, line for line (launch median 161 minutes, the bearing at 101).
      - `npm run golden`: every scene's state hash changes, because the save is version 8 with new fields. Five scenes (island, cayes, lure, river, night) play and draw exactly as before. **Alaska plays differently** (caught 121 to 114, said 4 to 11, lost 0 to 1, a different drawing), because the scene fishes the Spit and the Spit's junk table changed. Both runs hook their first junk 29 seconds in: the old table gave a crate there, the new one a glass float. A crate opens with three beach-wrack picks from the save's dice and a glass float draws none, so every roll after it differs. Put back for one run, the old table returns Alaska's play and drawing to the old hashes exactly. The 11 lines said are all "Something heavy. Not pulling back.", the line for hooking junk.
    - Tests: `tests/promises.test.ts`: the price by age and the floor, the cooler's extra day, selling at the aged price, preserved fish keeping theirs; the grace period on every save fixture, and rack slots migrating to the camp; one smokehouse per town, each opening, curing, scoped to its place and naming its fish, and the island's rack as before; no island material in any junk table off the island, and what junk is worth an hour; each shop's float and sinker, their tints, and buying them rigs them.

138. **The fish finder's big mark** (playtest note, 18 December 2026; Andy chose it on 20 December, call 5 of the plan in `docs/PROMISES.md`). This changes entry 70 in part. Andy asked whether the finder does anything beyond letting you catch new fish. It did three things. It opened four deep catfish across five spots on the Rio Negro (`minGear.requiresFinder`). While aiming, each zone's label added "finder: 3 kinds below, 1 new" (`finderText` in `scenes/fishing/draw.ts`). And it counted toward Augie's first errand in Alaska and the Voyager rank. Nothing it showed changed how you fish, though its description promises it "finds the deep holes where the giants lie". The note's ideas were marks under the boat to cast at, a legend's sign only the finder shows, work in every region that sells it, or pricing it as a key. Andy chose the second, as the plan's "big mark".
    - **The rule** is `finderBigMark` in `sim/catch.ts`, beside the counts (`finderReadout`). A zone shows the mark when a legend could take there right now: his four conditions about the water and the hour hold, *where*, *when*, *season* and *moon*. They are judged by `legendWaterHolds`, split out of `legendDimensionHolds`, so the bite and the mark read one definition of each.
      - His bait doesn't count. It is about the rig, not the water: the sonar sees him whatever is on the hook.
      - Out of his best months or his best time of day he can still take, at the cut chance (entries 99 and 132), but there is no mark. The mark is for his best times. It turns a long hunt, such as Old Gold's (about 1 strike in 200 out of season), into reading the water, rather than showing him everywhere he could ever be.
    - **Which fish.** Every record in `content/legendaries.json` counts, named fish included, and no code names one. Only the ones still in the water count: `legendsInWater` in `state/legends.ts`, which `rollBite` now reads too, so the mark never shows for a fish that can't take. A kept one shows nothing, and neither does a named fish nobody has told the player about yet. One let go is still out there and still shows.
    - **The look.** A small sonar arch: the crescent a big fish draws on a colour screen as it passes under the boat, thick on top and tapering to points, in the hot red-orange of a strong return. It breathes slowly, as the screen refreshes.
      - It sits in the zone's finder reading, after "finder:" and before the counts. A long label, such as "Lagoon mouth · out of range · finder: 8 kinds below, 8 new", runs off the edge of a narrow phone, and the mark has to stay on screen.
      - It has no words. It never says which fish, or why.
      - A first try, a red core in a yellow band, read as a little rainbow at 12 pixels and was dropped.
    - **No sound.** The finder's reading is drawn only while the thumb is aiming, and refreshes every three seconds. A sound would play on every aim, or need a memory of marks already heard, which would be new save state. It would also turn reading the water into an alert. The scene's sounds are for things that happen on the water, such as a bite, a sign or a duel; the mark is something you read.
    - **Unchanged:** the counts, the Rio's finder catches, Augie's errand, the Voyager rank, and the finder's description, which the mark now makes true. No save field changes.
    - **Golden.** `npm run golden` is identical on all six lines. No golden scenario carries a finder: the bot is given only its rig. The bot also presses, drags and releases in one frame, so the aim and its labels are never drawn. `rollBite` reading `legendsInWater` keeps the same legends in the same order, and every state hash is the same.
    - **Seen in the browser pane:** the lagoon, a finder aboard, noon on 15 October, rigged with a plug rather than Old Gold's popper. The arch shows on the lagoon mouth and nowhere else; at night, and without the finder, there is none.
    - Tests: `finder.test.ts`:
      - the rule, with a legend made up for the test: all four hold; each fails alone; out of his months or his hours, when he can still take; a rig that can't take him still marks; a legend with no hour, months or moon of his own; several legends;
      - every record in the content marks in his own zone and in no other;
      - the legends in the water: kept, let go, and a named fish before and after he is heard of;
      - the scene's reading at the lagoon mouth, with a finder aboard by day in October, against no finder, night, June and kept.

139. **The schooner's wreck is a place to fish, and her bell hangs in the museum** (call 6 of the plan in `docs/PROMISES.md`, decided by Andy on 20 December 2026). The note, moved here from `docs/PLAYTEST-NOTES.md`:
    - *The schooner is a big part of the story, but does it do anything?* (Claude's note, from looking into the sloop; Andy agreed it's a good point.) She is the raft man's turtling schooner, wrecked on the island's reef in 1946. In play she was three things. First, a station on Wreck Beach before the raft leaves, which only says "Too far to swim, and the current is wrong. With a real boat…", a promise nothing kept. Second, Mr Alvarez's fourth errand, "The wreck": go back to Wreck Beach and see her. Third, Castillo's fourth errand: bring up her bell from the weed. She was never a place to fish, and the bell did nothing once it was handed over. The ideas were to keep the "real boat" promise with a spot the skiff reaches, to put the bell where it is seen, or at the least to cut the line.
    - **The place.** `the-wreck` is a spot in the island region, on the island's map at (0.22, 0.86), where the map's painting already shows a hull on the reef. It runs on the island's clock, as the island's other places do.
      - It opens with `flag launched` and `boat` tier 1. The skiff and the sloop reach her, because their `waters` include the island. The raft, the canoe, the riverboat, the bay skiff and the drift boat do not.
      - Before the raft she is off the map, as a place shut by a flag is. After the raft, without a boat that reaches her, she is on the map and shut, with the boatyard's reason (`lockReason`). The skiff's description now names her.
      - The castaway has a thought on first arriving (`the-wreck`, order 45). It is the island's first thought that only a boat reaches, so the pre-raft playthrough in `tests/thoughts.test.ts` leaves out a thought whose every `when` needs such a place.
      - **Unchanged:** the station's words. (Wreck Beach's daily salvage was left alone here too, until entry 141 removed it.) The station shows only before the raft, which can't reach her, so "With a real boat…" is now a promise the skiff keeps.
    - **Three zones**, each a third of a cast wide, over twice entry 133's 0.15:

      | Zone | From | Cover | Junk |
      | --- | --- | --- | --- |
      | The sand, a sight zone: "White sand beside her, scattered with her planks." | 0 | none | 3% |
      | The hold: "Her ribs, and the dark of her open hold." | 0.34 | timber on both sides, pull 1.4 | 5% |
      | The bow: "Her bow, up on the coral and wrapped in weed." | 0.67 | reef on the right, pull 1.2 | 3% |

      - Junk is `wreck-junk`: sea glass 3, old coin 2, message bottle 2. These are finds to sell, never materials, as everywhere after the raft (entry 137).
    - **The fish**, 15 occurrences in `content/occurrences/the-wreck.json`. Every species is already in the game, and every one but the goliath already lived on the island:

      | Zone | Common | Uncommon | Rare | Epic |
      | --- | --- | --- | --- | --- |
      | The sand | French grunt; southern stingray (a sighting) | mutton snapper | permit (sight only) | |
      | The hold | schoolmaster, French grunt, squirrelfish | spotted moray | mutton snapper, Nassau grouper (release only, as its record says), dog snapper | cubera snapper, goliath grouper |
      | The bow | yellowtail snapper, schoolmaster | bar jack (lures only), great barracuda | | cubera snapper |

      - Each cites a FishBase summary or a Florida Museum profile, accessed 20 December 2026, with the phrase it rests on. Wrecks are named for the goliath ("caves, wrecks, and ledges"), the permit and the cubera. The others stand on reefs, shelter or sand, and their notes say which part of her stands for what.
      - Two water events: a school in the hold (schoolmaster and French grunt ×3) and nervous water at the bow (great barracuda and bar jack ×3). No source says a wreck gathers baitfish, so both cite the species' own behaviour and say they are the game's reading.
      - One taker: the goliath, in the hold, takes hooked fish of 20 to 70 cm (`perS` 0.003). Stevely and Fluech (2011, Florida Sea Grant SGEF-179) say goliath "opportunistically prey upon hooked or speared fish", and that they spawn on wrecks. Koenig, Coleman and Malinowski (2020, *Fisheries* 45(1)) report anglers' complaints of goliath taking hooked fish off wrecks.
    - **The numbers.** Coins an hour from `npm run sim`, seed 1, at 10:00 Belize time, January and June (one figure where they match), 8,000 casts:

      | Rig | The sand | The hold | The bow |
      | --- | --- | --- | --- |
      | deckhand | 2,674 / 3,552 | 2,360 / 2,484 | 2,286 / 2,375 |
      | angler-crab | 1,961 / 2,483 | 1,923 / 1,932 | 1,870 / 1,917 |
      | skipper | 5,498 / 5,885 | 2,754 / 3,007 | 3,904 / 3,896 |
      | skipper-plug | 0 | 0 | 2,553 |
      | offshore-live | 5,365 / 5,734 | 3,026 / 3,036 | 4,681 / 4,553 |
      | master-live | 5,084 / 5,414 | 3,257 / 2,987 | 4,619 / 4,556 |

      - Beside her, on the same runs: Rocky Point on the deckhand rig makes 1,919 to 3,116 and on the skipper rig up to 5,179 at the drop-off. The patch reef makes 4,670 to 4,790 on the deckhand rig and 6,077 to 8,694 on the big rigs. The Cut's channel mouth makes 4,542 to 5,169, and the mangrove creek 2,534 to 5,315. So she sits a little above Rocky Point and below the patch reef: a reason to go back to the island, not a better place than the Cayes.
      - What bites, in January. On the deckhand rig, the sand is French grunt 62% and mutton snapper 38%. The hold is six kinds, led by schoolmaster at 66%. The bow is schoolmaster 59% and yellowtail 41%. On the skipper rig, the sand is all mutton snapper. The hold is mutton snapper 38%, Nassau grouper 34%, dog snapper 16%, cubera 6% and goliath 5%, with 1.9 fish an hour lost to the goliath. The bow is great barracuda 97% and cubera 3%.
      - **Tuning.** At first the hold on live bait made 1,439 / 1,023 coins an hour, because 60% of its bites were the Nassau grouper, which can only be let go. Cubera now use the hold as well as the bow, and mutton snapper is rare in the hold, as at Rocky Point's reef edge. The bow on the deckhand rig was all yellowtail. Schoolmaster now use it too, as their source has them over coral reefs.
    - **The island gains a kind.** The goliath is the island's 19th kind for the wing, and its third epic.
      - A finished island wing opens again, under entry 127's rule. Finishing it again pays nothing twice, and Castillo has a word for it (`wing-again-castaway-island`, which waits on Mr Alvarez's "The wreck" so the player knows her).
      - The island's wing letter still pays 720 coins, as written for 18 kinds. Likewise the Cayes' letter stayed at 1,200 when the Drop added kinds. `tests/legends.test.ts` now reads the letter's own reward.
      - The island's "every animal" badge is counted live, so it now wants a goliath too. A player who had earned it loses it until they record one. Andy's phone save has a goliath and keeps the badge.
      - Before the raft, the island's field guide lists the wreck as somewhere not yet visited, as it does any place in a region the player has not reached.
    - **The bell, seen.** It hangs in the Cayes wing, shown beside the jars with a line on what it is, once Castillo has it (castillo-4 done). Nothing in the engine could show a thing that is not a specimen, so the region gains `exhibits` (item, `when`, `about`). It reuses the one condition language. `exhibitsOnShow` in `state/museum.ts` reads it, and the museum draws it after the wing's jars. An exhibit never counts toward a wing. The validator wants a real item and a non-empty `when`, or the bell would be on show before it was handed over.
    - **Tobias goes to see it.** He has a remark (`the-bell`, priority 9, once), heard the next time he is opened after the tin's errand (castillo-5). A remark is the engine's way for a person to have news; there is no condition for "has seen a wing", and adding one would need new save state. Waiting for the tin keeps it from cutting across the errand that sends the player to him, and Castillo has said he has not been inside the museum since it opened.
    - **The words**, all checked with `npm run lint:writing` (clean: 41 likely sayings, as before):
      - Tobias: "I climb the hill today, boy, in a clean shirt. First time I go through Abena’s door." / "Papa’s bell, hanging by Papa’s room. Every Sunday of his life the church bell call him, and he go out to the Cut instead." / "Bell ring, man on watch. Bell quiet, man come home." The castaway thinks: "Then he asked what bait I had on, and said it was wrong. It was not, but I changed it anyway."
      - Castillo, when the island wing is whole again: "The island wing is whole again, with a jar it never had: a goliath grouper, the kind that lives in the schooner’s hold." / "I had the jar made in Belize City. It came on the bus in a crate, and the driver asked me what on earth it was for."
      - The castaway, arriving: "Close up, she is bigger than she looked from the beach. Ribs, planking, and her bow still up on the coral where the sea left her." / "Fish go in and out of her hold like people through a door. I came off this island on a raft; she never did."
      - The bell's label: "The schooner’s bell, brought up from the weed by her bow, where it had lain since she struck. It hangs by the door of the raft man’s room, and nobody rings it."
      - The water events' first lines: "Her hold is full of fish: yellow-finned snapper and striped grunts in their hundreds, hanging in the shade between her ribs." and "Little fish are crowding into the lee of her bow, so thick the water there looks grey. Something long keeps sliding past them."
      - The place: "The schooner lies where the reef stopped her, her bow up on the coral and her hold open to the sea. Fish live in her now."
      - **Andy's changes** (21 December 2026). The label said "the door of his room". On a museum label, "his" doesn't say whose, so it names the raft man. Castillo's line said "one jar more than he ever filled", but the raft man never filled jars, so the wing has "a jar it never had".
      - **The bell stays where it is found:** on Wreck Beach, by Castillo's errand, as before (Andy, 21 December). Bringing it up at the wreck's bow was the other choice.
    - **Art.** Andy's painting of her is in, with the eleven items entry 137 added: three floats, three sinkers and five wash-ups (21 December 2026; hers is the edit of 22 December). She is seen from a skiff anchored on the sand, as the Drop is seen from a deck.
      - Her horizon measures 0.2675 of the way down in both versions, so the top of her `waterPolygon` stays at 0.27.
      - **The first try stood too far out of the water**, and floats cast into the hold came to rest on her deck, planking and ribs. A lower water line only moved the fault to the bow, and the zones are tuned, so the painting went back for an edit that raised the sea in her. Now only her bow, the foredeck, the mast stump, the hanging weed and five rib tips stand clear. The share of landing spots on something above water (an even grid at phone size, over outlines traced by hand, so give or take a few points), with the middle third of the screen in brackets:

        | Zone | First try, her timbers | Edit, her timbers and weed | Edit, with the live coral |
        | --- | --- | --- | --- |
        | The sand | 11% (5%) | 0% (0%) | 1% (0%) |
        | The hold | 66% (82%) | 7% (2%) | 16% (2%) |
        | The bow | 22% (9%) | 19% (2%) | 19% (2%) |

      - What is left is at the right: her foredeck in the bow's band, and the coral heads in the hold's. A long cast to that side can still set the float on the boards, and a fish hooked at the bow can cross them. In 30 fights played in each zone, a hooked fish was over her timbers for none of the time in the hold (69% with the first try) and 2% at the bow (28%).
      - `openWater` keeps the two water events off her bow and the coral. With the hold under water it is wider: the school shows from 0.13 to 0.61 of the way across, and the nervous water from 0.22 to 0.58, just short of her mast.
      - `scene.look` describes her as she is painted.
    - **Checks.** `npm run golden` and `npm run pace` are identical to before, line for line: no golden scene and no pre-raft play reaches her. Seen in the browser pane: her pin on the island map, on the painted hull; the scene with its three zone tags; the thought on arriving; the bell in the Cayes wing. No save field changes.
    - Tests: `tests/wreck.test.ts`:
      - which boats reach her, before and after the raft;
      - her zones, widths, cover, fish and sources, and the goliath taking fish in the hold;
      - the simulator landing a goliath in the hold;
      - the island wing gaining the goliath;
      - the thought once;
      - the bell on show only after castillo-4, only in the Cayes wing, never as a jar, and the validator's two errors;
      - Tobias's remark only after the tin, once, and Castillo's;
      - Andy's phone save: her open, the island wing whole, the bell on show and Tobias's word waiting.

## The fly prototype's verdict (20 December 2026)

140. **No to fly fishing: the toy is removed, and the Great Barrier Reef is the next region** (Andy, 20 December 2026, after two rounds of the toy on his phone). The fly prototype (entry 136) asked one question before a region was built on it: is drifting a dry fly with one thumb, on a phone, fun? The answer is no. The brief's own table (`docs/archive/FLY-PROTOTYPE.md`) says what follows a "no": the toy comes off the site, and the Great Barrier Reef comes next. Andy's notes on the toy, moved here from `docs/PLAYTEST-NOTES.md`, where they sat under "Fly prototype" with the brief's four questions (can he see the drag without being told; does a good drift feel like his doing; do the rise and the pause before the strike make his heart jump; would he fish this way for an hour next to bait and lure):
    - *No idea what to do* (first try). Andy didn't know what he was trying to do, or what "mend" and "lift" meant. The toy assumed you know fly fishing. Its only hint, "Flick up to mend · tap to lift", was the sport's own jargon. Nothing said that the trout face upstream waiting for food, that the fly should float down to one like a real insect, or that the curve the fast water pulls into the line is what spoils the drift. The brief asked for no lesson cards, so that refusals would teach drag, and that only works once you know what you're looking at. He played it again after a plain explanation in chat.
    - *"This sucks"* (second try, after the explanation). "man this SUCKS i do not enjoy it. i have not been able to catch a single fish, there seems to be a .0001 second window when its right to hook them". He landed nothing. Offered the choice between calling it and one forgiving round, he chose the round: the brief's "Almost". It went live as v0.4.0 (`2bd3e2b`).
    - *Verdict after round two: no.* "yeah its a no from me dawg, i think we're out on fly fishing".
    - **Why round one failed: the strike rule.** The window was really 0.9 seconds, but it opened half a second after the take, and a person taps as the trout moves, before it reaches the fly. That tap was "Too quick", and the trout left for 40 seconds. A trout coming up to refuse looked like one coming up to take, so the tap failed there too. The right moment was a second or more after the fish first moved, and every earlier tap lost it. The brief took the pause from real fly fishing ("wait a second with big browns"). The simulated anglers struck perfectly, so no check tried a person's timing, and the panel could not fix it: a pause of zero still counted a tap during the rise as early.
    - **Why round two failed: fly fishing itself.** Round two fixed the hook (entry 136): a tap hooked from the moment a trout started up, a miss cost nothing, a ring, a note and a buzz said when, and the words were plain. With all that, the toy still was not fun for him. The verdict is on the sport as a one-thumb game, not on a number, so there is no third round.
    - **What carries over.** A new way to fish needs a person's timing in its checks from the start, not only bots that act perfectly (round two's `humanTap` was that check, added too late). And a player who has never done the real thing needs plain words from the first cast.
    - **Removed:** `fly.html`; `src/toys/` (the toy's scene, drawing, sound, tuning panel and entry), the only toy there was; the drift model `src/sim/drift.ts`; `tests/drift.test.ts` and `tests/fly-toy.test.ts`; `scripts/fly-sim.ts` and `npm run fly:sim`; the `fly` input in `vite.config.ts`, which goes back to building `index.html` alone; the `fly` block of `content/balance.json` and `FlyTuning` in `src/content/schema.ts`; and the `src/toys/` layer in `docs/ARCHITECTURE.md`. The brief is in `docs/archive/`.
    - **Kept:** everything in the game. The `salmon-fly` lure, the occurrences that favour a fly, and lure fishing are as they were, and `npm run golden` is identical. The note in `.claude/napkin.md` on keeping the service worker stable stays, since it holds for the game too. Without the toy's script the built files change, so phones fetch the game once more after the next deploy.
    - **The next region is the Great Barrier Reef,** already region 4 on the roadmap in `docs/SPEC.md`, so the spec does not change. Its signature is settled when its planning starts. Real tides are the likely one: Alaska's fishing design left the tide to the moon and said "Tide waits for the Great Barrier Reef" (entry 112).

## The guide's place and the wreck's dot (22 December 2026)

141. **Going back in the guide keeps your place, and the "Wreck salvage" dot leaves Wreck Beach.** Two of Andy's notes from play, 22 December 2026:
    - *Going back in the guide loses your place.* "very minor, but it would be nice if, when youre in the guide and open up a particular species and then hit back, it takes you to the same place you were in the guide, not back to the top again".
      - **Why it happened.** A species page takes the place of the list's whole sheet, so the list's scrolling box was thrown away, and "‹ All entries" made a new one at the top. The region, the tab and the "What do I know?" choices were kept; only the scroll was lost.
      - **Now** `GuidePanel` notes how far down the list is when a species opens, and puts it back before the screen is drawn, so the top never flashes. It works in "Every animal" and in "What do I know?". `Sheet` takes an optional `bodyRef` for this; no other panel passes one.
      - A species page opens at its own top. Closing the guide forgets the place.
      - **Another region or tab starts at the top.** Before, it did so only by chance: the same box stayed on the screen, so changing the region 1,500 px down the list left you 1,500 px down the next one.
      - The tests run in Node, with no page to scroll, so this was checked in the browser pane at 375 × 812, on Andy's phone save. In the three regions it has reached, and in both tabs, about two thirds of the way down and at the very bottom, the position was the same number before and after, and already right when the list came back.
    - *The wreck's dot on Wreck Beach.* "the wreck dot on wreck beach may be superfluous now?".
      - **It was.** The dot dates from when the wreck was not a place (entry 21), and entry 139 left it alone. It showed only after the raft, when only a boat that also reaches the wreck brings you back to the beach.
      - **What goes with it:** three finds a day of old coins, sea glass, rope and canvas, worth about 60 coins. Nothing replaces them. The wreck's own junk already gives the coins and the glass, and rope and canvas are only for the raft.
      - **What stays:** the station before the raft ("Too far to swim, and the current is wrong. With a real boat…"), which sets the wreck up, and the bell in the weed for Castillo's errand, which Andy chose to leave there (entry 139). Mr Alvarez's "The wreck" is a visit to the beach, and is still done on arriving.
      - **Saves.** A save can hold the dot's last stock (`nodes['beach/wreck-salvage']`; Andy's phone save does). Nothing reads a node but its own hotspot, so the key is left where it is, with no migration. `tests/saves.test.ts` lists it as a removed spot, so any other unknown spot in a save still fails.
    - **Checks.** `npm run golden` and `npm run pace` are identical to before.
    - Tests, in `tests/wreck.test.ts`: the station before the raft; no station and no salvage after it; the bell for Castillo's errand; Mr Alvarez's errand; Andy's phone save on the beach, where the old stock gives nothing.

## Region 4: the Great Barrier Reef (planning, 22 December 2026)

142. **The reef's framing** (Andy's answers of 22 December 2026, on `docs/REEF-PLAN.md` section 3). Nothing is built yet, and the facts behind these calls are still to be checked by the research dossier.
    - **The anchor is a lightly fictional Cooktown,** with a fishing wharf, a barramundi river and the marlin grounds offshore.
    - **The signature is real tides,** by the hour, with a no-take line beside them. A tide means high or low for that day, not a fixed depth, and nothing may need one particular tide. Tides are tried on one rough place before the region is built on them.
    - **The theme is what you leave alone.** The first line of the castaway's own list is the turtles, something to see and not catch. A letter from Tobias about his father's turtling days brings the castaway there, and gives Alaska its reason to go on.
    - **The legend is a giant trevally, the Boundary Rider,** who lives inside the no-take line and crosses it to hunt. The named fish are Reg, a barramundi who has been female for years, and a tagged marlin with a number instead of a name.
    - **The cast is five:** a retired reef pilot, a sea ranger, a reef line fisher, the publican, and a rich sport fisher. The ranger is Guugu Yimithirr, written through her work and only from public sources, with no ceremony and no invented words or customs. If the game ever goes much wider than Andy, someone from that community should read her.
    - **The rich sport fisher is Andy's idea,** a new kind of character: a rival. His name is on every line of the pub's blackboard of biggest fish, and the player can take the lines off him one at a time. The spec says "Compete against yourself" and "No leaderboards" (section 2). This bends it on purpose, for one invented man: his marks are fixed sizes, there is no clock, he takes nothing from the player, and he can be ignored. If playing against him feels like a chore, the blackboard goes and he stays.
    - **The closures are real.** Barramundi can't be fished for from November to January, and reef fish close for five days around the new moon in October and in November. A new arrival in any month must still find a full region.
    - **Left out:** weather, and trolling as a new skill.
    - **The writing waits** until Andy has played some of Alaska. Research and the tide trial do not.

143. **A tide trial tests the reef's signature before the region is built on it** (22 December 2026). Entry 142 settled real tides as the signature, to be tried on one rough place first. The question for Andy is whether the tide makes him want to come back and see the place at another state of the water, or feels like homework. The answer comes from a page outside the game, `tide.html`, linked from nowhere in it. His notes go under "Tide trial" in `docs/PLAYTEST-NOTES.md`.
    - **What each verdict leads to.** *Yes*: the reef is built on it, and `src/sim/tide.ts` carries over. *Almost*: one more round on this page. *No*: the page comes off the site and the signature is rethought.
    - **The page.** One coral flat at Cooktown, on the real clock there. Casting, the bite and the fight are the game's own. The scenery is drawn in code, and the fish are Caribbean ones already in the game, standing in for the reef's.

      | Water | What it looks like | How it fishes |
      | --- | --- | --- |
      | Low | Bare coral, five pools, a strip of sea past the rim | Small fish in the pools, quick to bite. Bigger ones past the rim. Creatures in the pools to tap: five of seven at each low |
      | Rising | A white edge of water creeping in | Big fish follow the edge up, slow to bite and nearly always a fight. A nurse shark or a ray may pass |
      | High | Water over everything | A mix of fish all over, quick to bite. A turtle may pass |
      | Falling | Streams off the coral, white water through a gap in the rim | The best of it: big fish wait outside the gap. Slower, smaller fish on what is left of the flat |

      A cast aimed at dry ground goes to the nearest water, so there is always somewhere to cast.
    - **The buttons** move the clock one hour, to the next high or low, to the same time tomorrow, or back to now, and only with the line in. One line says what the water is doing, such as "Going out. Low at 3:50 pm, rising after." The words "neap", "spring", "ebb" and "flood" appear nowhere, and a test holds the line to its eight forms.
    - **The tide model** is `src/sim/tide.ts`, pure, made to carry into the real build. Seven waves about a mean level, fitted to the 8,688 hourly heights for Cooktown in [Maritime Safety Queensland's 2026 tide book](https://www.msq.qld.gov.au/_/media/tmronline/msqinternet/msqfiles/home/tides/2026-bluebook/bluebook-2026-cairns---cooktown.pdf).
      - Against those heights it is typically 8 cm out, and 27 cm at worst. Fitted on some months and checked on the others, it is as good.
      - Against 1,369 published highs and lows, the time is typically 7 minutes out, and within 22 minutes nine times in ten.
      - Against Cairns' six published king tides of January and February 2026, moved to Cooktown, it is within 10 minutes and 11 cm.
      - **Corrected from the brief:** Cooktown's high water comes 9 to 19 minutes before Cairns', not 2. The heights are 0.92 of Cairns', as the brief had them. The waves do not all peak together, as the brief's rough model assumed: that model was typically 22 minutes and 35 cm out.
      - The moon's 18.6-year swing changes the waves slowly, so the figures want a refit every few years.
    - **A state is read against the tide's own high and low,** never a fixed depth: low is the bottom 15% of the way between them, high the top 15%, and rising and falling what is between.
    - **The longest waits** (`npx tsx scripts/tide-waits.ts`). Someone plays one hour a day, always the same hour, all through 2027. The figure is the most days they go without at least 15 minutes of a state. "Typical" is the middle one of the 24 start hours.

      | | Low | Rising | High | Falling |
      | --- | --- | --- | --- | --- |
      | The real tide: typical hour | 15 | 16 | 16 | 15 |
      | The real tide: worst hour | 73 (8 pm) | 102 (10 pm) | 45 (2 am) | 45 (5 pm) |
      | Only its twice-a-day part: typical, worst | 14, 29 | 14, 29 | 14, 29 | 14, 29 |
      | Fixed depths, dry below 0.75 m and covered above 2.45 m: typical | 192 | 13 | 192 | 13 |

      - The hours are Cooktown's. With the real tide 2, 4, 1 and 1 of the 24 start hours wait more than a month. In 2028 the worst are 45, 74, 74 and 45 days.
      - The plan's rough figures (14 days for low, 29 for the rest) match the twice-a-day part alone. The real tide also has a once-a-day part, which holds the water in one state at some hours for weeks.
      - With fixed depths, some hours never see the flat dry in the whole year.
    - **Left for the real build: which tide to use.** The trial runs on the real one. The twice-a-day part alone caps every wait at about a month, but its highs and lows are typically 26 minutes from the real ones, and one in ten is more than 68. The real tide can be checked against a tide table, and the long waits fall on a few hours only. Nothing may need one particular tide either way (entry 142).
    - **A change of water waits for the line,** in the shared engine. `Engine` rebuilt the fishing whenever a place's zones changed, which with tides would end a fight halfway through. Now it holds the change until the scene is idle, through the fight and the catch card. The game gains the same: a fight across the turn of a month on the Rio Negro is no longer cut off. `npm run golden` is identical.
    - **What the engine gained for the page.** `Engine` takes the parts of the store it uses (`SceneStore`), and optionally its own fishing class and painter (`EngineParts`). The game passes neither. `sky` is exported from `placeholder.ts`.
    - **Hard limits kept.**
      - The page makes no `Store` and touches neither IndexedDB nor localStorage. Its state is made in memory and is gone when it closes. A test walks every module the page loads and fails if one is `state/store.ts`, `platform/storage.ts` or in `ui/`, or names browser storage. In the browser, with a save in place, a session of fishing at all four waters made no storage calls and left the save byte for byte the same.
      - The layer rule is looser than the fly toy's (entry 136), which kept out of `src/state/` altogether. The fishing scene itself runs on the state layer's reducers, so a page that reuses it has to load them.
      - `content/` is unchanged. The flat, its fish and its rod are built in memory in `src/toys/tide/trial.ts`.
      - As with the fly toy, the version and date on the opening card are set by hand, so the service worker changes only when code does. It precaches the page's script (25 kB) with the game.
    - Tests: `tide.test.ts` (10: the model against the published figures, the order of the states, every state every day, the waits), `engine.test.ts` (3: a change waits for a bait and for a fight, and happens at once with the line in) and `tide-trial.test.ts` (17: every cast lands in water, fish landed near and far at each water by a thumb with a person's timing, the turn during a fight, the buttons, the words, the save). With the old engine rule put back, two of the three engine tests fail.

144. **Yes to the tides, and five of the research's six calls** (Andy, 25 December 2026). Nothing is built into the game yet.
    - **The tide trial's verdict: yes.** "tides seem cool, im into the mechanic. i would definitely want to come back, casting a fighting are fine." The reef is built on real tides, and `src/sim/tide.ts` carries over (entry 143). The questions that sat under "Tide trial" in `docs/PLAYTEST-NOTES.md` are answered and gone from there. Which tide to use, the real one or the simpler one with shorter waits, is still open.
    - **The theme** was "what you leave alone" and is now "what isn't yours to take without asking". People there take turtles lawfully, under their own rules. The wrong in 1770 was taking without asking and refusing to share.
    - **Tobias's letter promises a turtle, not a nest.** They come ashore only from about October to April, so the scene has two true versions: on the sand in the season, and in the water beside the cay the rest of the year.
    - **The reef on the line and the closed cay get invented names,** and the game does not say whose country they are. The ranger says once that the next stretch is someone else's.
    - **The wharf's thief is a giant Queensland groper.** She takes hooked fish and can never be fished for.
    - **The crocodile is only ever seen.** It is not a taker, as the plan first had it, and never a joke.
    - **No reader.** The research advised finding a Guugu Yimithirr reader before the writing. Andy: "that seems unnecessary for this little game mostly made for me". The rest of entry 142 on the ranger stands: her work, public sources, no ceremony, no invented words or customs.
    - **Facts corrected in the plan from the dossier:** the marlin club stopped killing in 2005, not 2006; the 64,000 turtles were in the water at one time, not a season's count; herring at the wharf, not sardines; closed seasons for black jewfish and Spanish mackerel; the outer strips where trolling is banned from January to August.
    - **Tide pooling is Andy's idea and is not decided.** The proposal is in `docs/REEF-PLAN.md`, section 4.

145. **A tide pool round on the tide page** (25 December 2026). Tide pooling is Andy's idea (entry 144) and the plan sketches it (`docs/REEF-PLAN.md`, section 4). This tries it on `tide.html` before anyone sources or paints 24 animals. The question is whether looking into a pool is fun on a phone with one thumb, and whether a notebook page with blanks makes him want the next low tide. His notes go under "Tide pools" in `docs/PLAYTEST-NOTES.md`.
    - **What each verdict leads to.** *Yes to both*: the pools go into the reef's plan, and the animals are sourced and painted. *Looking is fun, the notebook isn't*: the pools stay as something to do at low water, with fewer animals. *Looking isn't fun*: the idea goes, and low water is for fishing.
    - **A close look.** At low water a tap on a pool crouches over it, and it fills the screen, two screens wide. Your shadow has sent everything into hiding. Hold still and the animals come out over 2 to 7 seconds, bold ones first. Dragging looks along the pool and sends the shy ones back in. A tap on one draws it, with its name and one true line. There is no timer, no score and nothing to lose, and whatever hides comes back out. "Stand up" is always at the bottom left.
    - **A tap on an animal in sight always counts.** It is settled when the finger goes down. It may be 30 pixels off the body, slide 30 pixels, last as long as it likes, or come up to 0.45 seconds after the animal has gone. Only a longer drag moves you.
    - **Nothing is touched.** Nothing in a pool can be caught, gathered or turned over.
    - **Who is out** is `whoIsOut` in `src/sim/pools.ts`, pure, made to carry into the real build. Three or four at each low, and the same ones if you leave and come back. Day or night, how low the tide goes and which pool make an animal likelier, never impossible. One you haven't drawn is twice as likely to be picked.
      - **Somebody is in every pool you can look into.** An empty pool would teach people to stop looking. So most pools hold one animal, and some two.
      - Drawing an animal doesn't change who is out until the next low.
    - **The outer pool** stands bare only when a low goes under 0.83 m, which a third of 2027's lows do. The longest run of lows without it is 22, about 11 days. At Cooktown those very low tides change sides with the year: in 2027 every one from May to July is by day, and every one in January, November and December is after dark. From late December 2026 the first by day is on 19 February.
    - **How long the page takes to fill** (`npx tsx scripts/pool-odds.ts`, the middle one of 200 made-up players):

      | Who | Half | Nine | All twelve |
      | --- | --- | --- | --- |
      | One low after another, as on the page | 2 lows | 4 lows | 7 lows |
      | One look a day, at noon or 4 pm | 5 to 7 days | 8 to 11 days | 5 to 6 weeks |
      | One look a day, at 8 am or 8 pm | 3 to 5 weeks | 8 to 9 weeks | 6 months |
      | Three looks a day | 4 days | 7 days | 3 weeks |

      A look counts only when the pools are bare at that hour. The 8 am and 8 pm rows are the ones to worry about in the real build.
    - **The twelve,** three to a pool: lollyfish, Picasso triggerfish and textile cone (sand); small giant clam, white-spotted hermit crab and brittle star (coral); day octopus, epaulette shark and reef stonefish (deep); blue sea star, peacock mantis shrimp and starry moray (outer). Each one's sources are beside its line in `src/toys/tide/animals.ts`. Those marked "(summary)" refuse automated reading and were seen only as a search engine's summary, so read them again before a line goes into the game.
      - The stonefish is the one meant to be hard: it is always in plain sight and looks like a rock.
      - **Left out:** the banded coral shrimp lives below the tide line. Pages disagree on how deep the tiger cowrie lives and when it is active. The Spanish dancer, the decorator crab, the blue-ringed octopus and the sea hare could not be firmly sourced for a pool like this one, or weren't needed.
    - **Added beyond the brief.**
      - Each blank in the notebook says where its animal is likeliest, such as "Deep pool, after dark". A bare question mark gave no reason to choose one low over another.
      - At low water each pool has its name on it, with a tick once everyone in it is drawn.
      - The two small far pools are puddles with nobody in them, and say so. They can still be fished.
      - Small fish drift in every pool. They are the first sign that the water is settling, and are not in the notebook.
    - **The clock.** "Next low" and "Next high" each say when, and the low says if it will be dark or very low. The opening card can go straight to the next low. A tap on a pool while the clock runs is kept, with a ring round the pool, and opens it when the clock stops. A tap on a pool under water says when it will be bare.
    - **After dark** you look by torchlight, and every hiding place is inside the beam.
    - **Limits kept.** `content/`, `src/scenes/` and the save are untouched, and `npm run golden` is identical. The animals are drawn in code. The notebook is in memory, and the page says it forgets. A full sitting in the browser, eight lows and all twelve drawn, made no storage calls.
    - Tests: `pools.test.ts` (15: who is out, and a person's taps on every animal, late, off the mark and sliding) and `tide-trial.test.ts` (now 23). Making slides count as movement, dropping late taps, or letting a drawing change who is out each fail a test.

## A legend's odds, and the ribbon (25 December 2026)

146. **A legend has one chance on every cast, and it climbs; the "New species" ribbon is whole again** (two playtest notes of 25 December 2026; Andy: "Start the fixes"). This changes entries 99, 100, 102 and 132 in part. Andy had cast a popper for Old Gold more than 500 times without a take. Hooking him once is the only way to the list's fourth line, and so to Alaska.
    - **What was wrong.** The spec said "each cast has his chance". The code gave him one for each *bite*, in the zone the lure was in as something struck. On bait nearly every cast ends in a bite, so the two were close. A popper crosses Old Gold's water, the far edge of the lagoon, in about two seconds, and something struck there on 1 cast in 5. Out of season that made his chance about 1 cast in 1,000, not 1 in 200.
    - **One draw a cast.** `drawLegend` in `state/legends.ts` gives each legend who could take here one draw on each cast fished in his water, whether or not anything else bites. It is one rule for every legend and named fish, with no id in code.
      - *On a lure*, the draw comes the first moment the lure is worked in his zone at a speed that fishes. If he is coming, he takes at a random point between there and the end of his water, so it looks like any strike. Nothing else comes near the lure meanwhile, and a follow turns into the take. A lure that falls short, or lies where it fell, is no cast of his.
      - *On bait*, the draw is the cast's first bite. A bait wound in before anything takes it is not counted. A second bite on the same cast, after a nibble or a missed strike, gives him no second draw, as it used to.
      - *On a fish cast to by sight*, its take is the cast's bite. If he comes instead, the fish bolts. No water has both today, so a test covers it with a made-up legend.
      - Two legends in one water each have their own draw and their own count.
    - **The chance climbs.** For the first 100 casts it is his own. After that each cast adds 0.08 points, and a fifth of that out of his hour, until it reaches his best. It never makes him take in the wrong water, on the wrong bait or at the wrong moon. The count starts again once he is hooked, so after a lost fish his chance is his own again, never less. A strike missed leaves the count as it was.
      - *Why a fifth out of his hour.* Fishing only at the wrong hour still brings him, in an hour or two at most for nine players in ten on a lure or live bait. The "when" clue is still worth having: without it the hunt takes about half as long again out of season, and about ten times as long in it.
    - **His best chance is by method, not one number** (`balance.legends.chance`): 5% on a lure, 12% on bait, 6.5% for a named fish. It was 10% a bite, and 5% for a named fish. `spawn.chancePerCast` said the same in every record and is gone, with `legendaryChance`.
      - *A lure at 5%, not 10%.* A lure cast lasts 10 to 15 seconds and a bait cast 20 to 45. With every cast now counting, 10% would bring Old Gold in two minutes in his season. The aim was 3 to 7. At 5% he is still quicker than he was.
      - *Bait at 12% and named fish at 6.5%.* The old rule gave some bait casts two or three draws. A little more on the one draw makes up for the ones lost, so nobody's legend is harder than it was.
    - **Measured** in the real scene with the new `npm run legend-odds`, which plays `Fishing` from the phone save, nonstop. Casts, and minutes of them, until half of players have him, and until nine in ten do:

      | Hunt | Before: half | Before: nine in ten | Now: half | Now: nine in ten |
      | --- | --- | --- | --- | --- |
      | Old Gold on a popper, December, day | 704 (145 min) | 2,331 (481 min) | 130 (27 min) | 169 (35 min) |
      | The same with the button held down | 1,434 (249 min) | 4,746 (824 min) | 130 (22 min) | 169 (29 min) |
      | Old Gold, December, night | 33,138 (138 h) | 110,063 (457 h) | 191 (47 min) | 268 (66 min) |
      | Old Gold, October, day (his best) | 34 (7 min) | 108 (22 min) | 14 (3 min) | 45 (9 min) |
      | Old Gold, October, night | 1,455 (363 min) | 4,817 (20 h) | 160 (40 min) | 245 (61 min) |
      | Old Ironjaw on a spoon, July, day | 810 (203 min) | 2,681 (673 min) | 130 (32 min) | 169 (42 min) |
      | Old Ironjaw, July, night | 24,506 (100 h) | 81,392 (333 h) | 191 (48 min) | 268 (68 min) |
      | Old Ironjaw, January, day (his best) | 43 (11 min) | 136 (34 min) | 14 (3 min) | 45 (11 min) |
      | The Bishop on live bait, January, night | 139 (95 min) | 461 (315 min) | 110 (74 min) | 158 (107 min) |
      | The Bishop on live bait, January, day | 2,785 (25 h) | 9,251 (81 h) | 189 (97 min) | 266 (137 min) |
      | The Bishop on live bait, July, night (his best) | 7 (5 min) | 22 (16 min) | 6 (4 min) | 19 (14 min) |
      | The Hatch Cover on bait, off season | 139 (41 min) | 460 (135 min) | 110 (33 min) | 158 (47 min) |

      - The minutes are nonstop casting by a bot. A person takes longer.
      - A named fish at his best comes by 11 casts for half and 35 for nine in ten. It was 11 to 13 and 35 to 43 on bait, and 19 to 43 and 60 to 137 on a lure.
      - His season is still worth waiting for: about nine times fewer casts.
    - **Casts already made count.** The save had each zone's casts (`counts['cast:…']`), but not the lure or the hour, so they earn a credit rather than the full count. It is capped at 150 (`creditMax`), and given only for a legend never yet hooked. At the cap his next cast is 4.3% on a lure, out of season at his hour: soon, and not at once.
      - *Save version 9* sets those casts aside in `castsBefore` as it loads an older save, so a new game never earns the credit. Each legend's own count is `LegendSave.casts`, and `drawnOn` is the last cast that gave him a draw.
      - *The phone save* (20 December, 257 casts at the lagoon mouth) is credited with 150 for Old Gold, 112 for the Bishop and 55 for the Landlord. Nothing else in it changes. Its next daytime popper cast is 4.33% (it was about 0.1%). Half of players have him within 15 more casts, about 3 minutes, and nine in ten within 46, about 9.
    - **Another way to the list's fourth line** was the note's last idea. With the climb it isn't needed.
    - **The ribbon.** Two styles shared the name `new`: the ribbon (`.banner.new`) and entry 135's coral dot, a plain `.new`. The dot's 12-pixel size, round shape and position reached the ribbon on "New species", "A message in a bottle", "Trap hauled" and "Learned something". The dot is now `.unheard`. The buttons' dots were never affected.
      - Two more names did the same. `.said` was both a spoken line and the "Said before" list, now `.said-before`. The coach's bubble took the class `top` and with it the header's `.top` rules; its place was already set inline, so the class is gone.
      - `styles.test.ts` fails if a class is ever again both a rule of its own and a change to another.
      - Seen at 375 by 812 on the phone save: the four cards, and the dots on a door, a portrait and a button.
    - **Golden.** What is said, caught, lost and drawn is identical in all six scenes. Only the state hashes differ. With the save version put back to 8 and `castsBefore` left out, all six lines match byte for byte. `npm run sim` gives the same output before and after in six waters, his and the Bishop's among them; it does not play legends.
    - **Pace.** The usual five seeds give a median launch of 201 minutes, where they gave 161. That is the random stream again, as in entry 132: Deacon's changed chance moves the dice, and the launch falls at the end of a session. Over 200 seeds the median is 162 both before and after, and 107 runs launch by 162 minutes both times.
    - Tests: `legend-odds.test.ts` (the climb's targets, the slower climb out of his hour, never worse than before, one draw a cast by lure, bait and sight, the count and the credit, the phone save), `styles.test.ts`, and the odds in `legends.test.ts`, `named-fish.test.ts` and `rio-people.test.ts`. `v8-island-launched.json` joins the save fixtures, so the grace-period test in `promises.test.ts` now reads only the saves from before version 8, which are the ones it is about.

## The reef's pool animals (planning, 25 December 2026)

147. **The tide pools go ahead, with 24 animals, and nothing is gathered from the reef flat** (Andy, 25 December 2026). Nothing is built or painted yet.
    - **Going ahead, until played for real.** "tidepools seem good to me pending playing them for real. we can plan to proceed." If playing it on the phone changes that, the pools can still go.
    - **The 24** are in `research/great-barrier-reef/tide-pools.md`: the trial's twelve, checked, and twelve more. 19 are solid and five have a small gap, named in their entries.
    - **The purple-spotted mantis shrimp takes the peacock's place.** The peacock mostly lives 10 to 30 m down. The purple-spotted one is smaller and plainer, and hunts in very shallow water at low tide.
    - **Nothing is gathered from the flat,** though a few shells would be legal. The pools say look and don't touch, and a shell to pick up beside them says the opposite. The region's six creatures to take are two crabs, two rock lobsters, a cuttlefish and a squid.
    - **The trial page stays as it is,** so that Andy plays what was built. The new lines, the mantis shrimp and the changed odds go into the real build.

## The sound trial (25 December 2026)

148. **A sound trial: new sounds made in code, beside the game's own** (25 December 2026). Andy finds the game's sounds "pretty bad generic beeps and boops" and wants to try a full revamp. Entry 4 called them a placeholder for free recordings. This asks first whether code alone can do better, on a page outside the game, `sound.html`, linked from nowhere in it. The game's sound is unchanged. Andy's notes go under "Sound" in `docs/PLAYTEST-NOTES.md`.
    - **What each verdict leads to.** *Mostly good*: a full pass over all 24 places and every effect, on this code, and entry 4 and the audio line in spec section 13 change. *Some good*: those carry over, and the rest get another round or a free recording. *Mostly bad*: the code goes, and the choice is free recordings or leaving the sound alone.
    - **The page.** 26 numbered sounds, each with Old and New, or New alone where the game has nothing, and a thumb up or down. "Copy my notes" gives the marks as text, with how long the phone took and how much memory it holds.
      - The catch, sound by sound and as a whole, for a fish of 0.3, 3 or 60 kg. Its splash, jump, run and landing change with the weight.
      - Reeling is a pad to hold and slide, one for old and one for new. One thumb can't hold a button and move a slider beside it.
      - Wreck Beach and the Flooded Forest by day and by night, the two tunes on a plucked string and on wooden bars, four menu sounds, and a minute of quiet music.
    - **How the sounds are made.** Water is bubbles, each ringing at the pitch its size gives it (Minnaert; van den Doel 2005, "Physically based models for liquid sounds"). The reel, the drag, coins and wood are struck things, each with its own few pitches. Strings are Karplus-Strong. A place is separate waves, drips and calls, each with its own wait, over a bed too soft and even to follow, with an echo made for it. Every sound has a few takes, never the same one twice running.
    - **Matched for loudness,** so that louder doesn't win. The old effects were measured from the real `GameAudio`, and each new one is set to the same figure. The old backgrounds are 5 to 8 dB louder than the new, so the page plays them 6 dB down. The new ones are not raised to meet them, because the nibble has to be heard.
    - **What measuring the old sounds showed.** On a phone's speaker, which has little below 400 Hz, the old bite keeps 5% of its energy and the old lure landing 3%. The old nibble is barely above the old surf: 2 dB over its louder moments, in the band where it stands out most. The new nibble is 7 dB over them on the beach by day, 9 by night and over 20 in the forest. The new bite keeps 98%.
    - **The nibble and the bite** start within a hundredth of a second. In their first 60 milliseconds the bite is far lower and at least 6 dB louder than any nibble. Tests hold both.
    - **The animals** are ones a source puts at that place, awake at that hour; the sources are beside each in `src/sound/places.ts`.
      - Beach by day: great-tailed grackle. Beach by night: hermit and ghost crabs. Forest by day: undulated tinamou. Forest by night: common potoo and crickets. Forest at both: the river dolphin's breath.
      - **Left out:** gulls, and any insect on the beach at night. Neither could be firmly sourced for these cayes.
      - **To check before the game uses them:** how high each call is. No source that could be read gives it, so the pitches are from general knowledge. The crickets' and crabs' sources, and the tinamou's habitat, were partly seen only as search excerpts.
    - **What code does least well,** judged from how such sounds are made, since nobody has listened yet: the grackle, breaking waves, the paper of a page, and knife and wood at the workbench. If Andy marks those bad, a few short free recordings (CC0) of each would do the job. The whistles, the drips, the reel and the strings are what code does best.
    - **Cost.** On a fast laptop, the sounds for one fish take 0.3 seconds to make and hold 20 MB. A place takes 0.1 to 0.3 seconds and holds 8 to 16 MB, one place at a time, and the music holds 12 MB. A phone will be slower, by how much is not known, so the copied notes say. They are made off the main thread, so the page doesn't freeze.
    - **Limits kept.** `src/platform/audio.ts`, the scenes, the interface and `content/` are untouched, and `npm run golden` is identical. The page makes no `Store` and no storage calls. No audio files and no new dependencies. The build now puts `audio.ts` in a file of its own, because two pages share it. The phone's stored copy of the game grows by 76 kB, the page and its worker.
    - Tests: `sound.test.ts` (26: no bad numbers or clipping, seeds, a big fish against a small one, the nibble and the bite, seams, ten minutes of each place) and `sound-trial.test.ts` (18: the save, the list, the timing, and the soundboard after a phone call, with a stuck clock and through quick changes of place).

## The first Alaska playtest fixes (26 December 2026)

149. **A place's painting follows the date, and water you can't fish says why** (Andy's playtest, 26 December 2026). Andy reached the Lake in late December without an ice auger. It was painted as summer, no tap did anything, and nothing said why.
    - **The painting never looks in the bag.** The engine chose it from the zones the player could fish. Without the auger the ice zone was gone, so the summer scene showed. It now chooses from every zone the date and the water level leave open. What the player can fish is unchanged.
    - **The weeks between show ice.** Nobody can fish the Lake from 1 to 14 December or from 21 March to 24 April, on purpose: the ice is unsafe. Those weeks have no open zone, so they show the place's main painting. That is now the ice, and the open water has its own in `scene.zoneBackgrounds`. A painting of the Lake frozen with no hole in it could later be the main one, with the ice zone keeping today's.
    - **With no water to cast into, the castaway says why.** It is a toast, once on arriving (after the title, the map or a card has gone), and again on a tap. The same words are never up twice at once. It also shows if the season closes the water under someone standing there.
        - Water locked by something the player lacks gives the `why` it already had, which until now showed only for a whole place, on the map.
        - Water closed by the season uses `Zone.closed`, a new field: what the castaway says while that zone is the next to open. `{date}` is its first open day, worked out from its own `when` on the place's calendar. Two seasons need different words (new ice, soft ice), and no field held any. A line may wait on a condition, so someone without an auger hears in early December that they will need one.
    - **The Rig sheet lists only the water that is there today.** Under "What this rig can do", locked water has a cross with its reason below, such as the skiff for Anchor Point's nearshore. With no water at all, the reason stands there alone. Before, it ticked the Lake's open water and its ice all year, and the skiff's water without the skiff.
    - **The validator holds it.** Where some days leave nowhere to cast, every seasonal zone needs a `closed` line that gives the day, and one line that can always be said. A zone locked by something to carry needs its `why`. The writing lint reads both.
    - **Not changed:** the dates, the prices, the fish and the save. `npm run golden` is identical. Tests: `closed-water.test.ts`.

150. **Nobody has two doors in a town** (Andy's playtest, 26 December 2026). Rodel Bautista was in Homer twice: behind the plant dock, which he keeps, and on a dot of his own by the boats. Both opened him. In the other two towns a market opens on its keeper and that is all.
    - **His own dot is gone.** He is behind the plant dock, with everything he had: the first meeting, his errands told, taken and reported, his topics and the red dot. The one case only his own dot covered, after Augie's first errand, now opens the plant dock too. The dock still stands without him once his box home is full.
    - **The validator holds it:** a person has one button in a place, counting the shop, market or museum they keep.
    - **Names that ran into each other.** The count board now hangs on the boardwalk rail, clear of the orders board. Marlys stands a little further along, in the room Rodel left, because her name ran into Augie's. A test reads every name in Homer against the others.
    - Tests: `doors.test.ts`. No save change: a hotspot's id is not saved.

151. **The nearest zone starts at the feet, and is drawn so** (Andy's playtest, 26 December 2026). A cast short of the first zone has always counted as the first zone. But its dashed line and its name were drawn at its own `minCastRange`, so at the Bay, the Kenai, Anchor Point and the summer Lake a line cut across the middle of the nearest water, and fish were caught on both sides of it.
    - **No line for whichever zone is nearest today.** Its name stands at the foot of the water while aiming, as at every place whose first zone starts at 0, and its tag between casts stands in the middle of the water it covers.
    - **One reading of the bands.** The scene now takes them from `castBands` (entry 133) instead of working them out in five places.
    - **What followed.** Water events, signs and the fish to cast to in the nearest zone can show anywhere in it, from the feet out. An animal passing (a beluga in the lower Kenai) still keeps to the zone's own distance, off the bank. The Rig sheet and `npm run sim` count the nearest zone as within reach of any rod.
    - **Not changed:** where a cast lands, what bites, and every number. `npm run golden` is identical, and a bot fishing the Bay and the Kenai for 20 hours at a time landed the same fish an hour as before. Tests: `zone-lines.test.ts`.

152. **Anchor Point and the Spit fit their paintings, and closed water shows** (Andy's playtest, 26 December 2026). Anchor Point's painting has a river, then a gravel bar, then the surf. The Spit's has a lagoon, then the harbour, then the bay. Zones were bands of one even stretch of water, so "The beach" began in the middle of the river, a cast could land on the gravel, and "Harbour floats" lay over the mud. From November to mid-July Anchor Point is one zone, and nothing on the water said why.
    - **A zone says where its water is in the painting** (`Zone.painted`: the heights of its near and far edges, and its sides where a pier or a bank stands in it, in image coordinates like the hotspots). A cast distance is still what a rod must reach, what a fight starts from and how long a lure is in the zone. Only where it is drawn follows the painting. The aim goes over the open water alone, near to far, and steps over the ground between.
    - **Why not move the distances instead.** By the painting the Spit's bay starts at 0.82 of a full cast, beyond the island's bamboo rod (0.74), and Anchor Point's surf would have been two narrow bands at the end of the longest rods, with about a third of a lure's time in them. This way every rod fishes every zone it fished before.
    - **The Spit's order is the painting's:** the Fishing Hole 0 (it was 0.2), the harbour floats 0.25 (0), the beach 0.42 (0.4). Each keeps about the seconds a lure had in it. Anchor Point's distances did not move.
    - **Closed water is greyed where it lies while aiming**, with its name and why: the zone's `closed` line, with the day it opens, or the `why` of what it wants (entry 149). The river mouth and the Fishing Hole have lines of their own now. Between casts nothing changes.
    - **No words lie over others while aiming.** The surf, the nearshore water and the harbour are thin bands, 34 to 61 pixels tall on a phone, and the label over the landing ring stood on the name or the message of the band beyond. In a band that thin the ring has no label: the band's own name at the left is lit instead. Over the river and the Fishing Hole, which have the room, and at every other place, the label stays over the ring. The skiff's line is shorter, for the water and the Rig sheet both ("I'd need a skiff here to reach the nearshore water."), so it takes one row and keeps off the breakers.
    - **No cast is fished in closed water.** The aim cannot reach it, near or far. A lure coming home crosses the ground in one short move, out of the water, when nothing can take it. Where the nearest open water is not at the feet, the last of the line is wound in over what lies between.
    - **A fish comes in steadily from where it was hooked,** over the gravel too. That was so before and is only a matter of looks: it is a faint shape on the stones for part of the fight.
    - **What it did to the fishing,** by a bot at the same places for the same hours: Anchor Point's fish and coins are the same on bait, and up to 5% fewer an hour on a lure, for the time over the gravel. On the Spit, bait earns the same in the Hole (5% more) and off the beach; a lure earns about 40% more an hour in the Hole, since it no longer comes home through the harbour, and about 7% less off the beach. `npm run sim` agrees on bait (Anchor Point identical, the Hole's kings 9,642 to 9,831 coins an hour) and has a lure in the Hole for 2.6 seconds of a 2.6-second retrieve, where it was 2.4 of 4.4.
    - **The validator holds it:** where one zone can close beside another that stays open in the same painting, every castable zone there is placed, in order, none over another, and a seasonal one has its `closed` line.
    - **Golden:** the "alaska" scene is the Spit in a run, so its fingerprint changes with the content. With the new code and the old content all six were identical, and the other five still are. No save change. Tests: `painted-waters.test.ts`.

153. **Fishing through the ice goes down the hole** (Andy's playtest, 26 December 2026). The Lake's ice was an ordinary cast: the float sat on the snow far from the hole, and a hooked fish swam and leaped on top of it.
    - **A zone can be a hole in the painting** (`Zone.hole`: the middle of its water and half its width and height, in image coordinates). A tap or a pull lets the line straight down it. There is no aim and no arc. A tap on the zone's label still opens the guide and leaves the line alone, and the tap that winds the line in, or one just after it, does not let it down again.
    - **It is one middling cast, always** (`balance.hole.depth`, 0.55 of a full cast): for where a fight starts, and for how long a lure is worked. No rod does better there than another by reach. It never counts as a long cast, so it cannot answer the lesson or the companion's line that wait on one.
    - **The fish is out of sight until it is landed.** In the fight the line swings about in the hole with the fish. A jump is a thrash: the line jerks and water slops up as far as the rim, with the same sound, the same buzz and the same rule for letting go. A lure is out of sight too, and the rod works it up and down.
    - **Nothing is drawn on the snow:** no float, fish, ring, splash or passing animal. The validator keeps water events, takers, cover, sight casting and signs out of a hole.
    - **The finder's reading is on the zone's label,** which stands over the tip of the rod between drops, since it is otherwise shown only while aiming. For the first three drops the hint says to tap to let the line down. On a short screen the hints move up off the hole.
    - **The fishing is as it was.** A bot with each rig for ten hours, before and after: on herring 134 and 135 fish an hour, 7.7 and 7.6 seconds a fight; on a jig 207 and 208, 7.8 and 7.6; on a spoon 198 and 199, 7.9 and 7.6. With a slow thumb and six rigs from the island's bamboo to Alaska's own, every fish a rig can hold was landed before and after, and fights were 0.1 to 0.2 seconds shorter. `npm run sim` is identical on bait. On a lure it now works the lure from the one depth, where it took a full cast: 286 strikes an hour, where it was 295.
    - **Not in this:** the hole is in the painting before the player has an auger. That needs a painting without it.
    - Golden is identical for all six scenes. No save change. Tests: `through-ice.test.ts`.

*The numbers jump from 153 to 190. A branch still being worked on, `claude/lagoon-3d`, holds 154 on, so entries made on `main` in the meantime start well clear of it.*

190. **Either skiff opens Anchor Point's nearshore water** (Andy's playtest, 29 December 2026). Andy bought the skiff on the boat lot, and the water still said it needed one. It wanted Marlys's, which comes from her fourth errand, and that can only be done from 16 to 22 July.
    - **A condition can name several items, any one of which will do** (`carrying.items`). An `unlock` is a list that must all hold, and it had no "either". Asking for the lot's skiff alone would have shut out someone who has only Marlys's: her first errand is a big halibut, and one can be caught off the Spit's beach with no boat. Asking for a boat of tier 1 would have let the drift boat in, which has no motor.
    - **Marlys's errands are as they were.** Her fifth and sixth are still offered only once she has lent her skiff, and only a fish caught after she asks counts. With both skiffs aboard, the game does not ask which one is in the water.
    - **What a skiff earns there.** By `npm run sim` at noon in six months of the year, with four Alaska rigs, the nearshore's best rig earned 47 to 74% of what the best did at the Bay (4,439 coins an hour against 8,670 in late December), which the same skiff opened already. No fish or number changed.
    - **Two blurbs read like design notes** ("Marlys's water, in the game"). The zone's and the place's now describe the water. That Anchor Point stands in for her beach up the coast is recorded in entries 114 and 115. The lot's skiff says it reaches this water.
    - **Not settled here:** Alaska closes king salmon north of Bluff Point, where Anchor Point is, from 1 May to 15 August (the region's dossier), and the game has kings in this water all year. That mattered less when the water opened in late July.
    - No save change. Golden is identical. Tests: `closed-water.test.ts`, `painted-waters.test.ts`, `conditions.test.ts`, `talk.test.ts`.

191. **Cockles and mussels are bait** (Andy's playtest, 29 December 2026). They sold for a coin or two each, so nobody picked them twice. Small animals picked by hand are bait in every other region (`gathersAs`), and now here too.
    - **The state allows it.** Alaska lets species with no bag or annual limits be used as bait (the 2026 booklet's regional regulations; 5 AAC 75.026). Its law counts invertebrates as fish (AS 16.05.940), and cockles and mussels are "other shellfish", open all year with no limits. What no source says is whether the clamming closure on the inlet's east-side beaches reaches Mud Bay, where the cockles are dug (open since step 4, in the dossier).
    - **One bait, "Shellfish", two from each pick.** Both animals are eaten by the same fish, so two baits would have been two icons and two rows for one choice. Its icon is an emoji until it is painted.
    - **Who takes it, by what each is recorded eating.** Best of any bait for starry flounder (1.6), rock sole and red Irish lord (1.5) and kelp greenling (1.4). Better than anything Homer sells for the staghorn sculpin (1.2; shrimp is still 1.3). No better than herring for whitespotted greenling (1.0: FishBase lists no mollusks for it), Pacific cod (1.0: NOAA lists clams, a stomach study found hardly any), great sculpin (0.7: crabs and fish) and halibut (0.5: clams come after fish, octopus and crabs). Nothing for salmon, Dollies, rockfish, pollock, saffron cod or the rest, for which no source was found.
    - **What it does,** by `npm run sim` at noon on 29 December and 10 July, herring first, then shellfish. It is a bait for choosing a fish, not for earning: free, but only Anchor Point's beach pays more on it.

        | Water | Coins an hour, winter | Coins an hour, summer | Starry flounder an hour, winter | Starry flounder an hour, summer |
        | --- | --- | --- | --- | --- |
        | The Spit's beach | 2,035 → 1,133 | 3,069 → 1,763 | 32 → 54 | 53 → 112 |
        | The harbour floats | 1,460 → 1,149 | 1,492 → 1,347 | 4 → 7 | 23 → 32 |
        | Anchor Point's beach | 892 → 986 | 1,672 → 1,716 | 67 → 81 | 102 → 153 |

    - **Nothing a player has is lost.** Cockles and mussels already in the basket or the larder stay and sell for what they did. The guide's count, its records and the total of fish caught stay. The museum no longer asks for either, but a jar already given stays on its shelf and in the wing's count. A wing that lacked only these two is finished on load, and the curator writes. So no migration was needed.
    - **From now on** a pick goes in the bait bag, with a card only the first time, and does not count as a fish caught. The octopus under the floats is as it was.
    - The two guide entries and the bait say which fish it is for. The warning about shellfish poison stands.
    - Golden is identical. Tests: `shellfish.test.ts`.

192. **Augie and Marlys have their own words, and the lint hears short echoes** (Andy's playtest, 29 December 2026). Augie said Raimundo's "Mind my coffee" and his "that's a fish!", and Marlys opened like Tobias.
    - **As a fish comes aboard,** Augie has a superstition announced as a rule: "Head first over the rail, always. Tail first, and it blows for nine days." For a large one: "Get that on a scale before it shrinks. And write the time down; I'll want it exact for later." Raimundo and Tobias keep theirs.
    - **On a big tide,** Marlys reads her tide book: "Minus tide in the book: Mud Bay goes bare to the cockles at the bottom of it. Take a shovel, and don't get stuck." The old opening said "New moon", and the line is drawn at the full moon too, so it was wrong half the time. ("Full moon tides", the line after it, has the same fault. Not changed.)
    - **Why the lint missed them:** it looked for runs of five words. It now also compares whole sentences of three words or more, ending them at colons and semicolons, ignoring a "Now" or an "Ê", and allowing one word's difference from four words up. On the old lines it found these three and nothing else to fail.
    - **What fails:** two people on the same cue, in lines heard over and over: companions' bubbles (`land` and `land:large` count as one cue), daily lines, idle lines and `ready`. A remark is said once, so five people may each say "Lost a big one?".
    - **What is only listed:** the rest, 23 groups today, nearly all ordinary talk. The nearest to a real echo is Prado's "your fish, your choice" and Augie's "Your fish, your call".
    - Tests: `writing.test.ts`.

## The reef's engine (29 December 2026)

Region 4's story and fishing design are still being settled, so this is only what the reef needs from the engine whatever they turn out to be. No content uses any of it yet: it is tested on a reef and a cay made up in memory (`tests/made-up.ts`). Golden and pace are identical.

193. **Tides, a line, a place with no fishing, and closed seasons, as content.** Nothing in code names a region, a place or a species.
    - **Tides are figures on a place or a region** (`Location.tide`, else `Region.tide`): the mean level, when they run from, and the waves. Whether the game uses the full model or only its smoother twice-a-day part (entry 143) is a matter of which waves are listed, so changing it changes no code. A condition `tide` names one or more of low, rising, high and falling, each read against that day's own high and low. It works wherever the world's conditions do. A painting for each state is the `backgrounds` the river already had. A place cannot have both a tide and the river's level.
    - **Nothing may need one tide.** The validator refuses a bank with no water to cast into at any of the four states, a legend or named fish whose water comes and goes with the tide, an unlock or an errand's own condition that names the tide at all, and an errand whose fish or sight comes at only one state. A remark, a thought or a sign may wait on a state, since missing one costs nothing. So a place cannot go wholly dry: some zone at the bank has to stay through low water.
    - **A fish or a legend can be better at a state.** `Occurrence.tideMod` multiplies a kind's odds at each state, by up to 2 and never by 0. `Legendary.spawn.tide` lists his best states; off them his chance is a quarter (`balance.legends.offTideMult`), and it climbs as it does out of season (entry 146). `tide` is a clue like the others, so a named fish's best tide must be told somewhere.
    - **What the tide is doing** is a line over the region's map, in the trial's words: one line where every place shares a tide, else one for each tide, with its places named. A closed zone's line can have `{time}` for the hour the water is back, as it has `{date}` for a season.
    - **The line is a zone nobody may fish** (`Zone.noFishing`, with a `why` in the castaway's words). It is the water past the line, so there is no second thing to keep in step with it. Every cast stops just short of it, whatever the rod. The first time in a visit that one does, the castaway says why. A tap past the line says it too. While aiming, the line is drawn with the water's name and "no fishing". Fish, sights, water events and a legend's signs show past it; nothing takes there, and a fish seen there comes to no bait. The validator keeps out of it whatever would need fishing: runs, takers, a legend's own water, a kind that lives nowhere else, and any castable zone beyond.
    - **A fish running for the line sideways already works.** The steering made for pilings and coral does it: structure of kind `line`, on one side of a zone or in a stage of a legend's fight. Losing him has its own words, since the line is cut on purpose. **A fish running straight out does not.** A fight knows how much line is out, not where the fish is on the water, so on the screen he can pass over the far edge and nothing comes of it. Making that edge count would be new work in the fight.
    - **A place with only such water is somewhere to look.** There is no rod and no cast. Things swim by, can be tapped and sketched, and water events show. The castaway says why on arriving, on a drag, and on a tap that finds nothing. The map marks the place with eyes. It cannot be a region's arrival.
    - **Closed seasons are the region's** (`Region.closures`): kinds, and either the same dates each year or a list for each year published, with a rule for the years after. The rule is `repeat` or the new moon of named months, less so many days, for so many days. That second rule is not a guess: for the reef fish and for Spanish mackerel it gives all sixteen published starts and ends from 2026 to 2029. The validator warns when a rule and a published year differ.
    - **While a kind is closed** it does not bite, on a rod or in a trap or by hand. It still swims by, and turns from the bait with the day it opens. A legend or named fish of that kind has no chance at all until then. He can still be seen, but the finder shows no big mark for him, and casts made meanwhile are not counted towards his climb. Nobody orders the kind and no daily word sends anyone after it. The guide says when it opens, or when it next closes, in regions the player has been to.
    - **No errand can be stuck for long.** The validator walks every day from the first published year to three years past the last, and asks how much a closed season adds to the longest wait an errand has without it. More than 31 days (`balance.closures.errandWaitDays`) is an error. Three weeks of mackerel pass. Barramundi's three months do not, so an errand for barramundi has to take another kind as well. A goal that names no place is judged in its giver's own region.
    - **Two things changed for the game as it is,** both in words. Old Ironjaw and Old Gold, lost in a stage of their own cover, are now said to have broken off in the reef and in the timber, not in "the cover". And the trial and the game share one function for the tide's words.
    - No save change. Tests: `tide-content.test.ts`, `no-fishing.test.ts`, `closures.test.ts`, `made-up-place.test.ts`, and the region contract's zone widths at every state of the tide.

## The reef's story, and what comes after it (30 December 2026)

Planning only: nothing in the game changes yet. The brief is `research/great-barrier-reef/story.md`, the voice sheets are beside it in `people.md`, and the places after the reef are weighed in `docs/SECOND-STORY.md`.

194. **The reef ends the raft man's story, and the castaway's own list moves the game after it** (Andy).
    - **The bigger picture.** The raft man's list is finished and the castaway has followed him to Australia. The reef closes his arc. From then on he guides nobody: no more pages, letters, clippings or lines of his turn up in any region.
    - **Lighter places.** Andy finds that the stories so far tend toward drama, and wants the next places driven by lighter ones. They can still be poignant at times, but "sometimes it can just be fun". By Claude's count ten of the fifteen people so far carry a loss or a leaving. `docs/SECOND-STORY.md` has five tests for a new place. Voice sheets get a field, "Funny about", tried first on the reef's.
    - **Ten calls on the brief, all agreed.** The raft man never mentions turtles because on an earlier trip he heard them breathing on the deck at night, and the region ends on that sound. Tobias's letter comes once the Hatch Cover has been hooked, in any month, and Alaska's closing thought is split in two so that nothing waits for June. The thread is one question asked four times, and the ranger has to ask too. The castaway owns up that he was a turtler, and 1770 is told there, once. The pilot touched the reef for eleven minutes. The line fisher was the deckhand who touched the rod. The numbered marlin is the rival's. The Boundary Rider is the second line on the castaway's list, and keeping him is legal and unscolded. The names stand. The tide is the real one.
    - **Three more, from the bigger picture, all agreed.** Castillo posts his forty-three unsent letters, and West Bay answers. His name is found, and the game never prints it. The region ends with the pub's suggestions chalked on the back of the blackboard, and those are the lines for the places to come.
    - **The faint lines** under the fourth on his list (entry 101) were never lines: they are the print of the letters he wrote on top of it. Until the reef is built, the list still says there is more below.
    - **Claude's changes, under Andy's rule that story notes are direction.** The theme is no longer something all five people argue. The way on to the next place waits for the cay and for the Boundary Rider to be hooked, in either order, so his story is over before the next begins. The count in the pools is outside the ranger's thread, because it needs a low tide.
    - **1770 now rests on the museum's own pages,** which Andy saved and which are kept out of this repo. They changed the ranger's last line on it: the wrong was taking too many and not sharing, and not only taking without asking.

195. **The reef's fishing design, and its eight changes to the brief and the voice sheets, all agreed** (Andy, 30 December 2026, "Go with all eight"). `research/great-barrier-reef/fishing.md` has the whole design and `fishing-numbers.json` beside it the tuned figures, tested with the game's simulator in a scratch copy. Nothing in the game changes yet.
    - **Fish under the legal size go back,** all over the region. It is the real rule, and the ranger's first errand rests on it. About one fish in seven at the wharf is too small to keep. The game already sends back a fish over a place's limit.
    - **One errand bans the rod, not four.** Only the ranger's "Eyes only" does. The pilot's trip allows fishing, the line fisher's is a scene, and the cay has no fishing anyway.
    - **The ranger takes the castaway to the cay in her own boat,** so the main story needs only the first boat, at 4,500 coins, and never the second, at 18,000.
    - **A thief shows itself.** A shadow comes up behind a hooked fish, and there are about six seconds to land it. Until now a taken fish is simply gone. A place opts in, so the regions that exist stay as they are. The rates need measuring again once it is built.
    - **The pilot's six-hours-apart errand wants two different kinds,** and **the line fisher's wants seven coral trout,** the legal limit, without saying that he is counting.
    - **The rival's dogtooth line can't be won,** and the publican says to leave it, so that it does not look broken. The other eleven can, and six are always open, whatever is closed.
    - **No shark in the creek.** The dossier has no source for one, and the crocodile is only ever seen.
    - **Two known problems are settled.** The wharf passes the arrival rule in January, in every part of the day and at every state of the tide. Barramundi and black jewfish keep a real weight in their closed months, so they swim by and turn from the bait.
    - **The Boundary Rider's moon is a best, not a must,** as the brief asked. The other legends keep theirs as it is, so it is set for each legend.

## The rest of the reef's engine (30 December 2026)

Section 11 of `research/great-barrier-reef/fishing.md`, all but the pools, so that the reef itself can be content and art. No content uses any of it yet: it is tested on content made up in memory (`tests/made-up-wharf.ts`, on the reef of `tests/made-up.ts`). Golden, pace and the simulator are identical for the regions that exist.

196. **Questions, a blackboard, the castaway's list, five kinds of errand, legal sizes and a predator that gives warning, as content.** Nothing in code names a region, a place, a person or a species.
    - **A question is part of a beat** (`Beat.ask`): two to four answers, and what is said to each. It can stand in any scene but a letter. An answer is right because it says so, or because the tide at a place is going its way. Rising and falling go by the slope, so "low" and "high" water count as whichever way it is moving. Within twenty minutes of a turn (`balance.errands.turnMin`) either is right. A question may have no right answer, and an answer can set a flag. Heard again under "Said before", it can be answered again and changes nothing.
    - **Two errands rest on it.** `answer` opens a scene with one question. `quiz` makes its questions from the player's own field guide: how long their best was, where they caught one, what it took. Each wrong answer is one the guide and the water both say no to. A thin guide gets fewer questions and needs the same share of them. A wrong answer costs nothing, and a lost quiz comes again the next day. Whoever asked has heard the answer, so the errand is handed in as the card closes and nobody has to be told.
    - **The blackboard is a region's** (`Region.blackboard`): lines, whose wall it is on, the rival, a line for the smallest fish. Whose a line is is never saved. It follows from the player's longest of that kind, so earlier fish and fish let go count without any special case. The rival's one line back, what the player has read and the smallest fish are saved.
    - **The rival waits until the board has been read.** The design has him move the morning after three lines are held. A player who arrives with three long fish would lose a line on a board they had never seen. His morning is five o'clock at the keeper's town. He throws no dice until one of the lines fits. A player whose every fish is past what he may chalk never sees him move, so an errand for the line won back should come after others, or not be the way on.
    - **The castaway's own list** is `content/lists.json`, which does not exist yet: lines written and marked on conditions, in the castaway's hand or five others. It is the front page wherever a list is shown, with his behind it. `faintUntil` stops his promising more lines. Until content sets it, his list says what it does today.
    - **Goals.** New types: `seen`, `escaped`, `board`, `answer`, `quiz`. New fields: `apart`, `seenFirst`, `maxCm` and `limit` on a catch; `maxCoins` and `giveBack` on a delivery; `undersize` on a release; `with` and `stay` on a visit. A visit runs from arriving at a place to leaving it, whatever the app does between. `stay` counts minutes with the game open, five seconds at a time, so a phone in a pocket adds nothing. `limit` starts over the next day if one too many is kept, and says so once.
    - **Legal sizes are the region's** (`Region.sizes`). The shorter of the region's and the place's own longest length holds.
    - **A warned predator** (`Taker.warnS`) comes up behind the fish instead of taking it, and has it only if it is still being fought when the time is up. Once the fish is beaten it is safe, and nothing else takes it meanwhile. One that gives no warning takes a fish there and then, on the way in too, as before.
    - **Six seconds is not one number.** `npm run thief-odds` plays the real scene at the reef's places, from the drafts, and says what a predator takes. The design expected each to come twice as often and half to be beaten. How many are beaten depends on how long a fight is there, and most near the shore are short. With the gear a player arrives with, 3 in 100 last over six seconds at the wharf, 13 at the Paddock, 56 on the flat, and all of them at the outer edge:

      | Place | Design loses one in | At 6 s and twice the rate | `perS` for the design's loss at 6 s | At a shorter warning |
      | --- | --- | --- | --- | --- |
      | Wharf, piles and pontoon | 58 | 1 in 1,400, 98% beaten | none: 0.44, and the limit is 0.05 | 3 s: 0.03, 70% beaten. 2 s: 0.017, 46% |
      | Flat, sand and edge | 82 | 1 in 97, 76% beaten | 0.014 | 4 s: 0.007, 54% beaten |
      | Paddock, arrival rig | 56 | 1 in 182, 72% beaten | 0.020 | 4 s: 0.013, 57% beaten |
      | Paddock, big-game rig | 56 | 1 in 48, 29% beaten | 0.005 | 4 s: 0.004, 20% beaten |
      | Outer edge, arrival rig | 44 | 1 in 20, 33% beaten | 0.002 | 4 s: 0.0017, 23% beaten |
      | Outer edge, big-game rig | 44 | 1 in 43, 34% beaten | 0.0043 | 4 s: 0.0037, 23% beaten |

      Played out in the scene, it agrees with the sum: 201 fish taken over eight runs, where the sum gives 209. The bot is quicker than a person, but a gentler thumb changed little. The reef's figures are for its content build to choose.
    - **A moon can be a best** (`Legendary.spawn.moonBest`). Off it his chance is a quarter (`balance.legends.offMoonMult`), and it climbs as it does out of season. A legend that does not say so must have his moon, as the Bishop and the Hatch Cover do.
    - **Three drawings.** The wet on a pile (`scene.piles`) is drawn over the painting from the real tide: wet down to the water while it falls, nothing while it rises. A sign of kind `scatter` is small fish fleeing. A follow with `stops` hangs at the line while the lure goes home.
    - **The validator refuses what would strand a player:** a question with no right answer where one is needed, or about the tide with one side missing; an errand of these kinds that can be done at one state of the tide only; more lines asked for than can be won on any day from 2026 to 2032; a line no fish is long enough for; animals that are never seen where they are asked for. The writing lint reads the new words.
    - **The golden hash leaves out the two new save fields,** `boards` and `ownList`. They are empty in every region that exists, and `npm run golden` says so if they ever are not. The play and the drawing are hashed as before.
    - **The sound tests get thirty seconds each, not five.** On a busy machine one was at 4,990 ms before this work and past five with it. How long a sound takes to make is not what they test.
    - Save: new top-level fields with defaults, so no version bump. Tests: `reef-rules.test.ts`, `reef-errands.test.ts`, `questions.test.ts`, `blackboard.test.ts`, `reef-scene.test.ts`, `reef-content.test.ts`.

## Schema additions (spec section 11)

- `Species`: `tint` (placeholder colours), `gathersAs` (hand-caught bait creatures go into the bag as an item); `lengthCm.measure` gains `CL`, `ML`, `SH`.
- `SourceRef.accessed` may be `"pending-review"`.
- `Lesson` (new, `content/lessons.json`): title, glyph, lesson, effect, hint, requires, `after` (items made first), `triggers` (each `if` conditions plus its own `seen` words), `via` (the page that brings it), unlocks. `Page.lesson`. Save fields `opened` (counts when each lesson opened) and `stage` (a page due on the next cast). Location unlock condition `{ type: 'lesson' }`; hotspot conditions `know:<lesson>` and `recipe:<recipe>`. `balance.lessons.gapCasts`.
- `Thought` (new, `content/thoughts.json`): lines, `when` (the lesson conditions plus `day`, `pages`, `know` and `flag`). Save v4 adds `thoughts`, `mind` and `days`.
- `Legendary`: `fight.staminaMult`, `fight.pullMult`; clue `dimension` is one of where, when, season, bait, moon; `sourceQuestId` may be `museum:<region id>`.
- Quest `reward.clues` lists `"<legendary id>:<dimension>"`; hotspot conditions accept `quest:<id>` (done).
- `Zone`: `cast` (false for hand and trap-only zones), `blurb`.
- `Shop.stock`: `requiresItem` (on show but not for sale until the player owns that item), `lockedNote` (what the keeper says meanwhile), `priceNote` (why one shop charges differently from another).
- Save: `GuideEntry.obs` (whole observations, entry 92), filled on load for older saves; no version bump, since a missing field is rebuilt every load.
- `Location`: `blurb`, `solarTz` (real zone for sun maths when `tz` is `"device"`), `sightZones`, `map`, `scene.painter`; `kind` gains `camp` and `gather`.
- `Person.visualNotes` (optional): portrait-prompt detail, never shown in the game; the portrait prompt also names the person's town. Portraits show in the person panel, cropped to a circle around the face; people without one keep their emoji.
- `Item.visualNotes` (optional): art-prompt detail, never shown in the game, as on `Species`. The item prompt also names a crafted item's recipe inputs and blurb.
- Flood pulse: `Region.water` (12 levels: low, rising, high, falling), `Region.waterNotes`, `Zone.water`, `scene.backgrounds` (per level), location unlock `{ type: 'water', levels }`.
- `Region.voyage`; `Item.boat.waters` (regions a boat can be used in); `GatherNode.method` (`hand` or `net`); `CatchCtx.finder` reads `minGear.requiresFinder`.
- Conversations (entry 93): `Beat` (`say` or `think`; `who`, `rumour`, `clue`), `Scene` (beats, or a plain line read as one beat). `Person.meet` (was `greeting`), `Person.remarks` (`Remark`: id, when, scene, once, priority), `Person.topics` (`Topic`: id, label, when, scene, again). `Quest.offer` and `Quest.done` are scenes. `Letter` (new, `content/letters.json`): from, when, scene, reward; a legend clue's `sourceQuestId` may be `letter:<id>`. Conditions `caught`, `since`, `clue`, `visited`, `away`, `carrying`, `letter`. Save: `people`, `letters`, `trips`; journal kind `letter`.
- Museum (entry 94): errand goal `donate` { count }; item `specimen-kit`; letters `kit-by-post`, `first-specimen` and `wing-<region>`; flags `preserved`, `kit-by-post`. Save version 5.
- The Cayes (entry 97): errand goals `sell`, `orders`, `lose` and `heard`; `donate` gains `speciesId` and `regionId`; `catchAny.moon`; `deliverFish.to` with `Quest.handover`. `Remark.unless`, `Topic.reward`, `Person.ready` (the line when an errand is ready to report), `Person.daily` (`big`, `small`, `rumour`, `rumourEvery`), `Shop.stock.requiresQuest`. Items `ships-bell` and `tobacco-tin`. Counters `trip:`, `catch:`, `landed:`, `lost:` and `lostBig`. Save: `people[id].daily` { day, line }, with no version bump.
- The fishing moment (entry 98): `Location.events` (`WaterEvent`: id, kind, zone, when, every, lasts, boost, first, sources), `Location.takers` (`Taker`: speciesId, zones, phases, preyCm, perS, sources), `Zone.structure`, `scene.openWater`; `Species.fight.seeksCover`; `Occurrence.minCm`; `balance.power.autoLandRarities`; `balance.fight` gains `hold`, `holdFrom`, `holdUntil`, `steer`, `steerStrain`, `coverAt`, `coverS`, `coverDrift`. `Companion` (new, `content/companions.json`): id, personId, locationId, zones, phases, when, lines by cue.
- The story spine (entry 102): `Legendary.tier` (`legend` or `named`, default `legend`), `Legendary.list` (order, line, heard); a legend spawn's empty `phases`, `months` or `rig` means any; `story.landed`, with `keep` and `kept` optional; clue `sourceQuestId` may be `page:<id>` or `person:<id>`; `Page.clues`; `Item.reads` (`list`); companion cues `legend:<id>`, `land:<legend id>` and `lost:<id>`. Counter `landed:<legend>:<person>`.
- The Rio Negro (entry 104): errand goals `taken`, `slam`, `sight`, `junk` and `pay`; catch goals gain `with`, `lure`, `rod`, `distinctZones`, `regionId` and `maxGrade`; `deliverFish.kinds`. `Letter.after` (days in the post). `Person.daily.water` (lines by water level, instead of `big` and `small`). Companion cue `event:<event id>`. Save version 6 adds `mail` (when each delayed letter was posted).
- The region standard (entry 108): `Region.signature`, `Region.arrival` (`locationId`, `rig`; the validator wants a fishing spot in the region and a real rig); `Thought.marks` (`arrival` or `leaving`, at most one of each per region); `Quest.when` (an untaken errand is offered only once it holds); errand goals `craft` { item, qty } and `list` { count }.
- Alaska's engine (entry 113): `Region.runs` (`Run`: id, name, speciesId, locationId, zones, start, peak, end, height, oddYears, count { peak, label, slot }, fishable, sources); world conditions `date` { from, to }, `weekday` { days } and `hours` { from, to }, and a person's condition `weekday`; `Zone.when` and `Zone.unlock`; unlock condition `item` { item, why }; `Taker.when`; structure kind `kelp`; `Occurrence.keepMaxCm`; `Species.flesh` { white } and `Legendary.flesh`; `Person.daily.count`; catch goals gain `alone`, `countOver` { run, over }, `method`, `daysOpen`, `when`, `withinH`, `zoneId`, `minKg`, `inEvent`, `kept` and `flesh`, `catch` gains `eachBait` and `catchAny` gains `speciesIds`; `deliverFish` gains `kg` and `speciesIds`; errand goals `scan` { count, locationId } and `legend` { id }. `LocalTime` gains `weekday` and `dayOfYear`; `KeptFish.flesh`; `QuestSave.since`. Counters `flesh:white` and `flesh:red`.
- Alaska's art (entry 118): `scene.view` (`sea`, `river` or `lake`, for the art prompts) and `scene.zoneBackgrounds` (a seasonal zone's own painting).
- The art review (entry 122): `Item.handNotes` (a rod's in-hand prompt detail), `Person.portraitFocus` { x, y } (where the face sits, for the circle crop) and `scene.look` (a place's own look for its scene prompt). All three are art-only.
- The review (entry 124): `Region.townGoal`, the castaway's goal in a region's town before any errand there, required where the region has a port.
- The cleanup (entry 125): `Region.badges` (id, glyph, name, desc, and one of `sameDay` or `everyAnimal`); `Species.surfacing` (`pod`, `fin`, `wet`, `roll`); `Item.tint` (`body`, `accent`); `scene.surf` (0 to 1). `catchAny.grade` and `maxGrade` take a grade name only.
- The refactors (entry 126): one condition language, `Cond`. `Hotspot.when` (groups) replaces `showIf` and `hideIf`; `unlock` on regions, places and zones is `Cond[]`; new kinds `not`, `recipe` and `boat`, and `carrying.why`. The sources of occurrences, water events, takers and runs, `SourceRef.url`, `accessed` and `supports`, and `Species.visualNotes` are optional to the schema and required by the content check. Removed: `scene.painter`, `Occurrence.conditions`, the hotspot strings and the unlock kinds `lesson`, `item` and `chart`.
- The Drop (entry 127): no new content fields. Flag `wing-again:<region>` (a finished wing finished again); save version 7.
- Names before meetings (entry 129): condition `met` { person }, the player has met this person.
- Names before meetings, in any line (entry 134): a line in a person's `idle` or `daily.rumour`, a companion's `lines`, or a legend's `story.lost`, `kept`, `released` and `again` may be `{ say, when }`, said only while `when` holds.
- Time of day (entry 132): `balance.legends.offPhaseMult`; `balance.legends` is now written out in `balance.json`.
- Sight casting (entry 131): `balance.sight`: `landing`, `waiting`, `retrieve` (each `lengths`, `screen`, `keepLengths`, `chance`), `chaseSlackS`, `outpacedLengths`, `holdS`.
- Talking is chosen (entry 135): no new content fields. `Remark.once: false` now means new again on a later day. Save: `people[id].daily.line` holds the whole word, and `lastTalkAt` is the last time anything was heard.
- The fly prototype (entry 136): `balance.fly`, read only by `fly.html`: `speciesId`; `pool` (`lengthM`, `nearBankM`, `farBankM`, `viewHalfM`, `rodXM`, `rodYM`, `troutScale`); `lanes` (`nearMps`, `tongueMps`, `farMps`, `tongueFromM`, `tongueToM`, `seamM`); `cast` (`reachM`, `wobble`, `slackM`, `leaderM`); `drag` (`build`, `fullM`, `skateMps`); `mend` (`slackM`, `maxSlackM`, `toleranceM`, `restS`, `nudge`, `twitchS`); `window` (`lengthM`, `halfWidthM`); `rise` (`clean`, `drag`, `wrong`, `refuse`, `quietLook`); `strike` (`pauseS`, `lateS`, which replaced `windowS` in round two); `spook` (`flyM`, `lineM`, `awayS`); `hatch` (`onS`, `offS`); `rig` (`power`, `capacity`); `flies` (id, name, `note` from round two, `hatch`, `quiet`, `tint`, `size`); `trout` (id, `xM`, `yM`). Optional in `Balance`, as `FlyTuning`. Removed with the toy (entry 140).
- Making the promises pay (entry 137): `Hotspot.cure` (`name`, `made`, `about`, `sources`) with hotspot station `cure`, at most one per place; `balance.economy.freshness` (`freshHours`, `coolerHours`, `stepHours`, `stale`); `balance.smokehouse` (`slots`, `hours`). Save version 8: `KeptFish.freshFrom` and `KeptFish.curedAt`, `RackSlot.at`.
- The finder's big mark (entry 138): no new content fields and no save fields.
- The wreck and the bell (entry 139): `Region.exhibits` (`item`, `when`, `about`), something on show in the region's museum wing beside its jars. No save fields.
- The fly prototype's verdict (entry 140): no new content fields. Removed: `balance.fly` and `FlyTuning`.
- The guide's place and the wreck's dot (entry 141): no new content fields and no save fields.
- The tide trial's verdict (entry 144): no new content fields and no save fields.
- The tide pool round (entry 145): no new content fields and no save fields.
- A legend's odds (entry 146): `balance.legends` gains `chance` (`bait`, `lure`, `named`), `climbAfter`, `climb`, `climbOffPhaseMult` and `creditMax`. Removed: `balance.legendaryChance` and `Legendary.spawn.chancePerCast`. Save version 9: `castsBefore` (casts made in each zone before they were counted for each legend), `LegendSave.casts` and `LegendSave.drawnOn`.
- The pool animals (entry 147): no new content fields and no save fields.
- The sound trial (entry 148): no new content fields and no save fields.
- Closed water (entry 149): `Zone.closed`, the castaway's lines while a place has no water to cast into and this zone is the next to open, with `{date}` for the day. `carrying.why` is now required on a zone's `unlock`. No save fields.
- Waters in the painting (entry 152): `Zone.painted` (`near`, `far`, and optional `left` and `right`, in image coordinates), for every castable zone of a place whose waters have ground between them or can close beside one another. `Zone.closed` is also said over the zone's own water while aiming. No save fields.
- A hole in the ice (entry 153): `Zone.hole` (`x`, `y`, `rx`, `ry`, in image coordinates), at most one zone to a place; `balance.hole` (`depth`, `dropS`). No save fields.
- Either skiff (entry 190): `carrying.items`, a list of items any one of which will do, in place of `item`. No save fields.
- Shellfish (entry 191): no new content fields. The bait tag `shellfish`. No save fields.
- The reef's engine (entry 193): `Location.tide` and `Region.tide` (`mean`, `from`, `waves`, `sources`); world condition `tide` { states }; `Occurrence.tideMod` (`low`, `rising`, `high`, `falling`); `Legendary.spawn.tide` and clue dimension `tide`; `scene.backgrounds` also by the tide; `{time}` in `Zone.closed`; `Zone.noFishing` { why }; structure kind `line`; `Region.closures` (`Closure`: id, name, speciesIds, yearly, years, after, sources); `balance.legends.offTideMult` and `balance.closures.errandWaitDays`. No save fields.
- The rest of the reef's engine (entry 196): `Beat.ask` (`answers`: `text`, `reply`, `right`, `tide`, `wrong`, `flag`; `at`, `turn`); goals `seen` (`speciesIds`, `legend`, `kinds`, `days`, `locationId`, `zoneId`, `oneVisit`, `noCast`), `escaped` (`count`, `takerId`, `locationId`), `board` (`regionId`, `count`, `back`), `answer` (`tell`, `scene`, `any`) and `quiz` (`tell`, `questions`, `toWin`, `open`, `words`, `right`, `wrong`, `lost`, `later`); goal fields `maxCm`, `apart`, `seenFirst` and `limit` (catch), `maxCoins` and `giveBack` (`deliverFish`), `undersize`, with `speciesId` now optional (`release`), `with` and `stay` (`visit`); `Region.sizes` (`speciesId`, `minCm`, `maxCm`, `sources`); `Region.blackboard` (`name`, `keeper`, `rival`, `yours`, `lines`: `speciesId`, `cm`, `backCm`, `never`, `gone`; `smallest`: `cm`, `name`, `when`); `lists.json`, optional (`own`: `title`, `lines`: `id`, `text`, `hand`, `written`, `marks`; `faintUntil`); `Taker.warnS`; `Legendary.spawn.moonBest`; sign kind `scatter` and `Sign.stops`; `scene.piles` (`x`, `y`, `w`, `range`); `balance.errands` (`turnMin`, `stayGapS`), `balance.blackboard` (`takeBackAt`, `takeBackCm`, `closingDays`, `morningHour`), `balance.legends.offMoonMult`. Counts `escaped`, `escaped:<region>`, `lines:<region>`, `lineBack:<region>`. Save: `boards`, `ownList`; `quests[id]` gains `sighted`, `times`, `stayMs`, `stayAt` and `quiz`.
- `Hotspot`, `GatherNode`, `Item`, `Recipe`, `Page`, `Rumour`, `JunkTable`, `RigPreset`, `Region`, `Person`, `Quest`, `Shop`: defined in `src/content/schema.ts`, which is the reference.
