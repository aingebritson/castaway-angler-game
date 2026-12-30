# The Great Barrier Reef: fishing design

30 December 2026 · **agreed by Andy the same day** (decisions entry 195)

Step 5 of the reef plan (`docs/REEF-PLAN.md` section 5). It rests on the dossier, the species records, the story brief and the voice sheets, all beside this file. It decides:

- where you fish, and what the tide does to each place;
- what bites, what shows on the water, and what steals a fish;
- the three big fish: the Boundary Rider, Reg and the numbered marlin;
- Dean's blackboard, and the castaway's own list;
- the gear, the boats and the prices;
- what each errand asks for.

The exact figures are in `fishing-numbers.json` beside this file, ready to copy into the game. They were tested with the game's own simulator on a scratch copy. **Nothing is built.** Times here are the simulator's, which never misses a bite, so a person takes longer.

## In short

- **The signature is the tide.** It opens and shuts water, and moves the fish. Nothing in the region needs one state of it.
- **Five places to fish, 13 stretches of water,** nine with something for a fish to run into. A sixth place is only for looking.
- **The wharf works in January.** The arrival rule passes in every part of the day, at every state of the tide, in January and in July.
- **Barramundi stay visible in their closed months.** From November to January they swim by and turn from the bait.
- **The blackboard has 12 lines.** Eleven can be won, and "half the board" is six. In the worst week of the year, six are still open.
- **The Boundary Rider, at ten minutes a day:** half of all starts hook him on the first day with live bait, or by the third with a big popper. The worst start tried took five.
- **23 errands.** None waits on a tide, a moon or a month. One wants daylight, for the smallest fish. The longest wait is three days.
- **Last section:** the eight ways it differs from the story brief and the voice sheets, all agreed.

## 1. The tide

One tide for the whole region, from the real figures for Cooktown (decisions entries 143 and 193). Each state holds for about a quarter of the time.

| State | What it does to the water | What it does to the fish |
| --- | --- | --- |
| Low | The mangrove edge is mud. The flat is down to its gutter. The pools show | Snapper, jack and jewfish lie in the deepest water left |
| Rising | Water comes back to the roots and over the flat | Queenfish and barramundi at the river mouth. Trevally, tuskfish and emperors follow it onto the sand |
| High | Everything is open. The crest is well covered | Barramundi in the mangroves, big trevally on the flat's edge and the crest |
| Falling | The creek drains | Javelin and barramundi wait at the mouth. Jack along the roots |

- **A tide makes a fish likelier, never possible or impossible.** The largest effect is half as good again, and the smallest a little over half.
- **Where no source ties a fish to the tide, it has no tide.** That covers most of the reef and the edge.
- **Every place has water at the bank at low tide:** the deep bend in the creek and the gutter on the flat.

## 2. Places and water

The port is Careen. Distances are along your cast, as a share of the longest one.

| Place | How you get there | Water, near to far | Something to run into |
| --- | --- | --- | --- |
| **The town wharf** (arrival) | On foot | **Under the piles** · **the pontoon edge** (from 0.3) · **the channel** (from 0.55) | Piles, on two of three |
| **The river and creek** | The dory | **The deep bend**, always open · **the river mouth** (0.35) · **the mangrove edge** (0.65), shut at low water. Crab pots besides | Timber in the bend, roots at the edge |
| **The coral flat** | The dory | **The gutter**, always open · **the sand** (0.35) and **the flat's edge** (0.65), both shut at low water | Coral, on two of three |
| **The Paddock**, the reef on the line | The dory | **The deep side** · **the crest** (0.42), always open and thin at low · **past the line** (0.8), where nobody fishes | Coral, on both |
| **The outer edge** | The reef boat | **The wall** · **the blue water** (0.45) | Coral, on the wall |
| **The closed cay** | Leanne's boat | Look only | – |

