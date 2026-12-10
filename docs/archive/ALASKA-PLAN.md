# Castaway Angler — Plan for region 3: Alaska

Dec 7, 2026 · a draft for Andy

> **Archived on 9 December 2026: steps 0 to 9 are done** (decisions entries 107 to 123). Step 10, Andy's playtest, is under way, with notes in `docs/PLAYTEST-NOTES.md`. This file is kept as the record of the plan and as a worked example of the region process in `docs/SPEC.md` section 12. Do not work from it.

## 1. Where things stand

Since the catchability fix (decisions 89 and 90), the improvement spec has been built through package 10:

- **The gear ladder** is priced from the sim.
- **The guide** answers "what do I know?" by place, time and bait.
- **People speak in scenes**, with remarks, topics, letters and a daily word.
- **The museum** can take specimens from anywhere.
- **The writing standard** and a strict writing lint are in place.
- **The Cayes and the river are rewritten**, with voice tests passed.
- **Fishing has more going on**: water events, cover to steer around, takers and companions.
- **Each region has a legend arc**: Ironjaw, the Bishop and Old Gold, each with signs, a duel and a choice. There are named fish, and the list in Tobias's tin is the spine of the story.

Two things from that work bear directly on Alaska:

1. **Package 11 is done** (7 December 2026, decisions entry 108). The region standard is in `docs/SPEC.md` section 14, and `tests/regions.test.ts` runs the contract over every region, so Alaska is held to it by a test from its first day, not checked by hand afterwards.
2. **The river is no longer the newest region.** Decision 101 excused the river from giving a reason to go on. Once Alaska exists, the river must end with one, and the list's faint line ("More lines below, in pencil, too faint to read") has to become readable somewhere on the river.

Andy's playtests of packages 1 to 10 are still to come. Anything they turn up about people or legends should reach Alaska's story brief before the writing starts.

## 2. What Alaska must have

The region contract (improvement spec 16.1), applied to Alaska:

| Area | Alaska needs |
| --- | --- |
| Story | A thread with a beginning, a middle and an end. A reason to come: the list's fourth line. A tie to the earlier castaway. The newest region is excused from giving a reason to leave |
| People | 3 to 5 people, each with a voice sheet. No role or errand shape copied from the Cayes or the river. Two with 6 or more errands. Each with 10+ remarks and 4+ topics. One companion and one daily word |
| Writing | Writing lint clean. Voice test at 85% or better, including a three-town mix |
| Legend | The full arc: two routes for each clue, three or more kinds of sign, a duel in phases, and a remark from everyone when he is landed |
| Named fish | Two or three |
| Fishing | A new signature mechanic. Three or more kinds of water event. Structure in half the zones. At least one taker. An arrival spot that passes the variety rule |
| Gear | Every tier sold opens something. The region states what gear from earlier regions it expects |
| Museum | A wing. Preserving works there. No clue needs another region |
| Thoughts | Arrival, each introduction, each of the legend's stages, and leaving |

From the original spec (section 7): Kenai and the coast, the five Pacific salmon, halibut, rainbow trout and king crab, with salmon runs (the sharpest month-to-month seasons) and crab pots as signatures. Section 12's quotas: 25 to 35 fish, 5 to 8 other creatures, 2 to 4 animals that are only seen.

## 3. The decisions that are yours

You asked to be more involved in story and character. These are the calls that shape everything after them, so they come before the writing. Each has a recommendation.

**Settled on 7 December 2026 (decisions entry 107):** 3.1 two real seasons; 3.2 staying and leaving; 3.3 a giant halibut; 3.4 a magazine clipping. **Settled on 7 December 2026 (decisions entry 109):** the faint line is read with Rosa's phone; the castaway comes to finish the list, thinks about staying and does not, and leaves as the raft man, wanting a list of their own; the cast is the set-net matriarch, the king-crab skipper turned halibut charter captain, the mail plane pilot and a seasonal worker, with no Kenaitze character. Entry 109 also settles the dossier's real-or-game questions (the closed kings are count-only, selling stays as a disclosed departure).

