/**
 * Writes art/prompts.md: a ready-to-paste prompt for every asset that is still
 * on a placeholder. Each prompt joins the style block and the per-type block
 * from art/style.md (the style bible) with the subject from the content files
 * and, for scenes, the layout the game needs (horizon, depth order, tap spots).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContentNode } from '../src/content/loadNode';
import type { Location } from '../src/content/schema';
import { TOP_DOWN } from '../src/scenes/silhouettes';

const root = fileURLToPath(new URL('..', import.meta.url));
const { content } = loadContentNode();
const manifestPath = join(root, 'public/art/manifest.json');
const manifest: Record<string, string> = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};

/** The ```text block under `### <name>` in art/style.md. */
const bible = existsSync(join(root, 'art/style.md')) ? readFileSync(join(root, 'art/style.md'), 'utf8') : '';
function block(name: string): string {
  // the heading, any notes under it (but not the next heading), then the fenced block
  const m = bible.match(new RegExp(`^### ${name}[ \\t]*\\n(?:(?!### )[\\s\\S])*?\`\`\`text\\n([\\s\\S]*?)\\n\`\`\``, 'm'));
  if (!m) throw new Error(`art/style.md has no "### ${name}" text block`);
  return m[1].trim();
}
const STYLE = block('Style');
const TYPE = {
  scene: block('Scene'),
  specimen: block('Specimen'),
  specimenAbove: block('Specimen from above'),
  item: block('Item'),
  portrait: block('Portrait'),
  map: block('Map'),
  rod: block('Rod in hand'),
  legend: block('Legend portrait'),
};

const where = (x: number, y: number) =>
  `${y < 0.45 ? 'upper' : y < 0.7 ? 'middle' : 'lower'} ${x < 0.34 ? 'left' : x > 0.66 ? 'right' : 'centre'}`;
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** "Tide pools" -> "tide pools", but leave names such as "Marisol’s Tackle" alone. */
const lower = (s: string) => (/[A-Z]/.test(s.slice(1)) ? s : s.charAt(0).toLowerCase() + s.slice(1));
/** A description run into a sentence: "Fishing town on Kachemak Bay" -> "fishing town on Kachemak Bay". */
const sentence = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** A common name run into a sentence, keeping the place in "Pacific halibut" and "Dolly Varden". */
const PROPER = /^(Pacific|Atlantic|Caribbean|Nassau|Dolly|Arctic|Amazon|Irish|Alaska)\b/;
const fishName = (s: string) => (PROPER.test(s) ? s : sentence(s));
const PAINTED = new Set(['gather', 'market', 'board', 'shop', 'museum']);
/** Buildings stand in the scene from the start, even while their tap target waits to be introduced. */
const BUILDINGS = new Set(['market', 'board', 'shop', 'museum']);
const isPainted = (h: { kind: string; showIf?: string; hideIf?: string }) => PAINTED.has(h.kind) && (!h.showIf || BUILDINGS.has(h.kind)) && !h.hideIf;

/** River regions (with a flood pulse) are blackwater with a far bank of forest, not a blue sea. */
const isRiver = (l: Location) => !!content.regions[l.regionId]?.water;
/** What the painting looks out over: its own say, or a river for a flood-pulse region, or the sea. */
const viewOf = (l: Location) => l.scene.view ?? (isRiver(l) ? 'river' : 'sea');

