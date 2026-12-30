# Alaska: fishing design

Step 5 of the Alaska plan (`docs/archive/ALASKA-PLAN.md` section 5). It rests on the dossier beside this file (facts and sources), the story brief (`story.md`) and the voice sheets (`people.md`). It decides:
- the signature mechanic;
- the spots and zones;
- the water events, structure and takers;
- the legend's spawn and duel, and the named fish;
- the gear and boats;
- the errand goals the voice sheets need.

Each item ends in numbers the sim can check. The engine work it implies is listed at the end, for step 6.

Facts come from the dossier; where the dossier has no source yet, this file says "to source", and step 4 (species and occurrences) finds one or the item changes.

## In short

- **The signature mechanic is the runs.** Each salmon run is a curve over the real calendar. It builds, peaks and fades by the day, not by the month. Its strength and timing shift a little from year to year, the same for every player. Pinks keep the two-year clock.
- **The count.** The Kenai's sonar counts are read out every morning (Marlys's daily word) and chalked on a board on the Spit. The kings are counted every day, and nobody may fish for them.
- **No tide engine.** The moon stands for the tide, as it does in the Cayes: big tides at new and full moon, slack neaps at the half-moons. Tide waits for the Great Barrier Reef, which the spec gives "moon, tide and weather".
- **Five spots:** the Spit (arrival), the Bay, the River (the Kenai), Anchor Point and the Lake. That makes 14 castable zones, 7 or 8 of them with structure.
- **Three kinds of water event** (birds, school, rollers), **two takers** (the brown bear, and a harbour seal if step 4 confirms it), **four sightings**.
- **Two new boats** (a skiff for the bay and a drift boat for the river), an ice auger, and new baits and lures. No new rod tier: the big-game rig holds every ordinary fish, and the Hatch Cover is on the legendary pull.
- **Changes to the approved drafts**, all small and listed in the last section for Andy:
  - Marlys's opening day becomes a Monday or Thursday, with any salmon.
  - Augie's Wednesdays ashore make Marlys's "Alone" errand possible.
  - Tanner crab opens every winter.
  - The king crab is gone from the pots.
  - Rodel's white king depends on a figure still to source.

## 1. The runs (the signature mechanic)

### How a run works

A run is a curve over the day of the year. Each day it multiplies the bite weight of one species at certain zones.

Outside its days, that species is absent from those zones. It may still be present elsewhere: feeder kings live in the bay all year whatever the river's runs are doing.

| Part | What it is |
| --- | --- |
| Days | Start, peak and end, as dates. The curve rises smoothly from the start to the peak and falls to the end; real runs build slower than they fade, so the fall is shorter |
| Height | The multiplier at the peak. At the peak a run fish should take about half the bites in its zones on the right gear |
| The year | Each calendar year draws a strength (×0.6 to ×1.4) and a shift in timing (up to five days early or late), seeded by the year alone, so every player has the same year. The dossier's 2026 sockeye came four days late |
| Pinks | Even years ×1, odd years ×0.25. ADF&G says pinks are "highest on even-numbered years"; odd-year surprises happen, so the yearly draw still varies it |
| Count | For the runs the sonar counts, a figure per day: the peak count × the curve × the year × a daily wobble of ±30% (seeded by the date). Rounded the way a posted number is |
| Fishable | False for the Kenai kings: counted, seen rolling, never bitten |

**Bright fish.** The dossier found no source for "bright fish fetch more", and selling is already a disclosed departure (decisions 109). I'm dropping the idea: no price change and no note on the card. Fewer inventions.

### The runs in the game

Dates are the dossier's run table (ADF&G 2022 timing sheet and guides). Count figures are first guesses to be checked against ADF&G's daily sonar archive in step 4. Peak heights are set by the sim in step 7.

