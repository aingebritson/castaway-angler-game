# Writing

The standard for every word a person, the castaway or the earlier castaway says or writes. It was set in improvement spec package 5, before any rewrite, so packages 6 and 10, and every region after them, are held to it. The words themselves are written in those packages; this file says how.

## 1. Who speaks, and where their words live

| Speaker | Where the words are | In the lint as |
| --- | --- | --- |
| A person | `people.json` (`meet`, `idle`, `remarks`, `topics`), `quests.json` (`offer`, `done`), `letters.json` (by `from`), `shops.json` (`lockedNote`, `priceNote`, by `keeper`), `companions.json` (`lines`, by `personId`) | their id |
| The castaway | `thoughts.json`, any `think` beat, any beat with `who: "me"`, a region's `voyage`, a water event's `first`, a zone's `closed` and `noFishing.why`, and the `why` of a place's or zone's `unlock` (in its location file) | `me` |
| The earlier castaway | `pages.json` | `pages` |
| Someone not named | a beat with `who: "stranger"` | `stranger` |

Everything else has no voice and is written plain: interface text, lessons, species descriptions, location blurbs and the neutral `text` of rumours and clues. That last is what the field guide and the legend's checklist keep; a person says the same thing in their own words in the beat that gives it (rule 6).

A scene is a list of beats (`src/content/schema.ts`): `say` with an optional `who`, or `think`. A plain string is a scene of one beat. A beat that gives a rumour or a clue carries `rumour` or `clue`, and the screen stamps it as it is said.

## 2. House rules

1. **One proverb-speaker per region at most.** Everyone else uses at most one saying in their whole script. The narrator's refrain, "When in doubt, cast it out", is used at the start and the end of the island, and nowhere else.
2. **No shared openers, catchphrases or sentence patterns** between people anywhere in the game. No phrase of five words or more is said by two different people.
3. **Vary the rhythm.** Short, clipped sentences belong to one person per region at most. Others ramble, interrupt themselves, ask questions, list things, joke.
4. **People have lives.** They talk about family, money, food, rivals, the weather and their bad knee, not only fish.
5. **Nothing off screen.** A line may only refer to what the player has seen, heard or done. A line's conditions are what make it true when it shows: a remark about the river waits for `visited`, one about a legend waits for its `clue`.
6. **Say it, don't file it.** Rumours and clues are said in the speaker's words; the guide keeps the neutral version.
7. **Spoken words, lightly local.** Belizean Kriol and Portuguese words where they come naturally, always understandable in context. No phonetic spelling.
8. **Lengths.** A beat is at most two sentences, about 35 words. A scene is 3 to 8 beats. An errand's offer and done scenes together run 60 to 200 words.
9. **Errands have a shape of their own.** No two people anywhere share an errand shape. "Catch N and sell them", "N fish at night" and "any trophy" may each be used once in the whole game.

How each rule is held:

| Rule | Held by |
| --- | --- |
| 1, 3 | The lint lists likely sayings and each speaker's sentence rhythm; the writing review judges them |
| 2 | The lint: phrases of five words or more shared between speakers, and a short sentence two people say on the same cue (errors). It lists the other short sentences people share; the writing review judges them |
| 4, 7, 9 | The writing review and the voice sheets |
| 5 | The lint checks names: people from a region the player has not reached, people of the line's own town not yet met (in any line), legends not yet named. The writing review checks the rest |
| 6 | The validator: every rumour and clue a reward grants is said in a beat |
| 8 | The lint: beats over two sentences or 35 words, and errands outside 60 to 200 words |

## 3. Voice sheets

Before a region's people are written, each gets a sheet in `research/<region>/people.md`. Copy `research/_template/people.md`, which has every field. The castaway's sheet is `research/castaway.md`, and covers how they change from region to region.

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

The Cayes' sheets are `research/belize-cayes/people.md`, with the story they serve in `story.md` beside it; the earlier castaway, who speaks only in the pages, is `research/earlier-castaway.md`.

## 4. The writing lint

`npm run lint:writing` prints the full report. `npm run validate` prints its summary line, and CI runs the full report on every push. Code: `scripts/lib/writing.ts`; tests: `tests/writing.test.ts`.

| Section | What it means | What to do |
| --- | --- | --- |
| Speakers | Lines, words, sentences, mean and spread of sentence length, long beats and likely sayings per speaker | Compare against the voice sheets: the clipped speaker has the low mean, the rambler the high spread |
| Phrases shared between speakers | The longest run of five words or more two speakers share, once per pair of lines. Runs made only of small words ("and then it was in the") are left out | Rewrite one of them. This becomes an error |
| Short sentences two people share on one cue | A whole sentence of three words or more that two people say in the same bubble (`land` and `land:large` count as one), daily line, idle line or `ready` line, which the player hears over and over: "Mind my coffee." Also a near one: four words or more, one of them changed, added or left out. A colon or semicolon ends a sentence here, and an opening "Now", "Well" or "Ê" is ignored | Rewrite one of them, in that person's own way of talking. This is an error |
| Short sentences people share | The same, on different cues or in lines said once: "Lost a big one?", "You let him go." | A person judges. Most of it is ordinary talk, and may stay |
| Phrases one speaker repeats | The same run in two different lines of one person | A habit on purpose is fine; an accident is not |
| Likely sayings | Short present-tense general claims with nobody and nowhere in them: "The sea keeps its books.", "Every fish released is…", "A … is a …" | A person judges. Rule 1 allows the region's proverb-speaker, and one each for everyone else |
| Names shown too early | A line names a legend that nothing has named yet, a person from a region the player may not have reached, or a person of its own town the player may not have met, under the line's conditions | Add the condition that makes it true (`met`, `clue`, `visited`, `quest`, `letter`): on the line, on its errand (`Quest.when`), or on a list line as `{ say, when }`. Or move the line |
| Errands outside 60 to 200 words | The offer and done scenes together | Write to rule 8 |