- At low water the last stretch left takes the whole cast, so nothing is ever thinner than a quarter of it.
- **By day you can see fish** on the sand and in the gutter, on the crest, and past the line. After dark that takes a torch or a lantern.

### The wharf in January

This was the known problem. In the draft records Moses snapper and bigeye trevally took too much.

| January, by day | Kinds biting | The commonest takes |
| --- | --- | --- |
| Under the piles | 6 | 29% |
| The pontoon edge | 5 | 30% |
| The channel | 6 or 7 | 31% |

The rule is at least four kinds, and none over 35%. Two things fixed it: the leaders were cut back, and four kinds got a second, thinner record in the water that was short of them. The other ten months nearly all pass too, with two to four near misses at 35% or 36%. On the five-day reef-fish closures bigeye trevally reaches about 40%. The rule doesn't cover those days, and I left it.

### What an hour is worth

| Place | Coins an hour |
| --- | --- |
| The wharf, on the gear you arrive with | 1,900 to 3,500 |
| The creek | 2,400 to 5,000, and up to 8,000 on live bait |
| The flat | 1,100 to 3,300 |
| The Paddock, on the offshore rod | 2,100 to 9,600 |
| The outer edge | 2,300 to 5,400 |

For comparison, Alaska's Spit is about 2,000 in January and its bluffs about 6,600 in July. **The Paddock is the money and the edge is the glory,** which suits Trevor and Dean.

### Fights

As drafted, the common fish fought too long. With the new figures, across all five places:

| | Common | Uncommon | Rare | Epic |
| --- | --- | --- | --- | --- |
| Average fight | 4.9 s | 10.6 s | 19.9 s | 32.7 s |
| The rule | up to 5 | 5 to 15 | 15 to 30 | 30 to 60 |

## 3. What shows on the water

Sixteen events of six kinds.

| Place | Event | Kind | When | Brings |
| --- | --- | --- | --- | --- |
| Wharf | Herring balled at the piles | boil | Day | Bigeye trevally, jack, barramundi |
| | Herring along the pontoon | school | Day | Trevally |
| | Terns over the channel | birds | Day | Mackerel, tuna, queenfish |
| | Fish under the wharf light | school | Night | Bigeye trevally, squid, longtom |
| | A nervous patch at the piles | nervous | Night | Jack, Moses snapper, barramundi |
| Creek | Bait pushed up at the mouth | nervous | Low, rising | Queenfish, barramundi |
| | The creek draining | school | Falling | Javelin, barramundi, threadfin |
| | A boil in the roots | boil | Any | Barramundi, jack |
| Flat | Tails on the sand | tailing | Rising, high | Tuskfish, emperor, golden trevally |
| | A wake along the edge | nervous | Rising, high | Trevally, queenfish |
| | Fish packed in the gutter | school | Falling, low | Trevally, rabbitfish |
| Paddock | Bait showering on the crest | boil | Any | Trevally |
| | Birds off the deep side | birds | Day | Cobia, bigeye trevally |
| | A chase past the line | boil | Any | Nothing. You watch |
| Edge | Birds over tuna | birds | Day | Mackerel and tuna |
| | A manta, with followers | rollers | Day | Cobia |

- **The wharf is the busiest,** as an arrival should be: 32 an hour by day, 53 at dusk and 21 at night.
- **The edge has none at night.** It has fish then, and no show.
- An event with "day" covers dawn and dusk too.

## 4. What steals a fish

| Thief | Where | About one catch in |
| --- | --- | --- |
| The groper | The wharf: piles and pontoon | 58 |
| Blacktip reef shark | The flat: sand and edge | 82 |
| Bull shark | The Paddock | 56 |
| Bull shark | The outer edge | 44 |

**The creek has none.** Nothing in the dossier supports a shark there, and the crocodile is only ever seen.

**New: the thief shows itself.** Today a taken fish is simply gone. Here a shadow comes up behind it and you have about six seconds. Bring the fish in and you keep it whole. Every thief comes about twice as often, and about half of them are beaten, so you'd lose no more fish than the table says. It turns bad luck into a race, and Trevor's third errand needs it. A place opts in, so the other regions stay as they are.

