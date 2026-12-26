# Great Barrier Reef: the tide pool animals

Research for the pools on the reef flat (decisions entry 145): the twelve animals already on the trial page, checked, and twelve more, for a notebook of 24. It also settles the region's gathering list. Done on 25 December 2026. Research only: nothing here is in the game yet.

Source keys such as [TP1] are at the end of this file. Keys without "TP", such as [L4], are in `sources.md`.

## In short

- **24 animals, six to a pool.** 19 are solid. Five have a gap, named in their entries: the hermit crab, the Christmas tree worm, the tiger cowrie, the flatworm and the red-eyed crab.
- **Of the twelve on the page, four stand as they are**: lollyfish, triggerfish, stonefish, starry moray. Seven need a new or changed line. One should be swapped: the peacock mantis shrimp lives too deep, and a smaller cousin really does hunt these pools at low tide.
- **The day octopus is settled.** It is out by day, mostly early and late. Scientists at Lizard Island watched it do this [TP2]. The page and the dossier were each half right.
- **The best find is a second octopus.** The ornate octopus comes out only after dark. On three moonless low tides at Lizard Island, about thirty were counted in one patch of pools [TP2].
- **Gathering by hand is legal in a yellow zone**, with limits. Still, the best list takes nothing from the pools: two crabs, two lobsters, a cuttlefish and a squid.

## The 24 at a glance

**Bold** means new to the page. "Either" means the sources give no lean, or the animal can't leave.

| Pool | Likelier by day | Either | Likelier after dark |
| --- | --- | --- | --- |
| Sand | Picasso triggerfish | Lollyfish, **collector urchin** | Textile cone, **wedge sea hare**, **reef box crab** |
| Coral | Small giant clam | White-spotted hermit crab, brittle star, **Christmas tree worm**, **glass anemone shrimp**, **tiger cowrie** | |
| Deep | Day octopus | Reef stonefish, **long-spined urchin** | Epaulette shark, **ornate octopus**, **blue-spotted ribbontail ray** |
| Outer | **Purple-spotted mantis shrimp** | Blue sea star, **Persian carpet flatworm** | Starry moray, **cushion star**, **red-eyed crab** |

By kind: five fish (a shark and a ray among them), four snails and clams, two octopuses, five crabs and shrimps, six sea stars, urchins and sea cucumbers, and two worms.

The outer pool has enough at both ends of the year. A daytime low shows the mantis shrimp, the blue star, the flatworm and the cushion star, which is slower by day but always in sight. A night low adds the moray and the red-eyed crab.

Suggested weights and settings, in the terms of `src/toys/tide/animals.ts`:

| Animal | Pool | Day | Night | Hides | Shy? | Camouflaged? |
| --- | --- | --- | --- | --- | --- | --- |
| Lollyfish | sand | 1 | 1 | stays | bold | no, but sandy |
| Picasso triggerfish | sand | 1 | 0.15 | swims | bold | no |
| Textile cone | sand | 0.15 | 1 | sand | shy | no |
| **Wedge sea hare** | sand | 0.15 | 1 | ledge | bold | yes |
| **Reef box crab** | sand | 0.15 | 1 | sand | shy | yes |
| **Collector urchin** | sand | 1 | 1 | stays | bold | no |
| Small giant clam | coral | 1 | 0.5 | shuts | bold | no |
| White-spotted hermit crab | coral | 1 | 1 | shuts | bold | no |
| Brittle star | coral | 1 | 1 | ledge | shy | no |
| **Christmas tree worm** | coral | 1 | 1 | shuts | shy | no |
| **Glass anemone shrimp** | coral | 1 | 1 | stays | bold | yes, see-through |
| **Tiger cowrie** | coral | 1 | 1 | shuts | bold | no |
| Day octopus | deep | 1 | 0.15 | ledge | shy | yes |
| Epaulette shark | deep | 0.5 | 1 | ledge | bold | no |
| Reef stonefish | deep | 1 | 1 | stays | bold | yes |
| **Ornate octopus** | deep | 0.05 | 1 | ledge | shy | no |
| **Blue-spotted ribbontail ray** | deep | 0.5 | 1 | ledge | shy | no |
| **Long-spined urchin** | deep | 1 | 1 | stays | bold | no |
| Blue sea star | outer | 1 | 1 | stays | bold | no |
| **Purple-spotted mantis shrimp** | outer | 1 | 0.15 | burrow | shy | no |
| Starry moray | outer | 0.15 | 1 | ledge | shy | no |
| **Cushion star** | outer | 0.8 | 1 | stays | bold | no |
| **Persian carpet flatworm** | outer | 1 | 1 | ledge | shy | no |
| **Red-eyed crab** | outer | 0.15 | 1 | ledge | shy | no |

The six kinds of hiding in the code cover all 24. The weights are my judgement from the sources, not numbers anyone measured. "Bold" and "shy" are partly judgement too: a source backs them where an entry says so.

## How the evidence works

- **Place.** Two old studies do most of the work. In 1928 and 1929 an expedition listed what lived in the pools and flats of Low Isles, south of Cooktown, and Three Isles, just north of it [TP1]. In the 1980s scientists worked the reef flat in front of the Lizard Island research station [TP2].
- **Records.** "Records" below are GBIF counts in the dossier's own box, Bloomfield to north of Lizard Island [TP3]. They follow where people look. A low count for a small night animal means little.
- **Limits.** Every pool animal is look-only in the game. "Law" says how real rules treat it. In the marine park nobody may take a giant clam, or any anemone or coral. A person may hold no more than five of any one kind of snail, sea slug, sea star, brittle star, urchin, triggerfish, moray or scorpionfish [TP28]. "Five rule" below means that one.

## The twelve on the page, checked

### 1. Lollyfish, *Holothuria atra*. Keep