| Run | Species | Where | Start · peak · end | Count at the peak | Fishable |
| --- | --- | --- | --- | --- | --- |
| Kenai kings, early | King | River: all zones | 15 May · 15 Jun · 30 Jun | 130 large kings a day (step 4) | No |
| Kenai kings, late | King | River: all zones | 1 Jul · 22 Jul · 15 Aug | 650 a day (step 4, derived) | No |
| Kenai sockeye | Sockeye | River: lower and middle | 5 Jul · 25 Jul · 25 Aug | 120,000 a day (step 4) | Yes |
| Kenai coho | Coho | River: all zones | 25 Jul · 20 Aug · 15 Oct | none (not counted by sonar) | Yes |
| Kenai pinks | Pink | River: lower and middle | 15 Jul · 10 Aug · 31 Aug | none | Yes, by parity |
| Hooligan | Eulachon | River: lower (net) | 10 Apr · 15 May · 10 Jun | none | Yes |
| Fishing Hole kings (stocked) | King | Spit: the Fishing Hole | 15 May · 15 Jun · 5 Jul | none | Yes |
| Fishing Hole coho (stocked) | Coho | Spit: the Fishing Hole | 15 Jul · 15 Aug · 15 Sep | none | Yes |
| Spit pinks | Pink | Spit: the beach | 25 Jun · 20 Jul · 15 Aug | none | Yes, by parity |
| Sea-run Dollies | Dolly Varden | Spit: the beach | 15 May · 15 Jun · 15 Jul | none | Yes |
| Anchor River coho | Coho | Anchor Point: the mouth | 1 Aug · 20 Aug · 15 Sep | none | Yes |

*Step 4, 7 December 2026: the counts, from ADF&G's daily sonar archive (Fish Counts pages).*
- **Sockeye** (river mile 19): the highest day was 195,029 (26 July 2023), 191,328 (17 July 2024), 249,944 (27 July 2025) and 171,844 (24 July 2026, a poor year of 1.1 million). Days over 20,000 ran 43, 30 and 44 in 2023–25 and 8 in 2026. The design's 60,000 was far too low; 120,000 at the curve's peak, with the year's ×0.6 to ×1.4 and the day's ±30%, gives peaks of about 50,000 to 220,000 and keeps Marlys's "over 20,000" errand easy in late July, as in real years. No errand changes.
- **Early-run kings** (large kings, river mile 14): highest days 170, 102, 172 and 114 (2023–26), all on 13 or 14 June; season totals 1,365 to 2,541. 130 at the peak fits.
- **Late-run kings**: ADF&G's daily page refused automated reading, so the peak is derived, not read: the 2025 season total of 15,015 large kings (a guide site quoting the sonar) spread over a 1 July – 15 August curve peaking on 22 July gives about 650 a day at the peak. Low confidence until someone reads the daily page.

Steelhead (Anchor Point, September and October; catch-and-release) and chum (the bay, rare) stay on ordinary month weights, since neither is a run people fish by. The feeder kings in the bay are on month weights too, strongest September to March, when the winter fishery is open.

### The count, where it is read

- **Marlys's daily word** (people.md): kings first, always, with her opinion; then sockeye or coho in their months; then one known fish good at a known place.
  - The kings' run is closed, so her opinion is the closure, said a different way each day.
  - In winter there is no count. She reads the tide book instead, the biggest tide of the week from the moon, plus the lake ice and whether the winter kings are in.
- **The count board**: a chalkboard on the Spit, by the tackle counter, with yesterday's figures. It is a hotspot; tapping it shows the day's figures and the run's shape so far (building, peak, fading).
- **The guide** ("What do I know?") marks a known run fish "running now" at its places, with the count when there is one.

### Count-only kings

The two Kenai king runs have no occurrence: nobody may fish for them in 2026 (dossier, "Law and conservation"). They show in the count and as a water event, **kings rolling**, in the river's zones during their runs. The event carries nothing (its boost is ×1). The first time, it's a thought card. It is the region's whole theme in one sight: the fish that went away, rolling past, untouchable.

The legal kings are the stocked ones at the Fishing Hole (May to early July) and the feeder kings in the bay (all year; the winter fishery runs September to March).

## 2. Spots and zones

Five spots. The port is Homer, on the Spit. The River and the Lake are up the road, as the Rapids were two days up the Negro.

