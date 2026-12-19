# Playtest notes

Things noticed while playing, to explore and maybe fix later. These are not yet decisions; when one is acted on, it moves to `DECISIONS.md` and comes off this list.

Each note says what Andy saw. Where it has been looked into, *Cause* says what the code does, and *Ideas* lists options for whoever takes it on.

## To explore

### v1 playtest, from a new game (10 December 2026, reached the Cayes)

#### Bugs

- **The guide sometimes leaves the bait off a catch.** Early on the island, a couple of kinds caught on sand fleas showed as caught with no bait marked.
  *Cause:* `landFish` in `src/state/catching.ts` uses up the bait before `recordCatch` reads the rig. On the last of a bait, the rig has none left by then, so the catch is recorded with no bait. If another bait is in the bag, `tidyRig` may put it on first, and the catch is recorded under the wrong bait. Early on the island you dig three sand fleas at a time, so this happens a lot.
  *Ideas:* read the bait type before `useBait`, and pass it in. Check every other place that calls `useBait` before recording (bites, takers, stolen bait). Saves already played have bait missing from some records. A repair pass could fill a cell only where nothing else could have been on the hook, or we can leave them.
- **Delphine named Tobias (and Reyes) before Andy had met either.**
  *Cause:* Delphine's remark `ironjaw-seen` ("You saw Old Ironjaw? Tobias told Reyes and Reyes told me…") has `when` as two groups, `[[seen], [heard]]`, and groups mean *any*. Old Ironjaw is already *heard* from the island's pages, so the remark can play on the second visit to her, even when he has not been seen. The writing lint missed it because its names check counts everyone in the speaker's own region as known, whether met or not (`docs/WRITING.md` section 4).
  *Ideas:* fix this remark's conditions. Then close the gap: the lint should treat a person in the same region as unknown until the line's conditions say they have been met. That may need a `met` condition, or a rule that any `quest` condition naming one of their errands counts as meeting them. Expect the stricter check to find more lines like this in all three towns.

#### The fishing scene

- **Water-event toasts go too fast and come mid-fight.** They disappear before they can be read, and they often pop up during a fight. Better only between casts, or while waiting for a bite.
  *Cause:* the castaway's first words on a kind of event (`waterEventSeen`, `src/state/catching.ts`) are a toast, and every toast lasts 3.6 seconds (`src/ui/App.tsx`), however long its text. The companion's line for an event is already held back in a fight (`src/scenes/fishing/events.ts`), but the toast is not.
  *Ideas:* hold the event's first words until the fight ends, or until the line is idle or waiting, and show them for longer, scaled to the text. Or make them a short thought card shown between casts, as signs already do. The note is still logged in the journal either way.
- **Sight-cast fish lock on from too far away.** With a lure, the locked-on fish often can't catch it, and nothing else will bite while it is locked on. With bait you often want the fish that don't show a shadow, so a long-distance lock is frustrating there too. They should not lock on from far away.
  *Cause:* `noticeCheck` (`src/scenes/fishing/swimmers.ts`) measures range in the fish's own body lengths: 3.6 lengths as the cast lands, 2.6 while waiting and 3 on a retrieve. The bigger the fish, the further away it notices. Once one is approaching, the blind bite and the lure's own strikes are held (`scene.ts`, "a fish is coming; hold the blind bite") until it arrives or gives up.
  *Ideas:* cap the range in screen distance as well as body lengths. Let an approach give up after a few seconds, or once the lure outpaces it. Stop an approaching fish blocking other bites, or block them only for the last second or so. Check against the sight-casting rule in `docs/SPEC.md` section 4 ("one to three body lengths ahead") and against `npm run golden`.

#### People and story