- **Line, unchanged:** "A sea cucumber. It wears a coat of sand, so it looks like more of the bottom." True [TP4, TP6].
- **Place:** Reef flats and the pools above low tide, in water up to 39 °C [TP6]. At Low Isles [TP1]. 47 records.
- **Day or night:** Either. An excerpt says a Heron Island study found no daily pattern in its feeding [TP31].
- **Size:** Usually 20 cm, up to 60 cm [TP6].
- **Danger:** Rubbed hard, it gives off a toxic red fluid [TP4, TP6].
- **Law:** Five sea cucumbers in all per person [L4].
- **To draw:** A smooth black sausage with round ends, patchy with sand, and bare round spots where the sand is missing. The mouth is underneath. Easily taken for other black sea cucumbers.

### 2. Picasso triggerfish, *Rhinecanthus aculeatus*. Keep

- **Line, unchanged:** "It sleeps lying on its side, and makes a whirring noise when it is alarmed." True. FishBase, which refused us before, could be read this time [TP5].
- **Place:** Reef flats and shallow lagoons, 0 to 50 m [TP5]. 219 records.
- **Day or night:** Day. It sleeps, and by day it is always on the move [TP5, TP6].
- **Bold or shy:** Adults swim in the open but are "usually shy"; young ones hide in rubble [TP5]. It guards its patch, even against divers [TP6]. Bold suits the game, and a young one is the likelier size for a pool.
- **Size:** Usually 15 cm, up to 30 cm [TP5].
- **Danger:** Little. It may rush at people when guarding eggs, but it is small [TP6]. **Law:** Five rule.
- **To draw:** A deep, flat, pointed fish with a high eye. Pale below, with a dark patch and slanting white bars on the side, and a blue and yellow stripe across the face. Colours from general knowledge: draw it from photographs.

### 3. Textile cone, *Conus textile*. One word changed

- **Was:** "...lies under the sand all day..."
- **Line:** "A snail that lies under the sand by day and hunts at night, with a venomous dart like a tiny harpoon."
- **Why:** The source says "usually" buried by day [TP6]. The rest is true [TP4, TP6].
- **Place:** Rocky shores and rock pools, commonest in Australia in north Queensland [TP6]. 66 records.
- **Day or night:** Night [TP4, TP6].
- **Size:** Usually 10 cm, up to 15 cm [TP4].
- **Danger:** High. Its sting may kill a person [TP4]. **Law:** Five rule.
- **To draw:** A neat cone, yellow-brown, covered in white triangles like little tents and wavy brown lines [TP6]. A thin striped tube pokes out in front when it hunts. Confused with other tent-patterned cones.

### 4. Small giant clam, *Tridacna maxima*. Small change, new sources

- **Was:** "It has rows of tiny eyes along its edge, and pulls itself shut when something passes over."
- **Line:** "It has hundreds of tiny eyes along its edge, and pulls itself shut when something dark passes over."
- **Why:** Giant clams have several hundred small eyes. They pull in when a dark thing moves, even if its shadow never touches them [TP16]. Work on clams from the Great Barrier Reef saw the pull-in and the shell closing together [TP17]. These replace the two pages nobody could read.
- **Place:** Reef flats and between the tide marks [TP4]. Very abundant at Low Isles, under an older name [TP1, TP27]. 113 records.
- **Day or night:** Day. After dark the flesh is partly drawn in, not gone [TP17].
- **Size:** 20 to 25 cm is large [TP4, TP6].
- **Danger:** None found. **Law:** No-take, everywhere [TP28, L6].
- **To draw:** A wavy shell with deep scales, wedged in coral, and thick bright lips of blue, green or brown. Confused with the boring clam, *Tridacna crocea*, which is smaller and sunk to its lips in the coral. That one has 135 records here.

### 5. White-spotted hermit crab, *Dardanus megistos*. New line. Has a gap

- **Was:** "It lives in a shell some snail left behind, and will squabble with other crabs over a good one." True of hermit crabs in general [TP6]. Nothing I read says it of this one.
- **Line:** "When it sheds its old skin, it folds the skin up and buries it in the sand."
- **Why:** Filmed in this very species. The authors knew of no other crab, shrimp or lobster that hides its old skin [TP18].
- **Place:** Between the tide marks down to 50 m, on reef flats, rubble and sand [TP4]. 23 records.
- **Day or night: the gap.** No page I could read says when it is active. Kept at either.
- **Size:** Up to 20 cm; it can live 30 years [TP4]. One in a pool would be smaller.
- **Danger:** None found; it has big claws. **Law:** No special rule found.
- **To draw:** Bright red, bristling with dark red hairs, all over white spots ringed in black. Long pale feelers. A big heavy snail shell. The spots tell it from other red hermit crabs.

### 6. Brittle star, *Ophiocoma scolopendrina*. New line

- **Was:** "It hides while the sea is in. As the water drops it reaches its arms out and sweeps up food." Close, but it misses the best part.
- **Line:** "It keeps its body in a crack and trails its arms out. As the tide comes back, it sweeps food off the top of the water."
- **Why:** At Low Isles it hid its body in a cranny and trailed some of its arms, and in pools that never drain the arms stay out [TP1]. It sweeps the surface film at low water and on the rising tide [TP6]. An excerpt from a Kenyan study describes a burst of a minute or two with the first wave of the flood [TP19].
- **Place:** Only between the tide marks, in cracks and under rubble [TP4, TP6]. Typical of the rocky pools at Low Isles [TP1]. 26 records.
- **Day or night:** Either: the tide is its clock, not the sun.
- **Size:** Arms about 13 cm, body 2.5 cm [TP6].
- **Danger:** None. **Law:** Five rule.
- **To draw:** A small round body and five long, thin, spiny arms, banded black to pale brown. Show two or three arms before the body. Confused with other dark brittle stars.

