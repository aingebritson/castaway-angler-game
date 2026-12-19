# The sloop's offshore spot

*Finished, 18 December 2026: built as the Drop (decisions entry 127). Kept for the record; do not work from it.*

A brief for one build session, 18 December 2026, written by the planning session. Andy decided to build it ("more content!") after two playtest notes, both in `docs/PLAYTEST-NOTES.md` under 17 and 18 December.

## Why

Two playtest notes have one fix between them:

- **The sloop opens nothing.** It costs 14,000 coins at Mr Alvarez's boatyard and is sold only after Delphine's "Sunday lunch" errand. It is a tier-2 boat, but every place in the Cayes needs only the skiff. Decisions entry 72 left "an offshore Cayes spot for it" as a follow-up that was never built.
- **The Cut's blue water is too thin to fish with a lure.** The zone starts at 0.98 of a full cast. A lure in its speed band leaves it in under a second, so Andy's few dozen casts for wahoo raised nothing.

The fix is a new place: open water beyond the barrier reef, reached only by the sloop, where the whole cast is blue water. The sloop gets a purpose, the offshore rod and the big-game rod get a real home in the Cayes, and the wahoo get room to be fished.

## The real place

The Belize Barrier Reef's outer wall drops into deep blue water. Charter fishing there is trolling and casting for open-water fish, and it changes through the year. Booking sites and operators disagree on the exact months, so the research step should settle them from better sources:

- **Wahoo:** best from about November to March, so they are in season now.
- **Blackfin and yellowfin tuna:** peak from about April to September.
- **Dolphinfish (mahi-mahi):** late spring and early summer, often under floating sargassum.
- **Sailfish:** across much of the year, best roughly February to June.
- **Marlin:** occasional, best from about November to June.

Sargassum mats are now a yearly event in Belize. Weed lines are real structure offshore, and dolphinfish keep to them.