/** How each region's water and land look, by view, after the layout. Regions not listed keep the plain sea. */
const LOOK: Record<string, string> = {
  'rio-negro:river': 'This is a blackwater river: the water is the colour of strong tea, amber and see-through at the bottom of the image where it is shallow, nearly black in the distance, with mirror-like reflections. Sand is bright white.',
  'alaska:sea': 'This is a cold northern bay, not the tropics: green-grey water near the shore, slate blue in the distance; across the bay, snow-covered mountains with glaciers coming down to the water; grey gravel beaches and dark spruce. Clear, cool, pale northern light.',
  'alaska:river': 'This is a glacier river: opaque, milky turquoise water running fast with standing waves and seams, grey gravel bars of rounded stones, a far bank of dark spruce and pale cottonwood, and snowy mountains behind. Clear, cool, pale northern light.',
  'alaska:lake-ice': 'This is a small lake in the northern forest in winter: the lake frozen flat and white under snow, a far shore of black spruce and white birch heavy with snow, and low hills behind. Clear, cold, low northern light.',
  'alaska:lake': 'This is a small lake in the northern forest: still, dark, clear water with the trees reflected in it, a far shore of black spruce and white birch, and low hills behind. Clear, cool, pale northern light.',
};
/** The Midjourney colour words for a region, in place of the Cayes' default. */
const MJ_LOOK: Record<string, string> = {
  'rio-negro': 'Amazon blackwater river colours, tea-dark water, white sand, clear blue midday sky',
  alaska: 'cold northern colours, grey-green water, snowy mountains and glaciers, dark spruce, pale clear northern sky',
};

function sceneLayout(l: Location, zonesShown: Location['zones'] = l.zones, frozen = false): string {
  const parts: string[] = [];
  const water = l.scene.waterPolygon;
  const view = viewOf(l);
  // a place can carry its own look where the region's is wrong for it (Anchor Point faces Cook Inlet, not the bay)
  const own = frozen ? undefined : l.scene.look;
  const look = own || (frozen && LOOK[`${l.regionId}:${view}-ice`]) || LOOK[`${l.regionId}:${view}`];
  if (water.length && view !== 'sea') {
    parts.push(view === 'lake'
      ? 'Seen from the shore, looking out over the lake. A straight far shore of forest runs across the image about a third of the way down; above it is sky.'
      : `Seen from the bank or ${isRiver(l) ? 'a canoe' : 'a boat'}, looking out over the river. A straight far bank of forest runs across the image about a third of the way down; above it is sky.`);
    const zones = zonesShown.filter((z) => z.cast !== false).sort((a, b) => a.minCastRange - b.minCastRange);
    const desc = zones.map((z) => (z.blurb ? `${lower(z.name)} (${lower(z.blurb.replace(/\.$/, ''))})` : lower(z.name)));
    if (zones.length > 1) parts.push(`Depth runs from near to far: the bottom of the frame is the nearest water, then ${list(desc)} toward the far ${view === 'lake' ? 'shore' : 'bank'}.`);
    if (look) parts.push(look);
  } else if (water.length) {
    // Image models ignore exact percentages, so ask for a horizon about a third
    // down and fit the scene data (waterPolygon) to the image after it is chosen.
    parts.push('Seen from the shore looking out over the water. A straight sea horizon runs across the image about a third of the way down; above it are sky and any far headland.');
    const zones = zonesShown.filter((z) => z.cast !== false).sort((a, b) => a.minCastRange - b.minCastRange);
    if (zones.length > 1) {
      const desc = zones.map((z) => (z.blurb ? `${lower(z.name)} (${lower(z.blurb.replace(/\.$/, ''))})` : lower(z.name)));
      const colour = own ? '' : ' The water gets steadily deeper and bluer with distance: clear and pale at the bottom of the image, deepest blue along the horizon.';
      parts.push(`Depth runs from near to far: the bottom of the frame is the nearest and shallowest water, then ${list(desc)} toward the horizon.${colour}`);
    } else if (!own) {
      parts.push('The water gets steadily deeper and bluer with distance: clear and pale nearest the shore, deepest blue along the horizon.');
    }
    if (look) parts.push(look);
  }
  const painted = l.scene.hotspots.filter(isPainted);
  if (painted.length) parts.push(`Show these where the game places its tap targets: ${list(painted.map((h) => `${lower(h.label)} at ${where(h.x, h.y)}`))}.`);
  const taken = new Set(painted.map((h) => where(h.x, h.y)));
  const clear = [...new Set(l.scene.hotspots.filter((h) => !painted.includes(h)).map((h) => where(h.x, h.y)))].filter((w) => !taken.has(w));
  if (clear.length) parts.push(`Keep the ${list(clear)} of the image plain and uncluttered; the game draws objects there itself.`);
  return parts.join(' ');
}

