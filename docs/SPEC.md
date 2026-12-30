# Castaway Angler — Game Spec

Nov 12, 2026 · @Andy

## 1. How to use this spec

This spec defines a fishing and crafting game that runs as a web app installed to the iPhone Home Screen. It is built in milestones, starting with a one-scene fishing prototype. "Castaway Angler" is a working title.

**Status.** This spec began on 12 November 2026 as the handoff for an empty repo. It is kept as the description of the game as it is now: when the build changes how the game works, the section it touches changes with it, and `docs/DECISIONS.md` records why. Four regions are built and v1 is in playtest (section 14). How the code is organised is in `docs/ARCHITECTURE.md`, and the working rules for the build are in `CLAUDE.md`.

**How the sections bind.** Sections 10, 11 and 14 are instructions for the build. Sections 2 to 9 are design intent the build must serve. Sections 12 (research and writing) and 13 (art) are separate workstreams that run in their own sessions, in parallel with the build. Every region, built or to come, must meet the region contract in section 14. The work between the Amazon and Alaska was planned in `docs/archive/IMPROVEMENT-SPEC.md`; what it settled is folded in here, and `docs/DECISIONS.md` has the detail.

**Decisions already made**

| Topic | Decision | Source |
| --- | --- | --- |
| World view | Illustrated 2D scenes with tap hotspots; travel by map | Andy |
| Art | AI-generated images supplied by Andy; placeholders until they arrive | Andy |
| Clock | Each location runs on its own real local time and season | Andy |
| Landing a fish | Light tension fight; small fish land automatically | Andy |
| Platform | Static site on GitHub Pages, added to the Home Screen as a web app | Assumed |
| Layout | Portrait, playable with one thumb | Assumed |
| Players | Single player, no accounts, no backend, no analytics | Assumed |
| Save | On the device, with export and import of a save code | Assumed |
| Survival | No hunger, health or death | Assumed |
| Start region | The island sits in the Caribbean, so its species are real | Assumed |

Rows marked Assumed were the defaults set before the build began.

**When goals conflict**, the pillars in section 2 win in the order listed.

## 2. Vision and design pillars

You wake up shipwrecked with an old fishing pole. You fish, gather and craft your way off the island, then sail a world of real places and real species, filling a field guide and chasing your own records.

*Fishing is the centerpiece; the people and the legends are how the world answers it.*

The pillars, in priority order:

1. **Chill.** No countdown timers, no hunger, no death. The worst outcome is a lost fish and a story about it.
2. **Discovery is the reward.** The game never shows a full table of where and when a fish appears. Players earn that knowledge by catching, sighting and listening, and the game records it for them.
3. **Real.** Real species, real places, real behaviour. Where gameplay bends reality, the field guide states the real fact.
4. **Earned access.** Every scene shows something not yet reachable: a silhouette too big for the line, a zone beyond casting range, a blank field guide slot.
5. **Compete against yourself.** Personal bests per species. No leaderboards.

**Non-goals for now:** 3D, multiplayer, monetisation, combat, a native App Store build.

**The test for any feature:** does it give the player something new to find out, or a new way to act on what they found out? If neither, cut it.

## 3. Core loops

Three nested loops carry the game. Fishing is the moment loop; crafting and buying are how the session loop feeds the long arc.

| Loop | Length | Steps | Reward |
| --- | --- | --- | --- |
| Moment | 30 to 90 seconds | Pick a zone and rig, cast, wait or retrieve or stalk, bite, set the hook, fight, reveal | Species, size, personal-best flag, new field guide data |
| Session | 5 to 15 minutes | Check the clock and the log, choose a place and rig, fish, sort the catch, craft or buy, check traps | A better rig, a quest step, a filled-in field guide cell |
| Long arc | Weeks | New gear tier, new zone or location, new species pool, rumours of rarer fish, trophies, legendaries, museum | New places and the next wall to climb |

**The role of crafting.** Crafting is the island's, as the market is the Cayes' and the runs are Alaska's (decisions entry 137). On the island it is the only upgrade path. It ends when the raft leaves: after the island, markets are the upgrade path, and junk becomes finds to sell. Preserving is the one craft that travels, because a fish loses its price after a day: each town has a smokehouse that cures fish its own way (section 8).

**Sorting the catch** is a real choice each time: keep to sell, keep as bait for a bigger fish, keep for a recipe or quest, or release. The field guide records the catch either way, so selling never costs collection progress.

## 4. Fishing system

Fishing is one continuous touch interaction in a portrait scene: drag to cast, wait or reel, tap to hook, hold and release to fight.

**Scene anatomy.** Each fishing spot is one illustrated scene. The lower 55 to 60 percent is castable water, split into named zones such as shallows, mid-water, deep and structure. Each zone is a band of cast distance, from its own start to the next zone's, and is at least 0.15 of a cast wide, so a lure brought back through it spends seconds there (decisions entry 133). The nearest water the player can fish starts at the feet, whichever zone that is today; a line on the water marks where each zone beyond it begins (decisions entry 151). Where a painting has ground between its waters, such as a river, a gravel bar and the surf, each zone says which water is its own, and the aim steps over the ground (decisions entry 152). Each zone has its own species pool. The rod's cast range decides which zones can be reached.

**Closed water.** A zone can have a season or wait on something the player needs. The painting follows the date and the water level, never what the player carries. When a place has no water left to cast into, the castaway says why on arriving and on a tap: what they lack, or that the season has closed it and the day it opens. The Rig sheet lists the water that is there today, with the reason for any the player cannot fish yet (decisions entry 149). Where part of a painting's water is closed and part is open, the closed part is greyed in its place while aiming, with its name, why, and the day it opens. A cast cannot land there, and nothing takes a lure on its way over it (decisions entry 152).

**Tides.** A place or a region can have a tide, worked out from real figures by the hour. It is low, rising, high or falling, each against that day's own high and low. Water, paintings, water events, takers, signs, remarks and thoughts can go with it, a kind can be more likely at some states, and a legend can have a best tide. It only ever makes a time better: nothing needs one state of it. The map says what it is doing, and water it has shut says the hour it will be back. A change of the tide on the water waits until the line is in (decisions entry 193). No region has one yet; the Great Barrier Reef will be the first.

**Water nobody may fish.** A place can have a line on its water, with no fishing past it. A cast stops just short of the line, and the castaway says why the first time. While aiming, the line is drawn with its name. What swims past it can be seen and sketched, and comes to no bait. A place can also be only for looking: no rod, no cast, and the reason said on arriving and on a tap or a drag that would have cast (decisions entry 193).

**Closed seasons.** A kind can be closed to fishing in a region on the law's own dates, the same each year or as published year by year. While it is, it does not bite, and a legend or named fish of that kind cannot be hooked. They can all still be seen. A fish that comes to look says the day it opens, and the guide says when it opens or next closes (decisions entry 193).

**Legal sizes.** A region can have a shortest and a longest length for a kind. A fish outside them goes back, and its card says why. It still counts in the guide. A place can have a longest length of its own, and the shorter of the two holds (decisions entry 196).

**Casting.** Touch, drag back and release, like a slingshot. Drag length sets distance and drag angle sets direction. A landing marker previews the spot, with the name of its zone over it, or, in a thin band of a painting, with the zone's own name lit at the left. Better rods reach further and wobble less.

**Through the ice.** Where the water is a hole in the ice, there is no aim and no throw. A tap or a pull lets the line straight down the painted hole, and it counts as one middling cast every time, never as a long one. A lure is worked up and down there, with the same gauge. The fish stays out of sight until it is landed. The line swings in the hole as the fish runs, and a jump is a thrash: the line jerks, water slops in the hole, and the rule for letting go is the same. The gauges, the odds of a bite and the fight's rules are those of open water. The zone's label stands by the hole and shows the fish finder's reading (decisions entry 153).

**Three active methods**

| Method | Rig | How it plays | Available |
| --- | --- | --- | --- |
| Bait and wait | Hook, bait, float | The float sits. After 5 to 45 seconds it twitches (nibbles), then dips (bite). Tap inside the hook window, 0.6 to 1.5 seconds, wider for small fish. | From the start |
| Lure retrieve | Lure | Hold to reel the lure back. Each lure has a speed band that attracts strikes. Strikes come mid-retrieve. | After the first crafted lure |
| Sight casting | Either | Silhouettes cruise visible paths in shallow zones. Land the cast one to three body lengths ahead of the fish. Landing on top of it spooks it for a while. A fish sees a waiting bait or a passing lure only close by, within a fifth of the screen. It gives up after the time to swim there and a little more, or once a lure outruns it. While it comes, other bites wait only in the last second. | From the start, in the lagoon |

Silhouettes are true to each species in shape and relative size, so players learn to read them. Passive methods (traps and nets) are in section 8.

**The fight.** One control: hold to reel, release to give line.

