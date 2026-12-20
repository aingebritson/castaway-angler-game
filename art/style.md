# Style bible: field-guide watercolour

Chosen on 17 November 2026 from the Rocky Point bake-off (`art/bakeoff/README.md`). Scores out of 40: field-guide watercolour 35, bold-outline cartoon 34, gouache storybook 28. Watercolour won on species accuracy, on repeatability and on being the one Andy likes looking at. It tied with cartoon on clean cut-outs and lost to it on reading small, consistency and tinting.

`npm run art:prompts` reads the text blocks under **Prompt blocks** below and builds every asset's prompt from them. Edit the blocks here, never in `art/prompts.md`.

## The look in one paragraph

A naturalist's plate drawn with cartoon economy. Transparent washes, a fine dark ink line of one weight around every shape, and no more detail than the shape needs to read. The anatomy is exact; the brushwork is not. Shapes are clean enough to read at 32 px, and the colours are light enough to keep their detail under the game's night tint.

## Reference images

Upload two or three of these at the start of every batch conversation, chosen from **Which references to upload** below. Not all six: image models copy content from references as well as style.

| File | Shows | Status |
| --- | --- | --- |
| `art/reference/specimen__albula-vulpes.png` | Specimen: a slender silver fish, faint markings, exact fins | From the bake-off |
| `art/reference/item__stone-knife.png` | Item: a three-quarter view of a small hand-made object | From the bake-off |
| `art/reference/specimen__abudefduf-saxatilis.png` | Specimen: a deep-bodied fish with bold bars, to show strong markings in this style. Its sixth bar, on the tail stem, is drawn as dark as the others; on the real fish it is faint or missing | Done, 18 November 2026 |
| `art/reference/specimen__panulirus-argus.png` | Specimen seen from above: an invertebrate (spiny lobster), to fix how shells, legs and antennae are drawn | Done, 18 November 2026 |
| `art/reference/scene__rocky-point-v2.png` | Scene: the third Rocky Point, now in the game and the reference for scenes. Black basalt, a straight horizon, water deepening evenly from pale shallows to deep blue, and real tide pools where the tap spot is | Done, 18 November 2026 |
| `art/reference/portrait__alvarez.png` | Portrait: Mr Alvarez, the reference for people. The second version: clean even line, flat washes and a few lines for age, after the first came out too painterly (fine wrinkles, a sketchy beard) and in a wool jacket. Its face is rounder and softer than the specimens; push back if later portraits drift further toward storybook | Done, 25 November 2026 |

## Which references to upload

| Making | Upload | Why |
| --- | --- | --- |
| Side-view fish | bonefish + sergeant major | Faint and bold markings side by side, so the model sees that marking strength varies by species |
| From-above animals (crabs, lobster, rays, turtle, octopus, conch, manatee) | lobster + bonefish | The lobster sets the top-down view, legs and shell; the bonefish adds line and wash without pulling toward a side view |
| Items | stone knife + bonefish | The knife sets the three-quarter view and icon scale. Never the scene |
| Scenes | Rocky Point + bonefish | Rocky Point sets palette, depth and layout; the bonefish keeps the ink line crisp, which drifted on the second Rocky Point |
| Portraits | Alvarez + bonefish | Alvarez sets the framing and the warmth; the bonefish pulls the rendering back toward clean washes and an even line. Say "don't copy his face, cap or clothes": each person's `visualNotes` describes them |
| Maps | Rocky Point + bonefish | Rocky Point sets the palette and how water deepens; say "paint a chart seen from above, not a view" or it comes back as a shoreline |
| Rod in hand | stone knife + bonefish | The knife sets how a hand-made object is drawn and its icon-like clarity; the bonefish keeps the line crisp |

