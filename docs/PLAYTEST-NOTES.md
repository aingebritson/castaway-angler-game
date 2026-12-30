# Playtest notes

Things noticed while playing, to explore and maybe fix later. These are not yet decisions; when one is acted on, it moves to `DECISIONS.md` and comes off this list.

Each note says what Andy saw. Where it has been looked into, *Cause* says what the code does, and *Ideas* lists options for whoever takes it on.

## To explore

### Alaska
- **The lake's ice painting has a hole in it.** The castaway says they need an auger to get through the ice while a hole stands open beside a bucket, and the hole is there in the unsafe weeks too. *Ideas:* one more painting, the lake frozen with no hole. It could cover the unsafe weeks through content alone; for someone without an auger from 15 December to 20 March, the painting would also need to know about the auger (decision 149 has it follow the date only).
- **The ice goes from "too thin to stand on" on 14 December to "two feet thick" on the 15th.** *Ideas:* soften the second line. Only someone there on both days would notice.
- **Everywhere else in Alaska is summer all year.** Homer in December has lupins and green banks. Only the lake has a winter painting. *Ideas:* winter paintings for Homer, the Spit, the Bay, Anchor Point and the Kenai. Andy to decide after playing a while.
- **Marlys's errands can cost a player a year.** Found while looking into why the nearshore stayed shut (decision 190). Her second needs a day when the sockeye count is over 20,000, which in 2027 starts about 12 July, and her fourth has to be done by 22 July. Miss that and it is next July. In a late year, such as 2030, there are only a few days between the two. *Ideas:* give the fourth errand to the end of July, with its lines to match. Settle it before July.
- **King salmon are open all year off Anchor Point, and Alaska shuts them there from 1 May to 15 August.** Found while opening the nearshore to either skiff. The region's dossier has the rule: summer kings are closed north of Bluff Point. *Ideas:* no kings in the nearshore in those months. Settle it before May, along with Marlys's dates; her last errand takes any salmon, so pinks and silvers still count in July.

### Rio Negro
Found while checking every place for a painting that disagrees with its water, not in play.
- **The Flooded Forest at low water.** The map closes it when the water goes low, but someone already standing there can go on fishing, in front of the flooded painting.
- **The Island Lagoon at low water.** Its text says it is cut off then, but the lagoon mouth can still be fished and the painting does not change.

### Art
- **Moving sighting silhouettes look janky.** The dolphin is the worst. Underwater sightings are less bad but still not great. Turns and the dolphin's roll are now smoothed (decision 87). Look again in play; if they still jar, the next step is painted art for the moving shapes, or showing only a splash or wake for dolphins.

### Tide pools
A round on the tide page (`tide.html`, version 0.2.0, decisions entry 145), waiting for Andy to play it. Tap a pool at low water, and use "Next low" to go from one to the next.

- **Is looking into a pool fun with one thumb?** Holding still, seeing something come out, tapping it. *No:* tide pooling goes, and nobody sources or paints 24 animals.
- **Do the blanks make you want the next low tide?** *No, but looking is fun:* the pools stay as something to do at low water, with fewer animals and no page to fill. *Yes to both:* the pools go into the reef's plan.
- **Is the wait right?** Animals take 2 to 7 seconds to come out. *Too long or too quick:* the times are one number for each animal.
- **Is one or two in a pool enough?** Three or four are out across the whole flat at each low. *Too empty:* more at each low, which fills the notebook sooner.
- **Do the hints on the blanks help, or give too much away?** They say where an animal is likeliest, such as "Deep pool, after dark". *Too much:* they become plain question marks.
- **Did any tap on an animal not count?** *Yes:* that is a fault, so say which animal and what your thumb did.

### Sound
The sound trial (`sound.html`, version 0.1.0, decisions entry 148), waiting for Andy to listen. Turn silent mode off, go through it once on the phone's own speaker and once on headphones, mark each new sound, and paste what "Copy my notes" gives.

- **Are the new sounds better than the old, taken together?** *Yes:* the full pass goes ahead, over all 24 places and every effect. *No:* free recordings, or the sound stays as it is.
- **Which are bad?** Each one marked bad gets another try in code, or a free recording. *Likeliest:* the bird on the beach (14), the waves (14 and 15), craft (24) and the page (25).
- **Can you tell a nibble from a bite without looking,** with a place playing? *No:* they are pushed further apart before anything else.
- **Does a place still sound right after five minutes?** *It repeats or grates:* longer waits, more takes, or fewer things calling.
- **Is a place too quiet or too loud** under the other sounds? One number for each place sets it.
- **String or wood for the tunes** (18 to 21)? The one you pick becomes the game's.
- **Should the game have music at all** (26)? *Yes:* a few quiet pieces, with a switch to turn them off. *No:* none, and the places speak for themselves.
- **Did anything stop, stutter or stay silent?** Say what you had just done, such as taking a call or locking the phone.

## Working well (keep)
- **The economy at the port.** No real complaints after playtesting; leave prices and earnings alone when reworking the port's pacing.
- **Fish tire.** At first you can only hold them on the line, but keep at it and they tire until you can reel them in. It's a neat trick; don't lose it in any fight tuning.
- **Ice fishing.** A little boring, but it gives you something to do in winter.