### 7. Day octopus, *Octopus cyanea*. New line, question settled

- **Was:** "It hunts by day, and changes its colour and pattern to match whatever is under it."
- **Line:** "Busiest early and late in the day. It changes its colour and pattern to match whatever is under it."
- **Day or night: settled.** At Lizard Island it was active in the early morning and evening, and quiet in its den at midday and at night [TP2]. Other pages say it hunts by day [TP4, TP25], mostly at dawn and dusk [TP6]. A pair was filmed hunting in the late afternoon at Watson's Bay, Lizard Island [TP9]. So "by day" is right for the notebook, and "dawn and dusk" is when it is best.
- **Place:** It had dens on the shallow flat in front of the research station [TP2]. 66 records, seven of them in 2 m or less.
- **Shy, and how it hides:** It keeps a den in a crack or under a ledge. At rest it raises just its head and eyes out of the door to look round [TP2].
- **Size:** Body up to 16 cm, arms 80 cm or more [TP6].
- **Danger:** It can bite, as any octopus can (general knowledge). **Law:** No octopus limit found in the state's list [L5].
- **To draw:** Sturdy, with fairly short, thick arms. Mottled brown and cream, skin that can go rough or smooth, and raised eyes. The ornate octopus is slimmer, redder and spotted white.

### 8. Epaulette shark, *Hemiscyllium ocellatum*. New line, more by day

- **Was:** "...can last the night in a pool with hardly any air left in the water."
- **Line:** "It walks on its fins, and can live for hours in a pool with hardly any air left in the water."
- **Why:** It lasts about three and a half hours with very little oxygen [TP12]. With none at all, one page says an hour [TP12] and another two [TP6]. A whole night is more than any of them says.
- **Place:** Shallow reef and tide pools [TP6, TP12]. Common on the flat at Low Isles, "very sleepy" and easily caught [TP1]. 32 records.
- **Day or night:** Likelier after dark: most active at dusk and night [TP7], or dusk and dawn, and it feeds at low tide [TP12]. The daytime weight should go up from 0.15 to about 0.5.
- **Bold or shy:** Bold. It is docile and easy to approach [TP12]. The page has it shy, which should change.
- **Size:** 70 to 90 cm, at most 107 cm [TP6].
- **Danger:** Harmless, may nip if held [TP12]. **Law:** One shark or ray per person [L5].
- **To draw:** Long, slim and cream to brown, with scattered dark spots and one big black spot ringed in white behind each front fin. More than half its length is tail. The speckled carpet shark has small dark spots just behind the big one [TP7].
- **A gift for the region:** The first one ever described by science was a 35 cm male, and it is listed as caught near Cooktown [TP6]. An excerpt from another database gives no place, only "the South Sea", so check before leaning on it.

### 9. Reef stonefish, *Synanceia verrucosa*. Keep

- **Line, unchanged:** "The most venomous fish there is. It lies as still as a rock until something swims past its mouth." True [TP5, TP8].
- **Place:** Reef flats, and small pools at low tide [TP5]. 25 records. Low Isles had stonefish too, recorded under the name of the estuary species [TP1].
- **Day or night:** Either. No page gives a time, and it hardly moves.
- **Size:** Usually 27 cm, up to 40 cm [TP5].
- **Danger:** The worst here. Thirteen spines along the back. No deaths are recorded in Australia since Europeans came [TP8].
- **Law:** No special rule found. It may count as a scorpionfish under the five rule: not checked.
- **To draw:** A lump of brown or grey rock with patches of yellow, orange or red, and an upturned mouth. The eyes sit either side of a deep dip. On the estuary stonefish they sit up on a ridge [TP8].

### 10. Blue sea star, *Linckia laevigata*. Better line

- **Was:** "It crawls along at about eight centimetres a minute." That figure was read only on Wikipedia [TP6].
- **Line:** "It crosses open sand ten or twenty times faster than it walks on the reef."
- **Why:** Measured at Lizard Island itself [TP20].
- **Place:** Common at Low Isles, lying out in full sun [TP1]. Rocks and rubble from the shallows down [TP4]. 194 records.
- **Day or night:** Either. It stays in the open by day. No page speaks of night.
- **Size:** Arms about 11 cm at Lizard Island [TP20]; up to 30 or 40 cm across [TP4, TP6].
- **Danger:** None. **Law:** Five rule.
- **To draw:** Royal blue on this reef [TP21], five round-ended arms like fingers and a very small middle. The similar *Linckia guildingi* has longer, thinner arms and is seldom blue [TP21].

### 11. Peacock mantis shrimp, *Odontodactylus scyllarus*. Swap it for the purple-spotted mantis shrimp, *Gonodactylus smithii*

- **Why swap:** A specialist's list puts the peacock at 3 to 40 m, usually 10 to 30 m, active day and night [TP15]. It has nine records here, none in 2 m or less. SeaLifeBase does say it reaches the shore [TP4], so it isn't impossible, only a poor fit. The "fastest punch ever recorded" line also rests on Wikipedia alone.
- **Line for the new one:** "At low tide it often leaves its hole to hunt in very shallow water." [TP15]
- **Place:** Reef flats, commonest low between the tide marks [TP15]. 105 records in every month, five of them in 2 m or less.
- **Day or night:** Day [TP15]. Wikipedia says it can be active at either [TP6].
- **Size:** Up to 9 cm [TP4, TP15]. **Hides:** burrow. **Shy.**
- **Danger:** It strikes hard with its claws [TP6]. Don't put a finger near it. **Law:** No special rule found.
- **To draw:** Dark green, with yellow paddles by the feelers, red clubs, and a purple spot in a white ring on each arm [TP15]. Eyes on stalks. Plainer than the peacock, but the purple spot is a mark no other animal here has.
- **If Andy would rather keep the peacock:** Leave it as the rarest thing in the outer pool, and change its line.