- **Say what the references are for**, before the first prompt: "Match the ink line and watercolour washes of these images; don't copy their subjects or composition." For scenes, add "match the style of the Rocky Point image, not its layout", or every scene comes out as a rocky shore with tide pools.
- **One conversation per batch of one asset type**, for example the reef fish. Upload once, then paste the prompts in turn.
- **Start a fresh conversation when the style drifts**: heavier outlines, more saturated colour or a cleaner digital finish. Upload the references again and carry on.
- **When words fail, upload a photo.** The green turtle came back with the wrong scute pattern three times, however exactly the prompt spelled out the count. One photo of a real green turtle seen from above fixed it first time. Add it as a third reference and say what it is for: "Use the photo only for the shell pattern and anatomy; keep the style of the other images." Keep these photos out of the repo.
- **Check for borrowed details** before keeping an image: bars from the sergeant major on a plain fish, the bonefish's snout on another species, extra legs on a crab. Image models also borrow from a better-known relative: the first blackfin tuna came with the yellowfin's bright yellow finlets.

## Rules from the bake-off

- **ChatGPT for everything.** Midjourney's watercolour drifted toward realism and lost the ink line. Each scene still gets a short Midjourney prompt for a second try. Midjourney gives the most weight to its first words, ignores long instructions and misreads "do not", so its prompt is about 50 words with the reference images added as style references.
- **Scene layout follows the casting model.** Looking out to sea from the shore: the shallowest water is at the bottom of the frame, and it deepens with distance to the deepest blue at the horizon. Every bake-off scene got this wrong, so each scene prompt now spells it out.
- **Fit the data to the image, not the image to the data.** Image models ignore exact heights, so the prompt asks for a horizon about a third of the way down. Once a scene is ingested, set the top of its `waterPolygon` to the horizon's real height (Rocky Point is 0.23). The game measures its cast zones from that line, and moves tap spots in the same file if they miss.
- **Scenes come out too small.** ChatGPT's tallest frame is about 941 × 1672 (the river batch came at 852 × 1846); the target is 1290 × 2796. Upscale to 1290 wide before `art:ingest`, and keep anything important in the middle 80% of the width, because the phone crops the sides.
- **Markings stay as faint as the real fish's.** Image models darken and regularise bars. Reject a specimen whose markings would mislead.
- **No paper texture on cut-outs.** Specimens and items need a fully transparent background. The bake-off cut-outs came out clean, with no halo. Some later ones carry a near-invisible haze over the background (the first snook); `art:ingest` clears anything fainter than alpha 16, so that needs no regeneration.

## Island palette (Castaway Island)

Glass-green and turquoise shallows, ultramarine deep water, black volcanic rock, pale coral sand, palm and sea-grape greens. Accents: coral pink, orange and sea-fan purple, used sparingly. Set the Cayes palette at the first Cayes batch and add it here.

## River palette (Rio Negro)

Set from the first river batch, 29 November 2026. Blackwater: amber and see-through like strong tea in the shallows, deepening to near-black with mirror reflections; bright white sand; dense rainforest greens on the far bank; clear blue sky. Accents: weathered painted wood on the stilt houses (ochre yellow, rust red, faded sky blue) and the orange of fallen fruit. The far bank is the river's horizon: set the top of the `waterPolygon` where the far bank meets the water, not where the trees meet the sky, and at the rapids put it at the foot of the falls, since nobody casts above them.

## Alaska palette (Kachemak Bay)

Set before the first Alaska batch, December 2026; revise it from what that batch shows. Cold and clear, not the tropics: green-grey water near shore going to slate blue offshore; snow on the Kenai Mountains across the bay with glaciers running down toward the water; grey gravel beaches of rounded stones, dark spruce, pale cottonwood and white birch; a pale northern sky. The Kenai is glacier water: opaque milky turquoise, fast, with standing waves and seams, never clear. The Lake is still, dark and clear, with the trees reflected. Accents: rust red and faded blue on boats and sheds, orange raingear, red salmon. The sea scenes (Homer, the Spit, the Bay, Anchor Point) set the top of the `waterPolygon` at the far shore under the mountains, not the mountain tops. On the Kenai set it where the far bank meets the water. The Lake has two paintings, open water (`scene/the-lake`) and under ice (`scene/the-lake-ice`), which must share one view: set the line once, at the far shore, and check the hole in the ice sits in the water on the winter one.