**Measured, now that it exists** (decisions entry 196): no place comes out at half. At the outer edge a third are beaten, and at the wharf nearly all, because few fights there last six seconds. At twice the rate the wharf would lose almost nothing. The entry has the rate for each place, and `npm run thief-odds` measures any other.

**Where step 8 starts:** the warning differs by place, three seconds at the wharf, four on the flat and at the Paddock, and six at the outer edge. The rates are set from the table in entry 196 when the reef is built.

## 5. The Boundary Rider

A giant trevally, 150 cm and about 47 kg.

| Part | Design |
| --- | --- |
| Where | The Paddock, on the crest. Any hour, any month |
| Best tide | Rising and high. Off them, a quarter of the chance |
| Best moon | New and full, and the days leading up to each: about half of all days. Off them, a quarter of the chance |
| Bait | A big live fish, or a big popper. This one is a must |

**The moon has to become a best rather than a must.** Today a legend's moon either matches or he can't come. The nights chosen are the ones with the biggest tides: about two metres a day, against 1.3 for the rest.

| | On live bait | On a big popper |
| --- | --- | --- |
| Tide and moon both right | 2 minutes | 5 minutes |
| Neither right | 33 minutes | 83 minutes |
| Ten minutes a day, half of all starts | 1 day | 3 days |
| The same, worst start tried | 4 days | 5 days |
| Three minutes a day, worst start tried | 8 days | 12 days |

**The fight,** on the big-game rig. A steady player wins about four in five, in 100 seconds. Somebody who never steers wins about one in 25. On the offshore rod he can't be landed.

| Stage | What he does | What you do |
| --- | --- | --- |
| 1 | Runs for the line, off to the right | Turn him before he's over it |
| 2 | Goes under the boat and circles, all weight | Wait, and don't rush |
| 3 | Makes for the crest, on the left | Keep him off the coral |
| 4 | Up at the boat, with a second wind | Hold on |

**His signs.** You see one about every two and a half minutes at the best of times and every nine at the worst.

| Sign | Where | When | A minute | Teaches |
| --- | --- | --- | --- | --- |
| His shape, turning along nothing | Past the line | Daylight | 0.10 | – |
| A swirl | Past the line | Any time | 0.11 | – |
| His shape, on this side | The crest | Rising and high, daylight | 0.05 | Where |
| A wave pushed ahead of him | The crest | Rising and high | 0.08 | Tide |
| Small fish scattering | The crest | His moons | 0.08 | Moon |
| A follow that stops dead at the line | The crest | While you bring a lure in | 0.30 | Bait |

The scattering fish need a small drawing of their own, and so does the follow that stops.

## 6. The named fish

| | Reg | The numbered marlin |
| --- | --- | --- |
| Kind and size | Barramundi, 128 cm, about 20 kg | Black marlin, 330 cm, about 340 kg |
| Where | Under the piles, any hour, any bait | The blue water, by day |
| When | February to October. In her closed months she can only be seen | Best September to December. Rare the rest of the year, and climbing the longer you try |
| Fight | Won every time on the graphite rod, in 20 seconds | Won every time on the big-game rig, in 46 seconds |
| Afterwards | Over 120 cm, so she always goes back | Always goes back |

- **Reg can be seen all year,** about once every three or four minutes at the piles in daylight or by a light. Fay's third errand counts on it.
- **Other barramundi over 120 cm go back too.** That is the law, and the game can already do it.

## 7. The blackboard

It hangs in Fay's pub: one line for each kind, with a length and a name. Every name is Dean's when you arrive.

