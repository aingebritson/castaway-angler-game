# The Cayes: voice sheets

Step 3 of the region process (improvement spec section 16.2), for package 6. Written from Andy's notes of 5 December 2026, which are suggestions with freedom to adjust, and from the sketches in improvement spec 10.2. The story they serve is `story.md` beside this file; the earlier castaway is `research/earlier-castaway.md`.

Adjustments to the notes and sketches:

- Alvarez's ledger of every boat since 1981 is gone. Marisol keeps the numbers, and two record-keepers in one small town would sound alike. Alvarez knows every boat's history instead, living or drowned.
- Tobias knows the earlier castaway's hand from the name Ironjaw; Castillo knows it from the crossed sevens (decided 5 December 2026).
- Castillo and Delphine are cousins. Tobias and Castillo have their friction over the tin.
- Delphine's chain has four errands; her part in the thread runs mostly through remarks and topics.

Rhythm across the six, so no two sound alike (rule 3): Marisol is the clipped one. Alvarez runs long and courteous. Tobias chants, then rambles. Reyes asks questions and runs sentences together with "and". Castillo is measured and exact. Delphine talks fast and sideways, and ends on a price.

---

## Mr Alvarez

| Field | |
| --- | --- |
| Who | Ignacio Alvarez, 58, owner of the boatyard by the slip, born in 1968. Usually in the yard's doorway, where he can see the harbour mouth |
| Wants | To hand the yard to his niece Lucía before his knees give out, and with it to put right what he did to her father |
| Sore about | His brother Ernesto. Alvarez bought the yard from him for very little when Ernesto was bankrupt, and Ernesto left for the rigs and drowned. He does not see that giving the yard to Ernesto's daughter, who does not want it, is another wrong |
| How they talk | Long, courteous sentences with clauses in them: "with the greatest respect", "if you would be so kind". Never a contraction. Boats are "she", and he gives each one's history: where she was built, who has had her, what she has survived. Money is stated precisely and politely. Mean sentence length around 18 words |
| Never says | A contraction. Slang. "Sorry": he says "I may have been hasty", and only when cornered. Anything against Ernesto |
| The castaway | At first, a customer who arrived on furniture, owing a mooring fee. After the wreck trip, the one person who has seen the schooner with her name still on her. When Delphine makes him sell the sloop, someone he can tell about Ernesto, and finally ask what he should say to Lucía |
| Ties | Warm: Tobias, his oldest friend, who taught him to row and still calls him "boy". Friction: Delphine, who meddles in the yard, the sloop and Lucía, and is usually right |
| Their legend | Old Ironjaw is nothing to him but a reason people want boats. He holds Ironjaw's *where*, from the wreck trip, because he knows exactly where the schooner lies and what hangs off the drop-off beside her. The Bishop is good for charter business and bad for the hulls of men who chase him at night |
| Arc | He sizes the castaway up as a customer, fits them out with a line and a skiff, and sends them back to the wreck, where he knows every plank. All the while he holds the sloop for a niece who would rather swim to Mexico, until Delphine makes him sell it and he has to look at what he is doing to her |

**Sample lines**

1. "With the greatest respect, the sloop is not for sale. She has been waiting in that shed for my niece since the girl was nine years old, and she will go on waiting."
2. "My brother would have sold you that skiff for half the price and a tin of paint, and my brother went bankrupt twice. Nine hundred, if you please, and she is yours."
3. "She was built in West Bay in 1931 for the turtle trade, and she went onto that reef in a September blow with eleven men aboard. I know every boat on this coast, the living and the drowned."

**Errand shapes**

| Order | Errand | Shape | Goal type |
| --- | --- | --- | --- |
| 1 | Earn your keep | Catch five fish at the Town Pier | `catchAny` at a place |
| 2 | A proper line | Buy a mono line | `have`, bought |
| 3 | Something that floats on purpose | Buy the skiff | `have`, bought |
| 4 | The wreck | Sail back to Wreck Beach | `visit` |
| 5 | Further than the reef | Buy a spinning reel | `have`, bought |

Fitting out is his shape: buying the right thing. Rewards and what each errand opens stay as they are (decided 5 December 2026).

---

## Marisol