| Spot | How you get there | Zones (castable unless marked) | Structure |
| --- | --- | --- | --- |
| **The Spit** (arrival) | Open on arrival | **The Fishing Hole**: the stocked lagoon. Kings May to early July, coho July to September, Dollies, staghorn sculpin. **The beach**: the Spit's shore. Pinks, Dollies, coho, starry flounder, herring. **The harbour floats**: greenlings, great sculpin, saffron cod, pollock, octopus by hand, all year | Fishing Hole: *rocks*, the armour-rock groyne at the entrance and the riprapped berm (City of Homer, step 4). Floats: *pilings*. Beach: none |
| **The Bay** | Your own skiff (new boat) | **The bluffs**: trolling water. Feeder kings all year, coho and pinks in summer, chum, spiny dogfish, salmon shark (epic). **The ledge**: 50 to 200 ft by a pinnacle. Halibut, Pacific cod, pollock, arrowtooth, big skate, Irish lord, great sculpin. The Hatch Cover's water. **The south shore**: rock and kelp. Black, dusky and yelloweye rockfish, lingcod (July to December), kelp greenling. **The crab ground**: not castable, pots only. Tanner crab (October to February), octopus, Dungeness (release) | Ledge: *rocks* (the pinnacle). South shore: *kelp* (a new structure kind). Bluffs: none |
| **The River** (the Kenai) | The drift boat (new boat) | **The lower river**: tidal, below Soldotna. Sockeye, pinks, coho, starry flounder, Dollies; hooligan by net in spring. **The middle river**: Skilak to Soldotna, with the boulder below the rapids. Rainbow trout, Dollies, coho, sockeye; the Senator. **The upper river**: Skilak outlet, drift only. Rainbow trout, Dollies, lake trout (epic, spring and fall at the outlet) | Lower: *timber*, sweepers along the banks (low confidence, step 4). Middle and upper: *rocks*, boulders (ADF&G) |
| **Anchor Point** | By road; open on arrival | **The river mouth**: the Anchor River, open 16 July to 31 October (2026 rules). Dollies, coho, steelhead (epic, release). **The beach**: starry flounder, staghorn sculpin, Dollies, pinks; thin in winter. **Nearshore**: off Marlys's beach, reached only in her skiff once she lends it. Halibut "chickens", pinks, coho | River mouth: none (step 4 found no source for driftwood). Others: none |
| **The Lake** | By road; open on arrival | **Open water**: about 25 April to 30 November. Rainbow trout, Arctic char, landlocked coho. **Through the ice**: about 15 December to 20 March, with the ice auger. The same fish, plus burbot at night (rare) | None |

**Counts:**
- Castable zones: 14.
- Zones with structure: 7 of 14, exactly half, which the contract needs. *Step 4, 7 December 2026:* the Anchor River mouth's driftwood found no source, so it stays without structure. The Fishing Hole's rocks are sourced: the City of Homer's 2009 memo describes armour rock on the entrance-channel groyne and riprap on the berm of the man-made, roughly five-acre lagoon. The lower Kenai's sweepers are not: the Kenai River management plan and the bank restoration projects talk of streamside debris, undercut banks, and cabled spruce and rootwads, but only in search excerpts. Kept, low confidence. If step 7 drops it, the count falls below half and the Anchor River mouth or the beach needs a structure.
- Spots with water events: four of the five.

**The Lake** is a disclosed composite (dossier question 13). Real stocked lakes near Kasilof each get only some of these fish, so the game's lake is unnamed and the guide says so. Burbot there is disclosed too (question 14).

**The Lake between seasons.** Between the open-water and ice windows the Lake has no fishing: the ice is unsafe. The card says so plainly, which is ADF&G's own warning: "three feet thick in one place, and one inch thick just a step away".

**Marlys's beach.** Her family's set-net site is on the east-side beach. The game puts its water in Anchor Point's nearshore zone. Step 4 checks whether the set-net sections closed in 2023 to 2026 reach that far south. If they don't, the zone is named for the beach up from Anchor Point (toward Ninilchik) and stays in the same spot.