- **Too much talk every time you open a shop.** In the Cayes, each visit to a shop plays 5 to 7 lines, which is a lot when you only want to sell fish. It also lets lines get out of order (Delphine above). It feels like an info-dump and makes the story less fun. Andy suggests RPG-style dialogue: you choose to talk to someone, and what about. Open to other ideas.
  *Cause:* opening a person or a shop runs `talk` (`src/state/talk.ts`), which plays in turn the daily word (once a day), anything handed over, the best remark that holds, and the errand on offer. That can be three or four scenes of 3 to 8 beats before the shop shows. This is the second time the Cayes have felt like too much at once: decisions entry 86 fixed the first.
  *Ideas:* a shop opens straight to its shop, with the person's portrait and a "Talk" button. Talking opens a menu: the errand, "What's new?" (the remarks), and the topics, which already work as things to ask about. Only a first meeting, and perhaps a handover, plays by itself. A marker on the portrait shows when something new is waiting. This also helps the pacing problem: remarks wait to be asked for, so they can't stack up. This is story-shaped work, so it needs Andy's calls before it is built.

#### Crafting and the economy

- **Crafting is half-built after the island.** You craft on the island, and then it stops. You keep netting planks, shells and driftwood that have no use except selling. You can only craft on the island, so making anything means going back. Maybe a cleaner cut: crafting belongs to the island, and that part of the game ends when you leave.
  *Cause:* the workbench is a hotspot at the island's camp, and every recipe but one (Marlys's mended seine, an errand) is an island recipe. Every region's junk table still nets driftwood, rope, planks and shells. The spec (section 6, "After the island") says crafting goes on as the specialist path: bait and lures from local materials, traps, repairs and trade goods. That was never built, so the spec describes more than the game has.
  *Ideas:* (a) a clean cut: crafting is the island's signature, it ends there, junk after the island becomes things worth finding (bottles with rumours, things people want, things to sell or give the museum), and the spec says so. (b) A light kit in each town: a few recipes per region from local materials, such as smoking or salting, cut bait, and one local lure, with no return to the island. Either way, decide it together with freshness, below.
- **Selling stale fish costs nothing.** Delphine talks about fresh fish a lot, but she pays the same for fish days old, such as fish carried over from the island. Should fish spoil after a day unless smoked? Then smoking needs to be possible off the island, perhaps at a station in each town.
  *Cause:* kept fish carry no age, and the market pays the same whenever they were caught. An errand can ask for fish caught the same day (`sameDay`), but the price doesn't.
  *Ideas:* the first pillar, chill, rules out a countdown that destroys the catch, so freshness should cost money, not fish: full price the day it's caught, less after, and smoked or salted fish hold their value. That gives Delphine's lines teeth and gives preserving a reason to exist off the island. It ties to the crafting question.
- **The coconut float and stone sinker last the whole game.** They should be replaced in the Cayes, even if only for looks.
  *Cause:* no shop sells a float. The only sinker in a shop is Alaska's halibut weight. The float shows on the water and has its own colour (`Item.tint`).
  *Ideas:* a shop float and sinker in the Cayes, cheap, perhaps with a small real effect (a float that shows nibbles more clearly, a sinker that reaches a deeper zone sooner). Or just a new look. Each region could sell its own.

### v1 playtest, continued (17 and 18 December 2026, the Cayes and the Rio Negro)

#### Time of day