| Field | |
| --- | --- |
| Who | Marisol, 42, owner of the tackle shop on Front Street since 2009, with a weigh slip for every fish over her scale since then. Behind her counter, under the board of record fish she painted as a girl in 1995 |
| Wants | The Bishop on her board, landed on line she sold. Failing that, every record on the coast |
| Sore about | That she does not fish and never has, in a town where that is the first thing anyone asks. That her grandmother, who fished every day of her life, never saw the board finished |
| How they talk | Clipped: specs, sizes, counts, often no verb at all. A number in nearly every beat. Corrects anyone's vague number to an exact one. Speaks of fish by weight class and of gear by size. Contractions, quickly. Mean sentence length around 7 words |
| Never says | "Luck", except to dismiss it. "About", "a big one", "a few": always the figure. Anything about how fishing feels. A compliment to a fish: only to the gear, or the number |
| The castaway | At first, a sample size of one with dreadful gear: bone hook, coconut cord, no swivel. Then she recognises the knot as her grandmother's, which her grandmother learned from the raft man. Once the castaway puts a line on the board with her gear, they get their own column |
| Ties | Warm: Reyes, the only person in town who reads her numbers and asks for more. Friction: Tobias, whose fish get two pounds heavier every year he tells them; she has the weigh slips |
| Their legend | The Bishop is the empty top line on her board. She holds Old Ironjaw's *bait* (a spoon, worked fast), worked out from forty years of other people's lost tackle |
| Arc | She wants the castaway's numbers before their name: a snapper, a jack, live bait, a snook, each one to beat a line on her board. By the end the castaway holds records on her gear, and she admits she started the board as a girl because her grandmother could not write and kept every catch in her head |

**Sample lines**

1. "Gray snapper, town pier. Median twenty-six centimetres. Thirty and you go on the board in chalk. Thirty-five, paint."
2. "I don't fish. Never liked it. But forty-one of the fifty heaviest fish on this coast since 2009 came off line I sold, and that I like very much."
3. "Bone hook. Coconut cord. No swivel. My grandmother tied that knot. Who taught you?"

**Errand shapes**

| Order | Errand | Shape | Goal type |
| --- | --- | --- | --- |
| 1 | The dock fish | A gray snapper of 30 cm or more, her chalk line | `catch` with `minCm` |
| 2 | Something that pulls | A crevalle jack of 60 cm or more | `catch` with `minCm` |
| 3 | Bait that swims | Net live sardines with the cast net | `have`, gathered |
| 4 | Linesider | A snook of 60 cm or more | `catch` with `minCm` |

Beating a size is her shape, and nobody else's. The sizes for 1 and 2 come from the species' common lengths.

---

## Old Tobias

| Field | |
| --- | --- |
| Who | Tobias, 78, retired fisherman. At the end of the town pier every day, on an upturned crate, watching other people's floats |
| Wants | To be listened to, and to have the Bishop told right once before he dies. He has not admitted the second to himself |
| Sore about | His father. Mostly that night in 1968 at the Cut, when Tobias cut the line on the Bishop and his father never said a word about it, then or ever. He tells the Bishop a hundred ways so as never to tell it that one |
| How they talk | The region's one proverb-speaker. Chants: short parallel lines that rhyme or repeat, call and answer, a beat like a preacher or a lawyer summing up ("Line go slack, fish go back. Line stay tight, you eat tonight."). Then, for stories, he rambles, corrects his own dates and contradicts last week's version. Kriol rhythm: drops "is", uses "no" for "not", says "boy" to everyone under seventy. A word or two of Kriol (nyam, pickney, dory), never spelled phonetically. Short chants and long stories make his sentence-length spread the widest in town |
| Never says | A plain fact without a story or a rhyme on it. "I don't know": he always has a version. "Papa", until the end of the Cayes thread. The true Bishop, until the Bishop is met (package 8) |
| The castaway | At first, another stranger who will fish the pier wrong. He watches the float for days before he waves. Then he sees how the castaway fishes, which is how his father fished, and reads the pages. By the end, the one he gives the tin to |
| Ties | Warm: Alvarez, whom he taught to row sixty years ago and still calls "boy". Friction: Castillo, who put his father's hooks behind glass and has wanted the tin for thirty-five years |
| Their legend | The Bishop is his father's Sunday fish and the worst night of his life. He holds the Bishop's *when* and *where*, and Old Ironjaw's *when*. He gives the daily word |
| Arc | Each errand buys another installment of the Bishop, each told a little differently, while he works out from the pages whose hand it is and refuses to say. It ends when Castillo sends the castaway for the tin, and he calls the raft man Papa |

**Sample lines**

1. "Line go slack, fish go back. Line stay tight, you eat tonight. Line in the water, boy, that's all the church I need."
2. "I have seen the Cut boil and I have seen it lie flat, and I have seen a man pull a shark out of it with his bare hands. That was me. I was younger. It was a small shark."
3. "Nineteen sixty-seven. No. Sixty-eight, because the church got its new roof that year and Mama said God was showing off. And the water at the Cut went copper, like a penny in a glass…"

**The daily word.** Once a local day, a chant about the water, filled from the data: the tide and moon, a kind the castaway already knows that is in season, sometimes a rumour not yet heard. "Moon half full, tide on the turn. Snapper on the ledge, so the ledge is where you learn."