What counts as known, for the names check: the speaker, their region, and every region before it in `regions.json` order, since the way there runs through them; for an errand, the ones before it in the same person's chain and whatever it waited on; and whatever every group of the line's `when` guarantees (`met`, `quest`, `clue`, `letter`, `visited`, `at`, `caught`, `since`). A scene that says a legend's clue is the scene that names it, so it may use the name. The pages are where the island's legend is first named, so their names are not checked.

**People of the line's own town** (decisions entries 129 and 134). Every line names a person of its own town only once what it waits on shows the player has met them. That covers meetings, idle and daily lines, errand scenes, shop notes, companions' bubbles, a legend's lines, remarks, topics, letters and thoughts. Andy met this in play: Delphine named Tobias and Reyes before he knew either. What shows a meeting:

- `met`, or one of their errands taken;
- the town's doors: a person speaks only once their hotspot has opened, so whoever must be met before it can open has been met. The lint works this out from the hotspots' own conditions: in Port Esperanza everyone waits on Alvarez, on the river everyone waits on Raimundo, and in Homer Marlys waits on Augie;
- an errand's place in its chain: the errands before it are done, and whatever it waited on (`Quest.when`) held;
- a sale, an order filled or a gift to the museum (the flags `sold`, `filledOrder`, `donated`, with or without a region): whoever keeps that town's market, board or museum. A flag only one person's errand or topic gives: that person. A shop's note on stock kept off the shelf until a flag is set: whoever gives the flag;
- holding an item only one person sells, such as the sloop or a passage, and a boat for a legend's water that only one person sells;
- having visited a place: whatever opens it and its region. A legend's lines are said in his own water;
- an earlier scene or a letter that names someone: once heard, they are known by name. A scene's own names do not count for itself: a done scene may not introduce anyone in passing;
- a thought or an errand scene that shows just as someone's door opens: the town introducing them, each by the one before (decisions entries 86, 88 and 134). Alvarez's second errand introduces Marisol, and Tobias's third the curator;
- a legend's landing card shows his lore above its own words, so the card may name whoever the lore names. The lore is the narrator's, and is not checked.

A line that cannot wait on a condition of its own (a meeting, a shop's note, the landing card) is reworded instead. A line in a list (an idle line, a daily opener, a companion's bubble, a thought in a legend's story) can wait: write it as `{ "say": "…", "when": [[{ "type": "met", "person": "…" }]] }`, and keep one plain line in the list. Whether a line that introduces someone says who they are, and what a line implies about a meeting, is for the writing review.

**Strict.** Until packages 6 and 10 are done the lint only warns. Then set `WRITING_STRICT` in `scripts/lib/writing.ts` to `true`, and a phrase shared between speakers fails `npm run validate` and the build. `npm run lint:writing -- --strict` tries it early.

## 5. The writing review and the voice test

After a region's words are written, independent reviewer agents read them against this file and the voice sheets (improvement spec section 16.2, step 6), and run the voice test (16.4): every spoken line in a region, speakers' names removed and shuffled, attributed back to its speaker from the voice sheets. It passes at 85% correct overall with no person under 70%.

## 6. Known exceptions

- When an errand is ready to hand in, each person says their own `ready` line. Anyone without one says "Well? Tell me." (`src/ui/port.tsx`): today that is the river's people, until package 10.
- The refrain appears twice on the island, as rule 1 allows: "When in doubt, cast it out." at the shell hook, and "When in doubt, cast off." on leaving.
- Tobias's daily word carries a rumour in its neutral guide text, after an opening in his voice (decisions entry 97). It is the one place a rumour is not said in the speaker's own words.
- The castaway's thoughts from before package 6 keep some beats longer than two sentences; they are trimmed where a later package touches them.
- Rodel's "Off shift" (one fish between midnight and 3 a.m. in June) stands beside Tobias's "The other shift" under rule 9. It is set by the clock in the midnight sun, when those hours are twilight, not by the night phase (decisions entry 117).
- Each town opens with someone testing the newcomer: Alvarez's "Earn your keep", Raimundo's "Show me your hands", Kit's "Before the weather". It is a deliberate pattern; each test has its own condition (the pier, his company, the weather clock), and a new town's should too (entry 117).
- Known echoes, kept (entry 117): Augie, like Tobias's father, is the old man who lost the legend long ago; Rodel, like Delphine and Socorro, keeps the market; Augie's crane (a 100 kg halibut, kept) and Tobias's "One for the wall" (any trophy) are both a fish worth showing. The Hatch Cover is the third legend with an old hook in her jaw, kept because it is the proof she is Augie's fish; no other line points it out.
