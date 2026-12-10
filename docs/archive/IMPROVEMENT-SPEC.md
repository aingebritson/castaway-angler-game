# Castaway Angler — Improvement spec: people, legends and the fishing moment

Dec 3, 2026 · @Andy

> **Archived on 9 December 2026: every work package is built** (decisions entries 91 to 108). The region standard in section 16 now lives in `docs/SPEC.md` sections 12 and 14, which win wherever the two differ, and `docs/DECISIONS.md` has what changed in the building. This file is kept as the record of the plan, because code, tests and content cite its sections ("improvement spec 12.2"). Do not work from it.

## 1. How to use this spec

This is the plan for the work before the next region. It comes from a full review of the game on 3 December 2026 and from Andy's notes the same day. It is built in eleven work packages (section 4), in order, one or two per session, each ending in its own acceptance checks and a playtest.

**How the sections bind.** Sections 5 to 15 are instructions for the build. Section 16, the region standard, is the rule every region must meet from now on, the three existing ones included; work package 11 moves it into `docs/SPEC.md`. Section 18 lists what only Andy can decide; nothing in it blocks work package 1.

**Working agreement.** As in `docs/SPEC.md` section 14: record departures in `docs/DECISIONS.md`, keep tuning numbers in `content/balance.json`, keep `src/sim/` pure and tested. Each work package also adds the automated checks named in it, so later work is held to the standard as it lands, not only at the end.

**What stays.** The pillars in `docs/SPEC.md` section 2 and their order are unchanged: chill, discovery, real, earned access, compete against yourself. So are the economy up to the skipper tier and the way fish tire through a fight (both "keep" in `docs/PLAYTEST-NOTES.md`). One sentence is added to the vision: *Fishing is the centerpiece; the people and the legends are how the world answers it.*

## 2. What the review found

**The people are an afterthought.**

- All 11 people together say 1,931 words in the whole game. The species descriptions and facts run to 7,114. Old Tobias, who keeps the legends, says 194 words; Delphine 32; Abena Castillo 35.
- A conversation is one quote box on top of a shop: a greeting and an errand joined into one paragraph, a button, and later a one-line reply. Between errands each person has two lines, picked by the clock.
- Everything people know is handed over silently. Rumours arrive as a toast ("3 rumours noted in the field guide"), legend clues as another ("A clue to a legend, written in the log"). The 74 rumours, about 1,400 words of the best writing in the game, are only ever read in the log.
- Lines refer to talks that never happen on screen. Reyes says "since you asked about the Bishop"; nobody asked. She promises "Tobias will tell you a story about that"; there is no story. Tobias opens his last errand with "You know which"; he never said.
- Nobody reacts to anything. No line depends on what you caught, where you have been, or whether you landed a legend.
- Everybody speaks in aphorisms ("A lure is a lie you tell with your wrist", "The sea keeps its books", "The tide is the moon's handwriting", "Fresh is money"), and so does the narrator.

**The Rio Negro cast is the Cayes cast again.** Spec section 9 gives every port the same roles, and the build followed it.

| Cayes | Rio Negro | What they share |
| --- | --- | --- |
| Alvarez | Raimundo | Watches you catch five fish and sell them, then sells you a boat |
| Marisol | Joelma | Tackle shop; an errand to cast-net live bait |
| Old Tobias | Seu Bené | Both open "Sixty years on this…". Both chains: bring me a fish, three at night, a trophy, the one I lost |
| Dr Reyes | Dr Prado | Biologist; release errands |
| Delphine | Dona Socorro | Fishmonger with no errands |

The castaway even says so: "the way Alvarez did. Every harbour has one."

**The legends are buried.**

- On the island nothing names Old Ironjaw. In port a clue arrives as a toast, and the Legends page is the ninth of ten tabs in the log, shown only after the first clue.
- Clues come only from errands; nothing learned while fishing counts.
- There is nothing to see until every condition holds, then a 10% chance per cast. You never glimpse a legend.
- Hooking one is a toast. Landing one is a banner and a log line. Losing one is a log line. Nobody in either town says a word.
- Seasons are hard real-month windows. On 3 December Old Gold's window has just closed until September and the Bishop's opens in June, so a player reaching the river now waits nine months for its legend.

**The fishing moment is thin.** From the simulator, with a bot that plays perfectly:

- On the bamboo rig at the Town Pier, 63% of fish land on their own, the mean fight is 4 seconds and 99% of hooked fish are landed. At the Cut on skipper gear the mean fight is 6.5 to 9 seconds and 97 to 99% are landed.
- Two species make 85 to 99% of bites at the Town Pier, the first place you fish in port.
- The 7 to 15 seconds of waiting have nothing to look at.

**The story stops after the island.** The other castaway's pages are pure how-to. The Cayes thread ends on purpose with no answer ("He did not say the man's name, and I did not ask"). The Rio Negro has no thread.

**Andy's notes, 3 December 2026.**

1. The offshore rod (power 14, 9,000 coins) and braid (strength 14, 4,000) cost more than the big-game rod (power 30, 7,000) and line (strength 30, 3,000) that replace them, and by the time you can afford them the big-game gear is unlocked. Nobody would buy the second-best gear.
2. The field guide is browsed by fish. Andy wants to browse by place, time and bait: "I am fishing the Cut at night: what do I know is there?" and "I am using a plug: what do I know takes one?"
3. Donating to the museum means carrying a fresh fish to Port Esperanza, which is a long trip while fishing the Amazon. Worse, Old Gold's season clue only comes from finishing the Rio Negro wing, so the river's legend needs a trip back to Belize.

## 3. Goals

What "better" means, and how each is checked.