- A tension gauge has green, yellow and red bands. Reeling and fish surges raise tension. Releasing lowers it, and the fish regains distance.
- Each species has a strength factor, a stamina value and a behaviour archetype: runner, diver, jumper, bulldog or thrasher. Archetypes differ in surge timing, so fish feel different.
- Red for more than about 1.5 seconds snaps the line and loses the hook or lure. Zero tension for more than about 2 seconds pulls the hook and loses only the bait.
- A fish below 18 percent of the rig's power (`autoLandRatio`) lands automatically with a short reel-in. Above that, a fresh fish holds against the reel for a few seconds, so even a small uncommon fish is a fight.

| Rarity | Target fight length | Measured on home gear |
| --- | --- | --- |
| Common | 0 to 5 seconds | 4.8 seconds |
| Uncommon | 5 to 15 seconds | 10.6 seconds |
| Rare | 15 to 30 seconds | 18.8 seconds |
| Epic | 30 to 60 seconds | 31.2 seconds |
| Legendary | 60 to 120 seconds | About 87 to 98 seconds, steered |

The sim tests hold each rarity to its band (`tests/fishing.test.ts`; decisions entry 98).

**Steering and cover.** A zone can have structure: pilings, roots, reef, timber or rocks, on the left, the right or both sides. A fish that seeks cover drifts toward it while it has strength. Sliding the thumb while reeling steers it back, at a cost of up to 15 percent more strain on the line. In the cover the line can part at any second, after 10 seconds on average, so an unsteered fight in cover is often lost and a steered one rarely. A legend's fight has its own cover to steer him off (section 5).

**Water events.** Birds working, a boil, tailing fish, a school, rollers and nervous water show at their own places and times, last a while and go. A bait or lure in one is taken more often by the kinds it names. The castaway notes each kind of event the first time it is seen, once the line is idle or waiting: never in a fight, a strike or a retrieve. A toast stays up long enough to read: 3.6 seconds for a short one, longer for more words, at most 12.

**Takers.** A predator can take a hooked fish off the line: barracuda on the reefs, bull sharks at dusk, the boto and black piranha on the river. Each has a chance per second of fight (about 0.003) and a range of prey sizes. Half a fish comes back, and the fish counts as lost. One can also give warning: a shadow comes up behind the fish, and the player has a few seconds to land it before it is taken. A place chooses that for each predator, and none in the game does yet (decisions entry 196).

**The arrival spot.** Each region names its first spot and the gear a newcomer brings to it (`Region.arrival`). On that gear, in every phase, at least four kinds there take more than 5 percent of bites, and none takes more than 35 percent.

**Overmatched bites are a feature.** A fish above the rig's limit can still bite at a reduced rate. The fight is close to unwinnable. Losing it writes a "one that got away" entry in the log with the zone, the time and the size class of the silhouette. This advertises the next gear tier better than any shop screen.

**The reveal card** shows the art, common and scientific name, length, weight, size grade, and banners for a new species or a personal best. Under them: how close it came to the best, the order it would fill, whether the museum has the kind yet, and the companion's line. Actions: Keep, Release, Use as bait, and Preserve for the museum.

**Feel.** The water, the float and the background always move. Nibbles and bites have distinct sounds. Do not depend on phone vibration; treat it as an optional extra where the browser supports it.

## 5. Catch model

Every bite is resolved by one weighted draw over the species that could plausibly be at that spot, in that zone, at that real time, for that rig.

**Bite resolution, in order**

1. Build the candidate pool: every occurrence at this location and zone whose method and gear requirements match the rig.
2. Weight each candidate.
3. Roll against the zone's junk rate for flotsam instead of a creature.
4. Draw a species, then roll its size.
5. Compare the fish to the rig: automatic landing, a fight, or an overmatched bite.

```latex
w = w_{\text{rarity}} \times m_{\text{phase}} \times m_{\text{month}} \times a_{\text{bait}} \times m_{\text{conditions}}
```

**Rarity** is set per species per location. A fish can be common in one place and rare in another.

| Tier | Base weight | Target share of bites in a full pool no |
| --- | --- | --- |
| Common | 100 | About 70% |
| Uncommon | 30 | About 22% |
| Rare | 8 | About 7% |
| Epic | 1.5 | About 1% |
| Legendary | Not in the table | Scripted, see below |

Base weights are starting values in `balance.json`. Tune them with the simulator until a full pool hits the target shares.

**Real time.** Each location has a latitude, longitude and time zone. The game computes four phases from the real sun at that place: dawn, day, dusk and night. Each occurrence carries a modifier from 0 to 2 for each phase; 0 means the species is absent.

**Real season.** Each occurrence carries 12 monthly modifiers from 0 to 2, read against the calendar month at the location. Southern hemisphere seasons need no special handling because the data is per location. Year-round species are 1.0 in every month.

**Later conditions (M4).** Moon phase is computed. Tide is a stylised approximation from the lunar cycle. Weather is generated from the location and date, not fetched. The schema reserves these fields from the start.

**Guard rail.** No species needed for main progression may depend on a narrow real-time window. Time-gated catches belong to side quests, the field guide and trophies.

**Size.** Each species has a minimum, common and maximum length and a length-weight relationship. The game rolls a length from a right-skewed distribution with its median near the common length, then derives weight.

```latex
W = a \times L^{b}
```

- With baseline gear, under 1 percent of catches exceed 90 percent of maximum length.
- Hooks have a length window. Fish below it do not bite. Fish above it bite as overmatched.
- Larger hooks and baits shift the roll toward larger fish. Better gear therefore means bigger trophies, not only new species.
- Size grades by percentile of the species' range: Small (under 25th), Average, Large (over 75th), Trophy (over 95th), Record (over 99.5th).
- The personal best per species stores length, weight, date, place and rig.

**Legends.** One per region: a single named fish with a story, a line on the other castaway's list (section 7) and a full arc. His size is fixed just above the normal in-game range for the species and plausible against real records. His spawn rule has three to five conditions: location and zone (*where*), phase (*when*), months (*season*), bait or lure (*bait*), and optionally moon. His stage is worked out from what the player has done (`src/state/legends.ts`):

| Stage | Reached when |
| --- | --- |
| Heard | Someone names him, a page does, or the player holds the list with his line on it |
| Seen | One of his signs has been witnessed |
| Known | Every clue to his conditions is known |
| Hooked | He has taken |
| Landed | He has been brought in |