/** The zones the main painting shows: not one that has its own seasonal painting (the lake under ice). */
const ownZones = (l: Location) => l.zones.filter((z) => !l.scene.zoneBackgrounds?.[z.id]);
/** A painting of the ice: every zone it shows is fished through it. */
const isFrozen = (zones: Location['zones']) => zones.length > 0 && zones.every((z) => /ice/.test(z.id));
const WINTER = ' The water is frozen over and white with snow, with a hole augered in the ice near the bottom of the image; snow on the spruce; low winter sun.';

/** A short Midjourney prompt: it weights the first words and ignores long or negative instructions. */
function mjScene(l: Location, season?: { zones: Location['zones']; frozen: boolean }): string {
  const painted = l.scene.hotspots.filter(isPainted);
  const subject = `${l.name}, ${sentence(l.habitat)}`;
  let layout: string;
  if (l.scene.waterPolygon.length) {
    const near = painted.filter((h) => h.y >= 0.7).map((h) => lower(h.label));
    const zones = (season?.zones ?? ownZones(l)).filter((z) => z.cast !== false).sort((a, b) => a.minCastRange - b.minCastRange).map((z) => lower(z.name));
    layout = ['View from the shore out to sea', near.length ? `${list(near)} in the foreground` : '', zones.length > 1 ? `then ${list(zones)} farther out` : '', 'deep blue sea and a straight horizon a third of the way down']
      .filter(Boolean).join(', ');
  } else {
    layout = painted.length ? `Showing ${list(painted.map((h) => lower(h.label)))}` : '';
  }
  const mj = block('Midjourney scene').replace('{subject}', subject).replace('{layout}', layout ? `${layout}.` : '').replace(/ {2,}/g, ' ');
  const view = viewOf(l);
  const colours = MJ_LOOK[l.regionId];
  let out = colours ? mj.replace('bright Caribbean colours, clear blue midday sky', colours) : mj;
  if (view === 'river') out = out.replace('View from the shore out to sea', 'View from the bank across the river').replace('deep blue sea and a straight horizon', isRiver(l) ? 'black tea-coloured water and a straight far bank of forest' : 'fast river water and a straight far bank of forest');
  if (view === 'lake') out = out.replace('View from the shore out to sea', 'View from the shore across a lake').replace('deep blue sea and a straight horizon', 'still lake water and a straight far shore of forest');
  if (season?.frozen) out = out.replace(/still lake water|fast river water|deep blue sea/, 'the lake frozen and white with snow, an augered hole in the ice, snow on the spruce, low winter sun').replace(/ in the foreground/, '');
  return out;
}

const out: string[] = [
  '# Art prompt sheet',
  '',
  'Generated by `npm run art:prompts` from the content files and the prompt blocks in `art/style.md`. Do not edit by hand.',
  '',
  'Paste each prompt into ChatGPT as it is. At the start of the conversation, upload the two references `art/style.md` lists for that asset type (under "Which references to upload"). Save the result under the name given, then run `npm run art:ingest`.',
  '',
  'After a scene is ingested, set the top of its `waterPolygon` in the location data to where the sea horizon sits in the image (0.33 means a third of the way down). The game measures its cast zones from that line.',
  '',
];
// `npm run art:prompts -- scene/rocky-point` prints just the named assets, art or not, to redo them
const only = new Set(process.argv.slice(2));
let n = 0;
// A right-eyed flatfish shows its eyed side only with its head to the right: "facing left" drew the
// halibut, the rock sole and the arrowtooth as left-eyed fish
const rightEyed = (notes?: string) => /right-eyed/i.test(notes ?? '');
const FACING_RIGHT = 'facing right (it is a right-eyed flatfish: both eyes are on its right side, so its eyed side faces the viewer only when its head points right)';
const add = (id: string, kind: keyof typeof TYPE, subject: string, midjourney?: string, facingRight = false) => {
  if (only.size ? !only.has(id) : manifest[id]) return;
  n++;
  const type = facingRight ? TYPE[kind].replace('facing left', FACING_RIGHT) : TYPE[kind];
  out.push(`## ${id}`, '', `Save as \`art/inbox/${id.replace('/', '__')}.png\``, '', '```text', STYLE, '', type, '', subject, '```', '');
  if (midjourney) out.push('Midjourney version (add the reference images as style references):', '', '```text', midjourney, '```', '');
};