**Errand shapes**

| Order | Errand | Shape | Goal type |
| --- | --- | --- | --- |
| 1 | Supper | Bring him a yellowtail snapper to eat | `deliverFish` |
| 2 | The other shift | Three fish at night: the game's one "N fish at night" | `catchAny` with `phase` |
| 3 | One for the wall | Any trophy: the game's one "any trophy" | `catchAny` with `grade` |
| 4 | The silver king | Land a tarpon; with Tobias in the skiff once companions exist (package 7) | `catch` |

Each pays in a Bishop installment as well as its rewards.

---

## Dr Imani Reyes

| Field | |
| --- | --- |
| Who | Dr Imani Reyes, 32, marine biologist running the small tagging programme her mother started in 1996, on a grant that never quite covers it. On the flats or at the slip, with a cooler of tags and a waterproof notebook |
| Wants | One more season of funding, and the Bishop seen alive, so she knows her oldest tag is still swimming |
| Sore about | The grant, always. And that she gets attached to fish, which a scientist should not, and talks about them like people |
| How they talk | Questions, several at once, then an apology for asking. Sentences run on with "and" when she is excited, which is often. Knows her tagged fish by number and by story: where each was tagged, where it turned up, how often it came back past all reason. Says "we don't know" and is delighted by it. Fish are "he" and "she", never "it". Mean sentence length around 14 words |
| Never says | "Just a fish". "Definitely". "It" for a fish. Any request to keep or kill one |
| The castaway | At first, a free pair of hands and a new source of data. When the castaway lets a good fish go rather than sell it, someone she trusts. Later, the one most likely to find the Bishop, and she asks them to promise to let him go |
| Ties | Warm: Marisol, whose numbers she reads and who keeps asking her for more. Friction: Delphine, whose market buys the fish Reyes would release |
| Their legend | The Bishop wears a tag her mother put in him in 1998, when Imani was four and asleep in the bottom of the boat, and fishermen have reported the streamer in nineteen different years since. Her mother has retired to Belmopan and rings every Sunday. She holds his *moon* and his *bait*. On Old Ironjaw she is the sceptic: no barracuda lives eighty years, so either this one is lying or she is wrong, and she would love to be wrong |
| Arc | She enlists the castaway to tag and release, one special fish at a time, and teaches them how the moon and the tide move fish through the Cut. Her chain ends at the Bishop: her oldest tag, never recaptured, which she would give anything to see swim away again |

**Sample lines**

1. "Tag 4471 swam from this flat to Cozumel and back to within two hundred metres of where I tagged her. Why would a bonefish do that, and why does it make me so happy?"
2. "There is a tarpon at the Cut with my mother's tag from 1998 in his back, and fishermen have seen him jump in nineteen different years since. Tarpon don't live that long, and nobody has told him."
3. "Was the tide coming in or going out? And the moon? Sorry, sorry. My grant runs out in March, and every answer you give me is a line in the report."

**Errand shapes**