- **Nothing should depend on dawn or dusk.** Raimundo's second errand needs two fish at dawn. Dawn on the river comes before Andy is awake, so he can never do it, and he won't set an alarm for a game. He likes the real time zones. The trouble is gating anything on a short phase that, depending on where the player lives, may fall in the middle of their night.
  *Cause:* dawn runs from 40 minutes before sunrise to an hour after it, and dusk from an hour before sunset to 40 minutes after (`content/balance.json`): 100 minutes each, in the region's own time. Sunrise at Manaus stays near 6 a.m. all year, so the river's dawn runs from about 5 to 7:15 local time. On the US east coast in winter that is about 4 to 6:15 a.m., and further west it is earlier. Three things depend on dawn or dusk alone:
  - **Raimundo's second errand,** `raimundo-2`, "Rádio Raimundo": two fish on the main river at dawn with Raimundo aboard (`goal.phase: "dawn"`). His errands come in order, so his last four wait behind it, among them the Old Gold clue in his third.
  - **The Bishop.** His `spawn.phases` is dusk only, and the time of day is a hard condition: `legendChance` in `src/sim/catch.ts` gives 0 outside it. Only the season is treated as a best time. Dusk in Belize is evening in the Americas but the small hours in Europe.
  - **The Harbourmaster,** a named fish on the patch reef: dawn or dusk only, through the same code.
  No species is caught only at dawn or dusk, and neither the guide nor any badge needs a dawn catch. Tobias's night errand (`tobias-2`) is fine because night is long. Alaska's summer nights are short, though, so the same care applies there.
  *Ideas:*
  - **A rule: a time of day can make something better, but it is never the only time for it.** No errand, legend, named fish, clue route or badge needs dawn or dusk. Night is allowed only where it is long all year. Put the rule in the region contract (`docs/SPEC.md` section 14). Then make `tests/regions.test.ts` or the validator fail on an errand goal with `phase` dawn or dusk, and on a legend or named fish whose phases are only dawn or dusk.
  - **Legends and named fish:** treat the time of day as the season is treated (decisions entry 99). It is the fish's best time, and outside it the chance is cut but never zero. The "when" clue still tells the player the best time. This is a small engine change in `legendChance`, to be logged and tested. For the Bishop alone, the other way is to widen dusk to dusk and night, which is also true of tarpon.
  - **Raimundo's errand:** rewrite it so it can be done at any hour: two fish on the main river with Raimundo aboard. The dawn can stay as flavour; he might say something else if it does happen at first light. Keep his voice, and run the writing lint. The errand keeps its id, so a save holding it needs no migration, but check that progress already counted still counts.
  - **New Zealand:** the region would follow the same rule. The evening rise is a best time, not a gate.

#### The fishing scene

- **Some far zones are too thin to fish with a lure.** Andy cast a few dozen times for wahoo in the blue water off the Cut and hooked nothing there. The blue water is so small that a plug or spoon leaves it almost at once.
  *Cause:* zones are bands of cast distance, and a lure starts where it lands and comes straight back. The Cut's blue water starts at 0.98 of a full cast (`content/locations/belize-cayes.json`), so it is the last 2 percent. The offshore rod reaches 0.99, so a lure lands there only on a near-perfect full pull, and the rod's wobble can still drop it short. In its speed band a lure covers about 0.035 to 0.07 of a cast each second (`l.d -= l.speed * 0.115 * dt` in `src/scenes/fishing/scene.ts`). So it spends well under a second in the blue water. The zone's small pool also strikes at only a fraction of the base rate of 0.22 a second (`strikeRate`). That leaves a percent or two at best that a cast draws any strike there, before the wahoo has to be the fish that takes. Bait stays where it lands, so it can fish the blue water; a lure, in effect, cannot.
  The same shape waits in Alaska. The Kenai's middle river, where the Senator lives (taken on a bead or a fly), runs only from 0.3 to 0.35 of a cast. The patch reef's deep water (from 0.86) and the Rio's deep channel (from 0.85) are narrow but fishable.
  *Ideas:*
  - **Widen the thin bands:** start the Cut's blue water nearer 0.85, and spread the Kenai's three reaches so each gets a fair share of the cast. Afterwards, check the arrival-variety and region tests and `npm run sim`.
  - **A check,** in the validator or the region test: every castable zone is at least about 0.15 of a cast wide, and a lure retrieved in its band spends at least a few seconds in every zone it can reach.
  - **`npm run sim`** could report lure bites per hour by zone, which would catch a zone a lure can't fish.
  - **Or move the blue water to a place of its own,** reached by the sloop, where the whole cast is open water (see the sloop, below). **Decided, 18 December,** for the Cut: `docs/OFFSHORE-SPOT.md`. The Kenai, and the general check, are still open.
  - **Trolling from the boat** is how offshore water is really fished, with the lure staying out in the blue. That belongs to the reef's offshore work, not to this fix.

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
  - This is story-shaped, so it is Andy's call. It is separate from the sloop's offshore spot below, but the same kind of work.

