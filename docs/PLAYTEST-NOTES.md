# Playtest notes

Things noticed while playing, to explore and maybe fix later. These are not yet decisions; when one is acted on, it moves to `DECISIONS.md` and comes off this list.

Each note says what Andy saw. Where it has been looked into, *Cause* says what the code does, and *Ideas* lists options for whoever takes it on.

## To explore

### v1 playtest, from a new game (10 December 2026, reached the Cayes)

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

#### The fishing scene

- **Some far zones are too thin to fish with a lure.** Andy cast a few dozen times for wahoo in the Cut's blue water and hooked nothing there. The Cut's part is settled: its blue water became a place of its own, the Drop (decisions entry 127). The same shape is still open in Alaska.
  *Cause:* zones are bands of cast distance, and a lure starts where it lands and comes straight back, covering about 0.035 to 0.07 of a cast each second in its speed band (`l.d -= l.speed * 0.115 * dt` in `src/scenes/fishing/scene.ts`). A band a few percent wide gets well under a second of it, at a small pool's fraction of the base strike rate. The Kenai's middle river, where the Senator lives (taken on a bead or a fly), runs only from 0.3 to 0.35 of a cast. The patch reef's deep water (from 0.86) and the Rio's deep channel (from 0.85) are narrow but fishable.
  *Ideas:*
  - **Widen the Kenai's reaches,** so each gets a fair share of the cast. Afterwards, check the arrival-variety and region tests and `npm run sim`.
  - **A check,** in the validator or the region test: every castable zone is at least about 0.15 of a cast wide, and a lure retrieved in its band spends at least a few seconds in every zone it can reach.
  - **`npm run sim`** could report lure bites per hour by zone, which would catch a zone a lure can't fish.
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
  - This is story-shaped, so it is Andy's call. It is the same kind of work as the sloop's offshore spot (decisions entry 127).

#### Gear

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
  - This, crafting after the island and the schooner are one pattern: things the game presents as mechanics that are only keys or scenery (the sloop was one, until the Drop). They may be worth one design pass together.

### Art
- **Moving sighting silhouettes look janky.** The dolphin is the worst. Underwater sightings are less bad but still not great. Turns and the dolphin's roll are now smoothed (decision 87). Look again in play; if they still jar, the next step is painted art for the moving shapes, or showing only a splash or wake for dolphins.

## Working well (keep)
- **The economy at the port.** No real complaints after playtesting; leave prices and earnings alone when reworking the port's pacing.
- **Fish tire.** At first you can only hold them on the line, but keep at it and they tire until you can reel them in. It's a neat trick; don't lose it in any fight tuning.