| Goal | Check |
| --- | --- |
| Every person sounds like nobody else | Shuffle a region's lines without names: a reviewer can say who said each (section 16.4) |
| Everything a person knows, they say | No rumour or clue is granted without being spoken or written in a scene, page or letter (validator) |
| The world notices | Every person reacts to the big events in their region and to the player coming back (validator) |
| Legends are met before they are caught | Every legend is heard of, seen and felt before the fight that lands it (legend test) |
| Every cast has something to watch | Water events and signs on screen in every fishing scene (sim and scene test) |
| One region leads to the next | Each region's story opens with a reason to come and ends with a reason to go on (region standard) |
| Every gear tier is worth buying | Prices rise with stats, and every tier opens something the one below cannot (validator and sim test) |

## 4. Work packages at a glance

| # | Package | Kind | Needs | Done when |
| --- | --- | --- | --- | --- |
| 1 | Gear ladder ✔︎ | Content, small engine | — | Every tier is cheaper than the next and opens something; validator holds the rule |
| 2 | The guide: what do I know? ✔︎ | Engine, UI | — | Browse by place, time and bait; combined observations recorded |
| 3 | Conversations ✔︎ | Engine, UI | — | Scenes, remarks, topics and letters run on the shared condition language; no silent rewards |
| 4 | Museum from anywhere ✔︎ | Engine, content | 3 | Specimens preserved anywhere; no clue needs another region |
| 5 | Writing standard and voices ✔︎ | Docs, tooling | — | House rules, voice sheets, writing lint and checks in place |
| 6 | Rewrite: the island pages and the Cayes ✔︎ | Content | 3, 5 | Cayes people rewritten as scenes with remarks and topics; pages have a person in them |
| 7 | The fishing moment ✔︎ | Engine, balance, art | — | Water events, steering, takers, fights that matter, companions |
| 8 | The legend arc, with Old Ironjaw ✔︎ | Engine, content | 3, 6, 7 | Ironjaw met on the island, named in port, signed, duelled and remembered |
| 9 | The story spine: the list, the Bishop, named fish ✔︎ | Content, small engine | 8 | The Bishop has his full arc; named fish on the island and in the Cayes |
| 10 | Rewrite: the Rio Negro, with Old Gold ✔︎ | Content | 3, 5, 7, 8 | No clones; Raimundo rides in the canoe; distinct errand shapes; Old Gold's full arc; the river's named fish |
| 11 | Region standard into the spec ✔︎ | Docs, tests | all | `docs/SPEC.md` updated; region contract test passes for all three regions |

Packages 1, 2, 5 and 7 have no dependencies and can move earlier if a session has room. A ✔︎ marks a package that is built; its section says what is still to check in play.

## 5. Work package 1: the gear ladder

**Problem.** Note 1 in section 2. The offshore rod is what opens the Cut's blue water (range 0.98) and its tier-4 fish (wahoo, king mackerel), so it has a job; it is priced as if it were the top.

**Changes**

- Reprice from the simulator, so that each tier's kit takes longer to earn on the tier below than the one before it did. Set on 5 December 2026 (`docs/DECISIONS.md` entry 91, which also says why this is not spec section 8's "twice as long"):

| Item | Was | Now |
| --- | --- | --- |
| Braid (strength 14) | 4,000 | 3,200 |
| Offshore rod (power 14) | 9,000 | 7,500 |
| Big-game line (strength 30) | 3,000 | 6,000 |
| Big-game rod (power 30) | 7,000 | 16,000 |
| Lever-drag reel | 4,500 | 6,000 |

- Order the top tiers. Big-game gear appears after Tobias's errand *and* once the player owns the offshore rod. New shop stock field `requiresItem`. Marisol says why, in her own voice, when it appears.
- The same item costs the same in every shop unless the stock entry carries a `priceNote` saying why. Braid is also sold at Casa do Pescador.
- Saves that already own big-game gear keep it; nothing is taken away.

**Checks added**

- Validator: within each gear slot (rod, line, reel, hook), price rises strictly with the stat, across all shops.
- Validator: every rod and line tier sold opens at least one zone or species the tier below cannot reach or land: by `minCastRange`, by `minGear.rodTier`, or by a fish that overmatches the lower tier and not this one (a species at its common or largest size, or a legendary).
- Sim test: the time to afford each tier, at the human factor in `docs/DECISIONS.md` entry 18, rises tier by tier.

**Acceptance.** The checks pass; a playtest reaches the offshore rod before the big-game gear unlocks and has a reason to buy it.

**Status: done, 5 December 2026.** The checks are in (`src/content/ladder.ts`, `tests/gear.test.ts`). The playtest is still to come.

## 6. Work package 2: the guide, by place, time and bait

**Problem.** Note 2 in section 2. There is also a data problem: the guide keeps four independent strips per species (time of day, month, water, bait). "Caught at night" and "caught at the Cut" do not mean "caught at the Cut at night", so a filter built on strips would claim more than the player knows, which breaks pillar 2.

**Changes**

- **Record combined observations.** Each guide entry gains `obs`, a set of tuples `location/zone|phase|month|bait`, marked caught or told. Every catch adds its full tuple. A rumour adds one tuple from its `fillsCells`, with `*` for whatever it does not say. Old saves start empty and fall back on the strips, as below. Ship this part first so saves collect data while the screen is built.
- **A second way into the guide: "What do I know?"** Filters, all optional and combinable:
  - Place: region, then location, then zone.
  - Time of day: dawn, day, dusk, night, or "now".
  - Month: any, or this month.
  - Bait or lure: any type the player has held.
- **Results in two groups**, each species with its art, name, how it is known (caught, seen, told and by whom), count, and best here:
  - *On record together*: a single observation matches every chosen filter.
  - *On record, not together*: each filter is matched by some record, but no one record matches them all. Labelled plainly ("Caught at the Cut. Caught at night. Not both at once, yet.").
- A rumour's `*` matches only a filter left on "any". A rumour that does not name a bait goes in the second group when a bait is chosen.
- **Shortcut from the water.** Tapping a zone label in a fishing scene opens the view filtered to that zone, now, and the current rig.
- Nothing appears that has nothing on record. Blank stays blank.

**Checks added.** Unit tests for tuple recording and matching, including rumour wildcards and old saves.