out.push('# Scenes', '');
for (const l of Object.values(content.locations)) {
  // River scenes can have one image per water level (the flood pulse): say which level each image shows
  const region = content.regions[l.regionId];
  const variants = Object.entries(l.scene.backgrounds ?? {}) as [string, string][];
  const levelsFor = (id: string) => [...new Set((region.water ?? []).filter((w) => (l.scene.backgrounds?.[w] ?? l.scene.background) === id))];
  const water = (id: string) => {
    if (!variants.length) return '';
    const lv = levelsFor(id);
    const notes = lv.map((w) => region.waterNotes?.[w]).filter(Boolean).map((n) => n!.replace(/\.?$/, '.')).join(' ');
    const twin = id === l.scene.background ? '' : ` Same view, same horizon and same tap spots as \`${l.scene.background}\`; only the water level differs.`;
    return `\n\nWater level: this image shows the river at ${lv.join(' or ')} water. ${notes}${twin}`;
  };
  const subject = `Scene: ${l.name}, ${l.habitat.charAt(0).toLowerCase()}${l.habitat.slice(1)}. ${l.blurb}`;
  const shown = (id: string) => (variants.length ? ownZones(l).filter((z) => !z.water || levelsFor(id).some((w) => z.water!.includes(w))) : ownZones(l));
  // The main painting may itself be of a season: the lake's is the ice, and its open water has its own
  const main = shown(l.scene.background);
  const frozenMain = isFrozen(main);
  const mainSeason = frozenMain ? `\n\nSeason: this image shows the place in winter. ${main.map((z) => z.blurb ?? '').join(' ')}${WINTER}` : '';
  add(l.scene.background, 'scene', `${subject}${mainSeason}${water(l.scene.background)}\n\n${sceneLayout(l, main, frozenMain)}`.trim(), mjScene(l, frozenMain ? { zones: main, frozen: true } : undefined));
  for (const id of new Set(variants.map(([, v]) => v))) add(id, 'scene', `${subject}${water(id)}\n\n${sceneLayout(l, shown(id))}`.trim(), mjScene(l));
  // A seasonal zone that changes the view (the lake under ice) has its own image of the same place
  for (const [zid, id] of Object.entries(l.scene.zoneBackgrounds ?? {})) {
    const z = l.zones.find((x) => x.id === zid)!;
    const frozen = isFrozen([z]);
    const winter = frozen ? WINTER : '';
    const season = `\n\nSeason: this image is the same place at another time of year. ${z.blurb ?? ''}${winter} Same view, same far shore and same tap spots as \`${l.scene.background}\`; only the season differs.`;
    add(id, 'scene', `${subject}${season}\n\n${sceneLayout(l, [z], frozen)}`.trim(), mjScene(l, { zones: [z], frozen }));
  }
}
out.push('# Specimens', '');
// crabs, lobsters, rays and the like are drawn from above, as the game shows them
for (const s of Object.values(content.species)) {
  add(`specimen/${s.id}`, TOP_DOWN.has(s.silhouette) ? 'specimenAbove' : 'specimen', `Subject: ${s.commonName} (${s.scientificName}). ${s.visualNotes}`, undefined, rightEyed(s.visualNotes));
}
out.push('# Items', '');
// Crafted gear says what it is made from; otherwise image models draw shop-bought tackle
const recipeFor = (itemId: string) => Object.values(content.recipes).find((r) => r.output.item === itemId && !r.special);
for (const i of Object.values(content.items)) {
  const r = recipeFor(i.id);
  const made = r ? ` Made by hand from ${list(r.inputs.map((x) => lower(content.items[x.item].name)))}: ${r.blurb.replace(/^[A-Z](?=[a-z ])/, (c) => c.toLowerCase())}` : '';
  add(`item/${i.id}`, 'item', [`Subject: ${i.name}. ${i.desc}${made}`, i.visualNotes].filter(Boolean).join(' '));
}
out.push('# Portraits', '');
for (const p of Object.values(content.people)) {
  // where they live sets the clothes: Port Esperanza is a hot harbour town
  const at = content.locations[p.locationId];
  const home = at ? ` in ${at.name}, a ${sentence(at.habitat)}` : '';
  add(`portrait/${p.id}`, 'portrait', [`Subject: ${p.name}, ${lower(p.role)}${home}.`, p.visualNotes].filter(Boolean).join(' '));
}