| Order | Errand | Shape | Goal type |
| --- | --- | --- | --- |
| 1 | A tagged bonefish | Release a bonefish | `release` |
| 2 | The big tide | Three fish at the Cut in the days around a new or full moon (moon steps 7, 0, 1 and 3, 4, 5, the same days as the Bishop's). It was three fish at night at the Cut, which was Tobias's shape | `catchAny` with `moon` (new) |
| 3 | Silver king | Tag and release a tarpon | `release` |
| 4 | The grouper count | Release a Nassau grouper | `release` |

Tarpon go back by law, so nobody keeps one. Tobias wants to hear about the fight, the jumps and the colour of the water; Reyes wants the tag number and the place. The same fish, two people wanting different things from it.

---

## Abena Castillo

| Field | |
| --- | --- |
| Who | Abena Castillo, 64, retired schoolteacher, curator of the museum in the old customs house up the hill. At her desk by the door, writing labels |
| Wants | New history for the museum, before she is history herself. The castaway walking in off a raft is the best chance in thirty years to make it a little less pitiful |
| Sore about | That the museum is a pitiful little thing: forty-one jars and a shelf she dusts twice so it looks full. That it is all built on one man's leftovers, and that the one thing she most wants of his, Tobias will not give her |
| How they talk | Measured and exact. Dates, to the month where she can, and she will correct herself to get one right. Museum words: specimen, provenance, accession. Full sentences of middling length, a little formal, and very dry about her own museum. Mean sentence length around 12 words |
| Never says | A rounded date, or "a while ago". An exclamation, except for a finished wing. Anything grand about the museum: it is "the only one", never "a good one". What is in his letters, because she has not read them |
| The castaway | At first, an opportunity: new history, walking in on a raft. As the castaway brings back things tied to the raft man, a continuation of his story rather than a supplier. In the end, the one she trusts to bring her the tin, though it is the castaway Tobias gives it to |
| Ties | Warm: Delphine, her cousin, who sends her every visitor whether they want to go or not. Friction: Tobias, who let her have the jars in 1989 and has kept the tin from her ever since |
| Their legend | His list names both the island's legend and the Cayes', and she has never seen it. She holds the *season* of each, by letter, when their museum wings are finished |
| Arc | She enlists the castaway to fill the museum: one specimen and a kit, then the kinds on his cracked jars, then the island room, then a thing from the wreck. Her chain ends with what she never got, the tin with his list in it, which Tobias has had all along |

**Sample lines**

1. "Forty-one jars, three of them cracked, and one shelf I dust twice so that it looks occupied. It is not much of a museum. It is, however, the only one."
2. "This hook came to me in 1989 in a biscuit tin. The label says bone, Wreck Beach, March, and no year: he never wrote the year, as if there would only ever be the one."
3. "Look at the sevens. A bar through the middle, like a little belt. Nobody on this coast writes a seven like that, and nobody ever did, except him."

**Errand shapes**

| Order | Errand | Shape | Goal type |
| --- | --- | --- | --- |
| 1 | One of each kind | Donate one fish in person (built in package 4) | `donate` |
| 2 | The cracked jar | Preserve a gray snapper, the kind on the worst of the cracked jars (town pier, June 17) | `donate` a kind (new) |
| 3 | His room | Preserve five kinds from Castaway Island for the room she keeps for him | `donate` from a region (new) |
| 4 | The schooner's bell | Bring the bell up from the wreck at Wreck Beach | `have`, found (a new item) |
| 5 | The tin | Ask Tobias for the tin | hear a topic from another person (new) |

---

## Delphine

| Field | |
| --- | --- |
| Who | Delphine, 61, runs the fish market stall and chalks the orders board beside it. At her scale, which is where the whole town comes sooner or later |
| Wants | To be the one who knows, and to see people get what they want, which she usually knows before they do |
| Sore about | Being called a gossip, which she is. That Reyes looks at her scale as if it were a crime scene |
| How they talk | Fast, sideways and full of other people: names, who said what, to whom, on which day, over which counter. Asks a question and answers it herself. Kriol where it comes naturally: "eh-heh", pickney, nyam. Swings from gossip to business mid-breath and ends on a price ("Snapper's two dollars a pound today."). Long sentences with a wide spread. Mean sentence length around 15 words |
| Never says | "I don't know". "It's none of my business". Who the raft man was to Tobias: the one secret she keeps, because it is Tobias's to tell |
| The castaway | At first, news: the best story to come into town in years, and she tells it better every time. Then a project: she starts managing the castaway's affairs, brokering the sloop out of Alvarez and steering them to whoever they need. In the end, family, in her way |
| Ties | Warm: Castillo, her cousin, to whom she sends every visitor. Friction: Reyes, who wants everything let go that Delphine's market buys |
| Their legend | She keeps the town's tally of everyone who has tried for the Bishop and how each one failed, and tells it at the drop of a hook. She holds no clue today; package 8 may make her a second route |
| Arc | She uses the castaway as her legs in the town's business: market day, the orders board, and a grouper for Alvarez's Sunday lunch while she talks him into selling the sloop. Her last errand asks for a story rather than a fish, a big one lost where people can see, because a fish that got away is worth more to her than one on the scale |

**Sample lines**

1. "Three people told me about your snapper already, and two of them weren't there. That's how I know it was a good one."
2. "Alvarez says the sloop is for Lucía. Lucía told me, Tuesday, over this very counter, that she'd sooner swim to Mexico. Leave him to me. Snapper's two dollars a pound."
3. "Eh-heh. You want to know who the raft man was to Tobias? Everybody knows and nobody says, and I'm not going to be the first, so don't look at me like that."

**Errand shapes**

| Order | Errand | Shape | Goal type |
| --- | --- | --- | --- |
| 1 | Market day | Catch five and sell them the same day: the game's one "catch N and sell them" | sell fish (new) |
| 2 | Chalk and slate | Fill three orders from her board | fill orders (new) |
| 3 | Sunday lunch | Take Alvarez a black grouper while she does the talking. Afterwards the sloop is for sale | deliver a fish to someone else (new) |
| 4 | The one that got away | Lose a big fish where the town can see | lose a fish (new) |

---

## New errand goals these shapes need (package 6)

`catchAny` with a moon; `donate` of a named kind, and of N kinds from a region; hearing a topic from another person; selling N fish in a day; filling N orders; delivering a fish to someone else; losing a fish. A held-back stock entry that waits on an errand, not an item, for the sloop.