*Step 4, 7 December 2026: they don't, and the fallback doesn't quite fix it.* The closed set nets are the Upper Subdistrict's, whose southern edge is the Ninilchik small boat harbour (5 AAC 21.200); Anchor Point is in the Lower Subdistrict, where drift gillnets had openings in July 2025 and 2026. "Toward Ninilchik" is in the closed water only from Ninilchik north. **For Andy (Marlys's errands 5 and 6 and her story):** name her family's site on the Ninilchik–Kasilof beach and let Anchor Point's nearshore stand for it, disclosed; or keep Anchor Point and give another reason she is off the water. Dossier question 15.

### The arrival spot in winter

This is the region's weakest point (dossier question 3). The castaway will most likely arrive in winter, and the Spit must still pass the variety rule: four kinds each over 5% of bites, none over 35%.
- **The plan.** In winter the harbour floats carry the Spit: whitespotted greenling, great sculpin, saffron cod, staghorn sculpin, pollock and starry flounder. GBIF has local records of all of them; step 4 looks for a winter shore source.
- **If no source turns up:** the floats keep these fish at medium confidence, disclosed. *Step 4, 7 December 2026: that is where it landed.* ADF&G's Homer shore sheet covers the Spit's tip "spring – fall" only and never names the floats; FishBase supports saffron cod inshore in winter. The drafts weight saffron cod up December to March and the other float fish slightly down; the feeder king at the Spit tip (rare, all year) is the one sourced winter shore fish. Dossier question 3.
- **The fallback** is a cheap first skiff sold on arrival, with the bluffs counted as the winter arrival water.

### Daylight and night

Homer's real sun gives 6 hours of daylight at the solstice and almost no night from mid-May to early August (dossier table). The region keeps it:
- Winter is short days and long nights.
- Summer is endless dusk.

The quota of four night-biased fish comes from winter: burbot through the ice, great sculpin and saffron cod at the floats, spiny dogfish at the bluffs. Each needs a night source in step 4; any without one drops to no bias.

*Step 4, 7 December 2026:* only burbot has a source (night ×1.8, dawn and dusk ×1.4, day ×0.5). Spiny dogfish keeps a mild bias (night ×1.3, dusk ×1.2) on a weak source. Great sculpin and saffron cod found none and have no bias. With lake trout's dusk lean at the Skilak outlet, the region has 2 night-biased and 3 dawn or dusk fish against the quota's 4 and 4. Dossier question 9 asks Andy whether to relax it.

Rodel's "Off shift" errand uses clock hours (midnight to three, in June), not the night phase, because in June there is no night.

## 3. Water events

Three kinds, nine events.