| Line | Dean's | One in | Fishing time | Closed |
| --- | --- | --- | --- | --- |
| Barramundi | 112 cm | 12 | 14 min | November to January |
| Mangrove jack | 70 cm | 11 | 18 min | |
| Coral trout | 70 cm | 18 | 18 min | Five days, twice |
| Golden trevally | 74 cm | 6 | 21 min | |
| Spanish mackerel | 137 cm | 5 | 22 min | Three weeks, twice, October to December |
| Golden snapper | 68 cm | 10 | 24 min | |
| Giant queenfish | 93 cm | 19 | 25 min | |
| Cobia | 121 cm | 4 | 29 min | |
| Giant trevally | 109 cm | 14 | 33 min | |
| Black jewfish | 103 cm | 3 | 47 min | November to January |
| Red emperor | 71 cm | 6 | 51 min | Five days, twice |
| Dogtooth tuna | 188 cm | – | – | |

"One in" is how many of that kind you'd land before one beats him. The time is for that fish alone, in its best water on its best bait, averaged over the year.

- **It isn't a slog.** Lines share water: a session in the creek works on barramundi, jack and snapper at once. The six quickest come to about two hours of fishing. In the worst week of the year, in November, the six still open come to about two and a half.
- **You measure, and that counts.** A fish you let go goes on the board, and so does one you caught before you ever saw it.
- **Nothing protected is on it,** and no marlin. She has her own story.
- **He takes one back.** The morning after you hold three lines, one of them has his name on it again, one to three centimetres longer. He never goes past a size that takes about an hour to beat, and he won't pick a kind that is closed or about to be. If all three of yours are too big for him, he waits for the next one you win. He does it once, and it's his second errand.
- **Under it all, a line for the smallest fish.** Fay adds it with her fourth errand: 10 cm to beat, by a herring on a jig, which takes about ten minutes by day.

**The dogtooth line never changes hands.** About one dogtooth in 550 would be longer, and you land one an hour. If anyone beats it anyway, Fay won't chalk it up: "Leave that one, love." That is the hint. When the Boundary Rider has been landed, Dean rubs it out, and she leaves the gap.

**On the screen:** a board of its own, chalk on black, opened from the pub. Each line shows the kind, the length, the name, and your own best beside it if you have one.

## 8. The castaway's own list

Today the game draws one list, the raft man's, made from the legends. The castaway's needs lines that aren't legends, and a line can be marked by something seen.

| Line | Written | Marked |
| --- | --- | --- |
| "A green turtle, breathing. Nothing else." | With Tobias's letter, in Alaska | At the cay |
| The Boundary Rider | After you first see him | When he is landed, or hooked and lost, as his lines were |
| Five suggestions, in five hands | The night the blackboard is turned over | Not in this region |

- It opens first. The raft man's page is behind it until it goes home in its tin, and can be read after that too.
- The raft man's page loses its "too faint to read" line once Castillo has written about the window.

## 9. Gear, boats and prices

**What you're expected to bring:** the graphite rod, braided line, the spinning reel, a steel hook, and herring from Homer. That is the arrival rig, and all of it was sold earlier. Anyone who has hooked the Hatch Cover has bigger gear than this already.

| New here | Price | What it opens |
| --- | --- | --- |
| Tide book | 60 | The highs and lows for the week ahead, to the minute |
| Live herring | Free, with the cast net you own | Barramundi, jack and trevally at their best |
| Big live bait, from Trevor's tank | 15 each | The Boundary Rider, and the biggest fish at the edge |
| Big popper | 180 | The Boundary Rider, slower, and it never runs out |
| The dory | 4,500 | The creek, the flat and the Paddock |
| The reef boat | 18,000 | The outer edge |
| Passage from Homer | 3,500 | The region |

- **No new rod.** The big-game rod already holds everything here.
- **The tackle counter also sells what you may have skipped:** the offshore and big-game gear, large hooks, squid, shrimp, crab pots, jigs, plugs, spoons and poppers, at the prices they've always had.
- **Every kind of lure catches something in every stretch of water.** The exception is a plug in the deep bend, where it's nearly all jack.
- **How long to a boat:** the dory is about two hours at the wharf. The reef boat is three or four at the creek or the Paddock, and nothing in the main story needs it.
- **Each locked place names the boat it wants, and who sells it.** Alaska's skiff taught us that.