The research dossier (`research/alaska/dossier.md`, "The plan's facts, checked") corrected several facts in sections 3, 4 and 6 below: king crab and the Kenai kings are closed, the set-netters have had no season since 2023, sport-caught fish may not be sold, no source shows seals taking hooked fish near Homer, and real giant halibut run to 200 kg or more. The dossier is right where the two disagree.

### 3.1 The real calendar — decided: two real seasons

The game runs on the real date. The salmon runs Alaska is known for happen roughly May to September. You are playing in December, so you will most likely reach Alaska in winter. You will be there in the dark, about 6 hours of daylight at Homer around the solstice, with no salmon in the rivers.

| Option | What it means |
| --- | --- |
| **A. Two real seasons (recommended)** | Winter is a season with fishing of its own. Candidates to verify in research: winter king salmon in the bay, halibut, cod and rockfish, Dolly Varden and trout, crab pots, perhaps ice fishing on a lake. The runs arrive in summer and change the whole region. Arriving in winter is a different story from arriving in June, and both are complete |
| B. Best times for salmon | As with legends: out of season, a trickle of salmon. Simple, but it breaks the "real" pillar for the region whose identity is the timing |
| C. Summer only | The region opens in May. Not workable on a real clock |

The daylight is real too. In June the sun sets near midnight. Night fishing is nearly impossible in summer and most of the day in winter. The sun code already handles this latitude (sunrise and sunset still happen at 60°N). This could be part of the region's character rather than a problem.

### 3.2 The theme — decided: staying and leaving

Each region has had a question under it. In the Cayes: who wrote the pages? On the river: who are the river and its fish for? Three candidates for Alaska:

| Theme | Under it |
| --- | --- |
| **Staying and leaving (recommended)** | Alaska is full of people who came from somewhere and stayed, like the raft man, and of seasonal workers who leave every September. The Dena'ina have been on the Kenai far longer than either. The castaway keeps leaving places. This is the region where the game asks whether they will ever stop |
| The fish that went away | The king crab of the bays collapsed and has not come back. My understanding is that the Kachemak Bay fishery has been closed since the 1980s; research must verify. The big Kenai kings are smaller and fewer than in 1985. What is a legend when the fish itself is going? |
| Cold and dark | Endurance and company in winter: the town gathered in the dark months, the opposite of the island's long days alone |

These can combine. One should lead.

### 3.3 The legend — decided: a giant halibut

| Option | For | Against |
| --- | --- | --- |
| **A giant halibut (recommended)** | Halibut live for decades, so "the same fish for forty years" can be true, unlike a salmon. A "barn door" big enough to be dangerous at the boat is real lore. Deep water and the fish finder give the duel its own feel: dead weight off the bottom, then chaos at the surface. The giants are females, so she would be the first "she" among the legends | Less famous than the king salmon |
| A Kenai king salmon | The region's identity. The 97 lb 4 oz world record came from the Kenai in 1985 | A king spawns once and dies, so a released legend cannot "stay in the world" (decision 99) without bending biology. It could only work as a name handed from fish to fish, as Prado says of Old Gold, which would be the river's idea again |

Either way the other fish can be a named fish: a famous king in the river, or a halibut with a name on the charter boats.

### 3.4 The fourth line — decided: a magazine clipping

He was in Port Esperanza from 1947 until he died in 1989. Ironjaw and the Bishop beat him himself. He heard of Old Gold from Bené's father, who passed through as a cook. A third person who passed through would make the pattern feel mechanical.

| Option | How it works |
| --- | --- |
| **A clipping (recommended)** | Folded in the tin with the list is a page from an old sporting magazine: a photograph of a huge fish on a dock in Alaska, with a guide or skipper named in the caption. The Alaska link is whoever is in the photograph, or their grandchild. Someone in town has the same photograph on the wall |
| Somebody passed through | A sailor or cannery worker who came through Port Esperanza. Closest to the river's pattern |
| Not his hand | The faint pencil lines below the third are in a different hand. Who added them, and why, becomes part of the mystery |