Sources to start from: [Belize Hub, deep-sea fishing calendar](https://belizehub.com/deep-sea-fishing-in-belize-what-to-catch-and-when), [FishingBooker, wahoo in Belize](https://fishingbooker.com/fish/wahoo/bz), [Captain Experiences, Belize City seasonality](https://captainexperiences.com/locations/belize/belize-city/seasonality?sport=1), [Ambergris Caye fishing](https://ambergriscaye.com/pages/town/fishing.html), and the [UWI CC4FISH report on sargassum and fisheries](https://www.cavehill.uwi.edu/wp-content/uploads/sites/38/Research-Projects/Sargassum/Docs/CC4Fish/D30_CC4FISH_Report_on_the_Relationships_between_Sargassum_Events_and_Fisheries.pdf). Follow `docs/SPEC.md` section 12's order of trust: fisheries agencies, FishBase, the IUCN, then charter reports, at medium or low confidence.

## What to build

It should all be content and art. A place behind a tier-2 boat already exists: the Rio's rapids use `unlock: [{ "type": "boat", "tier": 2 }]`. If engine work turns out to be needed, log it in `docs/DECISIONS.md` and land it with tests first (CLAUDE.md rule 5).

1. **The place,** in `content/locations/belize-cayes.json`. It opens with the sloop (`boat`, tier 2), gets a lightly fictional name (decisions entry 109), and has a painting brief for the art step. It shows the placeholder until the painting lands.
2. **Three zones, each a fair share of the cast,** about 0.15 of a cast wide at the least, so a lure in its band spends several seconds in each. A starting shape:
   - **The wall,** nearest: the reef's outer edge, with `reef` structure.
   - **The weed line:** sargassum, where dolphinfish hold. Structure here is the research step's call.
   - **Open blue,** furthest: wahoo, tuna, sailfish.
3. **Species and occurrences.**
   - **Moving fish:** move the wahoo and the king mackerel's offshore occurrence from the Cut's `blue-water` zone (`content/occurrences/the-cut.json`).
   - **New fish:** add real offshore fish from the research, about 6 to 10 kinds in all, under the region quotas in `docs/SPEC.md` section 12.
   - **Every zone** needs at least three kinds.
   - **Big-game gear:** some fish should need it (`minGear.rodTier` 4 or 5), so the offshore rod at 7,500 coins and the big-game rod at 16,000 open something here.
   - **Billfish:** likely release-only (`conservation.releaseOnly`). Releasing protected animals already pays through Dr Reyes's tagging kit (decisions entry 31), and billfish tagging is a real programme.
   - **Records:** each species and occurrence cites its sources.
4. **Water events and takers.**
   - **Move the frigatebird event,** `cut-birds`, which now shows over the Cut's blue water.
   - **Add events,** to a total of two or three kinds, chosen from the research: a weed line, a bait ball, tuna breaking.
   - **Add a shark taker,** if the research supports one. Sharks taking hooked tuna offshore is real.
5. **Retire the Cut's blue water.**
   - **The zone:** remove the `blue-water` zone, so the Cut keeps the channel and the channel mouth, where the Bishop lives.
   - **The lines that point there:**
     - the `wahoo-winter` rumour and its `zone:the-cut/blue-water` cell (`content/rumours.json`);
     - the Alvarez line "Out past the Cut, in the blue water…" (`content/quests.json`);
     - the offshore rod's description, "reach the open water off the Cut" (`content/items.json`).
   - **Saves:** the field guide's observations are keyed by place and zone, and some will name `the-cut/blue-water`. Find out what the guide does with a key for a zone that no longer exists. If it would show anything wrong, remap the keys in a migration with a test (CLAUDE.md rule 6). `tests/saves.test.ts` must keep loading every fixture.
6. **Rumours and people.**
   - **Rumours:** two obtainable rumours for every rare and epic species, given by people already in the Cayes. Alvarez, Tobias, Delphine (who would buy tuna and wahoo) and Dr Reyes (billfish tags) are natural sources.
   - **The writing:** new lines follow `docs/WRITING.md`; run `npm run lint:writing` and clear every finding but a likely saying.
7. **The museum.** New Cayes species join the Cayes wing. A wing's `complete` is worked out live (`wings()` in `src/state/museum.ts`), so a player who has finished the Cayes wing would see it reopen. Decide what should happen, keeping in mind that the curator's letter and payment have already come, and make sure nothing is paid twice.
8. **Art.**
   - **The painting:** one scene painting.
   - **The specimens:** specimen art for each new species, through the art workstream (`art/style.md`, `npm run art:prompts`, then `npm run art:ingest`).
   - **Never block on art:** the placeholder and the code-drawn silhouettes serve until it lands.

## Andy's calls

Stop and ask Andy before writing any lines:

- **The place's name.**
- **Who sends the player out there.** A suggestion: the game already has a thought when the sloop is bought, in which Alvarez puts his hand on her bow and says "You will let me visit her". An errand of his could pay that off: take him out to the blue water, aboard his brother's sloop. If he is aboard as a companion, check the region contract: it allows one companion per region, and the Cayes' is Tobias.
- **Whether the wahoo move behind the sloop.** Recommended: yes, since the blue water beyond the Cut is this place. But that puts a valuable winter fish behind 14,000 coins, so run `npm run pace` before and after. Andy has said the port economy works and that its prices should be left alone.

Bring him the species list and the fishing design together with these questions, then write once he has answered.

## Checks

- **`npm run validate`**, then **`npm run lint:writing`**.
- **`npm run sim`:** coins an hour on the new place, on the gear it needs, against the Cut on graphite gear (decisions entry 73: 4,000 to 5,900 coins an hour). It should reward the sloop without jumping the gear ladder. Report lure bites per hour by zone, to show every zone can be fished with a lure.
- **`npm run pace`:** compare before and after, to show the island-to-Cayes pacing is unchanged.
- **`npm run golden`:** record it first. This is content work, so the six golden scenes should come out identical; if one changes, say why.
- **`npm run build`** and **`npm test`**, with `tests/regions.test.ts` and `tests/saves.test.ts` passing.

## Docs

- **`docs/DECISIONS.md`:** the next numbered entry, recording that the spot is built, why, and Andy's answers to the calls above. Mark entry 72's follow-up as done (a row in "Changed in part"), and list any new content fields under "Schema additions".
- **`docs/SPEC.md`:** update section 7 if the Cayes' places are listed there, and section 8 if the boats' table changes.
- **`docs/PLAYTEST-NOTES.md`:** move the sloop note, and the blue-water part of the thin-zone note, into the decisions entry. The Kenai's thin middle river stays on the list.

## Not in this brief

These are separate notes, for later:

- **The general zone-width check, and the Kenai's thin middle river.** They belong with the quick fixes. If those land first, they should leave the Cut's blue water to this work, rather than widen a zone this work removes.
- **A wreck spot at the schooner**, from the schooner note.
- **Trolling** as a way to fish, which belongs with the Great Barrier Reef's offshore work.
- **The fish finder's** purpose.

## When the session is done

Report to Andy:

- what the place is and how to reach it
- the fish and their best months
- what changed at the Cut
- the sim and pace numbers before and after
- what art is still placeholder