### 12. Starry moray, *Echidna nebulosa*. Keep

- **Line, unchanged:** "It hunts crabs after dark, and has been seen leaving the water to eat one." True. It is nocturnal and eats mainly crabs and shrimps [TP5]. It has been seen leaving the water for crabs [TP14], and in a laboratory it swallowed food on land [TP24].
- **Place:** Reef flats between the tide marks [TP5, TP13], the far northern Great Barrier Reef included [TP13]. 11 records.
- **Day or night:** Night [TP5].
- **Size:** Usually 50 cm, up to 1 m [TP5].
- **Danger:** It can bite, as any moray can (general knowledge). **Law:** Five rule.
- **To draw:** White, with two rows of black star-shaped blotches, yellow spots inside them, a blunt white snout and yellow nostrils [TP13].

## Twelve more

### 13. Wedge sea hare, *Dolabella auricularia*. Sand pool

- **Line:** "A big slug the colour of weed and mud. Bother it, and it lets out a cloud of purple ink."
- **Place:** Reef flats, and large pools between the tide marks [TP4, TP11]. At Low Isles, where it was called the ink-fish [TP1]. 10 records. This is better evidence than entry 145 had when it left the sea hare out.
- **Day or night:** Night. By day it is under rocks [TP4].
- **Hides:** ledge. **Bold**, for a slug can't hurry. **Camouflaged**, extremely well [TP11].
- **Size:** Usually 12 cm, up to 40 or 50 cm [TP4, TP6].
- **Danger:** None found. **Law:** Five rule (sea slugs count as snails).
- **To draw:** A lumpy wedge, mottled green and brown, narrow at the head and cut off behind in a sloping round disc fringed with little bumps. The disc is what sets it apart from other sea hares.

### 14. Reef box crab, *Calappa hepatica*. Sand pool. Well hidden

- **Line:** "It folds its claws across its face. By day it is buried in the sand, all but its eyes."
- **Place:** Sandy, shelly bottom on reefs, from the shore down [TP4, TP6]. Prevalent in one part of the Low Isles flat [TP1]. 8 records.
- **Day or night:** Night. It comes up after dark to hunt shellfish [TP6].
- **Hides:** sand. **Shy**, and quick to bury itself again [TP6]. **Camouflaged.**
- **Size:** 4 to 8 cm across [TP4, TP6].
- **Danger:** Strong claws, made for breaking shells. **Law:** No special rule found.
- **To draw:** A domed, knobbly, sandy-grey half-circle with wide flaps that hide the legs, and two flat claws held up like a shield. By day, two eyes in the sand and nothing more.

### 15. Collector urchin, *Tripneustes gratilla*. Sand pool

- **Line:** "It grazes day and night, with bits of weed and shell stuck all over it."
- **Place:** Between the tide marks and below, in seagrass, rubble and coral [TP4]. One of the two most striking urchins at Low Isles [TP1]. 19 records.
- **Day or night:** Either: it grazes without stopping [TP6].
- **Hides:** stays. **Bold.** Not camouflaged, though half covered in scraps. The source says only "debris" [TP6]: weed and shell are my words for it.
- **Size:** 10 to 15 cm [TP6].
- **Danger:** None found, but it is spiny. **Law:** Five rule.
- **To draw:** A fat dark ball with short white or orange spines [TP6]. Short spines and litter tell it from the long-spined urchin.

### 16. Christmas tree worm, *Spirobranchus corniculatus*. Coral pool. Has a gap

- **Line:** "One worm, two fans. It pulls them in and shuts the door behind it."
- **Why it's true:** It has two spiral crowns, and a plug that closes the tube after it [TP6, TP10].
- **Place:** In living coral in the Low Isles pools, with fans of deep blue and scarlet [TP1]. Photographed at Lizard Island [TP10]. 71 records. SeaLifeBase gives 3 to 30 m [TP4], so it may be a deep pool animal more often than a shallow one.
- **Day or night: the gap.** Nothing I read gives a time.
- **Hides:** shuts. **Shy**: an excerpt says a shadow makes it duck.
- **Size:** The fans are 1 to 2 cm high (general knowledge); the body is about 4 cm [TP6].
- **Danger:** None. **Law:** No special rule found, but it lives in coral, which nobody may take.
- **To draw:** A pair of tiny bottle-brush trees standing on a lump of coral, blue, scarlet, yellow or white. Draw several at once. Nothing else here looks like it.
- **Name:** The Low Isles survey calls it *Spirobranchus giganteus*. The Australian Museum uses *S. corniculatus* for the ones at Lizard Island, and found that three supposed species there were one [TP10].

### 17. Glass anemone shrimp, *Ancylocaris brevicarpalis*, on a carpet anemone. Coral pool. Well hidden

- **Line:** "You can see right through it, all but its spots. Two of them will share one anemone."
- **Place:** Common with big anemones at Low Isles [TP1]. 23 records, seven of them in 2 m or less. The giant carpet anemone, *Stichodactyla gigantea*, sits in about 8 cm of water at low tide [TP6], and has 16 records.
- **Day or night:** Either. It lives on the anemone.
- **Hides:** stays. **Bold**, and **camouflaged** by being see-through. Let the anemone be plain to see and the shrimp be the find, as with the stonefish.
- **Size:** 1.5 to 2.5 cm [TP6]. The anemone is up to 50 cm across [TP6].
- **Danger:** The anemone's tentacles stick and can sting. **Law:** No anemone may be taken [TP28].
- **To draw:** A frilly brown or green carpet of short tentacles. On it, a clear shrimp with white patches and orange spots ringed in black on the tail.
- **Not the clownfish:** It lived in pools at Low Isles [TP1], but its page says it avoids shallows that dry out [TP6].