out.push('# Legends', '');
// One fish, not a kind: its own marks, and the water he lives in, painted to the edges for a frame. Named fish
// have no portrait (decisions entry 101).
for (const l of Object.values(content.legendaries).filter((x) => x.tier === 'legend')) {
  const sp = content.species[l.speciesId];
  const home = content.locations[l.spawn.locationId];
  const water = home?.zones.find((z) => z.id === l.spawn.zone);
  add(`legend/${l.id}`, 'legend', [
    `Subject: ${l.name}, a legendary ${fishName(sp.commonName)} (${sp.scientificName}), ${l.lengthCm} cm. ${l.lore}`,
    l.visualNotes ?? sp.visualNotes,
    home ? `In the background: the water at ${home.name}${water ? `, ${lower(water.name)}` : ''}.` : '',
  ].filter(Boolean).join(' '), undefined, rightEyed(sp.visualNotes));
}

out.push('# Maps', '');
// One per region; the game puts its pins on top, so the prompt says where each place must stay clear
for (const r of Object.values(content.regions)) {
  const locs = Object.values(content.locations).filter((l) => l.regionId === r.id);
  if (!locs.length) continue;
  // the rough band plus the figures, so two pins in the same band stay apart
  const spots = locs.map((l) => `${l.name} (${sentence(l.habitat)}) at ${where(l.map.x, l.map.y)}, ${Math.round(l.map.x * 100)}% across and ${Math.round(l.map.y * 100)}% down`);
  add(`map/${r.id}`, 'map', `Subject: a map of ${r.name}. ${r.blurb ?? ''}\n\nPlaces, by where the game puts their pins: ${spots.join('; ')}.`.trim());
}
out.push('# Rods', '');
for (const i of Object.values(content.items)) {
  if (!i.rod) continue;
  // the icon's notes can say what the rod in hand must not (the big-game icon has no reel; the rod in hand does)
  add(`rod/${i.id}`, 'rod', [`Subject: ${i.name}. ${i.desc}`, i.handNotes ?? i.visualNotes].filter(Boolean).join(' '));
}

mkdirSync(join(root, 'art'), { recursive: true });
if (only.size) {
  const missing = [...only].filter((id) => !out.includes(`## ${id}`));
  if (missing.length) console.error(`No such asset: ${missing.join(', ')}`);
  // just the asset sections, without the sheet's headings
  const first = out.findIndex((l) => l.startsWith('## '));
  console.log(first < 0 ? '' : out.slice(first).filter((l) => !/^# /.test(l)).join('\n').trimEnd());
} else {
  writeFileSync(join(root, 'art/prompts.md'), out.join('\n'));
  console.log(`art/prompts.md: ${n} assets still need art`);
}
