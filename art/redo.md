# Redos

From the batch of 21 December 2026, the twelve paintings for "Making the promises pay": the schooner's wreck, three floats, three sinkers and five wash-ups. All twelve are in the game. The eleven items passed at the sizes the game shows them. One needs another go: the wreck, for one fault. Her painting stays in the game until the edit comes.

When a painting needs doing again, list it here with why, then the prompt from `npm run art:prompts -- <id>`, with the two reference images `art/style.md` names for its type. A painting that is right but for one fault can go back to ChatGPT as an edit of itself; keep the first try in `art/inbox/rejected/`.

## scene/the-wreck

The painting is lovely, matches the island's other scenes, and its horizon is straight, at 0.2675 of the way down (0.27 in the content). The fault is that she stands too far out of the water. The game measures its cast zones from the horizon: the bow runs from 0.29 to 0.38 of the way down, the hold from 0.38 to 0.55, and the sand from 0.55 to 0.82. Her deck, her planking and her ribs fill most of the hold's band, from side to side. So the float comes to rest on her timbers:

| Zone | Landing spots on timber | In the middle third of the screen |
| --- | --- | --- |
| The sand | 11% | 5% |
| The hold | 66% | 82% |
| The bow | 22% | 9% |

(Measured on an even grid of landing spots at phone size, over outlines of her timbers traced by hand, so give or take a few points.)

In the hold a cast to the left sits on her inside planking, one down the middle sits on top of a broken post, and one to the right sits against her side, on the weed and the coral. A fish hooked in the hold or at the bow shows as a dark shape sliding over her deck and planks on its way in. Other scenes have some of this: casts land on the pier's deck, on Mariuá's floating houses and on Anchor Point's gravel bar. The worst of those is Mariuá's river edge, at 54% (62% in the middle), and it has a clear lane of water down its left side. The hold has none until the last twentieth of the screen on the right.

Moving the water line doesn't help. Every height that clears the hold puts the bow's casts on the timber instead. The zones stay as they are: they are tuned (decisions entry 139).

So the water should stand higher in her. Most of her should lie under the surface, seen through it, with open water over her hold. Her bow, the mast stump and the tips of her ribs can stand clear.

**Edit (try this first).** Upload the first try, `art/inbox/scene__the-wreck.png`, and paste:

```text
Edit this image. Keep everything exactly as it is (the sky, the straight horizon and its height, the breaking surf, the reef and the corals, the pale sand and the loose planks lying on it, the colours and the watercolour style) except the wrecked ship. Raise the sea in and around the ship so that most of her is under water. Her side planking, near and far, and the broken deck behind the mast are now below the surface, seen dimly through the clear water as soft, darker shapes, with the dark of her open hold between them. From just below the foot of the mast down to the sand, the middle of the picture is open, clear water from the left edge to the right edge, and none of her planks stand out of it. Only the thin tips of five or six ribs break the surface, in a row along her far side, level with the foot of the mast. Her bow stays where it is at the right, with the broken mast stump, a short piece of the foredeck and the hanging brown weed, standing clear of the water against the surf. Do not add anything else.
```

**Or a new painting.** References: Rocky Point + bonefish. The look now puts most of her under water.

Save as `art/inbox/scene__the-wreck.png`

```text
Simplified field-guide watercolour illustration for a cozy mobile fishing game, in the spirit of a naturalist's plate but with cartoon economy of detail. Transparent watercolour washes with a fine dark ink outline of one even weight around every shape, restrained natural palette, clean readable shapes, no fussy texture. Light from the upper left. No text, no lettering, no labels, no border, no frame, no signature, no drop shadow.

Tall portrait phone background, as tall and narrow as possible (the game shows it at 9:19.5). Paint edge to edge with no white paper margin. Keep anything important in the middle 80 percent of the width. No people, no animals, no boats, no fish. Neutral midday light with a clear sky; the game tints it for dawn, dusk and night.

Scene: The Wreck, a schooner wreck on the island's reef, broken open over white sand. The schooner lies where the reef stopped her, her bow up on the coral and her hold open to the sea. Fish live in her now.

Seen from the shore looking out over the water. A straight sea horizon runs across the image about a third of the way down; above it are sky and any far headland. Depth runs from near to far: the bottom of the frame is the nearest and shallowest water, then the sand (white sand beside her, scattered with her planks), the hold (her ribs, and the dark of her open hold) and the bow (her bow, up on the coral and wrapped in weed) toward the horizon. There is no shore here: this is seen from a small open skiff anchored on white sand inside a coral reef, looking out to sea across an old wreck. In the lower part of the image the water is clear and pale turquoise over white sand, with a few broken, weed-furred planks lying on the bottom. Across the middle of the image lies the wreck of a wooden two-masted schooner, long dead and the only vessel in the picture (a ruin, not a boat afloat, and not the skiff the view is from). Nearly all of her is under water: her side planking and her fallen deck are sunk, seen dimly through the clear water, with the dark of her open hold between them, so the middle of the image, from a little over a third of the way down to a little past halfway, is open water from side to side. Only the thin tips of her ribs break the surface, in a row along her far side. Her bow rises out of the water at the far right, small, with the one broken stump of a mast, lifted up onto the brown coral of the reef and wrapped in floating brown weed, pointing out to sea. Beyond her the reef breaks white, and beyond the surf is a band of deep blue open sea to a straight horizon. Bright tropical light.
```

**After ingest:** move the first try to `art/inbox/rejected/scene__the-wreck-v1.png`. Measure the horizon again and set the top of the wreck's `waterPolygon` in `content/locations/castaway-island.json` (0.27 if the edit keeps it). Cast into the hold, left, middle and right: the float should sit on water. Then check `openWater`, which keeps the two water events off her timbers. It is set for the first try: the school shows in the hold's shade on the left, and the nervous water over the reef to the left of her deck. With the hold under water it can be wider.