| Event | Kind | Zone | When | Carries | Source |
| --- | --- | --- | --- | --- | --- |
| The push in the Fishing Hole | school | Fishing Hole | Its kings' and coho's run days | Kings, then coho, ×2.5 | ADF&G: the best lagoon fishing is when the tide runs in or out of the lagoon |
| Gulls on the bait | birds | Spit beach | May to September | Pinks, coho, Dollies, herring ×2.5 | ADF&G: kings and salmon feed on the bait fish the birds work |
| Herring under the floats | school | Harbour floats | All year | Herring, greenlings ×2 | ADF&G's herring jig rule. Herring at the harbour as a sight is still unsourced (step 4); kept, medium |
| Birds on the bluffs | birds | Bay bluffs | All year | Kings, coho ×2.5 | ADF&G: look for feeding gulls |
| Birds over the ledge | birds | Bay ledge | June to August | Halibut, pollock ×2 | IPHC: adults leave the bottom for sand lance and herring (also the Hatch Cover's swirl sign) |
| Kings rolling | rollers | River: all zones | The two king runs | Nothing (×1) | The count; ADF&G sonar |
| The reds' push | school | Lower and middle river | The sockeye run | Sockeye ×3 | ADF&G: sockeye "travel very close to shore" (Russian River guide); in dirty water they hug the shoreline (ADF&G staff to Alaska Public Media, 2016) |
| Coho jumpers | rollers | River, and the Anchor River mouth | The coho runs | Coho ×2.5 | ADF&G: "Look for a concentration of 'jumpers'" |
| The hooligan run | birds | Lower river | The hooligan run | Eulachon ×3; belugas often follow it in | Local news; belugas chase hooligan in spring (NOAA) |

**Rates.** At the Spit, aim for 20 or more events an hour in summer, in every phase, as at the Town Pier. In winter, with only the floats' herring, aim for 8 or more; the test asks for the summer figure and reports winter's.

## 4. Takers

| Taker | Where | When | Prey | Rate | Source |
| --- | --- | --- | --- | --- | --- |
| Brown bear | River: middle and upper | June to October; dawn, day and dusk | Hooked fish 30 to 90 cm | About one fight in 50 there | Kenai refuge rules and biologists' notes; a 2020 video of a brown bear taking a salmon off a line (dossier) |
| Harbour seal | The Fishing Hole | May to September | Salmon 40 to 100 cm | About one fight in 60 | Medium: harbour seals in the lagoon during the king run (Homer News, 9 June 2021) and in the harbour (Homer News, 2015); Wikipedia on seals chasing salmon. Kept (step 4) |

Bears sleep in winter. Takers have no months today, so they gain world conditions (engine, below).

The Hatch Cover's **takes** sign uses the same mechanism: a cod being fought on the ledge at a half-moon is taken.

## 5. The legend: the Hatch Cover

| Part | Design |
| --- | --- |
| Spawn | The Bay, the ledge. May to September (best June to August). Dawn, day and dusk, which in June is all of it. Moon: **not** new or full (moons 1, 2, 3, 5, 6, 7): "never on the big tides". Bait: a whole octopus or a salmon head. Chance per cast 0.1, as for the other legends |
| Her size | 220 cm and about 165 kg, by IPHC's length–weight formula (step 7: cut from 240 cm to meet the legend rule, at most 1.1 times the pool maximum). The dossier puts real giants at 200 to 230 kg |
| Ordinary halibut | Pool maximum 200 cm (about 120 kg); common around 90 cm (9 kg, the "chickens"). Archetype *diver*: the last dive near the boat is the halibut's chaos at the surface. Does not seek cover. Strength factor 1.35 |
| Her duel | Four stages (story.md). 1, dead weight: a *bulldog* on the pinnacle (rocks, pull 1.2), to steer off. 2, back to the bottom: a *diver*. 3, the long raise: a *bulldog*, no cover. 4, at the boat: a *thrasher* with a second wind of 0.35. Then the choice, with the harpoon in Augie's hand |
| Her numbers (sim, this step) | Strength factor 1.35, stamina ×1.5, pull ×1. On the big-game rig, ratio 1.13, the same as the Bishop's 1.14. The bot wins 88%, in about 100 s, and the pinnacle cuts the line in 12%. The Bishop is 94% in 98 s. On the offshore rod she can't be landed (ratio 2.4). **Step 7:** at 220 cm she needs pull ×1.16 and stamina ×1.35 for the same duel: ratio 1.13, the bot wins 86% in 120 s, 0% on the offshore rod (ratio 2.42); tests/alaska.test.ts |
| Targets for the test | Ratio 1.05 to 1.2 on the big-game rig; win over 25% (the Bishop's test) and under 95%; 80 to 130 s; under 2% on the offshore rig. A sign within ten minutes at the ledge in daylight in season; hooked within an hour of daylight fishing there with every clue met |
| Signs | Shadow (the fish finder over the ledge; needs the finder), takes (a cod at slack water), swirl (summer birds over the ledge), follow (a jig worked off the bottom). Four kinds; the contract needs three |

**The ordinary halibut ladder** (sim, this step). A halibut's pull passes each rod's power at about:
- 120 cm (24 kg) on the graphite rod, the expected arrival gear;
- 150 cm (49 kg) on the offshore rod;
- never on the big-game rig.

So chickens are fine on arrival gear, and the big ones need the big-game rig: Augie's errands climb that ladder.

A 100 kg halibut (Augie's crane errand) comes up about once in 70 halibut on the large hook with a big bait, and once in 280 on a plain hook. Target for step 7: **about one in 40 ledge halibut on the large hook with an octopus or salmon head.** That is an afternoon on the ledge, set by those baits' size shift.

## 6. Named fish

| Fish | Spawn | Fight | Notes |
| --- | --- | --- | --- |
| **The Ghost** (Rodel's) | The Bay, the bluffs. September to March. On herring, trolled or still. Chance per cast 0.05 | A king, stamina ×1.5. About 110 cm and 16 kg: bigger than any tournament winner (about 12 kg) | Always white-fleshed, which the card shows when he is cleaned. Released, nobody will believe it |
| **The Senator** (Kit's) | The River, the middle zone, at the boulder. All year. On a bead or fly (lure only; bait is banned from 16 September to 31 December). Chance per cast 0.05 | A rainbow, stamina ×1.5. About 80 cm | Kenai rainbows over 41 cm go back (the Kenai rule is one a day under 16 in), so he is always let go. Kit's errand is to look and let him go |

**White kings.** A king's flesh is rolled red or white when it is kept and cleaned. The share of white kings among Cook Inlet feeder kings is **to source**; the 2026 tournament had a prize for the biggest one. Two cases:
- If the real share is about one in six or more, Rodel's "Is it white" errand runs as drafted.
- If it is rarer, the errand ends at the first white king or the fifth red one, with a scene for each. That keeps it from becoming a grind without inventing biology. **Andy's call when the figure is in.**

## 7. Gear and boats

**What Alaska expects you to bring.** The graphite rod, braided line, the spinning reel and the steel hook, all sold in the Cayes and on the river. With herring, that is the arrival rig, `alaska-arrival`. The steel hook holds fish to 95 cm, so a big king or halibut straightens it (decision 90). That is how a player learns to buy the large hook here.

**New in Homer**, at a tackle counter on the Spit with no person behind it, like the river's Casa do Pescador. Every item opens something:

| Item | Kind | Opens |
| --- | --- | --- |
| Frozen herring | Bait | Kings, halibut, the Ghost; the arrival bait |
| Octopus | Bait (big) | Halibut, and the Hatch Cover |
| Salmon head | Bait (big), not sold | Made from any salmon kept and cleaned at the dock's tables; Rodel gives the first. The Hatch Cover's other bait |
| Bead | Lure | Rainbow trout and Dollies on the river; the Senator |
| Salmon fly | Lure | Sockeye on the Kenai (real anglers "floss" them), coho |
| Flasher | Lure (troll) | Kings on the bluffs |
| Halibut weight | Sinker | Halibut on the ledge bite better with it (ADF&G: 8 to 32 oz to hold bottom in current) |
| Ice auger | Tool | The Lake through the ice |
| Skiff | Boat | The Bay |
| Drift boat | Boat | The River (motor-free above Skilak; drift-only Mondays below it in summer) |

The crab pot, the fish finder, the jig and the spoon from earlier regions are sold here too. The finder is needed for Augie's first errand and the Hatch Cover's shadow.

Prices come from the sim, by the ladder rule, at step 7. The port economy is "working well" (playtest notes), so Alaska follows the same ladder.

**Augie's boat.** He rides in your skiff as the companion, in the Bay, at dawn, day and dusk, once his first errand is done, **except on Wednesdays**. In 2026, charter anglers may not keep halibut on Wednesdays, so he stays ashore and says so. Unguided anglers may, so Wednesday is the day you fish the bay alone. That is the real rule, and it is how Marlys's "Alone" errand works.

The boat and shack he offers at the end are story, not gear.

## 8. The errand goals, settled

The voice sheets list 16 new goals or fields. Most fold into fields on the goals the game already has. That leaves two new goal types and a dozen fields:

| Errand | Goal |
| --- | --- |
| Marlys 1, Alone | `catch` halibut, min 90 cm, `alone` (no companion with you). Easiest on a Wednesday |
| Marlys 2, The count | `catch` sockeye at the River, `countOver` 20,000 (the run's count that local day) |
| Marlys 3, The new rules | `catchAny` with `method: net` at Anchor Point's beach, in July (a seine hotspot shown while the errand runs). **The 2026 beach-seine rule is unverified** (dossier); if step 4 can't source it, the errand becomes mending her net for the opening that doesn't come, a `craft`. *Step 4, 7 December 2026: sourced, and it points to the fallback.* The rule exists (Board of Fisheries, 1 May 2026), but it opens only when the late-run king forecast passes 14,250; 2026's was 12,718, no permits were issued, and no seine fished. It is also an Upper Subdistrict fishery, not Anchor Point's. **Flag for Andy** (dossier question 16) |
| Marlys 4, The Dollies | `catchAny` 3 Dolly Varden at the Anchor River mouth, `daysOpen` 7 (within a week of 16 July) |
| Marlys 5, Off the trailer | `catchAny` 1 in the nearshore zone (asked for once she has lent her skiff; since decisions entry 190 the player's own skiff reaches that water too) |
| Marlys 6, Opening day | `catchAny` salmon in the nearshore zone, `when` a Monday or Thursday in July. Those were the east-side set-net's regular opening days: 7 a.m. to 7 p.m. Monday and Thursday (5 AAC 21.320, confirmed in step 4). It changes from "on the date" to "on an opening day", and from a sockeye to any salmon, because sockeye barely bite in salt water |
| Augie 1, Find me the ledge | `scan` 3 zones of the Bay with the finder (new goal type) |
| Augie 2, Settle a bet | `catch` halibut, `eachBait` [herring, octopus] |
| Augie 3, The pots | `catch` 3 Tanner crab from a pot on the crab ground, in season |
| Augie 4, The old ground | `catchAny` 1 from a pot on the crab ground: whatever comes up. The king crab is not in the pots at all (none in the bay survey since 2005), which is his point |
| Augie 5, The tournament | `catch` king, `minKg` 10, `kept`, in March |
| Augie 6, The crane | `catch` halibut, `minKg` 100, `kept` |
| Kit 1, Before the weather | `catchAny` 3, `withinH` 3 (hours from taking the errand) |
| Kit 2, From the air | `catchAny` 1, `inEvent` |
| Kit 3, Through the ice | `catchAny` 1 at the Lake's ice zone |
| Kit 4, The Senator | `legend` the-senator landed (new goal type) |
| Rodel 1, Off shift | `catchAny` 1, `when` hours 0 to 3 local, in June |
| Rodel 2, Is it white | `catch` king, `kept`, `flesh: white` (see section 6). *Step 4: the king record's white share is 0.2* (21% of the 2019 winter tournament's kings, about 20–25% in 2017; Homer News), so about one kept king in five is white and the errand runs as drafted |
| Rodel 3, The box | `deliverFish` sockeye and halibut, `kg` 20, to Rodel |

**Tanner crab every winter.** The real noncommercial season opens only when the survey allows. 2024–25 was open; 2025–26 and 2026–27 were not confirmed (dossier question 8). The game opens it every October to February and the guide says it is "by permit, when the survey allows". Modelling closed winters would add an engine piece and can strand Augie's third errand for a year.

## 9. Species notes for step 4

Step 4 writes the records. These are the design's calls on them:
- **Steelhead and rainbow** (dossier question 7): two records, one scientific name, each saying it is the same species. Anglers, the guide and the museum all treat them apart. Steelhead is release-only everywhere.
- **Kenai rainbows** may be kept under 41 cm only (an occurrence-level keep limit, new). Lake rainbows may be kept.
- **King crab** is dropped. It is not in the pots and not on the list of other creatures. The other creatures are:
  - Tanner crab;
  - octopus;
  - Dungeness (release);
  - cockle and mussel, if ADF&G confirms they are open (dossier question 11). If not, helmet crab is the alternate. *Step 4, 7 December 2026:* both are open as "other shellfish" (2026 regulations, p. 82); cockles are dug on the Mud Bay side only, since east-side beaches to the Spit's tip are closed to clamming. Helmet crab dropped.
- **Sightings:**
  - beluga (lower river, with the hooligan in spring and in fall);
  - humpback (the Bay, summer);
  - sea otter (the Bay and the harbour, all year);
  - orca (the Bay, summer).
- **Archetypes** (first guesses):
  - Kings: runner. Coho: jumper. Sockeye: runner. Pinks and Dollies: runner, light.
  - Halibut: diver, no cover. Lingcod: bulldog. Rockfish: bulldog.
  - Salmon shark: runner, strength factor at most 1.2, so a 240 cm shark stays under the big-game rig's power.
  - Rainbow trout and steelhead: jumper. Lake trout: diver. Burbot: bulldog.

## 10. Engine work for step 6

| Piece | What it is | Used by |
| --- | --- | --- |
| Runs | `Region.runs`: curves by date, yearly strength and timing, pink parity, daily count, fishable or not. Multiplies occurrence weights. Count board hotspot; guide marks; daily-word fills (`{kings}`, `{reds}`, the tide from the moon) | The signature; Marlys |
| World conditions | `date` (a window of days), `weekday`, `hours` (local clock) | Zones, events, companions, goals |
| Zone conditions | `Zone.when` (world) and `Zone.unlock` (player: an item, a flag) | Anchor River season, the Lake's ice and open water, the nearshore zone |
| An item condition | Unlock by owning an item | Drift boat, ice auger, Marlys's skiff |
| Takers with conditions | `Taker.when` | The bear's months |
| Structure kind | `kelp` | The south shore |
| Keep limit | `Occurrence.keepMaxCm` | Kenai rainbows |
| Flesh | `Species.flesh` (share white), rolled on keeping, shown on the card; a named fish can fix it | Kings, the Ghost, Rodel |
| Salmon head | Cleaning a kept salmon at the dock gives one | The Hatch Cover's bait |
| Goal fields | `alone`, `countOver`, `method`, `daysOpen`, `when`, `withinH`, `eachBait`, `zoneId`, `minKg`, `kept`, `inEvent`, `flesh`; `deliverFish` gains `kg` and species lists | Errands above |
| Goal types | `scan` (zones read with the finder), `legend` (a named fish or legend landed) | Augie 1, Kit 4 |

Each piece is small, and none touches the fight. The runs are the only real system. Tests to add with them:
- run curves and parity;
- the count's figures and seeding (same day, same count);
- arrival variety at the Spit in January, April, July and October;
- event rates;
- the bear's rate;
- the Hatch Cover's duel numbers above.

## 10a. Andy's calls after step 4 (7 December 2026, decisions entry 114)

1. **Marlys's beach** is on the Ninilchik–Kasilof beach, inside the real closure. Anchor Point's nearshore zone stands for it in the game, disclosed like the Lake.
2. **Her seine errand** is the fallback: a `craft`, mending the seine the Board allowed in May 2026, which never fished because the king forecast fell short.
3. **The night quota** is relaxed for Alaska to the sourced fish (burbot, and spiny dogfish's mild lean; lake trout at dusk), disclosed. No biases are invented.

## 11. For Andy: changes to what you approved

Small, and all on the fishing side. *Andy approved all five, 7 December 2026 (decisions entry 112).*

1. **Marlys's opening day** is on a Monday or Thursday in July (the set-net's old opening days), not one date a year, and her catch is any salmon, not a sockeye: sockeye barely bite in salt water.
2. **Augie doesn't charter on Wednesdays**, because Fish and Game won't let charter clients keep halibut that day. That is when the castaway fishes alone, which is Marlys's first errand.
3. **Augie's pots**: Tanner crab every winter in the game (the real openings vary). His "old ground" pot never brings up a king crab; the king crab is gone from the game except in talk.
4. **Rodel's white king**: if white kings turn out rare, the errand ends at the first white or the fifth red king.
5. **Marlys's seine**: if the 2026 seine rule can't be sourced, that errand becomes mending her net for an opening that doesn't come.