### 18. Tiger cowrie, *Cypraea tigris*. Coral pool. Has a gap

- **Line:** "It covers its shell with a soft skirt of its own, and pulls the skirt in when it is frightened."
- **Place:** Very common on the flat at Three Isles, just north of Cooktown, in 1928 and 1929 [TP1]. At Low Isles it had grown scarce because people collected it [TP1]. 22 records. Now often found deeper [TP4]. This is better evidence than entry 145 had.
- **Day or night: the gap.** Sources disagree. One says active by day [TP4]. Another says most cowries hide by day but big ones graze in daylight [TP32]. Kept at either.
- **Hides:** shuts, by drawing in the skirt. **Bold.**
- **Size:** Usually 9 cm, up to 15 cm [TP4].
- **Danger:** None. **Law:** Five rule.
- **To draw:** A glossy egg, white with dark brown spots, and a flat toothed slit beneath. The skirt is covered in white-tipped pins [TP6]. Draw it half covered. The shell's colours are general knowledge.
- **If it won't do:** The ringed cowrie, *Monetaria annulus*, has 46 records. It hides under rocks in tide pools by day and comes out at night [TP33]. It is 3 cm long, with a gold ring on its back. Better sourced, harder to see.

### 19. Ornate octopus, *Callistoctopus ornatus*. Deep pool. After dark only

- **Line:** "It hides all day. After dark it feels down every hole in the pool for crabs."
- **Place:** The strongest evidence in this file. At Lizard Island thirty were found in a patch 20 by 100 m, over three night low tides with no moon, nearly all of them at the pools [TP2]. Only 3 GBIF records, for few people look at night.
- **Day or night:** Night. Divers at the same spot never once saw it by day [TP2].
- **Hides:** ledge. It seals itself into a hole in the rubble by day [TP4, TP6]. **Shy.** Not camouflaged when hunting.
- **Size:** Arms up to 1 m, about six times its body [TP6]. The Lizard Island ones were small and slim [TP2].
- **Danger:** It can bite, as any octopus can (general knowledge). **Law:** No limit found.
- **To draw:** Slim and brick red to pink, with very long thin arms, white spots in pairs down each arm and white dashes on the body. Fan the arms out across the whole pool.
- **Name:** The Lizard Island paper calls it *Octopus ornatus*, and Wikipedia now files it under *Pinnoctopus*.

### 20. Blue-spotted ribbontail ray, *Taeniura lymma*. Deep pool

- **Line:** "It follows the rising tide over the sand to feed, and shelters under a ledge when the water drops."
- **Place:** Reef shallows from 0 to 20 m [TP5]. Common on the Low Isles flat [TP1]. 96 records in every month, five of them in 2 m or less.
- **Day or night:** Likelier after dark, when small groups go up on the flats to feed [TP6]. By day it is under its ledge.
- **Hides:** ledge. **Shy**: it swims off when people come near [TP12].
- **Size:** Up to 35 cm across and about 70 cm long [TP5, TP6].
- **Danger:** One or two venomous spines on the tail, painful, used only if it is stepped on or cornered [TP12]. **Law:** One shark or ray per person [L5].
- **To draw:** A yellow-brown oval with bright blue spots, big raised eyes, and a thick tail with a blue stripe down each side. The bluespotted maskray has a kite-shaped body.

### 21. Long-spined urchin, *Diadema setosum*. Deep pool

- **Line:** "The orange ring on top isn't an eye. It is the other end."
- **Why it's true:** The ring goes round its bottom, and people often take it for an eye [TP6].
- **Place:** Fairly common in the Low Isles pools, sometimes in colonies that stayed put for months [TP1]. 19 records.
- **Day or night:** Either. It goes into cracks when the light is strong [TP4].
- **Hides:** stays. **Bold.**
- **Size:** Body up to about 7 cm, and the spines are far longer [TP6].
- **Danger:** The spines are sharp, mildly venomous and snap off in the skin [TP6]. **Law:** Five rule.
- **To draw:** A black ball bristling with long, needle-thin black spines. Between them, five white dots and a small orange ring at the top.

### 22. Cushion star, *Culcita novaeguineae*. Outer pool

- **Line:** "A young one is flat, with five arms. As it grows it fills in, until it looks like a cushion."
- **Place:** Lies exposed on the Low Isles flat, less often than the blue star [TP1]. Usually the reef edge, 1 to 20 m [TP4], which suits the outer pool. 26 records.
- **Day or night:** Moves and feeds mostly at night, in two student studies from Moorea [TP23]. It can't hide, so it is there by day too.
- **Hides:** stays. **Bold.**
- **Size:** Up to 30 or 40 cm across [TP4, TP6].
- **Danger:** None. **Law:** Five rule.
- **To draw:** A fat five-sided cushion with hardly any arms, mottled brown, orange, yellow or green. Five grooves meet underneath. Nothing else here has that shape.

### 23. Persian carpet flatworm, *Pseudobiceros bedfordi*. Outer pool. A rare find. Has a gap

- **Line:** "A flat worm that can swim. It ripples its whole body to do it." [TP6]
- **Place:** Under boulders at the reef crest, and under ledges lower down. Common at Heron Island [TP22]. 84 records here, in ten months of the year. **The gap:** no page puts it in a pool, only at the edge of the reef. That is where the outer pool is.
- **Day or night:** Either. Its kind is active by day and by night, and this one was now and then seen swimming off the reef crest by day [TP22].
- **Hides:** ledge. **Shy.** Not camouflaged at all.
- **Size:** 3 to 10 cm [TP22].
- **Danger:** None found. Don't touch: flatworms tear (general knowledge). **Law:** No special rule found.
- **To draw:** A thin frilled ribbon, black or dark brown, crossed by pink streaks and dusted with bright yellow dots. Two small ears at the front. Easily the brightest thing in the outer pool.