#### Gear

- **The sloop opens nothing.** It's a big part of Mr Alvarez's story, and the dearest thing at the boatyard, but owning it doesn't seem to do anything.
  *Cause:* it doesn't. Decisions entry 72 says so: "The sloop still opens nothing… An offshore Cayes spot for it is a follow-up." That spot was never built. The sloop is a tier-2 boat for the island's and the Cayes' waters, but every place in the Cayes needs only tier 1, the skiff. It costs 14,000 coins, second only to the big-game rod at 16,000, and is for sale only after Delphine's "Sunday lunch" errand. What buying it gives:
  - the Skipper rank, which the 2,500-coin passage to the Rio also gives;
  - a thought about Alvarez's hand on her bow;
  - Delphine's remark that Lucía cried.
  The story pays off, but the game doesn't.
  *Ideas:*
  - **Build the offshore spot entry 72 left for later:** blue water beyond the barrier reef, reached only by the sloop. All of its castable water would be open water, so a lure can fish it. The Cut's thin blue-water band (above) could then go, with the wahoo and the open-water king mackerel moving out there with room to fish. That settles two notes at once. Which other offshore fish belong there is a research question.
  - **If no spot is built,** price the sloop as what it then is, a keepsake that settles Alvarez's thread, and say in its description that it opens no new water.
  - **Decided, 18 December:** build the offshore spot. The brief is `docs/OFFSHORE-SPOT.md`.
  - This, the fish finder below and crafting after the island are one pattern: things the game presents as mechanics that are only keys or scenery. They may be worth one design pass together.
- **Does the fish finder do anything beyond letting you catch new fish?**
  *Cause:* it costs 3,200 coins at Porto Mariuá, and again at the Spit. It does three things:
  - **It is a key on the Rio Negro.** It opens four deep catfish across five spots (`minGear.requiresFinder`): the redtail, the jaú and the dourada in the plunge pool at the rapids, and the piraíba (epic) and the redtail in the deep channel. Nothing outside the Rio needs it.
  - **It is a readout.** While the line is idle, each zone's label adds "finder: 3 kinds below, 1 new" (`finderText` in `src/scenes/fishing/draw.ts`).
  - **It counts toward a few things:** Augie's first errand in Alaska (fish three zones of the bay with it aboard), and the "Voyager" rank.
  Nothing it shows changes how you fish.
  *Ideas:*
  - **Show something to act on:** marks under the boat that last a while, such as a school on the ledge or a bait ball deep down, seen only on the finder, with more bites where you cast to them. These are the water events the game already has, with a flag that only a finder shows them.
  - **A legend's sign only the finder shows:** a big mark on the bottom. Anglers really do find giants this way, and the sign system can take a new kind.
  - **Give it work in every region that sells it:** Alaska's halibut ledge, the Cayes' deep reef.
  - **Or let it stay a key,** but price it as one and say so in its description.

### Art
- **Moving sighting silhouettes look janky.** The dolphin is the worst. Underwater sightings are less bad but still not great. Turns and the dolphin's roll are now smoothed (decision 87). Look again in play; if they still jar, the next step is painted art for the moving shapes, or showing only a splash or wake for dolphins.

## Working well (keep)
- **The economy at the port.** No real complaints after playtesting; leave prices and earnings alone when reworking the port's pacing.
- **Fish tire.** At first you can only hold them on the line, but keep at it and they tire until you can reel them in. It's a neat trick; don't lose it in any fight tuning.