## 10. The errands

No errand names a tide. None needs a moon or a month, and none asks for barramundi or jewfish alone. Fay's fourth wants daylight, because the herring leave the wharf at night, and anything seen after dark takes a torch or a lantern. Rewards come to about 4,500 coins, against Alaska's 4,050.

| Errand | What it asks | How long | New? |
| --- | --- | --- | --- |
| **Captain Sharrock** | | | |
| 1 What's it doing? | Look at the pile: wet above the water means it's going out, dry down to it means coming in. Tell him. Wrong costs nothing | A minute | A question in a talk |
| 2 Same spot, different sea | Two different kinds from one place, at least six hours apart | Six hours | `apart` |
| 3 Eleven minutes | Eleven real minutes at the Paddock in one visit. You may fish | 11 minutes | `stay` |
| 4 Somebody else steering | To the edge with him aboard, then home. Fish all you like. He's asleep before the river | One trip | A visit `with` him |
| **Leanne** | | | |
| 1 The ruler | Three fish under the legal size, measured and put back | 10 minutes | `undersize` |
| 2 Lost property | Lift a lost crab pot out of the creek, and meet who is in it | One trip | No |
| 3 Eyes only | Four kinds of animal seen at the Paddock in one visit. One cast and you start again | 4 minutes, 7 by night | `seen` |
| 4 What he was | Tell her about the raft man | A talk | No |
| 5 Both sides | A kind seen past the line, then caught on this side, in one visit | 5 minutes | `seenFirst` |
| 6 The rod stays home | Go to the cay with her | One trip | No |
| **Trevor** | | | |
| 1 Enough | Keep seven coral trout in a day, which is the limit, and no eighth | 15 minutes | `limit` |
| 2 Which end | See the Boundary Rider past the line | 5 minutes by day, 9 by night | `seen` |
| 3 The taxman | Land a fish a shark came for, at the Paddock or the edge | About 40 minutes, alongside other things | `escaped` |
| 4 Over the fence | Go to the Paddock with him. The scene is there | One trip | A scene |
| **Fay** | | | |
| 1 The cheapest fish in town | A fish worth 5 coins or less | 5 minutes | `maxCoins` |
| 2 Your name up | Any one line off Dean | 15 to 25 minutes | `board` |
| 3 How's Reg? | See Reg on three different days | Three days | `seen` |
| 4 The other end of the board | A fish under 10 cm on a hook | 10 minutes by day | `maxCm` |
| 5 Trivia night | Five questions from your own field guide, with Dean on the other team. Lose, and there's another tomorrow | A few minutes | A question in a talk |
| 6 Half the board | Six lines at once | 2 to 2½ hours in all | `board` |
| **Dean** | | | |
| 1 Lend me a fish | One over a metre, for a photograph. You get it back | 5 to 20 minutes | `giveBack` |
| 2 Best of three | The line he has taken back | About an hour, at most | `board` |
| 3 How big was he? | Tell him, or say you didn't measure | A talk | A question in a talk |

**What opens what:**

- **Leanne's thread needs only the dory.** First asking on meeting her, second after errand 3, third is errand 4, and the fourth is the offer of errand 6.
- **Captain Sharrock comes aboard after his first errand.** His fourth and the numbered marlin need the reef boat, and the mackerel line nearly does. Six lines can always be won without it: cobia turn up at the Paddock too.
- **Fay's sixth** opens once you've held three lines. **Dean's third** opens when the Boundary Rider is landed.
- **The way out** still waits for the cay and for the Boundary Rider to be hooked, in either order.

**If it's too much to build,** cut in this order:

1. **The taxman's race.** Trevor asks instead for one fish over 15 kg from the edge, in one piece.
2. **Trivia night.** Fay needs six errands for the region's rules, so three lines on the board would become an errand of its own.
3. **`stay`.** The eleven minutes would become a scene at the Paddock. I'd fight for this one.

## 11. What the engine needs (step 6)

| Part | For | Size |
| --- | --- | --- |
| A question inside a talk, with answers to pick. The right one can come from the tide or the field guide | Sharrock 1, Fay 5, Dean 3 | Medium |
| The blackboard: its lines in content, Dean's sizes, the one he takes back, the gap, the screen, and the `board` goal | Fay, Dean | Medium |
| The castaway's list, with lines that aren't legends | The region's whole shape | Medium |
| The pools | Leanne's count | Large. Waits until Andy has played them |
| `seen`: a goal for animals or a named legend seen, with how many kinds, how many days, in one visit, and with no cast | Leanne 3, Trevor 2, Fay 3 | Medium |
| Legal sizes for a region. A fish under its size goes back, as one over it already does | Leanne 1, and every catch here | Small |
| The thief's warning, and `escaped` | Trevor 3 | Medium. Changes the fishing scene |
| `apart`, `seenFirst`, `maxCm` and `limit` on a catch; `maxCoins` and `giveBack` on a delivery; `undersize` on a release; `with` on a visit; `stay` | One errand each | Small each |
| The moon as a best, set for each legend, and `balance.legends.offMoonMult` at 0.25 | The Boundary Rider | Small |
| The wet mark on a pile, drawn from the real tide | Sharrock 1 | Small |
| Two sign drawings: small fish scattering, and the follow that stops at the line | The Boundary Rider | Small |

**A saved game gains three things:** the line Dean has taken back, what has been seen on this visit, and the castaway's marks. All are new fields with a default, so no migration.

**Tests to add:**

- The arrival rule at each state of the tide.
- Six blackboard lines open on every day from 2026 to 2032.
- Dean never puts up a size past the line's limit, never picks a closed kind, and never touches the dogtooth.
- The Boundary Rider's odds and duel, as in the tables above, and a sign within ten minutes at any hour, month, moon and tide.
- The Bishop and the Hatch Cover keep their moon as a must.
- Reg can be seen in January and not hooked.
- `npm run golden` unchanged for the regions that exist.

**For the content build (step 8):**

- **Twelve more rumours.** Every rare or epic animal needs two. Six have none: giant trevally, barramundi, ornate rock lobster, crocodile, dugong and manta.
- **Records for what you can see on the crest and past the line.** The drafts say what bites at the Paddock, not what shows. Potato cod, turtle and manta need a source there, since theirs are for other places.
- **Painted zones** for the creek and the flat, since one stretch can shut while another stays open.
- **Whether you may jig for squid** from the real wharf.
- **Whether a boat may take someone past the line to look,** with no gear out. The dossier says the no-take rule is about fishing, so it should be fine. Confirm it before Trevor's scene is written.

## 12. What differs from the story brief and the voice sheets

All eight agreed by Andy on 30 December 2026.

1. **Undersized fish go back, all over the region.** It's the real rule, and Leanne's first errand rests on it. About one fish in seven at the wharf would be too small to keep. The game already does this for fish that are too big.
2. **Only one errand bans the rod.** The voice sheets had four like that, which is a lot in a fishing game. Now it's just "Eyes only". Captain Sharrock's trip lets you fish, Trevor's is a scene, and the cay has no fishing anyway.
3. **Leanne takes you to the cay in her own boat.** The heart of the story then never waits on an 18,000-coin boat.
4. **A thief gives you six seconds.** New here, and only here.
5. **Captain Sharrock wants two different kinds,** not only two fish. It shows what he means.
6. **Trevor asks for seven trout.** He tells you the limit. He doesn't tell you he's counting.
7. **The dogtooth line can't be won,** and Fay says so, so that it doesn't look broken.
8. **No shark in the creek.** I'd had one in the first draft without a source.
