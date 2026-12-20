# Talking: choosing to talk

*Finished, 20 December 2026: built as decisions entry 135. Kept for the record; do not work from it.*

**Status:** decided, 19 December 2026. Andy took all six recommendations ("Go with all six"); they are listed at the end. Nothing is built yet. A build session works from this file, and when the work is done it moves the file to `docs/archive/`.

## The problem

From the playtest notes (10 December 2026): every visit to a shop plays 5 to 7 lines, which is a lot when you only want to sell fish. It feels like an info-dump and makes the story less fun. Andy suggests RPG-style dialogue: you choose to talk to someone, and what about.

### What plays today

Opening a person, shop, market or museum runs `talk` in `src/state/talk.ts` (decisions entry 93). It plays these cards in this order:

1. **The first meeting.** On every later visit, this step is replaced by:
   - **the word of the day**, once a local day, for Tobias, Raimundo and Marlys;
   - **the best remark that holds**, one per visit.
2. **Anything handed over.** Only one errand uses a handover.
3. **The errand on offer**, if it hasn't been heard yet.

After you tap "Report back", the errand's ending plays and then the next errand's offer follows straight on.

### The numbers

| What | How many | Length |
| --- | --- | --- |
| People | 15, in three towns | |
| Remarks | 240 | 1.3 to 2.5 lines on average, by person |
| Topics | 102 | |
| Errands | 70 | offers average 2.5 lines, up to 5; endings 3.6 |
| First meetings | 15 | 2 to 9 lines (36 to 113 words); Homer's are the longest, Kit's 9 lines |

### Why it hurts

- **Every visit has a remark waiting.** All 240 remarks play once each, one per visit. With 13 to 22 of them per person, there is almost always one queued.
- **You pay for a trade with talk.** You open the market to sell and the tackle shop to buy, so each trip in starts with a card.
- **Remarks arrive late.** They queue behind each other, so a remark can trail the moment it was about by several visits.

**Checked:** none of the 240 remarks carries a rumour or a clue, and none rewards anything. Making them optional loses only words, never progress.

## The idea

Talking becomes something you choose. A place opens straight to its business. The person stands at the top with their portrait and their line, and what they have for you shows as buttons, lit when something is new. **Only a first meeting plays by itself.**

That is close to what the screen already has. The person block in `src/ui/port.tsx` already shows the portrait, a line, the errand box, "Ask about" topics and "Said before". The change is mainly to stop playing cards on opening and to put the rest behind buttons. No line is rewritten.

### How a shop would look

```text
┌───────────────────────────────────────┐
│ Marisol's Tackle             ◉ 1,240  │
├───────────────────────────────────────┤
│ (portrait) Marisol · Tackle seller    │
│  "Don't tell me it was big. Tell me   │
│   the number."                        │
│                                       │
│  [● Anything I can do?] [● What's new?]│
│  Ask about: [The board] [● The Bishop]│
│  ▸ Said before                        │
├───────────────────────────────────────┤
│  Rods   Reels   Lines   Lures ...     │
│  ...the shop, as now...               │
└───────────────────────────────────────┘
```

● marks a lit button: something not yet heard.

## What changes

1. **Opening a place plays only a first meeting,** followed by that person's first errand if one is ready. On every later visit it opens straight to the shop or the person.
2. **The errand button.**
   - When an offer is waiting, it reads "Anything I can do?". Tapping it plays the offer, and then the box shows the errand's title and "I will do it", as now.
   - A running errand shows its progress and "Report back", as now. "Report back" plays the ending, which you chose to hear. The next errand doesn't follow on: its button lights up and waits.