## Workflow

1. `npm run art:prompts` writes `art/prompts.md` with a ready-to-paste prompt for every asset still on a placeholder.
2. Work in batches by region and asset type, one ChatGPT conversation per batch, with the references for that type uploaded first (see **Which references to upload**).
3. Specimens: compare each with two or three photos of the species. Check fin count and position, tail shape, mouth position and markings. Allow three to five attempts. For animals seen from above, count everything that comes in a set: a crab's walking legs (four a side), an octopus's arms (eight), a turtle's scutes (five down the middle, four a side). The first batch lost a leg, an arm and three scutes, and each looked right at a glance. When one fails, put the correct count in the species' `visualNotes` so the next prompt asks for it.
   Items: check crafted gear against its recipe, which the prompt now quotes. Image models draw shop-bought tackle (the first bamboo rod came with a reel, metal guides and a cork grip), and an item that is also a species must match its specimen (the first sand flea grew claws; it is the mole crab). The description is game text and the model reads it literally: the coconut float "shows a bite", so the first one had a bite taken out of it. Items in a series must differ by more than size: the ingest trims every icon to fill its square, so the small, medium and large steel hooks show the same size in the bag. Ask for a different shape or colour (the offshore and first big-game rods came out as near-copies). When one fails, put what it must and must not show in the item's `visualNotes` in `content/items.json`.
   Plants and fruit are species too: compare them with photos. The first jauari fruits came back scaly, like snake fruit; the real ones are smooth and egg-shaped.
   Flatfish: halibut, sole and most flounders are right-eyed, so with the eyed side showing the head points right. The prompts now say so for any species whose notes say right-eyed; check it anyway, and count the eyes (the first Hatch Cover had four). The starry flounder is left-eyed in Alaska.
   No writing: anything with paper on it (tickets, notes, labels) comes back with words unless its notes ask for lines that cannot be read. Never ask for a phone number or a name; the first ticket north invented a number in Homer's real exchange.
   Rods in hand: the game draws the top of the rod from the image's top-left corner, so nothing may hang off that end. The bamboo rod's loose line, which suits the item icon, was erased from the rod image by hand. A rod's in-hand painting takes `handNotes` when its icon's `visualNotes` would mislead it (the big-game icon has no reel; the rod in hand needs one).
4. Save to `art/inbox/` under the name the prompt sheet gives, then run `npm run art:ingest`.
5. Scenes only: set the top of the scene's `waterPolygon` to the horizon height in the image, and check the tap spots sit on the things they name. Where a zone is named for something painted, check it sits in that zone's band: after four casts the game shows each zone's name at the middle of its band. The first Drop painted its weed line so close to the horizon that the "Open blue" tag sat on the weed, and since the zones are tuned, the painting went back for an edit rather than the zones moving.
   Maps: check each pin sits on the place it names. The map fills a 1 : 1.05 panel with `object-fit: cover`, so a square painting loses a sliver at each side.
6. When a batch turns out especially well, swap its best image into the reference table above.

## Prompt blocks

### Style

```text
Simplified field-guide watercolour illustration for a cozy mobile fishing game, in the spirit of a naturalist's plate but with cartoon economy of detail. Transparent watercolour washes with a fine dark ink outline of one even weight around every shape, restrained natural palette, clean readable shapes, no fussy texture. Light from the upper left. No text, no lettering, no labels, no border, no frame, no signature, no drop shadow.
```

### Scene

```text
Tall portrait phone background, as tall and narrow as possible (the game shows it at 9:19.5). Paint edge to edge with no white paper margin. Keep anything important in the middle 80 percent of the width. No people, no animals, no boats, no fish. Neutral midday light with a clear sky; the game tints it for dawn, dusk and night.
```