### 24. Red-eyed crab, *Eriphia sebana*. Outer pool. Has a gap

- **Line:** "One claw is bigger than the other. It uses the big one to crack open snails and hermit crabs."
- **Place:** Cracks in the rock between the tide marks, 0 to 6 m [TP4]. In the crevices at Low Isles [TP1]. **The gap:** only two records in the box, though 142 in Queensland.
- **Day or night:** Night, and aggressive [TP4].
- **Hides:** ledge. **Shy.**
- **Size:** Up to 8 cm across [TP4].
- **Danger:** It pinches, and it is poisonous to eat [TP4]. **Law:** No special rule found.
- **To draw:** A thick oval crab with a bumpy shell, spines along the front edge and one heavy claw [TP4]. Red eyes, as its name says, on a brown to purple-brown body. The body colour is general knowledge: draw it from photographs. The eyes tell it from other reef crabs.

## Left out, and why

- **Blue-ringed octopus:** The four found in Watson's Bay, Lizard Island, were in 12 to 22 m [TP2]. The box has ten records of blue-ringed octopuses, none of them named as the species said to live on reef flats.
- **Decorator crab, *Camposcia retusa*:** 8 records. I found no page I could read that puts it on a reef flat.
- **Banded coral shrimp and Spanish dancer:** Nothing found that is better than entry 145 had.
- **Shrimp gobies:** Of the two I checked, one usually lives in 10 to 25 m and the other in 2 to 43 m [TP5].
- **Good reserves:** The giant chiton, *Acanthopleura gemmata*, hides by day, feeds at night and was "astonishingly abundant" at Low Isles [TP1]; 17 records. The rippled rockskipper, *Istiblennius edentulus*, lives in the top metre and jumps from pool to pool [TP5, TP13]; 34 records, but no page gives its hours.

## The gathering list

### What may be gathered by hand in a yellow zone

- **Limited collecting is allowed without a permit** [L1, section 2.4.3]. It means taking by hand, or with a hand-held tool that has no motor, air or hydraulics [TP28, section 19].
- **Never:** giant clams, helmet shells, triton shells, corals and anemones [TP28].
- **No more than five of any one kind** of snail (spider conch, trochus and cowries among them), sea star, urchin and so on [TP28, section 17].
- **For the rest, Queensland's own limits apply** [TP28, section 17].
- **The ground that dries at low tide** is mostly the state's marine park, not the Commonwealth's. The state plan follows the same rules in its yellow zones [TP29].
- **Crab pots:** four at most in a yellow zone [L2].

So yes, the player could legally pick up a few shells. I would still not let them. The pools teach "look, don't touch", and a shell to pick up beside them says the opposite.

### Recommended: six, none from the pools

| Creature | How | Where | Rule [L4, L5] | Records | Why |
| --- | --- | --- | --- | --- | --- |
| Giant mud crab, *Scylla serrata* | Pot | Creek | Males only, 15 cm, 7 | 17 | Already in. The creek's own prize |
| **Blue swimmer crab**, *Portunus armatus* | Pot | Sandy river mouth and beach | Males only, 11.5 cm, 20 | 13 | Comes in from the reserves. Likes flat sand and mud from the tide line to 50 m [TP4, TP6] |
| Painted rock lobster, *Panulirus versicolor* | Hand, by night | Reef edge | 5 lobsters of all kinds. None with eggs or tar spots | 20 | Already in. Hides in cracks by day, out at night [TP4] |
| **Ornate rock lobster**, *Panulirus ornatus* | Hand, by night | Shallows by the river mouth and reef | As above, and a 9 cm shell or 11.5 cm tail | 11 | Comes in from the reserves. Usually 1 to 8 m, often near river mouths [TP4] |
| Broadclub cuttlefish, *Sepia latimanus* | Jig, by day | Reef edge | 50 squid and cuttlefish in all | 72 | Already in. 8 to 55 m [TP4], so from the boat and not the flat |
| **Bigfin reef squid**, *Sepioteuthis lessoniana* | Jig, at night | Wharf | As above | 8 | New. Active at night in the shallows, and drawn to lights [TP4, TP6]. A good reason to stand on the wharf after dark |

Tar spots are packets of sperm on a mated female. A live rock lobster may not be kept [L5], so it goes in the pot or on ice at once.

**Take off the list:** the day octopus and the lollyfish, because they are pool animals and nothing in a pool is taken. Trochus too: it lives on the same flat. Its limit in the marine park is five, not the 20 in the state's list.

**Leave in reserve:** the spider conch. It has 52 records and is legal at five each, but it is a flat animal and the same argument applies. If the region needs a seventh, it is the one.

**Not checked:** whether the wharf's own rules allow jigging for squid. The dossier's note on the wharf is about spearfishing [L4].

## Design notes

1. **Night should be the richer visit.** More of these animals move after dark, and the best evidence here is for a night flat full of octopuses. A night low is worth staying up for.
2. **Let the brittle star tell the time.** It sweeps the surface as the tide comes back. That could be the player's sign that the pools are about to close.
3. **Let the day octopus peek.** At a midday low, show only its eyes at the den door. Early and late, let it come right out.
4. **The clam should half close after dark**, not vanish. It can't leave, so its night weight goes up from 0.15 to about 0.5.
5. **The pools are very shallow.** The real ones ran from puddles to a few metres across, and were at most 15 to 20 cm deep, over coral sand and rubble [TP2]. The deep pool should be the odd one out.
6. **Too many that never hide?** Seven of the 24 stay in sight: lollyfish, two urchins, two stars, stonefish and anemone shrimp. Two of them are hard to spot. If a visit feels easy, make the other five a little less likely.
7. **Danger is the reason to only look.** The cone, stonefish, ray, long-spined urchin, moray and red-eyed crab can all hurt someone. The rule needs no lecture.
8. **Easy first finds:** lollyfish, blue sea star, triggerfish, clam, collector urchin, hermit crab.
9. **The last ones:** box crab, anemone shrimp, stonefish, flatworm. For someone who only plays by day, the ornate octopus and the moray too.