**Acceptance.** "The Cut at night" and "a plug, anywhere" each give a list that matches the save exactly, and a playtest uses the shortcut to choose what to fish for.

**Status: done, 5 December 2026.** Built as `src/state/known.ts`, with the view in the field guide and tappable zone tags in the fishing scene; `docs/DECISIONS.md` entry 92 says where it differs from the text above. Tests in `tests/known.test.ts`. The playtest is still to come.

## 7. Work package 3: conversations

The engine for everything people say. The words come in packages 6 and 10; this package converts the existing lines into the new shapes without rewriting them.

**Status: done, 5 December 2026.** Built as `src/state/talk.ts`, with the scene card in `src/ui/cards.tsx` and the person panel in `src/ui/port.tsx`; `docs/DECISIONS.md` entry 93 says where it differs from the text below. Tests in `tests/talk.test.ts`. Package 4 wrote the first letters and remarks (Castillo's); the rest come in packages 6 and 10. The playtest is still to come.

### 7.1 Scenes

A scene is a short run of beats, tapped through, with the speaker's portrait. The castaway can speak too.

```ts
type Beat =
  | { say: string; who?: string }   // who: a person id; "me" is the castaway; default is the scene's person
  | { say: string; rumour: string } // spoken, then stamped into the field guide in the margin
  | { say: string; clue: string }   // "<legend>:<dimension>", spoken, then ticked on the legend's checklist
  | { think: string };              // the castaway's thought, in italics
type Scene = Beat[];
```

- `Quest.offer` and `Quest.done` become scenes. A plain string is still accepted as a one-beat scene, so content converts gradually.
- `Person.greeting` becomes `meet`, a scene played the first time.
- A rumour or clue beat shows the person's words, then a small stamp ("→ Field guide: snook, where" or "→ Old Ironjaw: bait"). The neutral `text` of the rumour or clue is what the guide and checklist keep.
- **Toast rule.** Toasts are only for things the player can see happen anyway: coins, items, sounds. Anything that is new knowledge arrives in a scene, a page, a thought card or a letter.

### 7.2 Remarks: the world notices

`Person.remarks`: lines a person says because of something that has happened.

```ts
type Remark = { id: string; when: Cond[][]; scene: Scene; once?: boolean /* default true */; priority?: number };
```

When the player opens a person, the highest-priority remark that holds and has not been heard plays first, one per visit. Then the errand, if any. Then the person's topics.

### 7.3 Topics: ask about

`Person.topics`: things the player can ask about, shown as a short list after the remark and errand.

```ts
type Topic = { id: string; label: string; when: Cond[][]; scene: Scene; again?: string };
```

- A topic appears once its condition holds: "The other castaway" after the first page, "Old Ironjaw" once he is named, "The fish you just landed" after a catch.
- Asked once, the topic is marked; asking again gives `again`, one short line.
- Redirecting is a good answer: "Ask Tobias. Then ask him again, because the first time he will lie."
- No branching and no reply choices. Asking is the only choice.

### 7.4 Letters

`content/letters.json`: written messages from people, delivered as a card the next time the player is in any town, and kept in the log.

```ts
type Letter = { id: string; from: string; when: Cond[][]; scene: Scene; reward?: Reward };
```

Used for the museum (package 4), people writing back across regions (packages 6, 9, 10), and as one route for legend clues.

### 7.5 The shared condition language

Thoughts and lessons already share `LessonCond` and `holds()` in `src/state/lessons.ts`. Remarks, topics, letters and (in package 8) legend signs use the same language. New conditions:

| Condition | Holds when |
| --- | --- |
| `caught` { species?, grade?, location?, region? } | Such a catch is on record |
| `since` { last: "talk" \| "visit", cond } | The inner condition first held after the player last talked to this person, or last visited this town |
| `legend` { id, stage } | The legend has reached this stage or beyond (package 8) |
| `clue` { id } | The player knows this clue |
| `visited` { region \| location } | The player has been there |
| `away` { days } | The player has been out of this town's region at least this many days |
| `carrying` { species? \| item? } | It is in the basket or the bag now |
| `letter` { id } | The letter has been read |

`since` needs a per-person record: save field `people[id] = { lastTalkAt, heard: string[] }`. It reads the journal, which already timestamps every catch, loss, clue and errand.

### 7.6 The screen

- Opening a person, shop or market plays the remark or errand scene first, if there is one, then shows the stock behind a button. With nothing new to say, it goes straight to the stock with one line at the top.
- The portrait is large while talking. Beats animate in and are tapped through; a tap on the background skips to the end of the scene.
- The person's panel keeps a short "said before" list, so a missed line can be read again.

**Checks added**

- Validator: every rumour and clue granted by an errand appears in a beat of that errand's `done` scene. Every one granted by a page or letter appears in its text.
- Validator: every remark, topic and letter condition names ids that exist.
- Tests: remark priority and once-only; `since` against journal timestamps; letters delivered in any town.

**Acceptance.** Every existing errand plays as a scene, with its rumours and clues spoken. No reward arrives as a toast alone. A playtest finds the screens faster to read, not slower.

## 8. Work package 4: the museum from anywhere

**Status: done, 5 December 2026.** Built in `src/state/museum.ts`, with "Preserve for the museum" on the catch card and in the bag, Castillo's first errand and her letters in content; `docs/DECISIONS.md` entry 94 says where it differs from the text below. Tests in `tests/museum.test.ts`, including the acceptance: the Rio Negro wing finished and Old Gold's season clue learned without leaving the river. The playtest is still to come.

**Problem.** Note 3 in section 2.

**Changes**

- **A specimen kit.** Abena Castillo's first errand gives it: jars, salt and labels. Saves that have already donated get one in a letter.
- **Preserve anywhere.** With the kit, the reveal card offers "Preserve for the museum" when the species is wanted (keepable and not yet donated). So does the Catch tab of the bag. Preserving counts as donating at once.
- **Castillo writes.** A letter thanks the player for the first specimen, and another arrives when a wing is complete, with the wing's payment and any legend clue the wing holds, written into the letter. The party still happens the next time the player is in Port Esperanza, as remarks.
- Donating in person at the museum stays.
- This package adds Castillo's first errand in plain words; package 6 rewrites it and writes the rest of her chain (four to six errands).

**Region rule (into section 16).** No legend clue, and nothing the story needs, may require travelling to another region.

**Acceptance.** The Rio Negro wing can be finished, and Old Gold's season clue learned, without leaving the river.

## 9. Work package 5: the writing standard and voices

**Status: done, 5 December 2026.** `docs/WRITING.md` holds the house rules, the voice sheet template (also `research/_template/people.md`) and how to read the lint; `npm run lint:writing` runs it, warning-only, in `npm run validate` and in CI. The castaway's sheet is drafted in `research/castaway.md`; the people's sheets open packages 6 and 10. `docs/DECISIONS.md` entry 95 says where it differs from the text below.

Done before any rewrite, so the rewrite is held to it.

### 9.1 House rules

1. **One proverb-speaker per region at most.** Everyone else uses at most one saying in their whole script. The narrator's refrain ("When in doubt, cast it out") is used at the start and the end of the island, and nowhere else.
2. **No shared openers, catchphrases or sentence patterns** between people anywhere in the game. No phrase of five words or more said by two different people.
3. **Vary the rhythm.** Short, clipped sentences belong to one person per region at most. Others ramble, interrupt themselves, ask questions, list things, joke.
4. **People have lives.** They talk about family, money, food, rivals, the weather, their bad knee, not only fish.
5. **Nothing off screen.** A line may only refer to what the player has seen, heard or done.
6. **Say it, don't file it.** Rumours and clues are said in the speaker's words; the guide keeps the neutral version.
7. **Spoken words, lightly local.** Belizean Kriol and Portuguese words where they come naturally, always understandable in context. No phonetic spelling.
8. **Lengths.** A beat is at most two sentences, about 35 words. A scene is 3 to 8 beats. An errand's offer and done scenes together run 60 to 200 words.
9. **Errands have a shape of their own.** No two people anywhere share an errand shape. "Catch N and sell them", "N fish at night" and "any trophy" may each be used once in the whole game.

### 9.2 Voice sheets

Before a region's people are written, each gets a sheet in `research/<region>/people.md`:

| Field | What it holds |
| --- | --- |
| Who | Name, role, age, where they are usually found |
| Wants | What they want this year, in one sentence |
| Sore about | What they are afraid of, ashamed of or touchy about |
| How they talk | Sentence length, vocabulary, a habit (lists, questions, corrections, jokes), local words |
| Never says | Words or kinds of line they would never use |
| The castaway | What they think of the player at first, and what changes it |
| Ties | Two other people: one warm, one with friction |
| Their legend | What the region's legend means to them, and which clue they hold |
| Arc | Their errands as one story, in two sentences |
| Sample lines | Three, to tune the voice |

The castaway gets a sheet too, in `research/castaway.md`, covering how they change from region to region.

### 9.3 Tooling

`npm run lint:writing`, part of `npm run validate`, reports per person:

- words spoken in total, and mean and spread of sentence length;
- likely aphorisms: short general statements with no person in them ("The sea…", "Every…", "A … is a …"), for a human to judge;
- phrases of five or more words shared with another person (an error between people, a warning within one person's script);
- references to people or legends the player cannot yet know of, where the line's conditions allow it.

**Acceptance.** House rules and the voice sheet template are in `docs/WRITING.md`; the lint runs in CI, warning-only until packages 6 and 10 are done, then strict.

## 10. Work package 6: rewrite the island pages and the Cayes

**Status: done, 5 December 2026.** The six Cayes people, the island's pages, letters, thoughts and Tobias's daily word are in content. The new errand goals, hand-overs, remark `unless`, topic rewards and the errand-held shop stock are in `src/state`. `docs/DECISIONS.md` entry 97 says where it differs from the text below. Tests are in `tests/errands.test.ts`.

The acceptance checks:
- **Voice test**: one blind reviewer agent attributed 460 of the 476 Cayes lines correctly (96.6%). The lowest person was Alvarez, at 90%; his river letters were the lines most often taken for Castillo's, and they have been sharpened since.
- **Writing lint**: clean for the Cayes and the island.
- **Playtest**: the first hours in port were played by Claude with the dev harness. Andy's playtest is still to come.

All of the Cayes' people, written to the house rules on the conversation engine. The sketches below were the starting direction; the voice sheets in `research/belize-cayes/people.md`, the story brief beside them and `research/earlier-castaway.md` now supersede them (decisions entry 96).

### 10.1 The other castaway's pages

Keep each page's teaching. Add a person: a line or two of fear, homesickness, a joke, or a small habit, so that by page 10 the player knows someone. Page 6 names the barracuda: *I have started calling him Ironjaw* (package 8 depends on this). The pages are the island's legend thread as well as its tutorial.

### 10.2 The Cayes cast

| Person | Direction | A line for the voice |
| --- | --- | --- |
| Mr Alvarez | Fussy, formal, long courteous sentences. Keeps a ledger of every boat in and out since 1981; calls boats "she". Wants to retire and hand the yard to his niece. | "Name, vessel, port of departure. I put everyone in the ledger, even people who arrive on furniture. Especially them." |
| Marisol | Talks fast, in specs and knots. Keeps a board of record fish caught on her tackle, and minds when the player beats one. Her grandmother fished bamboo and bone. | "Bone hook, coconut cord, no swivel. You landed fish on that? Show me. No, not the fish. The knot." |
| Delphine | The town's news. Prices, feuds, who owes whom. She is how the town hears about the player's catches, and she tells it better each time. | "Three people told me about your snapper already, and two of them weren't there. That's how I know it was a good one." |
| Old Tobias | The storyteller, and the region's one proverb-speaker; the others roll their eyes at it. Rambles, corrects himself, contradicts last week's version. Tells the Bishop in installments. | "I was nineteen. No, twenty, because my mother was still alive and still angry about the church. Twenty. And the water went copper, like this…" |
| Dr Imani Reyes | Questions and enthusiasm; says "we don't know" and loves it. Wants funding. Her tag records hold a huge tarpon tagged decades ago and never seen again. | "A bonefish tagged here turned up in Mexico eight months later. We have no idea why. Want to help us have no idea more precisely?" |
| Abena Castillo | The town's historian. Slow, exact, dates. The museum's few old specimens are labelled in the other castaway's hand. Her errands lead to who he was. | "This jar is from 1974. The label is in his hand. Look at the sevens." |

**Content to write**

- `meet` scenes for all six; every errand rewritten as offer and done scenes.
- Errand chains: Delphine and Castillo get one each (four to six errands). Everyone else keeps four or five, reshaped to rule 9.1.9.
- At least ten remarks each: first meeting; each of their own errands done; a record fish; a big one lost; every legend in the region landed or lost; coming back from the island and from the river; night visits; the hundredth and five-hundredth fish; one about another person.
- Four or more topics each, including the fish just landed (lines for families or kinds they care about, not every species), the other castaway, each legend once named, and two other people.
- Letters: Tobias and Alvarez write to the player on the river; the player's own story letter (thought "never-leave") gets an answer.
- **A daily word.** Once a local day, Tobias says what the water is doing: tide and moon, a known species in its season, a water event to look for. Lines are templates filled from the data, and only name species the player already knows, so they never leak (pillar 2). Some days he carries a rumour not yet heard.
- Thoughts on the Cayes that react to the new beats.

**Acceptance.** The voice test (section 16.4) passes for the Cayes; the writing lint is clean for the Cayes and the island; a playtest of the first two hours in port.

## 11. Work package 7: the fishing moment

**Status: done, 6 December 2026.** Water events, structure and steering, takers, Tobias as the first companion, the reveal card's notes and first-spot variety are built, and the dolphin and otter silhouettes are redrawn (section 15). `docs/DECISIONS.md` entry 98 says where it differs from the text below. Tests are in `tests/fishing.test.ts`.

The acceptance checks:
- **Real fights**: at the Town Pier on arrival gear, 58 to 66% of landings are fights, depending on the phase.
- **Something on the water**: 31 to 42 events an hour at the pier, one every two minutes or less. Ten minutes of play in the dev harness showed five.
- **Playtest**: Claude played the pier with the dev harness. Events, a predator take, steering out of the pilings, Tobias's lines and the reveal notes all showed. Whether the first hour is fun is still Andy's call.

Fishing stays the centerpiece, so it gets more to look at, more to do in a fight, and more stories of its own.

### 11.1 Water events

Short-lived things on the water to read and act on: birds diving on bait, a boil, tailing fish, a passing school, rolling tarpon, nervous water. Each location lists its own.

```ts
type WaterEvent = {
  id: string; kind: 'birds' | 'boil' | 'tailing' | 'school' | 'rollers' | 'nervous';
  zone: string; when?: Cond[][];               // phase, month, tide, water level
  every: [number, number]; lasts: [number, number];   // seconds
  boost: { species?: string[]; tags?: string[]; mult: number };
};
```

- Painted in the scene where it happens. Casting into it while it lasts multiplies the weight of the fish it carries (birds over bait: jacks and mackerel; tailing: bonefish and permit; boils: peacock bass).
- Events are a bonus, never a requirement: nothing is lost by ignoring them, and nothing counts down on screen (pillar 1).
- Each event kind is true to the real fish, with a source like any occurrence.
- `npm run sim` reports events per hour and their effect on catch shares.

### 11.2 Steering in the fight

The fight already tracks the fish's sideways position (`side` in `src/sim/fight.ts`). Zones gain structure:

```ts
Zone.structure?: { side: 'left' | 'right' | 'both'; kind: 'pilings' | 'roots' | 'reef' | 'timber' | 'rocks'; pull: number };
```

- Fish that run for cover (bulldogs, divers, and any species flagged `seeksCover`) drift toward the structure. The thumb that holds to reel slides sideways to pull the fish away. Still one thumb.
- A fish that stays in the structure too long cuts the line ("Broke off in the roots").
- Archetypes become readable: runners take line in the open, bulldogs head for the pilings, jumpers throw slack.

### 11.3 Fights that matter

- Only common fish land on their own (`balance.power.autoLandRarities`, default `["common"]`); uncommon and better always fight, if briefly.
- Retune stamina so fight lengths by rarity match the table in spec section 4 (common 0 to 5 s, uncommon 5 to 15, rare 15 to 30, epic 30 to 60).
- Keep the way fish tire until they can be reeled.

### 11.4 Takers

A predator takes the fish on the line: a barracuda or shark on the reef, the boto on the river, a piranha swarm. Real, and memorable.

- Per location: `takers` (species, zones, phases, prey size range, chance per second of fight). Rare: about one fight in fifty in the right place.
- The fish is lost, half of it comes back, the taker is recorded as a sighting at that place, and the journal tells it. The first time is a thought card.
- Legends use the same mechanism as a sign (package 8).

### 11.5 Companions

A person can ride along in a fishing scene and speak in short bubbles at the bottom, never blocking a tap.

- `companions` content: person, where and when they ride, and lines keyed to fishing events (a long cast, a missed bite, a landing by species or grade, a loss, a water event, a legend sign, a long wait).
- At most one line every 40 seconds, and none while the player is fighting unless the fight has just started or ended.
- First use: Tobias rides the skiff for the Bishop (package 9); Raimundo guides the canoe on the river (package 10).

### 11.6 The reveal card

Adds, when true: how far short of the personal best ("4 cm short of your best"), the order it would fill and its price, "not yet in the museum", and a companion's line.

### 11.7 Variety at the first spot of each region

On arrival gear, the first place you can fish in a region must have at least four species each over 5% of bites and no species over 35%, counting water events. The Town Pier fails this today: on the bamboo rig, white grunt and gray snapper take 85% of bites at the pilings and 99% in the open harbour. Fix with events and occurrence data, not invented behaviour.

**Checks added.** Sim tests for fight lengths by rarity, arrival-spot variety, event frequency and taker rate; fight tests for steering and structure.

**Acceptance.** At the Town Pier on arrival gear, at least half of landings are real fights and something happens on the water every couple of minutes. A playtest says the pier is fun for its first hour.

## 12. Work package 8: the legend arc, with Old Ironjaw

**Status: done, 6 December 2026.** Stages, signs, best times, the duel, the landing card with its choice, the plaque and the wall, the guide block, the map and zone marks, and the log's new tabs are built, with Old Ironjaw written from the island to the town. `docs/DECISIONS.md` entry 100 says where it differs from the text below. Tests are in `tests/legends.test.ts`.

### 12.1 Stages

Every legend moves through stages, saved per legend:

| Stage | Reached when |
| --- | --- |
| Unheard | Start |
| Heard of | Someone names him: a page, a person, a letter |
| Seen | The player witnesses a sign |
| Known | Every clue is known |
| Hooked | He has been on the line at least once |
| Landed | He is landed (kept or released) |

The stage drives remarks (every person in the region reacts to *seen*, *hooked* and *landed*) and thoughts.

### 12.2 Signs

`Legendary.signs`: what the player sees before the fight.

```ts
type Sign = {
  kind: 'shadow' | 'jump' | 'swirl' | 'follow' | 'takes';
  zone: string; when?: Cond[][];   // usually some of the spawn conditions, not all
  perMinute: number;               // chance per minute of fishing in view of the zone
  first: Scene;                    // the castaway's words the first time
  teaches?: 'when' | 'season' | 'bait' | 'moon';
};
```

- *Shadow*, *jump* and *swirl* are seen in a zone even if it is out of casting range: the wall you can see (pillar 4).
- *Follow*: on a lure retrieve in his zone, a huge fish follows and turns away.
- *Takes*: he takes a fish the player is fighting in his zone (the takers mechanism from package 7).
- A sign teaches a clue dimension only if that condition held when it happened, and its words say so ("He came for the spoon. Not the feather. The spoon.").
- Every clue dimension has at least two routes: a person, a letter or the museum, and a sign.

### 12.3 Seasons as best times

`spawn.months` becomes the months he is most often there. Outside them the chance per cast is multiplied by `balance.legends.offSeasonMult` (proposal 0.15), and signs happen all year. The checklist says "best in…". This keeps the real seasons and the clue text, and stops a legend vanishing for nine months. (Decided: best times, decisions entry 99.)

### 12.4 The duel

- When a legend is hooked the scene changes: the light and the ambient sound shift, and at the first jump his name is written across the water.
- `fight.phases`: a legend's fight runs in stages with their own behaviour, for example a run, then jumps, then a dive for structure, then a second wind at the boat. Phases use the archetypes and steering from package 7.
- Losing him always gives something: a stage step, a thought card, a journal entry saying what was seen (the rusted hooks, the scar), and remarks in town. Losing never lowers the chance next time.

### 12.5 Afterward

- A full card for the landing, with his lore, his length against the species record, and the keep or release choice framed as a choice with a story either way.
- Every person in the region has a remark for it; people in other regions hear by letter.
- A thought card, a framed place on the trophy wall, and a plaque in the museum wing.
- Art: `legend/<id>`, a painted portrait of the individual fish, used on the card, the plaque and the guide, made in the next art pass (decisions entry 99). Until it exists, the species art with a frame.

### 12.6 Where legends show

- The field guide entry of the species shows its legend: lore, checklist, stage.
- The map marks his place once *where* is known.
- In the fishing scene, the zone label carries a small mark once *where* is known, and a second when every known condition holds right now.
- The log keeps the record of everything that happened, but the Legends tab moves out of it.

### 12.7 Old Ironjaw, the first slice

1. **Island.** After the bamboo rod: shadows at the Rocky Point drop-off, out of range. With the feather lure at the reef edge: a follow. Fighting a fish at the reef edge: he takes it ("Half a jack came back."). Page 6 names him.
2. **Port.** Tobias hears the name and knows the hand that wrote it (this replaces "the sevens"). Clues from Tobias, Marisol and Alvarez's wreck trip, spoken; the season from the island wing by letter, or a sign.
3. **The duel** at the drop-off: a blistering run, jumps that show the rusted hooks, then a sulk along the reef edge that must be steered off.
4. **Afterward**: remarks from all six Cayes people, a thought, the wall and the plaque.

**Checks added**

- Legend test: in the sim, with *where* holding, a sign comes within ten minutes of fishing; with every condition holding, he is hooked within an hour of fishing; from any start date, with every condition but the month holding, within a month of daily play.
- Validator: every legend has two routes per clue dimension, signs of at least three kinds, a remark from every person in its region for *landed*, and no route in another region.

**Acceptance.** A playtest meets Ironjaw on the island, hears his name in port, learns him, loses him once and lands him, and the town talks about it.

## 13. Work package 9: the story spine

**Status: done, 6 December 2026.** Built:

- the Bishop's arc at the Cut, with Tobias in the skiff at dusk;
- four named fish: Deacon and the Landlord on the island, the Customs Man and the Harbourmaster in the Cayes;
- the list in Tobias's tin, in the bag.

The Bishop turned out to be release-only, because tarpon are protected. `docs/DECISIONS.md` entry 102 says where the build differs from the text below. Tests are in `tests/spine.test.ts`.

### 13.1 The other castaway's list (proposal; Andy decides)

The game already says the other castaway reached Port Esperanza on his raft and fished the pier until he was too old to. The proposal: he kept a list of the fish that beat him, and fish he only heard of and never got to chase.

- Castillo keeps his things at the museum. Her errands lead to the list.
- It names Old Ironjaw, the Bishop and Old Gold, each with a line in his hand. Further down, fish in places he never went: each future region's legend is on it. *For now it has the three lines; a later region's line is written when that region is built (decisions entry 101).*
- It gives the player a reason to cross to the next region, and every region a person who knew him or of him.
- The Cayes mystery gets somewhere to go instead of ending with "I did not ask".

Open questions for Andy are in section 18: his name, who he was to Tobias, whether he is alive.

### 13.2 The Bishop

- Tobias tells the Bishop over several visits, a different detail each time (and a different year).
- Reyes's tag records: a huge tarpon tagged long ago and never recaptured. If the player lands the Bishop, the old tag is in his back.
- Delphine's gossip about everyone who has tried.
- Signs at the Cut at dusk: rolling tarpon, a great silver jump in the distance.
- Tobias rides in the skiff for his last errand (a companion), and is there if the Bishop comes up.

### 13.3 Old Gold

*Moved to package 10, where the river's people are rewritten (decisions entry 101). The directions stay here.*

- Raimundo shows the fallen tree at the lagoon mouth from the canoe.
- Joelma's clients' stories of straightened hooks.
- Bené's memory of the year the lagoon was cut off.
- Signs: boils at the fallen tree in the heat of the day; a follow on a popper.
- The season clue moves from the museum wing to Prado's survey, or a sign. Castillo's wing letter carries something else.

### 13.4 Named fish

Two or three smaller named individuals per region, between the big legends: one or two conditions each, from one person's story, with an ordinary-length fight. Same schema as legends, with `tier: 'named'`. Directions to write up: a huge spotted moray in the Rocky Point pools that the other castaway's pages call "the landlord"; a snook that steals from Delphine's cleaning table at night; a river fish of Bené's. Content work decides the final list. Package 9 writes the island's and the Cayes'; the river's go with package 10. Named fish have no portrait: their species art stands in a plainer frame than a legend's (decisions entry 101).

**Acceptance.** Old Ironjaw and the Bishop pass the legend test and validator; the island and the Cayes have at least two named fish each; a playtest of the Cayes story from arrival to the list.

## 14. Work package 10: rewrite the Rio Negro

**Status: done, 7 December 2026.** Built:

- the five river people as scenes, with remarks, topics, 22 errands of the river's own shapes, and Rádio Raimundo's daily word by the water;
- Raimundo in the canoe by day;
- letters both ways, with days in the post;
- 20 river thoughts;
- Old Gold's full arc at the fallen tree;
- two named fish, the Neighbour and the Dentist;
- the writing lint switched to strict, and clean for all three regions.

`docs/DECISIONS.md` entry 104 says where the build differs from the text below. Tests are in `tests/river.test.ts`.

Same engine and house rules as package 6, with a cast that is not the Cayes again.

| Person | Direction | A line for the voice |
| --- | --- | --- |
| Seu Raimundo | Your guide, in the canoe with you (a companion). Talkative, superstitious about the boto, points and jokes. Not a harbourmaster who watches you fish. | "Ali, ali, by the log. No, the other log. You see? Everyone sees the first log." |
| Joelma | Ran guided trips for foreign anglers before opening the shop. Sport-fishing culture, client stories, a rival guide downriver. | "My clients fly eighteen hours to stand where you're standing. Then they cry. Bankers, crying. Don't tell them I said." |
| Seu Bené | Fishes for food, not sport. A big family and a loud porch. Talks in specific days, not sayings. | "My granddaughter, the small one, wants to be a doctor in Manaus. Doctors eat jaraqui too. I told her." |
| Dr Luísa Prado | Works with the communities that manage the pirarucu; practical, tired and funny. Her errands are with fishers, not for a database. | "Every year we count pirarucu by their breaths. Twenty minutes a lake. I'll teach you. It's harder than it sounds, and more boring." |
| Dona Socorro | Bené's wife, cold to outsiders and slow to warm; her errands are her warming (decisions entry 103). No shop-only people. | |

- **Errand shapes of the river's own**, none repeating the Cayes: fish with Raimundo at dawn; bring jauari fruit for the tambaqui when the forest floods; count pirarucu breaths with Prado (a sighting count); a festival or family meal for Bené; a client trip for Joelma. No "catch five and sell", "three at night" or "any trophy".
- Remarks, topics, letters to and from the Cayes, and a daily word from Raimundo, all as in package 6.
- River thoughts that react to the new beats.
- **Old Gold** (section 13.3) and the river's named fish (section 13.4), moved here from package 9 (decisions entry 101). The canoe question is settled here too.

*Andy's notes on the cast, the canoe and the daily word are in decisions entry 103, and supersede the directions in the table above where they differ.*

**Acceptance.** The voice test passes for the river and across both towns (no Rio line mistaken for a Cayes one); the writing lint is strict and clean for all three regions; Old Gold passes the legend test and validator; the river has at least two named fish.

## 15. Smaller fixes

Each lands in the package named.

- **The log** (package 8): with Legends gone, its tabs become Everything, Pinned, Catches, Stories (thoughts, pages, errands, letters) and Rumours.
- **The orders board** (package 6): each order says who wants it and why, from short per-port template lists ("a jack for a wedding on Saturday").
- **Sighting silhouettes** (package 7): legend shadows depend on the moving shapes `docs/PLAYTEST-NOTES.md` calls janky. Fix those first, or paint the legend shadows. *Dolphins and otters redrawn (decisions entry 98).*
- **The castaway after the island** (packages 6 and 9): thoughts give a reason to keep going (the list), and a light change from region to region, set in `research/castaway.md`.

## 16. The region standard

The rule for every region from now on, the three existing ones included. Package 11 moves it into `docs/SPEC.md`.

### 16.1 The region contract

| Area | Every region has |
| --- | --- |
| Story | A thread with a beginning, middle and end; a reason to come (a letter, the list) and a reason to go on (excused for the newest region until the next one is built, decisions entry 101); a tie to the other castaway's list |
| People | 3 to 5 people, each with a voice sheet. No role or errand shape copied from an earlier region. At least two with 6 or more errands. Every person has 10 or more remarks and 4 or more topics. One companion. One daily word |
| Writing | The house rules in `docs/WRITING.md`; writing lint clean; the voice test passed |
| Legend | One legend with the full arc (section 12); two routes per clue dimension; three or more sign kinds; a phased duel; a remark from every person in the region when he is landed |
| Named fish | Two or three |
| Fishing | One signature mechanic new to this region; three or more water event kinds; structure in at least half the castable zones; at least one taker; the arrival spot passes the variety rule (section 11.7) |
| Gear | Every tier sold opens something; prices follow the ladder rule (section 5); the region states which gear from earlier regions it expects |
| Museum | A wing; preserving works there; no clue or story beat needs another region |
| Thoughts | The castaway reacts to the region's arrival, each introduction, the legend's stages and leaving |

### 16.2 Process per region

Extends spec section 12, which stays as the research steps.

1. **Research**: spec section 12, steps 1 to 8, as now.
2. **Story brief**: `research/<region>/story.md`: the thread, the legend's arc stage by stage, the people and how they connect, the region's place on the list, the reason in and the reason out.
3. **Voice sheets**: `research/<region>/people.md` (section 9.2).
4. **Fishing design**: the signature mechanic, water events, structure, takers and named fish, each sourced like an occurrence.
5. **Write**: scenes, remarks, topics, letters, thoughts, signs, daily word.
6. **Writing review**: independent reviewer agents, as for research. They run the voice test, check the house rules, check that every line's conditions make it true when shown, and list what they find. Fixes go in before the build continues.
7. **Validate and test**: validator, writing lint and the region contract test pass.
8. **Playtest** by Andy, with notes into `docs/PLAYTEST-NOTES.md`.

### 16.3 Templates

`research/_template/` holds `dossier.md`, `story.md` and `people.md`, with every heading the contract needs, so each region starts from the same skeleton.

### 16.4 The voice test

A reviewer agent is given all of a region's spoken lines with the speakers' names removed and shuffled, plus the voice sheets, and attributes each line. It passes when at least 85% are attributed correctly and no person falls below 70%. Run it across regions too: lines from two towns mixed together.

### 16.5 Automated checks

| Check | Where | Kind |
| --- | --- | --- |
| Every rumour and clue granted is spoken or written | Validator | Error |
| Remark, topic, letter and sign conditions name real ids | Validator | Error |
| Gear prices rise with stats; one price per item; every tier opens something | Validator | Error |
| Legend: two routes per dimension, three sign kinds, landed remarks from every local person, nothing from another region | Validator | Error |
| People counts: remarks, topics, errands, companion, daily word | Region contract test | Error |
| No phrase of five words or more shared between people | Writing lint | Error once package 10 is done |
| Aphorisms, words per person, sentence rhythm | Writing lint | Warning, for the writing review |
| Fight lengths by rarity, arrival variety, events and takers per hour | Sim tests | Error |
| Legend timing (section 12.7) | Legend test | Error |

`tests/regions.test.ts` replaces the region-specific counts in `tests/rio.test.ts` and `tests/port.test.ts` with one contract run over every region.

## 17. Changes to `docs/SPEC.md` (package 11)

- **Section 2**: add the sentence from section 1 of this spec to the vision.
- **Section 4**: add steering, water events and takers; the auto-land rule by rarity.
- **Section 5**: legends: stages, signs, seasons as best times, named fish.
- **Section 7**: the region roadmap gains a "story thread" column and each region's place on the list.
- **Section 8**: the gear ladder rule.
- **Section 9**: people become a menu of roles, not a template; conversations, remarks, topics, letters, companions and the daily word; the guide's "What do I know?" view; the museum's preserve-anywhere.
- **Section 11**: the new data shapes (scenes, remarks, topics, letters, signs, water events, structure, takers, companions, `obs`, `requiresItem`).
- **Section 12**: becomes "Research and writing", with section 16.2's steps.
- **Section 14**: every new region is done when it meets section 16; this work is recorded as its own milestone.
- **Section 15**: add the open decisions below.

**Status: done, 7 December 2026.** `docs/SPEC.md` carries the standard: the region contract and the checks in section 14, the process and the voice test in section 12. `tests/regions.test.ts` runs the contract over all three regions and passes. It found the island without a story brief and the Cayes without anyone of six errands, both now added. Decisions entry 108 has the detail.

## 18. Open decisions for Andy

None of these block package 1. Packages that need an answer say so.

- [x] **The other castaway** (package 9): his name; who he was to Tobias (stranger, mentor, father); whether he is alive; whether his list is the spine across regions. *Tobias's father, long dead, never named; the list is the spine (decisions entry 96).*
- [x] **Legend seasons** (package 8): best times with a small off-season chance (recommended), or hard windows as now. *Best times (decisions entry 99).*
- [x] **After landing a legend** (package 8): caught once per save as now, or released legends can be met again. *Released legends stay in the world; keeping one ends his story (decisions entry 99).*
- [x] **Old Gold** (package 9): in package 9, or with the river's rewrite. *Package 10, with the river's named fish (decisions entry 101).*
- [x] **Named fish art** (package 9): a portrait each, or the species art. *Species art in a plainer frame (decisions entry 101).*
- [x] **The list's length** (package 9): lines for regions not yet built, or only the three. *Three for now; each region's line comes with it (decisions entry 101).*
- [x] **Companions** (package 7): Raimundo always in the canoe, or hired per trip. *Tobias rides first, at the Town Pier (decisions entry 98). Raimundo rides in the canoe by day once met, with no fee, and goes home at dark (decisions entry 103).*
- [x] **Daily word** (packages 6 and 10): Tobias and Raimundo, or others. *Tobias in the Cayes (decisions entry 96), Raimundo on the river (decisions entry 103).*
- [x] **Gear prices** (package 1): the proposal in section 5, or the sim's numbers. *The sim's numbers, as built (decisions entries 91 and 105).*
- [x] **Dona Socorro** (package 10): her own story, or folded into another person's. *Both: she is Bené's wife, with errands of her own (decisions entry 103).*
