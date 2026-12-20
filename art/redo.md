# Redos

From the Drop's art batch of 19 December 2026. Five of its seven paintings are in the game: the dolphinfish, tripletail, sailfish, blue marlin and silky shark. These two need another go. Each section says why, then how to fix it, with the two reference images `art/style.md` names for its type. Save under the name given and run `npm run art:ingest`. `npm run art:prompts -- <id>` prints any one prompt again.

Both first tries are kept in `art/inbox/rejected/` (`scene__the-drop-v1.png`, `specimen__thunnus-atlanticus-v1.png`). Each is right except for the one fault, so the quickest fix is to upload it to ChatGPT and ask for an edit, as was done for the Cut's boat and Mangrove Creek's splash. The full prompt is the fallback.

## scene/the-drop

The painting is lovely, matches the other Cayes scenes, and its horizon is straight, at 0.27 of the way down. The weed line is too far out. The game measures its cast zones from the horizon. With the horizon at 0.27, the open blue runs from 0.29 to 0.40 of the way down, the weed line from 0.40 to 0.56, and the wall from 0.56 to 0.9. The painted weed sits from 0.34 to 0.45, so most of it is in the open blue. In the game the "Open blue" tag lands on the weed, the "Weed line" tag lands on empty blue water at the reef's edge, and the dolphinfish and tripletail that cruise the weed line swim short of it. The reef and the drop-off sit in the wall's band as they should.

The weed wants to lie across the middle of the picture, about halfway down. Between it and the horizon there should be a wide band of empty deep blue. The reef's turquoise edge can stay where it is or come down a little.

**Edit (try this first).** Upload `art/inbox/rejected/scene__the-drop-v1.png` and paste:

```text
Edit this image. Keep everything exactly as it is (the sky, the straight horizon and its height, the turquoise reef and coral, the drop-off into deep blue, the colours and the watercolour style) except the line of golden sargassum weed. Move the weed line nearer: it should lie across the middle of the picture, about halfway down, just beyond the turquoise edge of the reef. Between the weed and the horizon, leave a wide band of open, empty, deep ink-blue sea. Do not add anything else.
```

**Or a new painting.** References: Rocky Point + bonefish. The look now puts the weed halfway down.

Save as `art/inbox/scene__the-drop.png`

```text
Simplified field-guide watercolour illustration for a cozy mobile fishing game, in the spirit of a naturalist's plate but with cartoon economy of detail. Transparent watercolour washes with a fine dark ink outline of one even weight around every shape, restrained natural palette, clean readable shapes, no fussy texture. Light from the upper left. No text, no lettering, no labels, no border, no frame, no signature, no drop shadow.

Tall portrait phone background, as tall and narrow as possible (the game shows it at 9:19.5). Paint edge to edge with no white paper margin. Keep anything important in the middle 80 percent of the width. No people, no animals, no boats, no fish. Neutral midday light with a clear sky; the game tints it for dawn, dusk and night.

Scene: The Drop, open sea outside the barrier reef, where the reef wall falls away into deep water. Outside the reef the bottom falls away in a wall of coral, and then there is no bottom at all. Lines of gold weed drift on the deep blue.

Seen from the shore looking out over the water. A straight sea horizon runs across the image about a third of the way down; above it are sky and any far headland. Depth runs from near to far: the bottom of the frame is the nearest and shallowest water, then the wall (the reef drops away underneath), weed line (a drifting line of gold weed) and open blue (deep blue, with nothing under it) toward the horizon. There is no shore here: this is seen from the deck of a sailing boat outside a barrier reef, looking out to sea. In the lower part of the image the water is bright turquoise over the top of the reef wall, with coral just visible below the surface along the left side; a little below the middle of the image the colour falls off sharply into deep cobalt blue. A long, ragged line of floating golden-brown sargassum weed drifts across the middle of the image, about halfway down, close beyond the edge of the reef and well below the horizon. Between the weed and the horizon is a wide band of open sea, deep ink-blue, with nothing on it. Bright tropical light.
```

**After ingest:** set the top of the Drop's `waterPolygon` in `content/locations/belize-cayes.json` to the horizon's height in the new image (0.27 if the edit keeps it; it is 0.23 on the placeholder now). Then look at the Drop in the game after four casts: the "Weed line" tag should sit on the weed and "Open blue" on the clear water beyond it. Keep the zones as they are: they are tuned (decisions entry 127).

## specimen/thunnus-atlanticus

Bright yellow finlets and golden dorsal and anal fins: the yellowfin's colours, on a fish named for its dark fins. The blackfin's finlets are dusky, with at most a trace of yellow, and that is the mark that tells it from every other tuna (NMFS tuna guide; the Florida Museum's profile adds white edges). The body, band and fin shapes are right. Its notes now spell out the dark fins.

**Edit (try this first).** Upload `art/inbox/rejected/specimen__thunnus-atlanticus-v1.png` and paste:

```text
Edit this image. Keep the fish exactly as it is (shape, pose, body colours, the golden-bronze band, the transparent background and the style) and change only the colour of its fins. This is a blackfin tuna. Make the small finlets behind the second dorsal and anal fins dusky grey-black with thin white edges and at most a faint trace of yellow, not bright yellow. Make the first dorsal fin blackish, and the second dorsal and anal fins dusky grey with a silvery sheen, not golden.
```

**Or a new painting.** References: bonefish + sergeant major.

Save as `art/inbox/specimen__thunnus-atlanticus.png`

```text
Simplified field-guide watercolour illustration for a cozy mobile fishing game, in the spirit of a naturalist's plate but with cartoon economy of detail. Transparent watercolour washes with a fine dark ink outline of one even weight around every shape, restrained natural palette, clean readable shapes, no fussy texture. Light from the upper left. No text, no lettering, no labels, no border, no frame, no signature, no drop shadow.

A single specimen, full body, side profile facing left, all fins extended and clearly visible, centred with margin around it. Landscape 1536 x 1024 on a fully transparent background, with no paper texture, water, shadow or other animals. Anatomy must be exact: fin count and position, body shape, tail shape, mouth position and key markings. Keep markings as faint or bold as they are on the real animal; do not invent bars or spots.

Subject: Blackfin tuna (Thunnus atlanticus). Compact torpedo-shaped tuna; metallic dark blue back, silver-white belly, a faint golden-bronze lateral band; short pectoral fins; dark, dusky fins: the first dorsal blackish, the second dorsal and anal fins dusky grey with a silvery sheen, none of them golden or yellow; the finlets behind the second dorsal and anal fins dusky grey-black with thin white edges and at most a trace of yellow, never bright yellow (bright yellow finlets are the mark of every other tuna, and the dark ones are how a blackfin is told apart); crescent tail.
```