There is also the question of how the faint line becomes readable. It has to happen on the river, because nothing may need another region. The candidates:
- a pencil rubbing;
- Bené's granddaughter Rosa photographing it on her phone and turning up the contrast;
- Prado reading it under her field lamp.

### 3.5 What the castaway wants now — decided: finish the list, think about staying, leave as the raft man

This was left open in decision 105: "settled when the next region is built". Three candidates:
- To finish the raft man's list for him. Alaska makes that a pilgrimage.
- To start a list of their own.
- To stop running. With "staying and leaving", Alaska would be the first place the castaway thinks about staying.

### 3.6 The cast — decided: matriarch, skipper, pilot, seasonal worker

The rules say no role repeats. The roles already used are: harbourmaster who sells boats, tackle shop, storyteller, biologist, fishmonger, historian, guide, cook and host, organiser, and warming outsider.

Here is a menu of roles that are new and true to the Kenai coast. Pick three to five, change any, or bring your own the way you did for the river. All need sourcing in research.

| Role | Why it fits Alaska | Possible errand shapes |
| --- | --- | --- |
| A set-net family's matriarch, with a beach camp run by the same family for generations | Commercial set-netting on Cook Inlet beaches is family work, done in short openings | Work an opening on the beach; mend net; pick fish when the tide turns |
| A retired king-crab skipper, now running halibut charters | Remembers the crab boom and the bust. The likely keeper of the halibut legend | Fish slack tide; find a ledge with the finder; bring up a crab pot |
| A Dena'ina (Kenaitze) person at the tribe's educational fishery | The people who were here first, written lightly from sources, like Prado's Baré roots | Fish with the community's net; take fish to an elder; learn a place's name |
| The mail plane pilot | Letters are now central to the game, and here the person who carries them could be a character | Deliver something by air; fly to a remote lake; wait out weather |
| An Old Believer boatbuilder from the villages up the bay | Russian Old Believer communities near Homer fish and build boats. Selling a boat here could mean building one | Help build the boat; bring wood or gear; first sea trial |
| A seasonal worker who comes up every summer, at the cannery or in a fish-count tent | The one who leaves in September. The castaway's mirror | Count fish through the night; work a cannery shift; see them off |

Companion and daily word: a new pairing is needed. Tobias rides at the pier and Raimundo at the canoe, so a skipper on the halibut boat would be new. Daily words so far are tide talk (Tobias) and the river level (Raimundo). Alaska's could be **the fish count**, read out each morning in season, which is real (§4) and is the signature mechanic's voice.

## 4. Fishing design, to be confirmed in research

**The signature mechanic: the runs.** Each salmon run has real timing, and builds and fades within its weeks. Candidates to verify:
- kings, early and late;
- sockeye, the big July push;
- coho;
- pinks, which on the Kenai are strong in even years. On a real clock, 2027 would be a quiet pink year and 2028 a big one.

A daily fish count, drawn from each run's curve, is posted in town and read as the daily word. Fresh "bright" fish fetch more than fish that have been in the river a while. Research must say which of these are true and how strongly.

**Possible water events:**
- salmon pushing in on the tide;
- birds over herring;
- seals working a run;
- jumping sockeye;
- humpbacks bubble-feeding (seen only).

**Takers:**
- brown bears on the river banks, which take fish from anglers (real, and memorable);
- seals or sea lions taking a hooked salmon or halibut.

**Animals that are only seen** (2 to 4 from): humpback, orca, sea otter, bald eagle, and the Cook Inlet beluga (endangered, so it is a reason to record it, never to fish near it).

**Spots** (4 to 5 from):
- a harbour lagoon on the spit, the arrival spot;
- the river with its runs;
- the bay's deep water for halibut and pots;
- a beach;
- perhaps a lake for winter.