- **Clues** come by two routes for each dimension: from a person (an errand, a remark, a topic, a letter, the museum's wing letter) and from a sign on the water.
- **Signs.** A shadow, a jump, a swirl, a follow or a take, at his water and under some of his conditions. The castaway's first words on each come on a thought card. A sign seen once he is named teaches the clue for the condition that held as it happened. Each legend has three or more kinds of sign.
- **Best times, not windows** (decisions entries 99, 132 and 146). When his place, bait and moon hold, each cast fished in his water has his chance, once, whether or not anything else bites: 5 percent on a lure and 12 on bait, at his best hour in his season. His season and his time of day are only his best: out of either, the chance is ×0.05 (`offSeasonMult`, `offPhaseMult`), and out of both, ×0.0025.
- **The chance climbs.** After 100 casts without him, each one adds 0.08 points to his chance, and a fifth of that out of his hour, until it is what it would be at his best. The count starts again once he is hooked. So at his best he comes in about 5 minutes of nonstop casting. Out of season at his hour, half of players have him by about 120 casts, nine in ten by about 170 and nearly everyone by about 200: about half an hour on a lure, and a little over an hour on slow live bait. The wrong hour takes about half as long again. All of it is in `balance.legends`, measured with `npm run legend-odds`.
- **His water all year.** His signs show in every month, and he can bite before he is named. His best hours always take in a long part of the day, day or night, never dawn or dusk alone (section 14).
- **The finder's big mark** (decisions entry 138). With a fish finder aboard, a zone's label shows a sonar arch when a legend or named fish could take there right now: his place, his best hour, his best months and his moon all hold. What is on the hook doesn't count, so the mark shows whatever the rig. It never says which fish or which conditions. Out of his best hour or months he can still take, at a lower chance, but there is no mark. A fish kept, or a named fish not yet heard of, shows nothing, because he can't take.
- **The duel.** His fight runs in stages, such as a run, jumps, a dive for cover to be steered off and a second wind, and the castaway says a line at each. He cannot be landed before his last stage. Top gear lands him about 94 percent of the time when steered, in about 90 seconds, and about a third of the time when not.
- **Afterward.** Keeping him ends his story: he is mounted on the trophy wall. Releasing him earns a plaque under his kind's museum wing, and he stays in the water to be met and duelled again; a later landing earns a remark and a journal line, never the first landing's rewards. A legend of a protected kind can only be let go. Every person who knows him has a word when he is landed.

**Named fish.** Two or three per region (`tier: 'named'`), each one person's story: one or two conditions, which are exactly his clues, and an ordinary fight for the gear of his place. A named fish bites only once he has been heard of, at 6.5 percent a cast, by the same rule as a legend: one chance a cast, cut out of his best times, and climbing. He is kept or let go as a legend is; a kept one goes on the trophy wall, and none gets a museum plaque or counts as a legend.

**Beyond fish.** Crustaceans, cephalopods, molluscs and echinoderms use the same model with their own methods (trap, net, hand). Sighting-only animals, such as turtles, rays and dolphins, appear in scenes and count as field guide sightings. Each zone has a junk table. On the island it nets flotsam to build with: driftwood, rope, planks, canvas, crates, shells and sea glass, and now and then a message in a bottle. Off the island it nets finds to sell, never materials: sea glass, old coins, bottles, lures lost by other anglers, and each region's own curios, such as a British Honduras cent, a hank of piassava or a lump of Homer's beach coal (decisions entry 137).

**Protected species** carry a release-only flag. They can be caught and recorded but not kept or sold.

## 6. Crafting and gathering

On the island, crafting turns gathered materials and kept fish into better rigs, then into a raft. It has about 16 recipes in three tiers and no survival pressure.

**Rules**

- Gather by tapping hotspots in a scene. Each node holds a small stock that regrows on a real-time timer of minutes to hours.
- A recipe appears as a silhouette once the player holds one of its ingredients. Pages from an earlier castaway's journal, found in bottles and flotsam, reveal others.
- The player can never be stuck. The shell hook recipe is known from the start and shells never run out.

**Island materials**

| Material | Where | Used for |
| --- | --- | --- |
| Palm fronds | Grove | Weaving: baskets, traps, sail |
| Coconuts | Grove | Husk fibre for cordage, shell for floats and bowls, meat for bait |
| Driftwood | Beach | Fire, raft, drying rack |
| Stones | Rocky Point | Hammerstone, knife, sinkers |
| Vines | Grove | Lashings |
| Bamboo | Grove interior, needs a knife | Better rod, raft deck, trap frame |
| Shells | Beach, tide pools | Hooks, lure flash |
| Fish bones | Kept fish | Hooks, needle |
| Feathers | Beach | Feather lure |
| Flotsam: rope, canvas, bottles, planks | Beach wash-up each day, and the junk table | Line, sail, raft parts, journal pages |
| Bait: sand fleas, small crabs, cut fish | Swash line, beach at dusk, the catch | Bait |

**Recipe ladder**

| Tier | Recipes | What it opens |
| --- | --- | --- |
| Start | Old rod, one rusty hook | Shallows at Rocky Point, small common fish |
| 1. Toolmaker | Hammerstone, stone knife, cordage, shell hook, bone hook, coconut float, stone sinker, campfire | Spare hooks, bait variety, bamboo, uncommon reef fish |
| 2. Angler | Bamboo rod, braided line, feather lure, woven trap, torch, bait basket, drying rack | Mid-water zone, the lure method, night fishing, crabs and lobster, smoked fish |
| 3. Raft | Hull, lashings, mast, woven sail, steering oar, provisions, and a bearing from a message in a bottle | Leaving the island |

**Fishing feeds the raft.** Provisions are five smoked fish of at least three species. The sail needs a bone needle. The bearing arrives through the junk table, with a pity timer once the player has caught eight species. These keep both loops in play until launch.

**Target length.** Waking up to launching the raft takes 2 to 4 hours of play, spread over several days.

**After the island.** Crafting ends with the island (decisions entry 137). The workbench stays at the island's camp, and nothing off the island nets materials to build with. Gear comes from shops, errands and finds. Preserving is the one craft that travels: each town's smokehouse works as the island's drying rack does (section 8).

## 7. World, travel and gating

The world is a tree: regions hold locations, locations hold zones. A location is either a port (market and people) or a fishing spot.

**Castaway Island.** Five scenes: Beach (hub, flotsam, bait), Palm Grove (gathering), Rocky Point (bait fishing, tide pools), Lagoon Flats (sight casting) and Camp (crafting, storage, journal). The schooner's wreck lies on the reef, seen from the beach and out of reach. Once the player comes back with a boat that goes to the island (the skiff or the sloop), she is a sixth scene, a fishing spot with three zones: the sand beside her, her open hold and her bow (decisions entry 139).

The island is the one exception to the location clock. It runs on the phone's own time, because the castaway does not know where they are and the first hours should match the player's real day. The chart reveals its position on leaving.

**Region roadmap.** Species named here are a seed list for the research workstream to verify, not final content.

| Order | Region | Signature catches | Signature mechanic | Story thread | On the list |
| --- | --- | --- | --- | --- | --- |
| 0 | Castaway Island (Caribbean) | Snappers, grunts, bonefish, barracuda, spiny lobster | Crafting, the three methods, torch-lit nights | The other castaway's pages teach the way off; his last gives a bearing, and the castaway launches a raft | Line 1: Old Ironjaw, a fish that beat him |
| 1 | The Cayes (Belize; Port Esperanza) | Permit, tarpon, groupers, mahi-mahi | Markets, people, first real boat, traps | The town half remembers the raft man of 1946; Tobias calls him Papa and hands over the list | Line 2: the Bishop, a fish that beat him |
| 2 | Amazon, Rio Negro (Porto Mariuá) | Peacock bass, piranha, arapaima, redtail catfish, payara | Flood pulse: high and low water change which zones exist | The list's third line, a fish the raft man never went for; the cook who told him of it was Bené's father | Line 3: Old Gold, a fish he only heard of |
| 3 | Alaska, Kachemak Bay (Homer) | Five Pacific salmon, Pacific halibut, rainbow trout and steelhead, lingcod, Dungeness and tanner crab | The runs: salmon come home on the real calendar, building, peaking and fading by the day, and the count is read every morning | A 1976 clipping behind the list leads to Homer, where the skipper in it is still alive. The castaway thinks about staying, then leaves as the raft man, with a list of their own | Line 4: the Hatch Cover, a halibut he wrote about and never went for |
| 4 | Great Barrier Reef | Coral trout, giant trevally, red emperor, black marlin, Maori wrasse (release only) | Real tides and a no-take line, with southern seasons and offshore big game (decisions entry 142) | The raft man's story ends here. The castaway goes to hear a turtle breathe, on a cay where they have to ask, and leaves with a list of their own (decisions entry 194) | The first two lines of the castaway's own list: a green turtle, breathing, and the Boundary Rider |
| Later | Great Lakes and northern rivers, Norwegian fjords, Mekong, Japan, East African lakes, Patagonia | To be researched | One new mechanic each | Written with the region | |

Use real regions and habitats. Port towns and their people are lightly fictional.

**The other castaway's list** is the spine across regions. He was a turtling deckhand wrecked on the island in 1946, who rafted to Port Esperanza and stayed; he is Tobias's father, long dead, and his name is never said (decisions entry 96). His list, in a tobacco tin, names two fish that beat him and two he never went for. It has a line for each region built so far, and a later region's line is written when that region is built, so the list promises nothing the game cannot keep (decisions entry 101). Each region's story brief says why the castaway comes and what sends them on; the newest region may leave the second open until the next one is built.

Each region records its signature mechanic in a line (`Region.signature`, never shown in the game). It is the one mechanic new to that region.

**Travel.** A world map lists known destinations. Near spots unlock by boat tier. Far regions unlock by buying a passage or a chart. Travel is instant after a short voyage card.

**Gating ladder.** Each stage must show at least two walls the player can see and not yet pass.

| Stage | The player has | Opens up | Visible walls |
| --- | --- | --- | --- |
| 0. Washed up | Old rod, one hook | Rocky Point shallows, small common fish | Deep water out of range; big lagoon shapes ignore the bait; night is too dark |
| 1. Toolmaker | Knife, cordage, shell hooks, float | Bait variety, uncommon reef fish, bamboo | Line snaps on anything large; lure-only fish follow and turn away |
| 2. Angler | Bamboo rod, braided line, lure, torch, trap | Mid-water, night species, crustaceans | Epic fish snap the line; the wreck; open sea |
| 3. Raft | Raft and a bearing | The Caribbean port | Shop gear priced out of reach; offshore water |
| 4. Deckhand | Coins, shop rod and tackle, skiff | Reef, mangrove and channel spots; the island's wreck; quests | Open sea outside the reef; far regions on the map |
| 5. Skipper | Larger boat, traps, cast net | Offshore spots (the Cayes' Drop, by sloop, decisions entry 127), crab and lobster grounds, passage to region 2 | Deep zones with no visible fish; legend rumours |
| 6. Voyager | Regions 2 to 4, fish finder | Deep zones, regional specialities | Legendaries; museum wings |
| 7. Master | Top-tier rig | Legendaries, full collection | Personal records |

## 8. Economy and equipment

One currency, coins, starts when the player reaches the first port. Coins come from the catch and go into gear that opens new water.

**Sources of coins**

- Selling fish: species base value times a size multiplier. Trophy grade pays four times (`gradeMult`).
- **Freshness** (decisions entry 137). A fish sells at full price within a day of the catch, at 60 percent on the second day and at 40 percent after that, and never for nothing. A cooler keeps fish fresh a day longer. Fish never spoil or vanish, so the game stays chill: only holding fish costs money. The market and the bag show how fresh each fish is. Orders and errands pay what they say, whatever the fish's age.
- Selling smoked, salted and dried fish. A preserved fish keeps its price, and pays 1.6 times fresh. On the island, fish smoke on the drying rack by the fire. In each town, a smokehouse cures four fish at a time, six hours each, its own real way: salt fish on the salting table in Port Esperanza, salted and sun-dried *mantas* on the drying deck in Porto Mariuá, salmon smoked over alder in Homer's smokehouse. Each is a hotspot on something painted that suits it, with its words and sources in content (`Hotspot.cure`).
- Selling finds from the junk tables: coins, sea glass, glass floats and the like.
- The orders board at each port: a few rotating requests a day that pay two to three times market price.
- Quest rewards, and research payments for tagging and releasing protected species.

**Sinks:** gear, bait, boats, charts and passages, recipes, storage, museum tanks.

**Equipment**

| Slot | Stats | What it gates | Tiers |
| --- | --- | --- | --- |
| Rod | Cast range, power, accuracy | Reachable zones, fish strength | 6: old rod, bamboo, four shop tiers |
| Reel | Line capacity, drag smoothness | Long-running fish; width of the green band | 4, from the first port |
| Line | Strength | Snap threshold | 6 |
| Hook | Length window | Which sizes bite | Small to extra large |
| Bait | Affinity tags: worm, crustacean, shellfish, cut fish, live fish, squid, fruit or dough | Which species bite and how often | By region. Small animals picked by hand are bait in every region (`Species.gathersAs`): Alaska's cockles and mussels, for flounder, sole, kelp greenling and Irish lords |
| Lure | Type, depth, speed band | Predators that ignore bait | Spoon, jig, popper, plug, fly |
| Traps and nets | Capacity, soak time | Crabs, lobster, shrimp, bait fish | Woven trap, crab pot, cast net, dip net |
| Boat | Range, seaworthiness | Spots and regions | Raft, skiff, sloop, trawler |
| Fish finder | Tier | Some deep catches need it (`minGear.requiresFinder`). While aiming, each zone's label shows how many kinds are below now and how many are new, and a big mark when a legend could take there now (section 5). At a hole in the ice, where nobody aims, the label shows it between drops | 1, from the Rio Negro |
| Float | Time to strike (`float.windowBonus`, a share added to the hook window) | A wider hook window when bait fishing | Coconut float (island, +35%), then one in each tackle shop, each with its own colour on the water |
| Sinker | Cast range (`sinker.rangeBonus`) | Reaching a farther zone with bait | Stone sinker (island, +0.04), then one in each tackle shop; Alaska's halibut weight is for the bottom, not for range |
| Utility | Varies | Torch and lantern (night), tackle box (rig slots), cooler (twelve more in the basket, a day longer fresh), livewell (live specimens) | Varies |

**Traps** are baited, set at a spot and soak in real time for 1 to 8 hours. They are computed from timestamps when the player returns. Capacity is capped, so there is no reason to grind them.

**Pacing targets.** The first shop rod takes 30 to 45 minutes of fishing after arriving at port. Each later tier takes longer to earn than the one before, but not twice as long: held to twice, the Cayes' top kit would cost about 110,000 coins (decisions entry 91). All prices and stats live in the content files and `balance.json`.

**The gear ladder rule.** The validator and `tests/gear.test.ts` hold every shop to it:

- Within a slot (rod, line, reel, hook), price rises strictly with the stat, across all shops.
- An item costs the same in every shop, unless the stock entry carries a `priceNote` saying why.
- Every rod and line tier sold opens something the tier below cannot: a zone only it reaches, a species gated to its tier, or a fish only it can hold.
- Each tier's kit, earned on the tier below at its best place, takes at least 5 percent longer to earn than the one before did. Prices come from the simulator.
- Stock can wait for gear the player owns (`requiresItem`) or an errand done (`requiresQuest`). It shows dimmed meanwhile, and the keeper says why (`lockedNote`).

**Floats and sinkers** (decisions entry 137). Each tackle shop sells a float and a sinker of a real local kind, cheap and a little better than the island's, and bought once. Buying one rigs it when it beats what is on the line.

| Shop | Float | Sinker |
| --- | --- | --- |
| Marisol's Tackle, Port Esperanza | Cork float, red over white: window +40%, 12 coins | Split shot: range +0.05, 8 coins |
| Casa do Pescador, Porto Mariuá | Balsa float, orange tip: window +45%, 18 coins | Olive sinker (*chumbada oliva*): range +0.06, 12 coins |
| The Spit's tackle shop, Homer | Slip bobber, yellow top: window +50%, 25 coins | Twist-on sinker: range +0.07, 15 coins |

## 9. Field guide, captain's log, people and quests

These four systems are the discovery engine. The content files hold the full truth about every species; the player rebuilds it piece by piece.

**Field guide entry states**

| State | What the player sees | How it is reached |
| --- | --- | --- |
| Unknown | A numbered blank slot. The total per location is visible. | Default |
| Rumoured | Name and a hint | A person, a bottle or a journal page |
| Sighted | Silhouette | Seen in the water, or it got away |
| Caught | Art, description, real-world facts, stats | First catch |

**The observed grid.** Each caught entry has a grid of phase, month, zone and bait. A cell fills when the player catches the species under that condition. Rumours fill cells with a different mark and name the source. The game never fills a cell the player has not seen or been told. This grid is the main discovery mechanic.

**What do I know?** The guide also answers a question asked from the water: choose a place, a time of day, a month and a bait, and it lists the kinds on record together under every choice, then those on record under each but never together. Each entry keeps one record per catch (`obs`) with place, time, month and bait together; a fish lost on the line, a shape seen and a refusal count as seen. Rumours are read from what they name. In a fishing scene, tapping a zone's tag opens the view on that zone, now, with the bait on the line (decisions entry 92).

**Entry stats:** count, first catch date, personal best with place and rig, and the real-world record for comparison. Completion shows per location and per region.

**Captain's log.** On the island it is the castaway's journal. It writes itself:

- First catches, personal bests and ones that got away
- Rumours, with source
- Quest steps
- Legendary clues, as a checklist of known and unknown conditions
- Trap hauls

Players can pin entries, filter by place or species, and keep a free-text note per location.

**People.** Each region with a town has three to five people, each with a voice sheet and a chain of errands (the region contract, section 14). Roles are a menu, not a template. The Cayes have a harbourmaster, a tackle seller, an old salt, a fishmonger and a marine biologist; the river has a boatman and guide, a lodge-owning guide, a fisherman, a community organiser and a fishmonger. A new region copies no role and no errand shape from an earlier one. The curator, Castillo, keeps the museum for every region and is not counted among any region's people.

**Conversations.** Everything a person says is a scene: a short run of beats, each said or thought, tapped through on one card over the screen (decisions entry 93). Talking is something the player chooses (decisions entry 135). Opening a person, shop, market or museum plays only a first meeting, and straight after it the errand that person has for you, if one is ready, because a town's introductions chain through first errands. A fish carried to someone changes hands as their door opens, and its scene plays. Nothing else plays by itself: the place opens to its business, with the person at the top, their portrait and their line, and what they have for you as buttons.

- **"Anything I can do?"** shows while an errand waits to be heard, and plays its offer; the errand's title and "I will do it" follow. A running errand shows its progress. "Report back" plays the ending, and the next errand does not follow on: its button lights up and waits.
- **"What's new?"** plays the best remark waiting, and can be asked again while more wait. It goes dark when none is left.
- **"Ask about"** holds the topics, and **"Said before"** plays again anything already heard.
- **A dot** marks something not yet heard: a meeting, an errand to hear or to report, a remark waiting, a topic not yet asked. It shows on the button, on the person's portrait and on their door in the town scene. A person has one door: a market, a shop or the museum is its keeper's (decisions entry 150). The town's next goal, when someone has an errand not yet taken, rings that person's door.
- The buttons are plain interface text, the same for everyone.
- **A talk** is an opening in which anything was heard. "Since we last talked" counts from when the player closed that person; a shop opened only to trade is not a talk.
- **Remarks**: the world notices. Each has conditions in the shared condition language: what the player has caught, lost, seen, been told or carried, where they have been and for how long, a legend's stage. Each is said once, the highest priority first, when the player asks "What's new?". One marked `once: false` is new again on a later day while it holds.
- **Topics**: what the player can ask a person about, once its condition holds. Some carry a rumour or a clue.
- **Letters** arrive in any town, some after days in the post (`after`), and are kept in the log. People write to each other's regions this way.
- **Errands**: a chain of four to eight per person, offered in order. An errand can wait on something done elsewhere (`Quest.when`), such as meeting someone its words name; until then the person has nothing to ask. An errand already taken never waits.
- **Nobody is named before they are met** (decisions entries 129 and 134). A line names someone of its own town only once the player has met them. A line in a list (an idle line, a daily opener, a companion's bubble, a thought in a legend's story) can wait on a condition of its own, and is said only once it holds.
- **Questions** (decisions entry 196). Someone can ask the player something, with two to four answers to pick and a reply to each. The right one can be fixed, or go by the tide, or there may be none. A wrong one costs nothing. Some errands are a question, or a quiz made from the player's own field guide. A lost quiz can be tried again the next day. An errand like that is handed in as it is answered. No one asks anything yet.
- Every rumour, clue or recipe given is said or written in a beat, and stamped as it is said. Coins and things toast; knowledge does not.

**Companions.** In each region one person rides along at a spot: Tobias on the Town Pier by day and in the skiff at the Cut at dusk, Raimundo in the canoe once met. They have short lines for what happens: arriving, a long cast, a missed bite, a landing, a loss, a take, a water event, a legend. A line can wait on a condition, such as Raimundo naming Joelma only once she has been met; a cue with nothing it can say gives way to the next. At most one line every 40 seconds, and none mid-fight except as a legend is hooked and as a fight ends.

**The daily word.** One person per region reads the day: Tobias the tides, by the moon, in the Cayes; Raimundo the water level on the river; Marlys the count, or else the tides, in Homer. It is their line at the top of their panel all day, from the first time they are opened that day once met, and plays no card. Every few days it carries a rumour, stamped under the line and granted as the line is shown. While an errand of theirs waits to be reported, their line asks for it instead, and the word comes as the errand is reported.

**The blackboard** (decisions entry 196). A region can have one, on somebody's wall: the longest of each kind, each line a rival's until the player's own longest beats it. Every fish counts, whenever it was caught and whether or not it was kept. Once the player has read the board and holds three lines, the rival takes one back the next morning, once, by one to three centimetres. A line can be one that never changes hands, and be rubbed out later. A separate line is for the smallest fish. No region has one yet.

**The castaway's own list** (decisions entry 196). A page of the castaway's own, kept in the log with the other castaway's list behind it. Its lines need not be fish. Each is written, and marked, as things happen, and other people can write on it. It is empty until content gives it a line. The other castaway's list says that there are more lines below until content says otherwise.

**Quest types:** catch a species, a size or any kinds under a condition; deliver things or fish, sometimes to another person; craft and hand in; release; donate to the museum; sell; fill orders; lose a fish, or have one taken by a predator; a slam of named kinds; sight an event; see an animal, so many kinds or on so many days, perhaps with the rod left alone; get a fish in ahead of a predator; hold lines on a blackboard; answer a question; win a quiz; recover junk; pay toward something; hear a topic; visit a place, with someone aboard or for so many minutes; pencil a line on the list.

**Rewards.** Information comes first. A rumour reveals one dimension of one undiscovered species: where, when, what bait or which method. Recipes, charts, gear and coins come second. Rumours may be vague. They are never false.

**The museum** (decisions entry 94). Give one specimen per species in person, or preserve it anywhere with the curator's kit, which is reusable, and post it. A finished wing pays nothing on the spot. The curator's letter for it arrives in the next town, with the payment and a season clue for the region's legend, and the museum holds a party. A finished wing that gains kinds later (a new place in the region) opens again; finishing it again earns a word from the curator and pays nothing twice (decisions entry 127). A kind that later becomes bait is no longer asked for, but a jar of it already given stays and counts (entry 191). A wing may also show something handed over in an errand, beside its jars and with a line on what it is: the Cayes wing shows the schooner's bell once Castillo has it (`Region.exhibits`, decisions entry 139). An exhibit is not a specimen and does not count toward the wing. The trophy wall shows personal bests, kept legends and kept named fish. Aquarium tanks and the livewell are still to come.

## 10. Technical architecture

The game is a static TypeScript web app on GitHub Pages, installed to the Home Screen, with all game rules in a pure simulation layer that runs and tests without a browser.

**Stack**

| Concern | Choice | Note |
| --- | --- | --- |
| Language and build | TypeScript, Vite, Vitest |  |
| Scenes and fishing | Plain Canvas 2D | The spec's default was [Phaser 4](https://www.phaser.io/download/phaser4), with plain Canvas as the fallback. The build uses Canvas: the scenes are paintings with drawn water and fish, and need no physics, tilemaps or sprite sheets (decisions entry 3). |
| Menus | DOM and CSS over the canvas, with Preact | Inventory, field guide, log, market, crafting |
| Content | JSON files validated by zod schemas at build | Section 11 |
| Sun and time | SunCalc for sun phases; `Intl.DateTimeFormat` with IANA zones for local time |  |
| Hosting | GitHub Pages, deployed by GitHub Actions | Typecheck, tests, content validation, build |

**Layers**

| Folder | Holds | Rule |
| --- | --- | --- |
| `sim/` | Catch model, fight model, crafting, economy, time | Pure TypeScript. No DOM, no engine, no `Math.random`, no `Date.now`. |
| `content/` | Species, occurrences, locations, items, recipes, quests, `balance.json` | Data only |
| `state/` | One serialisable game state and its reducers | Versioned, with migrations |
| `scenes/` | Canvas scenes and the fishing interaction | Reads state, sends actions |
| `ui/` | DOM screens | Reads state, sends actions |
| `platform/` | Storage, clock, audio, install hint | The only code that touches browser APIs |

**Required from M0**

- **Injectable clock.** All time flows through one `Clock`. A debug panel can override the time, the location, the inventory and the random seed. Without this, time-gated content cannot be tested.
- **Seeded random numbers.** The same seed, clock and inputs give the same catches.
- **Balance simulator.** `npm run sim -- --location rocky-point --rig starter --casts 10000 --at 2027-01-15T06:00Z` prints the catch distribution, mean fight time and coins per hour. Its output is the acceptance evidence for tuning.
- **Content validation.** The build fails if a file breaks its schema, points to a missing id, or lacks a source. Missing art is allowed and reported.
- **Placeholder art.** Every asset id resolves through a manifest. A missing file falls back to art drawn in code: painted scenes, creature silhouettes and emoji for items (decisions entry 5).

**Saving**

- Store the save in IndexedDB. Save on every state change (debounced) and on `visibilitychange`.
- Call `navigator.storage.persist()` at start. WebKit can evict a site's data when it goes unused, and decides persistence requests partly on whether the site runs as a Home Screen web app ([WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)). Safari's seven-day cap on script-written storage is reported not to apply to Home Screen web apps ([WebKit bug 237350](https://bugs.webkit.org/show_bug.cgi?id=237350)). Confirm both on the phone during M0.
- Show a one-time hint to add the game to the Home Screen when it runs in a Safari tab.
- Offer export and import of the save as a code or a file.
- Trap timers and regrowth are computed from timestamps on resume. Nothing runs in the background. Ignore clock cheating.

**iPhone checklist**

- Web app manifest, icons, standalone display, service worker for offline play
- Portrait layout with safe-area insets; a rotate prompt in landscape
- No text selection, callouts, double-tap zoom or overscroll bounce; `touch-action: none` on the canvas
- Audio unlocked on the first tap; pause on `visibilitychange`
- 60 frames per second on an iPhone 12 or newer; test in standalone mode, not only in Safari
- Art as WebP, loaded per region and cached on first visit; aim for under 15 MB per region

## 11. Content data model

Adding a region must be a content change, not a code change. Two records carry most of the game: what a species is, and how it occurs at one location.

```ts
type Species = {
  id: string;                    // "albula-vulpes"
  commonName: string;
  scientificName: string;
  kind: "fish" | "crustacean" | "cephalopod" | "mollusc" | "echinoderm" | "sighting";
  family: string;
  lengthCm: { min: number; common: number; max: number; measure: "TL" | "FL" | "SL" | "CW" };
  lengthWeight: { a: number; b: number } | null;   // W(g) = a * L(cm)^b
  recordNote?: string;           // real-world record, shown as flavour
  fight: { archetype: "runner" | "diver" | "jumper" | "bulldog" | "thrasher" | "none";
           strengthFactor: number; stamina: number };
  silhouette: string;            // shape class, used for placeholders
  surfacing?: { pod?: number[]; fin?: number; wet?: number; roll?: number };  // an air-breather at the surface, where the scene draws it
  conservation: { iucn: string; releaseOnly: boolean; note?: string };
  baseValue: number;
  description: string;           // original text, 40 to 80 words
  facts: string[];               // 2 to 4 real facts
  visualNotes: string;           // field marks, feeds the art prompt
  sources: SourceRef[];
};

type Occurrence = {
  speciesId: string;
  locationId: string;
  zones: string[];
  rarity: "common" | "uncommon" | "rare" | "epic";
  phaseMod: { dawn: number; day: number; dusk: number; night: number };   // 0 to 2
  monthMod: number[];            // 12 values, 0 to 2, January first, local calendar
  methods: ("bait" | "lure" | "sight" | "trap" | "net" | "hand")[];
  affinity: Record<string, number>;   // bait tag or lure type -> 0 to 2
  minGear?: { rodTier?: number; requiresFinder?: boolean };
  confidence: "high" | "medium" | "low";
  sources: SourceRef[];           // research: required where content is checked, stripped from the game's bundle
  designNotes?: string;          // any deliberate departure from reality; stripped from the bundle too
};

type Location = {
  id: string; regionId: string; name: string;
  kind: "port" | "spot";
  lat: number; lon: number; tz: string;          // IANA zone; "device" for the island
  habitat: string;
  zones: { id: string; name: string; minCastRange: number; junkRate: number; junkTable: string }[];
  unlock: Cond[];                // all must hold; the world's part is judged at this place
  scene: { background: string; waterPolygon: number[][]; surf?: number; hotspots: Hotspot[] };  // surf: how loud the sea is here, 0 to 1; a hotspot's `when` says when it shows
};

type Legendary = {
  id: string; speciesId: string; name: string; lore: string;
  tier: "legend" | "named";
  lengthCm: number;
  list?: { order: number; line: string; heard: boolean };   // his line on the other castaway's list
  regions?: string[];            // whose people know him, if more than his own
  spawn: { locationId: string; zone: string; phases: string[]; months: number[];
           rig: string[]; moon?: number[] };   // phases and months are his best, not a window
  clues: { dimension: "where" | "when" | "season" | "bait" | "moon"; text: string; sourceQuestId: string }[];
  fight?: { staminaMult: number; pullMult?: number; phases?: LegendPhase[] };   // the duel in stages
  signs: Sign[];                 // shadow, jump, swirl, follow, take
  story?: { lost: string[][]; landed?: string; keep?: string; release: string;
            kept?: string[]; released: string[]; again: string[] };   // the castaway's words
};

type Region = {
  id: string; name: string; order: number;
  signature: string;                              // the one mechanic new here; never shown
  arrival: { locationId: string; rig: string };   // the first spot, and the gear a newcomer brings
  badges?: { id: string; glyph: string; name: string; desc: string; sameDay?: string[]; everyAnimal?: true }[];  // its own museum badges
  exhibits?: { item: string; when: Cond[][]; about: string }[];  // things on show in its wing besides the jars
  // and its map position, unlock, passage, voyage card, the castaway's first goal in its town (townGoal) and, on a river, the water level by month
};

type Rumour = { speciesId: string; dimension: "where" | "when" | "bait" | "method";
                text: string; fillsCells: string[]; source: string };

type SourceRef = { title: string; url: string; accessed: string; supports: string };
```

Items, recipes, people and quests follow the same pattern: an id, display text, an asset id, and typed requirements and effects. Claude Code should define those schemas in M1 and M2 and add them to this section.

**Schemas added during the build.** Items, recipes, journal pages, junk tables, rig presets, regions, people, quests and shops are defined with the rest in `src/content/schema.ts`, which is the reference; additions to the records above are listed in `docs/DECISIONS.md`.

**Shapes added by the improvement spec** (`docs/archive/IMPROVEMENT-SPEC.md`, packages 1 to 11):

| Shape | Lives in | What it is |
| --- | --- | --- |
| Scene and beat | People, errands, topics, remarks, letters | A short run of beats, each said by someone or thought by the castaway, carrying at most one rumour or clue |
| Condition language | Every `when` and `unless`, a hotspot's `when`, every `unlock` | One language (`Cond`). Groups of conditions, any group all holding: what was caught, lost, carried (one thing, or any one of several), known, seen or told, who has been met, where and for how long, a legend's stage, `not` one of these, `since` the last talk or visit; and the world's part (phase, month, water, tide, moon, date, weekday, hours), judged where the player is or at the place an unlock opens. Water events, takers, signs and zones take only the world's part |
| Question | `Beat.ask`; goals `answer` and `quiz` | Answers to pick, what is said to each, and which is right: fixed, by the tide, or none |
| Blackboard | `Region.blackboard`; goal `board` | The longest of each kind, a rival's until beaten: his length, the most he may put back, a line that never changes hands |
| The castaway's list | `lists.json` | Lines written and marked on conditions, and when the other castaway's list stops promising more |
| Remark | `Person.remarks` | A scene said once its conditions hold, by priority |
| Topic | `Person.topics` | Something to ask about, with an optional reward |
| Daily word | `Person.daily` | Lines by tide or water level, and a rumour every few days |
| Letter | `letters.json` | A scene by post, with days in the post (`after`) and an optional reward |
| Companion | `companions.json` | Lines by cue for a person riding along at a spot |
| A line that waits | `Person.idle`, `daily.rumour`, a companion's lines, a legend's story thoughts | `{ say, when }`: said only while `when` holds (decisions entry 134) |
| Errand gate | `Quest.when` | An errand offered only once something elsewhere holds |
| Water event | `Location.events` | Birds, a boil, tailing, a school, rollers or nervous water: where, when, how often, and what it brings |
| Closed water | `Zone.when`, `Zone.unlock`, `Zone.closed` | A zone's season, what it waits on (with a `why`), and what the castaway says while it is closed, with the day it opens filled in, or the hour the tide brings it back |
| Tide | `Location.tide`, `Region.tide`, `Occurrence.tideMod`, `Legendary.spawn.tide` | The figures a tide is worked out from; how much more or less likely a kind is at each state; a legend's best states |
| Water nobody may fish | `Zone.noFishing` | The water past a line, or all the water of a place that is only for looking, with why in the castaway's words |
| Closed season | `Region.closures` | Kinds nobody may take on certain dates: the same each year, or by year as published with a rule for the years after (`repeat`, or counted from the new moon) |
| Legal size | `Region.sizes` | The shortest and longest of a kind that may be kept in the region |
| Waters in the painting | `Zone.painted` | Where a zone's water is in the painting, where there is ground between one water and the next |
| Hole in the ice | `Zone.hole` | Where in the painting a zone's hole is, and its size: the line goes straight down it, and all that happens to the line is seen in it |
| Structure | `Zone.structure` | Cover on one side of a zone, and how hard fish make for it |
| Taker | `Location.takers` | A predator that takes hooked fish: zones, phases, prey size, chance per second, and seconds of warning if it gives any (`warnS`) |
| Sign and legend stage | `Legendary.signs`, `Legendary.fight.phases` | A legend's signs, what each teaches, and his duel in stages |
| Guide records | The save: `guide[species].obs` | One record per catch or sighting with place, time, month and bait together |
| Shop gates | Shop stock: `requiresItem`, `requiresQuest`, `lockedNote`, `priceNote` | Gear that waits for gear or an errand, and why a shop charges differently |
| Region contract fields | `Region.signature`, `Region.arrival`, `Thought.marks` | The region's new mechanic, its first spot and gear, and the thoughts that stand for arriving and leaving |
| Region badges | `Region.badges` | A museum badge of the region's own: kinds caught on one day (the Cayes' grand slam), or every animal in the region recorded |
| Wing exhibits | `Region.exhibits` | Something handed over in an errand, on show in the region's wing once a condition holds, with a line on what it is |
| Drawn looks | `Species.surfacing`, `Item.tint`, `Location.scene.surf`, `Location.scene.piles` | What the scene draws or plays rather than paints: an air-breather's pod and fin, a rod's and a float's colours, the surf's loudness, the wet on a pile as the tide falls |

**One file for tuning.** `balance.json` holds every number a designer would want to turn: rarity weights, fight thresholds, hook windows, regrowth timers, prices, a legend's chance and how it climbs.

## 12. Research and writing

Each region is made in the same order: research, a story brief, voice sheets, the fishing design, the writing, an independent writing review, the checks and a playtest. Research produces one dossier and a set of validated content files, and runs in its own Claude Code sessions with web search, ahead of that region's build. Every region starts from the templates in `research/_template/`: `dossier.md`, `story.md` and `people.md`, with every heading the region contract (section 14) needs.

**The process per region**

1. **Research**: the eight research steps below.
2. **Story brief**: `research/<region>/story.md`: the thread, the stages, the legend's arc stage by stage, the named fish, the people and how they connect, the region's place on the list, the reason in and the reason out.
3. **Voice sheets**: `research/<region>/people.md`, one sheet per person, as `docs/WRITING.md` describes.
4. **Fishing design**: the signature mechanic, water events, structure, takers, named fish and the arrival spot, each sourced like an occurrence.
5. **Write**: scenes, remarks, topics, letters, thoughts, signs, the daily word and the companion's lines.
6. **Writing review**: independent reviewer agents, as for research. They run the voice test, check the house rules, check that every line's conditions make it true when shown, and list what they find. Fixes go in before the build continues.
7. **Validate and test**: the validator, the writing lint and the region contract test pass.
8. **Playtest** by Andy, with notes into `docs/PLAYTEST-NOTES.md`.

**The voice test.** A reviewer agent is given all of a region's spoken lines with the speakers' names removed and the lines shuffled, plus the voice sheets, and says who said each. It passes when at least 85 percent are placed correctly and no person falls below 70 percent. It is run across regions too, with lines from two towns mixed together.

**Research, per region**

1. Define the region: an anchor point with latitude, longitude and time zone, and three to five real habitats that become fishing spots.
2. Build a long list of 50 to 80 species that anglers really catch there.
3. Select 25 to 35 fish, 5 to 8 other creatures and 2 to 4 sighting-only animals against the quotas below.
4. Fill a species record and an occurrence record for each, with a source for every group of fields.
5. Propose one legendary, based on a real record fish or local lore, with its spawn conditions.
6. Write two rumours for each rare and epic species. Each is a true statement drawn from the data.
7. Review: a second agent checks every rare and epic record and 30 percent of the rest against the sources, and lists conflicts.
8. Run the validator and the simulator. Adjust until the pool hits the rarity targets in section 5.

**Selection quotas for a region of 30 fish**

| Dimension | Target |
| --- | --- |
| Rarity | About 12 common, 9 uncommon, 6 rare, 3 epic |
| Time of day | At least 4 night-biased and 4 dawn or dusk-biased |
| Season | At least 6 with real month-to-month change |
| Method | Every method and every zone has at least 3 species |
| Gear | Species spread across all gear tiers available in that region |
| Conservation | At least 2 release-only species |

**Sources, in order of trust when they conflict**

| Source | Use for | Caution |
| --- | --- | --- |
| Government fisheries agencies (NOAA Fisheries, Alaska Department of Fish and Game, Queensland fisheries, the reef marine park authority, Florida FWC) | Run timing, seasons, regulations, protected status | Regional |
| [FishBase](https://fishbase.se/search.php) and SeaLifeBase | Taxonomy, lengths, length-weight parameters, habitat | Licensed CC BY-NC 4.0. Use facts and cite them. Do not copy text or photos. |
| IUCN Red List | Conservation status |  |
| IGFA records | Record sizes | Flavour only |
| iNaturalist and GBIF | Occurrence by month and place | Reflects where observers go, not only where fish are |
| Guide and charter fishing reports | Bait, time of day, seasonality as anglers experience it | Mark confidence as medium or low |

**Turning reality into game values**

- Rarity reflects how often an angler meets the fish at that habitat, not global abundance.
- Phase modifiers start at 1.0. Strictly nocturnal species get 0 by day. Dawn and dusk feeders peak near 1.6.
- Month modifiers follow run timing and migration. Absent months are 0. Peak months are 1.5 to 2.
- Common length is the typical angler catch. Maximum is the largest reliably reported.
- Check length-weight parameters: compute weight at maximum length and compare it with the record weight. If they differ by more than 30 percent, choose another parameter set.
- When reality is plain, keep it. Get variety by choosing species, not by inventing behaviour. Any deliberate departure goes in `designNotes` and is disclosed in the field guide facts.
- Write every description from scratch.

**Deliverables per region**

- `research/<region>/dossier.md`: overview, habitats, the long list with reasons kept or cut, the legendary proposal, the fishing design, open questions
- `research/<region>/story.md` and, for a region with a town, `research/<region>/people.md`
- `content/species/*.json` and `content/occurrences/<location>.json`
- `research/<region>/sources.md`

**First job: Castaway Island.** About 14 fish, 5 other creatures and 3 sightings, needed before M1. Unverified seed list: sergeant major, bluehead wrasse, French grunt, yellowtail snapper, schoolmaster, bar jack, houndfish, squirrelfish (night), bonefish, permit, great barracuda, mutton snapper, tarpon (overmatched on island gear); spiny lobster, common octopus, ghost crab, queen conch (release only); green turtle, southern stingray and bottlenose dolphin as sightings.

## 13. Art workstream

Andy generates all final art with an image model. The game always runs on placeholders, so art never blocks the build. This section is the brief and the pipeline.

**Step 0: style bake-off, during M0.** Generate the same three test assets (the Rocky Point scene, a bonefish, a stone knife icon) in three candidate styles, then pick one and write a one-page style bible with six reference images. Done on 17 November 2026: field-guide watercolour won, and the style bible is `art/style.md`.

| Candidate | Character |
| --- | --- |
| Bold-outline cartoon | Flat colour, thick lines, reads well small |
| Gouache storybook | Painterly, warm, soft edges |
| Simplified field-guide watercolour | Naturalist plate feel with cartoon economy of detail |

**Style rules for every asset**

- One outline weight, one palette per region, light from the upper left
- No text, borders or drop shadows inside images
- Species must be identifiable. Simplify detail and line, never anatomy: fin count and position, body shape, tail shape, mouth position and key markings stay correct.

**Asset specifications**

| Type | Format | Rules | Count for the island |
| --- | --- | --- | --- |
| Scene background | Portrait, 1290 by 2796, WebP | Water in the lower 55 to 60 percent. No characters. Neutral midday light; the game tints for dawn, dusk and night. | 5 |
| Specimen | 1536 by 1024, transparent, side profile facing left, fins extended | One per species. The game derives the silhouette from the transparency. | About 22 |
| Item or material icon | 512 by 512, transparent | Three-quarter view, centred | About 40 |
| Portrait | 1024 by 1024, bust | From M2 | 0 |
| Interface kit | Paper textures, frames, buttons | For the log and field guide | 1 set |
| App icon | 1024 by 1024 |  | 1 |

The water surface, ripples, float and line are drawn in code over a water polygon defined in the scene data. A separate night image is optional if tinting looks poor.

**Pipeline**

1. `npm run art:prompts` reads the content files and writes a prompt sheet for every missing asset: the shared style block, the subject, the species' `visualNotes`, the format rules and the target file name.
2. Andy generates images and drops them in `art/inbox/`.
3. `npm run art:ingest` checks size and transparency, trims, converts to WebP, renames and updates the manifest.

**Accuracy check for specimens.** Compare each image with two or three reference photos of the species. Check fin count, tail shape, markings and mouth. Reject anything that would mislead someone identifying the real fish. Image models often get fish anatomy wrong, so allow three to five attempts per species.

**Consistency.** Generate in batches per region with the same style block and reference images.

**Audio** follows the same pattern after M1: one ambient loop per habitat and 10 to 15 sound effects from CC0 libraries, listed in an asset sheet.

## 14. Build plan

Six milestones. M0 is a gate: if casting and landing a fish is not fun with placeholder shapes, fix that before building anything else.

| Milestone | Scope | Done when |
| --- | --- | --- |
| M0. Fishing toy | Repo, CI, Pages deploy, installable web app. One scene (Rocky Point), three placeholder fish, bait-and-wait from cast to reveal. Sim layer, seeded random numbers, injectable clock, debug panel, simulator, save. | It is installed on Andy's iPhone and survives a restart. A cast-to-catch cycle takes under 60 seconds at 60 frames per second. The simulator prints a distribution. Andy says casting and fighting feel good. Then stop for the play test. |
| M1. Castaway | The island: five scenes, all three methods, gathering, about 16 recipes, about 14 fish and 5 creatures plus junk, field guide with observed grid, castaway journal, sun phases on the device clock, torch-gated night, woven trap, export and import, raft launch and ending card. | A new player gets from waking up to launching the raft in 2 to 4 hours with no way to get stuck. The simulator shows each gating stage yields the intended pool. All content passes validation. |
| M2. First port | Caribbean port and four spots. Coins, market, orders board, shop gear, three people with quest chains, rumours, location clocks, full captain's log, skiff, world map. | The first shop rod takes 30 to 45 minutes to earn. Every rare and epic species at the port has at least two obtainable rumours. Phases match real sunrise and sunset at the location. |
| M3. Wider world | Amazon, then Alaska. Crab pots and nets, larger boats, passages, fish finder. | Each region is added with content files and art only. Any engine change needed is logged as a defect in the content model. Each region meets the region contract below. Built on 9 December 2026 (decisions entry 123); Andy's playtest is under way. |
| Improvement | `docs/archive/IMPROVEMENT-SPEC.md`, between the Amazon and Alaska: the gear ladder, "What do I know?", conversations, the museum from anywhere, the writing standard, the island and the Cayes rewritten, the fishing moment, the legend arc, the story spine, the Rio Negro rewritten, and the region standard. It brought forward M4's legendaries and M5's museum. | Every region meets the region contract and `tests/regions.test.ts` passes. Done on 7 December 2026 (decisions entry 108). |
| M4. Depth | Great Barrier Reef. Legendaries, moon, tide and weather, tag and release, reels. | One legendary per region can be found from clues alone and caught. |
| M5. Collection | Museum and aquarium, trophy wall, badges, audio polish. New regions on a steady cadence. | A region wing can be completed and displayed. |

**The region contract.** A region is done when it meets this, the three built ones included. It is made by section 12's process.

| Area | Every region has |
| --- | --- |
| Story | A thread with a beginning, middle and end; a reason to come (a letter, the list) and a reason to go on; a line on the other castaway's list |
| People | 3 to 5 people, each with a voice sheet. No role or errand shape copied from an earlier region. At least two with 6 or more errands. Every person has 10 or more remarks and 4 or more topics. One companion. One daily word |
| Writing | The house rules in `docs/WRITING.md`; the writing lint clean; the voice test passed |
| Legend | One legend with the full arc (section 5); two routes per clue dimension; three or more sign kinds; a duel in stages; a remark from every person in the region when he is landed |
| Named fish | Two or three |
| Fishing | One signature mechanic new to this region; three or more kinds of water event; structure in at least half the castable zones; every castable zone 0.15 of a cast wide or more, on every day of the year and at every state of the tide; at least one taker; an arrival spot that passes the variety rule (section 4) |
| Gear | Every tier sold opens something; prices follow the ladder rule (section 8); the arrival gear is sold or made in an earlier region |
| Museum | A wing and its letter; preserving works there; two obtainable rumours for every rare and epic species; no clue or story beat needs another region |
| Thoughts | The castaway reacts to arriving, to meeting each person, to the legend's stages and to leaving |
| Time of day | A time of day can make something better, but it is never the only time for it. Dawn and dusk are short, and for many players they fall at night. No errand, legend, named fish, clue route or badge needs dawn or dusk, and a legend's or named fish's best hours are never dawn or dusk alone. Night is allowed only where it is long all year: six hours or more in every month (decisions entry 132) |
| Tides and closed seasons | Nothing needs one state of the tide: there is water to cast into from the bank at all four, a legend's own water never goes, and an errand can be done at two states or more. A closed season keeps no errand from being done for more than 31 days longer than it would wait anyway (decisions entry 193) |

Exceptions, each deliberate:

- **The first region** has no people. Its voice is the other castaway's pages, ten or more, and its legend is shared with the next region: Old Ironjaw is met on the island and named in port, so the island and the Cayes count as one region for him (decisions entry 96).
- **The curator** serves every region's wing. She counts for her own errands, remarks and topics, but not among any region's three to five people.
- **The newest region** may leave its reason to go on open until the next region is built (decisions entry 101).
- **The legend's stages** may be answered by his own story and sign words (on a sign's thought card, after a loss, on the landing card) as well as by thoughts.

**Automated checks**

| Check | Where | Kind |
| --- | --- | --- |
| Every rumour and clue granted is spoken or written | Validator | Error |
| Remark, topic, letter, sign and errand conditions name real ids | Validator | Error |
| Gear prices rise with stats; one price per item; every tier opens something | Validator | Error |
| Legend: two routes per dimension, three sign kinds, landed remarks from every person who knows him, nothing from another region | Validator | Error |
| A place that some days has no water to cast into says why, and when it opens | Validator | Error |
| No errand goal needs dawn or dusk; no legend or named fish is at his best only then | Validator | Error |
| Nothing needs one state of the tide; no closed season keeps an errand waiting more than 31 days longer (`balance.closures.errandWaitDays`) | Validator | Error |
| A question that needs a right answer has one, at every state of the tide; a blackboard has as many lines to win on any day as an errand asks for, each beaten by a fish that exists; an animal asked for can be seen there | Validator | Error |
| Closed seasons name kinds that live in the region and days that exist. The rule for later years gives the published dates, and no place has every kind closed at once | Validator | Error; warnings for the last two |
| Nothing that needs fishing is in water nobody may fish, and no castable water is beyond it | Validator | Error |
| The region contract: story brief headings, people counts, legend, named fish, fishing (zone widths included), gear, museum, thoughts, time of day (night errands and night fish only where the night is long), writing | Region contract test, `tests/regions.test.ts` | Error |
| No phrase of five words or more shared between people; no repeats, early names (a legend not yet named, a far region's people, and in any line, its own town's people not yet met), long beats or errands outside 60 to 200 words | Writing lint | Error |
| No short sentence that two people say, or nearly, on the same cue (a bubble, a daily line, an idle line). The rest that people share are listed | Writing lint | Error; the list is for the writing review |
| Aphorisms, words per person, sentence rhythm | Writing lint | Warning, for the writing review |
| Fight lengths by rarity, arrival variety, events and takers per hour | Sim tests, `tests/fishing.test.ts` | Error |
| A lure's seconds and strikes an hour in each zone, cast to its far edge | `npm run sim` | For the balance review |
| Legend timing and duel odds | `tests/legends.test.ts`, `legend-odds.test.ts`, `named-fish.test.ts`, `rio-people.test.ts` | Error |
| How many casts and minutes a legend takes in the real scene | `npm run legend-odds` | For the balance review |
| How often a predator takes a fish in the real scene, with a warning and without | `npm run thief-odds` | For the balance review |

The writing review checks what cannot be counted: that no role or errand shape is copied, that each thread has its beginning, middle and end, and the voice test.

**Parallel tracks**

| Track | During M0 | During M1 | During M2 |
| --- | --- | --- | --- |
| Research | Castaway Island species | Caribbean port region | Amazon |
| Art | Style bake-off and style bible | Island scenes, specimens, icons | Port scenes, portraits |

**Working agreement for Claude Code**

- Keep building past milestone gates rather than stopping at each one (decisions entry 1). Stop for Andy where a step decides story or character.
- Keep this spec true to the game: a change to how the game works updates the section it touches. The standing rules for the build are in `CLAUDE.md`.
- Record any departure from this spec in `docs/DECISIONS.md` with the reason.
- Write tests for everything in `sim/`. Use the simulator output as evidence in each milestone summary.
- Keep tuning numbers in `balance.json`. Never block on art.
- Start each new region from `research/_template/`, and finish it against the region contract.

## 15. Open decisions

Questions about the game as a whole. A settled one keeps its answer in italics.

- [ ] **Name.** "Castaway Angler" is a placeholder.
- [x] **Art style.** Field-guide watercolour, chosen after the bake-off on 17 November 2026. See `art/style.md`.
- [ ] **Island clock.** The spec uses the phone's time on the island. The alternative is real Caribbean time from the first minute. *Built as the spec says (section 7).*
- [ ] **Audience.** Just Andy, or public? Public adds onboarding polish and a closer look at source licences; FishBase's licence is non-commercial.
- [x] **Image tool.** Whichever is used must produce transparent backgrounds or be paired with a background-removal step in `art:ingest`. *ChatGPT for every asset type, for its clean cut-outs; Midjourney only for a scene ChatGPT cannot get right (decisions entry 44).*
- [x] **Legendaries.** The spec removed a legendary from the water once caught. The alternative was release and re-catch. *Released legends stay in the world; keeping one ends his story (decisions entry 99).*
- [ ] **Release.** Should releasing an ordinary fish give any benefit? *As built, it pays nothing; tagging and releasing a protected animal pays once Dr Reyes's kit is had (decisions entry 31).*
- [x] **Place names.** The spec uses real regions with lightly fictional port towns. The alternative is real towns. *Lightly fictional towns in real places: Port Esperanza, Porto Mariuá, and a lightly fictional Homer on the real Spit (decisions entry 109).*

**From the improvement spec** (`docs/archive/IMPROVEMENT-SPEC.md` section 18), all settled:

- [x] **The other castaway.** *Tobias's father, long dead, never named; his list is the spine across regions (decisions entry 96).*
- [x] **Legend seasons.** *Best times with a small off-season chance, not hard windows (decisions entry 99).*
- [x] **Old Gold.** *Built with the Rio Negro's rewrite, with the river's named fish (decisions entry 101).*
- [x] **Named fish art.** *Species art in a plainer frame; no portraits (decisions entry 101).*
- [x] **The list's length.** *Three lines for now; each later region's line comes with it (decisions entry 101).*
- [x] **Companions.** *Tobias at the Town Pier first (decisions entry 98); Raimundo in the canoe once met, with no fee (decisions entry 103).*
- [x] **Daily word.** *Tobias in the Cayes (decisions entry 96), Raimundo on the river (decisions entry 103).*
- [x] **Gear prices.** *The simulator's numbers (decisions entries 91 and 105).*
- [x] **Dona Socorro.** *Bené's wife, with errands of her own (decisions entry 103).*
- [x] **The storm and the ship.** *The castaway never names either (decisions entry 105).*
- [x] **After the river.** What the castaway wants once Old Gold's line is settled. *To finish the list in Alaska and think about staying; they leave as the raft man, wanting a list of their own (decisions entries 109 and 110).*

## Sources

- [Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/), WebKit blog, 10 August 2023
- [WebKit bug 237350](https://bugs.webkit.org/show_bug.cgi?id=237350), on storage for web apps added to the Home Screen
- [Phaser 4 releases](https://www.phaser.io/download/phaser4), Phaser
- [FishBase](https://fishbase.se/search.php), licence and citation terms