## Questions for Andy

Both answered yes, as recommended (`docs/DECISIONS.md` entry 147).

1. **Which mantis shrimp?** I recommend the purple-spotted one: it is true to a pool at low tide, but small and green. The peacock is the showpiece, and it is really a deeper animal.
2. **Nothing gathered from the flat at all?** I recommend yes, which keeps the spider conch and trochus out.

## Second pass

Every line, and every day or night claim, was read again against the source's own text. The lines and the clock claims held. These did not, and are corrected above:

- **Red-eyed crab:** I had called its shell smooth, from its common name. The source says it is covered in bumps.
- **Epaulette shark:** I had given one figure for life with no oxygen. The sources give two, an hour and two hours.
- **Blue-ringed octopus:** I had left out that the box holds ten records of them. None is named as the reef flat species.
- **Starry moray:** "It can bite" was credited to a page that doesn't say so. Now marked as general knowledge.
- **Shrimp gobies:** One of the two lives shallower than I had said.
- **Brittle star:** The address of the Kenyan paper was wrong by a digit.

What stays unproven: a time of day for the hermit crab, Christmas tree worm and stonefish, and any pool record for the flatworm. The brittle star's burst of sweeping, the worm's flinch at a shadow, and the lollyfish's lack of a daily pattern rest on search excerpts.

## Corrections for the dossier and sources.md

Not made: those files are not mine to change.

- **`dossier.md`, open question on yellow zones** ("More limits sit in another section that was not checked"): checked. See above.
- **`dossier.md`, "Other creatures" table:** drop the day octopus, trochus and lollyfish. Add the blue swimmer crab, ornate rock lobster and bigfin reef squid.
- **`dossier.md`, trochus:** 8 to 12.5 cm is right, but the limit is five in the marine park.
- **`dossier.md`, rock lobster:** also none with tar spots, and none kept alive. The ornate has a size limit.
- **`dossier.md`, octopus row of the tide table** ("In pools and dens at low water", marked M): now sourced for both octopuses [TP2].
- **`sources.md`, "FishBase refused every page (403)":** the mirror at fishbase.se could be read on 25 December 2026. So could sealifebase.se.
- **`sources.md` [L2]** is the 2019 text of the regulations. The current one is compilation 12 [TP28]. Sections 17, 19 and 30 say the same in both, for everything used here.
- **`src/toys/tide/animals.ts`:** four pages marked "(summary)" have now been read: the octopus blog [TP9], Fishes of Australia [TP13], the Oregon Coast Aquarium [TP14] and the sea star page [TP21]. The clam's two unread pages are replaced [TP16, TP17]. Four still can't be read: the two Australian Faunal Directory pages, the Western Australian Museum and the Queensland Museum. Drop them.

## Pages worth saving by hand

These refuse automated reading. In order of use:

1. [Lizard Island Field Guide](https://lifg.australian.museum/), Australian Museum. Photographs and notes for nearly every animal here, from the right island.
2. [Oak and Scheibling 2006](https://doi.org/10.1007/s00338-006-0089-6), on the brittle star and the tide.
3. The University of Queensland's Great Barrier Reef Invertebrates sheets, https://www.gbri.org.au. Closed for maintenance in December 2026. Its hermit crab sheet may fill that gap.
4. [Western Australian Museum, white-spotted hermit crab](https://museum.wa.gov.au/online-collections/node/76267).
5. [Queensland Museum, peacock mantis shrimp](https://collections.qm.qld.gov.au/topics/240/peacock-mantis-shrimp), only if the peacock stays.

## Sources

Accessed 25 December 2026. **Read**, **Read in part** and **Search excerpt** mean what they mean in `sources.md`. "Abstract read" means only the paper's own summary was read.

- **[TP1]** Stephenson, T. A., Stephenson, A., Tandy, G., and Spender, M. (1931). The structure and ecology of Low Isles and other reefs. Great Barrier Reef Expedition 1928–29, Scientific Reports 3. [Internet Archive](https://archive.org/details/biostor-175057). Read in part: the pools, flats and animal lists. Old names used there: *Centrechinus* for *Diadema*, *Chiloscyllium ocellatum* for the epaulette shark, *Stoichactis kenti* for the giant carpet anemone, *Tridacna fossor* for the small giant clam.
- **[TP2]** Roper, C. F. E., and Hochberg, F. G. (1988). Behavior and systematics of cephalopods from Lizard Island, Australia. Malacologia 29(1), 153–193. [Internet Archive](https://archive.org/details/biostor-246277). Read in part: both octopuses, their pools and the blue-ringed octopus.
- **[TP3]** GBIF occurrence counts, through its public API, in the same box as [S4]. Read.
- **[TP4]** SeaLifeBase species pages, by scientific name, for example [Holothuria atra](https://www.sealifebase.se/summary/Holothuria-atra.html). Read.
- **[TP5]** FishBase species pages, for example [Rhinecanthus aculeatus](https://www.fishbase.se/summary/Rhinecanthus-aculeatus.html). Read.
- **[TP6]** Wikipedia species pages, by scientific name, for example [Calappa hepatica](https://en.wikipedia.org/wiki/Calappa_hepatica). Also [Calappa](https://en.wikipedia.org/wiki/Calappa_(crab)), [Hermit crab](https://en.wikipedia.org/wiki/Hermit_crab), [Periclimenes brevicarpalis](https://en.wikipedia.org/wiki/Periclimenes_brevicarpalis), [Spirobranchus giganteus](https://en.wikipedia.org/wiki/Spirobranchus_giganteus) and [Orange clownfish](https://en.wikipedia.org/wiki/Orange_clownfish). Read.
- **[TP7]** Australian Museum. [Epaulette shark](https://australian.museum/learn/animals/fishes/epaulette-shark-hemiscyllium-ocellatum/). Read.
- **[TP8]** Australian Museum. [Reef stonefish](https://australian.museum/learn/animals/fishes/reef-stonefish-synanceia-verrucosa-bloch-schneider-1801/). Read.
- **[TP9]** Australian Museum. [Octopus pair at Lizard Island](https://australian.museum/learn/news/blog/news-from-lirs-octopus-pair-at-lizard-island/). Read.
- **[TP10]** Australian Museum. [Christmas tree worms](https://australian.museum/learn/news/blog/amri-exploring-the-diversity-of-christmas-tree-worms/). Read.
- **[TP11]** Rudman, W. B. (1999). [Dolabella auricularia](http://www.seaslugforum.net/find/dolaauri). Sea Slug Forum, Australian Museum. Read.
- **[TP12]** Florida Museum. [Epaulette shark](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/epaulette-shark/) and [bluespotted ribbontail ray](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/bluespotted-ribbontail-ray). Read.
- **[TP13]** Fishes of Australia. [Starry moray](https://fishesofaustralia.net.au/home/species/3089) and [rippled rockskipper](https://fishesofaustralia.net.au/home/species/1913). Read.
- **[TP14]** Oregon Coast Aquarium. [Snowflake moray](https://aquarium.org/animals/snowflake-moray/). Read.
- **[TP15]** Caldwell, R. Roy's list of stomatopods. University of California Museum of Paleontology. [G. smithii](http://ucmp.berkeley.edu/arthropoda/crustacea/malacostraca/eumalacostraca/royslist/species.php?name=g_smithii) and [O. scyllarus](http://ucmp.berkeley.edu/arthropoda/crustacea/malacostraca/eumalacostraca/royslist/species.php?name=o_scyllarus). Read.
- **[TP16]** Land, M. F. (2003). The spatial resolution of the pinhole eyes of giant clams (*Tridacna maxima*). Proceedings of the Royal Society B 270, 185–188. [PMC1691229](https://pmc.ncbi.nlm.nih.gov/articles/PMC1691229/). Abstract read.
- **[TP17]** Wilkens, L. A. (1986). The visual system of the giant clam *Tridacna*: behavioral adaptations. Biological Bulletin 170, 393–408. [Internet Archive](https://archive.org/details/biostor-10039). Read in part.
- **[TP18]** Peculiar molting behavior of large hermit crabs (2022). Pacific Science 76(2). [doi 10.2984/76.2.7](https://doi.org/10.2984/76.2.7). Abstract read.
- **[TP19]** Oak, T., and Scheibling, R. E. (2006). Tidal activity pattern and feeding behaviour of the ophiuroid *Ophiocoma scolopendrina* on a Kenyan reef flat. Coral Reefs 25, 213–222. [doi 10.1007/s00338-006-0089-6](https://doi.org/10.1007/s00338-006-0089-6). Search excerpt.
- **[TP20]** Thompson and Thompson (1982). Movement and size structure in a population of the blue starfish *Linckia laevigata* at Lizard Island. [doi 10.1071/MF9820561](https://doi.org/10.1071/MF9820561). Abstract read.
- **[TP21]** Solitary Islands Underwater Research Group. [Linckia laevigata](https://www.surg.org.au/species/linckia-laevigata-linnaeus-1758/). Read.
- **[TP22]** Newman, L. J., and Cannon, L. R. G. (1994). *Pseudoceros* and *Pseudobiceros* from eastern Australia and Papua New Guinea. Memoirs of the Queensland Museum 37(1), 205–266. [Internet Archive](https://archive.org/details/biostor-105382). Read in part.
- **[TP23]** Two student papers on *Culcita novaeguineae* at Moorea: [Roberge 2000](https://doi.org/10.60950/bgtl.2000.8.roberge.p) and [Hawkins 2006](https://doi.org/10.60950/bgtl.2006.13.hawkins.sv). Abstracts read.
- **[TP24]** Snowflake morays, *Echidna nebulosa*, exhibit similar feeding kinematics in terrestrial and aquatic treatments (2021). Journal of Experimental Biology. [doi 10.1242/jeb.234047](https://doi.org/10.1242/jeb.234047). Abstract read.
- **[TP25]** Animal Diversity Web. [Octopus cyanea](https://animaldiversity.org/accounts/Octopus_cyanea/). Read.
- **[TP27]** World Register of Marine Species, used to match old names to new. Read.
- **[TP28]** Commonwealth of Australia. [Great Barrier Reef Marine Park Regulations 2019](https://www.legislation.gov.au/F2019L00166/latest/text), compilation 12, 14 October 2024 (F2024C01022). Read in part: sections 17, 19 and 30.
- **[TP29]** State of Queensland. [Marine Parks (Great Barrier Reef Coast) Zoning Plan 2004](https://www.legislation.qld.gov.au/view/whole/html/inforce/current/sl-2004-0240). Read in part: the yellow and estuarine zones.
- **[TP31]** Klinger and Johnson (1998), on when sea cucumbers feed at Heron Island. Search excerpt.
- **[TP32]** ProMare. [The box tiger cowrie](https://promare.org/maritime-library-the-box-tiger-cowrie/). Read.
- **[TP33]** Monaco Nature Encyclopedia, [Monetaria annulus](https://www.monaconatureencyclopedia.com/monetaria-annulus/?lang=en), and Solitary Islands Underwater Research Group, [Monetaria annulus](https://www.surg.org.au/species/monetaria-annulus-linnaeus-1758/). Read.