**Gear and boats.** Alaska expects the gear you bring from the Cayes and the river. New candidates:
- a drift boat for the river;
- a bigger boat for the bay;
- crab pots for deep water.

The big-game rig already holds a 100 kg halibut, so no new top tier is needed. The test from decision 89 (top gear holds every fish) guards it.

**Tide.** Cook Inlet's tides are among the largest in North America, and halibut fishing is timed to slack water. The game does not model tide; the moon stands in for it. Modelling it is the one engine change that might be worth making here, as a second mechanic. It could also wait for the Great Barrier Reef, which the spec gives "moon, tide and weather".

## 5. The order of work

Every step that decides story or character stops for you before the next begins.

| # | Step | What it produces | Your part |
| --- | --- | --- | --- |
| 0 | Package 11 ✔︎ | The region standard moved into `docs/SPEC.md`; `tests/regions.test.ts` runs the contract over all three regions | None |
| 1 | Framing decisions ✔︎ | Entries 107 and 109 | **Decide** |
| 2 | Research dossier ✔︎ | Anchor and time zone, spots, 50 to 80 species long-listed, 30-odd chosen, runs and seasons, the legend's sources, and a section on the town's people, history and economy (as the river's dossier has) | Read the people section |
| 3 | Story brief ✔︎ | `research/alaska/story.md`: the thread stage by stage, the legend's arc, named fish, how the people connect, the list's fourth line, reason in, and the river's new reason out | **Review and change** |
| 4 | The cast ✔︎ | Roles picked (entry 109); four voice sheets in `research/alaska/people.md`, approved by Andy on 7 December 2026 (entries 110 and 111) | **Review the sheets** |
| 5 | Fishing design ✔︎ | `research/alaska/fishing.md` (decisions entry 112): the runs and the count, five spots, events, takers, the Hatch Cover's duel numbers, named fish, gear and boats, the errand goals, and the engine list for step 6 | **Skim**, and check its section 11 (five small changes to approved drafts) |
| 6 | Engine ✔︎ | The runs, the count, world conditions by date, weekday and hour, seasonal and locked zones, takers with months, a size limit, white flesh, and the new errand goals, with tests (decisions entry 113). The count board, the guide's run marks and the salmon head come with step 7 | None |
| 7 | Build and write ✔︎ | Locations, occurrences, people, errands, letters (the Cayes and the river write to Alaska, and back), thoughts, the legend arc, the river's new ending (decisions entry 115) | None |
| 8 | Writing review ✔︎ | Voice test for Alaska and across three towns, house rules, conditions checked (decisions entry 116) | **Read the key scenes** in `research/alaska/key-scenes.md`: each first meeting, the legend landing, the ending; and the five calls in entry 116 |
| 9 | Art prompts ✔︎ | Scenes (and the Lake under ice), specimens, items, portraits, the legend's portrait, the map; the Alaska palette in `art/style.md` (decisions entry 118) | **Make the art** ✔︎: all in by 9 December 2026 (entries 119 to 122) |
| 10 | Playtest | Arrival to the legend, in the season you are in | **Play** |

Steps 0 and 2 can run at once, in separate sessions, since research needs no story decisions except the calendar question (§3.1). Steps 6 and 7 follow the design. Roughly six to nine sessions in all, plus your reviews.

## 6. Risks

- **Winter content is thin in the sources.** Guides and reports are mostly about summer. If research cannot support a full winter season, option A in §3.1 shrinks to a quiet winter, and you should know that before committing.
- **King crab may be closed.** If the bay's king crab fishery is closed, as I believe, it cannot be a pot catch without breaking "real". Other crabs may stand in, and the closure itself can be story (§3.2).
- **Three regions of letters.** Every new region multiplies the letters and remarks that cross between towns. The writing lint and the "names too early" check carry most of it. A three-town voice test is new and will need more lines per person to pass.
- **Package playtests.** Package 1 to 10's playtests are still to come. If they change how people or legends work, Alaska should wait for those changes.