### Midjourney scene

```text
Field-guide watercolour illustration with a fine dark ink line, naturalist's plate, clean simple shapes, bright Caribbean colours, clear blue midday sky. {subject}. {layout} --ar 6:13 --no text, people, boats, fish, border, white paper margin
```

### Specimen

```text
A single specimen, full body, side profile facing left, all fins extended and clearly visible, centred with margin around it. Landscape 1536 x 1024 on a fully transparent background, with no paper texture, water, shadow or other animals. Anatomy must be exact: fin count and position, body shape, tail shape, mouth position and key markings. Keep markings as faint or bold as they are on the real animal; do not invent bars or spots.
```

### Specimen from above

For animals the game shows from above: crabs, lobsters, rays, turtles, the octopus, the conch and manatees (the `TOP_DOWN` shapes in `src/scenes/silhouettes.ts`).

```text
A single specimen, full body, seen from directly above with the head pointing left, any legs, antennae, arms, fins or flippers spread symmetrically and clearly visible, centred with margin around it. Landscape 1536 x 1024 on a fully transparent background, with no paper texture, water, shadow or other animals. Anatomy must be exact: body outline, the number and arrangement of legs, arms or fins, and key markings. Keep markings as faint or bold as they are on the real animal; do not invent bars or spots.
```

### Item

```text
A single item icon, three-quarter view, centred, filling about 75 percent of the frame. Square 1024 x 1024 on a fully transparent background, with no paper texture and no shadow. A simple, clear silhouette that still reads when shrunk to a 32 pixel inventory icon.
```

### Portrait

```text
A head-and-shoulders portrait, facing slightly left, friendly and natural. The game shows it small, cropped to a circle around the face, so keep the face large and centred in the frame. Keep the rendering simple: flat washes, a few lines for age, no fine wrinkles or sketchy hatching, and a clean, even ink outline like the fish reference image. A soft plain watercolour wash background that reaches all four corners, with no white paper showing. Square 1024 x 1024.
```

### Legend portrait

A legend's own painting, for his landing card, the trophy wall and his museum plaque (`legend/<id>`). The game frames it; until it exists, his kind's specimen stands in. One fish, not a kind: his scars and the hooks in his jaw are what make him him.

```text
A portrait of one legendary old fish, full body, side profile facing left, a little larger than life in the frame and centred, with every mark of his age and history painted clearly. Landscape 1536 x 1024, painted edge to edge with no white paper margin: behind him a soft, darker watercolour wash of his own water, deepening toward the bottom, with no other fish, no hooks or line except those in his jaw, and no people. Anatomy must be exact for the species; his size shows in his heavy body and worn fins, not in any other change to the species' shape.
```

### Map

The region map in the Map panel. The game places its own pins on top, so the painting has no markers or names.

```text
A hand-painted chart of a small region, seen from directly above like a naturalist's field map, in the same ink-and-watercolour style. Nearly square, 1024 x 1075, painted edge to edge with no border, no compass rose, no legend, no text, no labels, no pins and no route lines. Water is flat washes in its own true colour, deepening with depth; land is simple shapes with a few trees, rocks or buildings drawn small. Keep the places listed below clear and open, because the game draws a pin on each.
```

### Rod in hand

The rod as the player holds it while fishing, seen from behind and below. The game draws the thin, bending top of the rod itself, so the image is only the stiff lower half. Its bottom third sits under the game's toolbar, so the reel goes high.

```text
The lower half of a fishing rod as seen by the person holding it: a long grip, the reel (if it has one) about two-thirds of the way up from the butt, and the blank above it, nothing else. It lies exactly along the diagonal of the frame, with the butt end touching the bottom-right corner and the cut-off blank ending exactly at the top-left corner, so the game can line it up. Square 1024 x 1024 on a fully transparent background, with no hands, line, shadow or water. Clean ink outline, simple watercolour washes, readable at small size.
```