3. **"What's new?"** It is lit while a remark is waiting, and plays the best one. You can ask again for the next, as many times as there are remarks waiting; the button goes dark when none are left.
4. **Topics** stay as they are under "Ask about". One not yet asked gets a dot.
5. **The word of the day stops being a card.** It is already shown as the person's line all day, so it simply becomes their line. A rumour it carries is stamped under the line and granted when the line is shown. That keeps the rule that knowledge is said and stamped, never toasted.
6. **Dots in town.** A pin in the town scene gets a small dot when its person has something new. The same rule lights the portrait:
   - an errand to hear;
   - an errand to report;
   - a remark waiting;
   - a topic not yet asked.

   The map's region pin could use the same rule later.
7. **The town goal points at a person.** Today "Someone in town may have another errand." points at the port. It should point at the person whose errand is waiting to be heard (`src/state/goals.ts`).
8. **A talk is a scene you chose.** "Since we last talked" (`talkHeld`) is noted when you hear anything from that person, not when you open their shop. No remark uses "since" today, but some letters and topics can.

## What doesn't change

- **The words.** No line is rewritten, and no content field is needed.
- **The save.** The `heard` keys stay as they are, so no migration and no version bump.
- **Introductions keep their order.** First meetings still play by themselves, so the `met` condition and the introductions in decisions entries 86, 88 and 134 work as before.
- **Letters** still arrive in town as they do now. There are 19, and they're rare.
- **The fishing scene.** `npm run golden` should be identical.
- **The island's pacing.** The island has no people, so `npm run pace` shouldn't move.

## Risks

- **Story you never ask for.** A player who never taps "What's new?" misses remarks. The dots are the answer, and remarks gate nothing (checked above).
- **One more tap per errand.** Hearing an offer is now a tap. The trade is that nothing plays unasked.
- **A town's introductions chain through first errands.** Alvarez's first errand sends you to the market, and Raimundo's to Socorro's. If first errands waited behind a button, a new player might stall at the first person. That is why a first errand still follows its meeting (call 1).

## The build, once the calls are made

- **`src/state/talk.ts`:** split `talk` into an `opening` reducer (meeting, handover) and reducers you call by choice (`hearOffer`, `whatsNew`). `ask` stays as it is.
- **`src/ui/port.tsx`:** the buttons and dots in `PersonBlock`. `PortPanels` stops playing `talk` on open.
- **`src/ui/App.tsx`:** the dot on a hotspot. Its rule is a pure function in `src/state/` with a test, so the UI only reads it.
- **`src/state/goals.ts`:** the town goal points at the person.
- **Tests:** `tests/talk.test.ts`, `tests/errands.test.ts` and `tests/museum.test.ts` change with the new rule, plus a test that opening a shop plays nothing after the meeting.
- **Docs:**
  - `docs/SPEC.md` section 9, "Conversations";
  - a decisions entry, the next free number, which marks entry 93's first rule as changed in part;
  - the playtest note moves to that entry.
- **Checks:** `npm run golden`, `npm run build` and `npm test`. Then try a town by hand in the browser pane: a new save's first visit, and a market visit with a remark waiting.

## Andy's calls (19 December 2026)

Andy took the recommendation on all six ("Go with all six"). The other options are kept here so the reasons stay with the decisions.

1. **What plays by itself:** a first meeting, then that person's first errand straight after it. Introductions chain through first errands, so a new town keeps moving. Everything after that waits for you.
   - Not chosen: first meetings only; first meetings and every errand offer.
2. **After "Report back":** the next errand doesn't follow on. It lights up and waits, because the ending plus the next offer runs to about six lines, which is the info-dump again.
   - Not chosen: following straight on, as now.
3. **"What's new?":** as many remarks as you like, best first. The button stays lit while more are waiting, and the story moves at your pace.
   - Not chosen: one per visit, as now.
4. **What lights a dot:** errands to hear or report, remarks, and topics not yet asked. Some topics open things, such as Joelma's flight to Alaska.
   - Not chosen: errands only.
5. **The words on the buttons:** plain interface text, "Anything I can do?" and "What's new?", the same for everyone. Interface text isn't a voice, so the writing lint doesn't read it.
   - Not chosen: a label in each person's voice.
6. **The word of the day:** it becomes the person's line on their card, and no card plays.
