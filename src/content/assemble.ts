/**
 * Turns raw JSON files into one validated, cross-checked Content object.
 * Shared by the browser loader, the Node loader, the validator and the tests.
 */
import { z } from 'zod';
import { EVENT_TAGS, boosted } from '../sim/catch';
import { gearLadderIssues } from './ladder';
import { askIssues } from './asks';
import { closureIssues, possibleIssues } from './possible';
import * as S from './schema';
import { outOfSize, sizeLimits } from '../sim/limits';
import { mmddDay } from '../sim/time';
import { VIEW_SIGNS } from '../sim/legends';
import { goesWithTide, zoneExists } from '../sim/water';

export interface Content {
  balance: S.Balance;
  regions: Record<string, S.Region>;
  locations: Record<string, S.Location>;
  species: Record<string, S.Species>;
  occurrences: S.Occurrence[];
  occByLocation: Record<string, S.Occurrence[]>;
  items: Record<string, S.Item>;
  recipes: Record<string, S.Recipe>;
  rumours: Record<string, S.Rumour>;
  pages: S.Page[];
  lessons: S.Lesson[];
  thoughts: S.Thought[];
  junk: Record<string, S.JunkTable>;
  rigs: Record<string, S.RigPreset>;
  legendaries: Record<string, S.Legendary>;
  people: Record<string, S.Person>;
  letters: S.Letter[];
  quests: Record<string, S.Quest>;
  questsByPerson: Record<string, S.Quest[]>;
  shops: Record<string, S.Shop>;
  companions: S.Companion[];
  /** The castaway's own list, and when the other castaway's stops saying there is more (decisions entry 196). Empty where there is no such file. */
  lists: S.Lists;
  /** Bait tags and lure types that appear anywhere, for the field guide grid. */
  baitTypes: string[];
}

export interface Issues {
  errors: string[];
  warnings: string[];
}

export type RawFiles = Record<string, unknown>;

function parseList<T>(schema: z.ZodType<T>, raw: unknown, file: string, issues: Issues): T[] {
  const list = Array.isArray(raw) ? raw : raw == null ? [] : [raw];
  const out: T[] = [];
  list.forEach((entry, i) => {
    const res = schema.safeParse(entry);
    if (res.success) out.push(res.data);
    else {
      const name = (entry as { id?: string; speciesId?: string })?.id ?? (entry as { speciesId?: string })?.speciesId ?? `#${i}`;
      for (const issue of res.error.issues) issues.errors.push(`${file} [${name}] ${issue.path.join('.')}: ${issue.message}`);
    }
  });
  return out;
}

function index<T extends { id: string }>(list: T[], what: string, issues: Issues): Record<string, T> {
  const out: Record<string, T> = {};
  for (const it of list) {
    if (out[it.id]) issues.errors.push(`duplicate ${what} id "${it.id}"`);
    out[it.id] = it;
  }
  return out;
}

/**
 * `files` maps a path such as "species/castaway-island.json" to parsed JSON. `research: false` is for the game's
 * bundle, which carries no research (src/content/research.ts); everywhere else it is required.
 */
export function assembleContent(files: RawFiles, opts: { research?: boolean } = {}): { content: Content; issues: Issues } {
  const issues: Issues = { errors: [], warnings: [] };
  const research = opts.research ?? true;
  const inDir = (dir: string) => Object.keys(files).filter((f) => f.startsWith(dir + '/')).sort();
  const many = <T>(schema: z.ZodType<T>, dir: string): T[] => inDir(dir).flatMap((f) => parseList(schema, files[f], f, issues));
  const one = <T>(schema: z.ZodType<T>, file: string): T[] => parseList(schema, files[file], file, issues);

  const balanceRes = S.Balance.safeParse(files['balance.json']);
  if (!balanceRes.success) for (const i of balanceRes.error.issues) issues.errors.push(`balance.json ${i.path.join('.')}: ${i.message}`);
  const balance = (balanceRes.success ? balanceRes.data : files['balance.json']) as S.Balance;

  const species = index(many(S.Species, 'species'), 'species', issues);
  const locations = index(many(S.Location, 'locations'), 'location', issues);
  const occurrences = many(S.Occurrence, 'occurrences');
  const regions = index(one(S.Region, 'regions.json'), 'region', issues);
  const items = index(one(S.Item, 'items.json'), 'item', issues);
  const recipes = index(one(S.Recipe, 'recipes.json'), 'recipe', issues);
  const rumours = index(one(S.Rumour, 'rumours.json'), 'rumour', issues);
  const pages = one(S.Page, 'pages.json').sort((a, b) => a.order - b.order);
  const lessons = one(S.Lesson, 'lessons.json').sort((a, b) => a.order - b.order);
  const thoughts = one(S.Thought, 'thoughts.json').sort((a, b) => a.order - b.order);
  const junk = index(one(S.JunkTable, 'junk.json'), 'junk table', issues);
  const rigs = index(one(S.RigPreset, 'rigs.json'), 'rig', issues);
  const legendaries = index(one(S.Legendary, 'legendaries.json'), 'legendary', issues);
  const people = index(one(S.Person, 'people.json'), 'person', issues);
  const letters = one(S.Letter, 'letters.json');
  const quests = index(one(S.Quest, 'quests.json'), 'quest', issues);
  const shops = index(one(S.Shop, 'shops.json'), 'shop', issues);
  const companions = files['companions.json'] ? one(S.Companion, 'companions.json') : [];
  const lists = (files['lists.json'] ? one(S.Lists, 'lists.json')[0] : undefined) ?? {};

  const err = (m: string) => issues.errors.push(m);
  const needItem = (itemId: string | undefined, where: string) => {
    if (itemId && !items[itemId]) err(`${where}: missing item "${itemId}"`);
  };
  const needSpecies = (sid: string | undefined, where: string) => {
    if (sid && !species[sid]) err(`${where}: missing species "${sid}"`);
  };
  const isClue = (c: string) => {
    const [lid, dim] = c.split(':');
    return !!legendaries[lid]?.clues.some((x) => x.dimension === dim);
  };
  const letterIds = new Set(letters.map((l) => l.id));
  /** Every id a condition names must exist. `since` waits on a person, so only people's words and letters may use it. */
  const checkCond = (c: S.Cond, where: string, personal: boolean): void => {
    if (c.type === 'held') needItem(c.item, where);
    if (c.type === 'at' && !locations[c.location]) err(`${where}: missing location "${c.location}"`);
    if (c.type === 'know' && !lessons.some((l) => l.id === c.lesson)) err(`${where}: unknown lesson "${c.lesson}"`);
    if (c.type === 'quest' && !quests[c.quest]) err(`${where}: unknown errand "${c.quest}"`);
    if (c.type === 'met' && !people[c.person]) err(`${where}: unknown person "${c.person}"`);
    if (c.type === 'caught' || c.type === 'visited') {
      if (c.type === 'caught') needSpecies(c.species, where);
      if (c.location && !locations[c.location]) err(`${where}: missing location "${c.location}"`);
      if (c.region && !regions[c.region]) err(`${where}: missing region "${c.region}"`);
      if (c.type === 'visited' && !c.location && !c.region) err(`${where}: "visited" needs a location or a region`);
    }
    if (c.type === 'clue' && !legendaries[c.id] && !isClue(c.id)) err(`${where}: unknown clue "${c.id}"`);
    if (c.type === 'carrying') {
      needSpecies(c.species, where);
      for (const i of [c.item, ...(c.items ?? [])]) needItem(i, where);
      if ([c.species, c.item, c.items].filter(Boolean).length !== 1) err(`${where}: "carrying" needs a species, an item or a list of items`);
    }
    if (c.type === 'letter' && !letterIds.has(c.id)) err(`${where}: unknown letter "${c.id}"`);
    if (c.type === 'recipe' && !recipes[c.recipe]) err(`${where}: unknown recipe "${c.recipe}"`);
    if (c.type === 'not') checkCond(c.cond, where, personal);
    if (c.type === 'legend' && !legendaries[c.id]) err(`${where}: unknown legend "${c.id}"`);
    if (c.type === 'since') {
      if (!personal) err(`${where}: "since" only works in what a person says or writes`);
      checkCond(c.cond, where, personal);
    }
  };
  const checkWhen = (when: S.Cond[][], where: string, personal: boolean) => {
    for (const group of when) for (const c of group) checkCond(c, where, personal);
  };
  /**
   * A list of lines, some of which may wait (decisions entry 134): their conditions are checked, and unless the
   * list may fall silent (a companion's cue falls through to the next), one plain line is always there to say.
   */
  const checkLines = (lines: S.Said[], where: string, mayWait = false) => {
    for (const l of lines) if (typeof l !== 'string') checkWhen(l.when, `${where}: "${l.say.slice(0, 40)}"`, true);
    if (!mayWait && !lines.some((l) => typeof l === 'string')) err(`${where}: every line waits on something, so there may be nothing to say: keep one that does not`);
  };
  /** Every beat names a rumour, clue and speaker that exist. */
  const checkScene = (beats: S.Beat[], where: string) => {
    for (const b of beats) {
      if (b.rumour && !rumours[b.rumour]) err(`${where}: missing rumour "${b.rumour}"`);
      if (b.clue && !isClue(b.clue)) err(`${where}: unknown clue "${b.clue}"`);
      for (const who of [b.who, ...(b.ask ? [...b.ask.answers.flatMap((a) => [...a.reply, ...(a.wrong ?? [])]), ...(b.ask.turn ?? [])].map((r) => r.who) : [])]) {
        if (who && !people[who] && !S.SPEAKERS.includes(who)) err(`${where}: unknown speaker "${who}"`);
      }
      if (b.ask?.at && !locations[b.ask.at]) err(`${where}: a question about missing location "${b.ask.at}"`);
    }
  };
  /** Knowledge is never only a toast: whatever a reward teaches must be said in a beat of the scene that gives it. */
  const checkSaid = (r: S.Reward, beats: S.Beat[], where: string) => {
    for (const id of r.rumours ?? []) if (!beats.some((b) => b.rumour === id)) err(`${where}: rumour "${id}" is granted but not said in a beat`);
    for (const id of r.clues ?? []) if (!beats.some((b) => b.clue === id)) err(`${where}: clue "${id}" is granted but not said in a beat`);
  };

  const baitTypes = new Set<string>();
  for (const it of Object.values(items)) {
    if (it.bait) baitTypes.add(it.bait.tags[0]);
    if (it.lure) baitTypes.add(it.lure.type);
  }
  const knownAffinity = new Set<string>(['sinker', 'trap', 'net', 'hand']);
  for (const it of Object.values(items)) {
    it.bait?.tags.forEach((t) => knownAffinity.add(t));
    if (it.lure) knownAffinity.add(it.lure.type);
  }

  for (const sp of Object.values(species)) needItem(sp.gathersAs?.item, `species ${sp.id}`);
  const occByLocation: Record<string, S.Occurrence[]> = {};
  const seenOcc = new Set<string>();
  for (const o of occurrences) {
    const where = `occurrence ${o.speciesId}@${o.locationId}`;
    needSpecies(o.speciesId, where);
    const loc = locations[o.locationId];
    if (!loc) err(`${where}: missing location`);
    else for (const z of o.zones) if (!loc.zones.some((lz) => lz.id === z)) err(`${where}: zone "${z}" is not defined at ${loc.id}`);
    for (const k of Object.keys(o.affinity)) if (!knownAffinity.has(k)) issues.warnings.push(`${where}: affinity "${k}" matches no bait tag or lure type yet`);
    const key = `${o.speciesId}@${o.locationId}@${o.zones.join(',')}@${o.methods.join(',')}`;
    if (seenOcc.has(key)) err(`${where}: duplicate occurrence`);
    seenOcc.add(key);
    (occByLocation[o.locationId] ??= []).push(o);
  }

  for (const loc of Object.values(locations)) {
    if (!regions[loc.regionId]) err(`location ${loc.id}: missing region "${loc.regionId}"`);
    for (const z of loc.zones) if (!junk[z.junkTable]) err(`location ${loc.id}: zone ${z.id} missing junk table "${z.junkTable}"`);
    for (const z of loc.sightZones) if (!loc.zones.some((lz) => lz.id === z)) err(`location ${loc.id}: sight zone "${z}" is not a zone`);
    for (const z of Object.keys(loc.scene.zoneBackgrounds ?? {})) if (!loc.zones.some((lz) => lz.id === z)) err(`location ${loc.id}: zone background "${z}" is not a zone`);
    for (const h of loc.scene.hotspots) {
      const where = `location ${loc.id} hotspot ${h.id}`;
      if (h.kind === 'gather' && !h.node) err(`${where}: gather hotspot needs a node`);
      needItem(h.node?.item, where);
      needItem(h.node?.requiresTool, where);
      h.node?.table?.forEach((t) => needItem(t.item, where));
      if (h.node?.handZone && !loc.zones.some((z) => z.id === h.node!.handZone)) err(`${where}: hand zone "${h.node.handZone}" is not a zone`);
      // A market may stand without its keeper once they have gone (Homer's plant dock after Rodel leaves).
      if ((h.kind === 'npc' || h.kind === 'museum' || (h.kind === 'market' && h.ref)) && !people[h.ref ?? '']) err(`${where}: missing person "${h.ref}"`);
      if (h.kind === 'shop' && !shops[h.ref ?? '']) err(`${where}: missing shop "${h.ref}"`);
      // A smokehouse says how it cures (decisions entry 137); one to a place, since what it cured says where.
      if ((h.station === 'cure') !== !!h.cure) err(`${where}: a "cure" station and its cure go together`);
      if (h.cure && h.kind !== 'station') err(`${where}: a cure is a station`);
    }
    if (loc.scene.hotspots.filter((h) => h.cure).length > 1) err(`location ${loc.id}: more than one smokehouse`);
    // One door to a person (decisions entry 150): a market or a shop is its keeper's own, so they need no second dot.
    const doors = new Map<string, string>();
    for (const h of loc.scene.hotspots) {
      const who = h.kind === 'shop' ? shops[h.ref ?? '']?.keeper : h.kind === 'npc' || h.kind === 'market' || h.kind === 'museum' ? h.ref : undefined;
      if (!who) continue;
      if (doors.has(who)) err(`location ${loc.id} hotspot ${h.id}: ${who} already has a door here, "${doors.get(who)}"`);
      doors.set(who, h.id);
    }
    // Spec section 11: the fishing moment. Events and takers need real zones and fish; cover is for water a cast can reach.
    const castZone = (zid: string) => loc.zones.find((z) => z.id === zid && z.cast);
    for (const z of loc.zones) if (z.structure && !z.cast) err(`location ${loc.id}: zone ${z.id} has structure but cannot be cast to`);
    const seenEv = new Set<string>();
    for (const ev of loc.events) {
      const where = `location ${loc.id} event ${ev.id}`;
      if (seenEv.has(ev.id)) err(`${where}: duplicate id`);
      seenEv.add(ev.id);
      // Water nobody may fish can have a sight in it, but nothing that would bite the better for it.
      const shut = loc.zones.some((z) => z.id === ev.zone && z.noFishing);
      if (!castZone(ev.zone) && !shut) err(`${where}: "${ev.zone}" is not a zone a cast can reach`);
      if (shut && ev.boost.mult !== 1) err(`${where}: nobody may fish "${ev.zone}", so it is only a sight: a boost of ×1`);
      if (ev.every[0] > ev.every[1] || ev.lasts[0] > ev.lasts[1]) err(`${where}: ranges must run low to high`);
      for (const sid of ev.boost.species ?? []) needSpecies(sid, where);
      for (const t of ev.boost.tags ?? []) if (!EVENT_TAGS[t]) err(`${where}: unknown tag "${t}" (known: ${Object.keys(EVENT_TAGS).join(', ')})`);
      if (!ev.boost.species?.length && !ev.boost.tags?.length) err(`${where}: boosts nothing`);
      const carried = (occByLocation[loc.id] ?? []).filter((o) => o.zones.includes(ev.zone) && species[o.speciesId] && boosted(ev.boost, species[o.speciesId]));
      // A boost of ×1 carries nothing on purpose: a sight, like kings rolling past where nobody may fish for them.
      if (!carried.length && ev.boost.mult > 1) err(`${where}: no fish in ${ev.zone} is one it carries`);
    }
    for (const t of loc.takers) {
      const where = `location ${loc.id} taker ${t.speciesId}`;
      needSpecies(t.speciesId, where);
      for (const zid of t.zones) if (!castZone(zid)) err(`${where}: "${zid}" is not a zone a cast can reach`);
      if (t.preyCm[0] >= t.preyCm[1]) err(`${where}: prey range must run low to high`);
    }
  }

  // Water closed to fishing (decisions entry 193): out beyond the water that can be fished, or all the water there is;
  // it is there to see, so nothing about it is for taking a fish.
  for (const loc of Object.values(locations)) for (const z of loc.zones) if (z.noFishing) {
    const where = `location ${loc.id} zone ${z.id}`;
    if (z.cast) err(`${where}: nobody may fish here (noFishing), so "cast" is false`);
    for (const x of loc.zones) if (x.cast && x.minCastRange >= z.minCastRange) err(`${where}: a cast stops at its near edge, so ${x.id} beyond it can never be reached`);
    if (z.structure || z.hole || z.unlock || z.closed) err(`${where}: nobody may fish here, so it has no cover, hole, unlock or "closed" lines`);
    if (loc.scene.hotspots.some((h) => h.node?.handZone === z.id)) err(`${where}: nobody may fish here, by hand or with a net either`);
    for (const l of Object.values(legendaries)) if (l.spawn.locationId === loc.id && l.spawn.zone === z.id) err(`legendary ${l.id}: nobody may fish his water, "${z.id}", so he could never be hooked: his signs can show there, and his spawn is on the other side of the line`);
    for (const r of regions[loc.regionId]?.runs ?? []) if (r.fishable && r.locationId === loc.id && r.zones.includes(z.id)) err(`region ${loc.regionId} run ${r.id}: fishable, but nobody may fish "${z.id}"`);
  }
  // A kind that lives only where nobody may fish is one to see: as a fish it would leave a gap in its wing that nothing could fill.
  for (const sp of Object.values(species)) {
    const homes = occurrences.filter((o) => o.speciesId === sp.id);
    const shut = (o: S.Occurrence) => o.zones.every((zid) => locations[o.locationId]?.zones.some((z) => z.id === zid && z.noFishing));
    if (sp.kind !== 'sighting' && homes.length && homes.every(shut)) err(`species ${sp.id}: lives only in water nobody may fish, so it can never be caught: make it a sighting, or give it other water`);
  }

  // The flood pulse: zones and places tied to a water level need a region with a water calendar,
  // and at every level a place that is open must still have water to cast into from the bank.
  for (const loc of Object.values(locations)) {
    const cal = regions[loc.regionId]?.water;
    const where = `location ${loc.id}`;
    const tied = loc.zones.some((z) => z.water) || loc.unlock.some((u) => u.type === 'water');
    if (tied && !cal) err(`${where}: uses water levels, but region "${loc.regionId}" has no water calendar`);
    if (!cal || !loc.zones.some((z) => z.cast)) continue;
    for (const level of new Set(cal)) {
      const gate = loc.unlock.find((u) => u.type === 'water');
      if (gate && gate.type === 'water' && !gate.levels.includes(level)) continue;
      const cast = loc.zones.filter((z) => z.cast && (!z.water || z.water.includes(level)));
      if (!cast.some((z) => z.minCastRange === 0)) err(`${where}: at ${level} water no castable zone starts at the bank (minCastRange 0)`);
    }
  }
  // The tide by the hour (decisions entry 193): a tide condition needs a tide to read, and nothing may need one
  // particular tide. At some hours a player who always comes then waits weeks for one, so a tide makes a time better:
  // it opens no place, sets no errand, shuts in no legend, and leaves a bank to cast from at every state.
  const tidal = (loc: S.Location | undefined) => !!(loc?.tide ?? regions[loc?.regionId ?? '']?.tide);
  const onTide = (conds: readonly S.Cond[] | undefined): boolean => !!conds?.some((c) => c.type === 'tide' || ((c.type === 'not' || c.type === 'since') && onTide([c.cond])));
  const needsNoTide = (conds: readonly S.Cond[] | undefined, where: string) => {
    if (onTide(conds)) err(`${where}: waits on the tide, and nothing may need one particular tide (spec section 14)`);
  };
  for (const r of Object.values(regions)) needsNoTide(r.unlock, `region ${r.id} unlock`);
  for (const q of Object.values(quests)) {
    needsNoTide(q.when?.flat(), `quest ${q.id} when`);
    if ('when' in q.goal) needsNoTide(q.goal.when?.flat(), `quest ${q.id} goal`);
  }
  for (const l of lessons) if (l.triggers.every((tr) => onTide(tr.if))) err(`lesson ${l.id}: every trigger waits on the tide, and nothing may need one particular tide (spec section 14)`);
  for (const loc of Object.values(locations)) {
    needsNoTide(loc.unlock, `location ${loc.id} unlock`);
    for (const z of loc.zones) needsNoTide(z.unlock, `location ${loc.id} zone ${z.id} unlock`);
    if (!tidal(loc)) {
      const reads = [...loc.zones.map((z) => ({ id: `zone ${z.id}`, when: z.when })), ...loc.events.map((e) => ({ id: `event ${e.id}`, when: e.when })),
        ...loc.takers.map((t) => ({ id: `taker ${t.speciesId}`, when: t.when })), ...loc.scene.hotspots.map((h) => ({ id: `hotspot ${h.id}`, when: h.when }))];
      for (const x of reads) if (onTide(x.when?.flat())) err(`location ${loc.id} ${x.id}: waits on the tide, but neither the place nor its region has tide figures`);
      continue;
    }
    if (!loc.zones.some((z) => z.cast)) continue;
    const openAt = (z: S.Zone, state: S.WaterLevel) => !z.when || z.when.some((g) => g.every((c) => c.type !== 'tide' || c.states.includes(state)));
    for (const state of S.WATER) if (!loc.zones.some((z) => z.cast && z.minCastRange === 0 && openAt(z, state))) err(`location ${loc.id}: at ${state} tide no castable zone starts at the bank (minCastRange 0)`);
  }
  for (const o of occurrences) if (o.tideMod && !tidal(locations[o.locationId])) err(`occurrence ${o.speciesId}@${o.locationId}: changes with the tide, but neither the place nor its region has tide figures`);
  for (const loc of Object.values(locations)) if (tidal(loc) && regions[loc.regionId]?.water && loc.scene.backgrounds) {
    err(`location ${loc.id}: has a tide and a flood pulse, so its "backgrounds" could mean either: use zoneBackgrounds`);
  }
  for (const l of Object.values(legendaries)) {
    const home = locations[l.spawn.locationId];
    if (l.spawn.tide && !tidal(home)) err(`legendary ${l.id}: has a best tide, but neither the place nor its region has tide figures`);
    if (onTide(home?.zones.find((z) => z.id === l.spawn.zone)?.when?.flat())) err(`legendary ${l.id}: his water comes and goes with the tide, so he would need one (spec section 14)`);
    for (const g of l.signs) if (!tidal(home) && onTide(g.when?.flat())) err(`legendary ${l.id} sign ${g.id}: waits on the tide, but neither the place nor its region has tide figures`);
  }
  for (const it of Object.values(items)) for (const r of it.boat?.waters ?? []) if (!regions[r]) err(`item ${it.id}: boat waters name missing region "${r}"`);
  for (const loc of Object.values(locations)) for (const h of loc.scene.hotspots) {
    const n = h.node;
    if (n?.handZone && n.method === 'net' && !(occByLocation[loc.id] ?? []).some((o) => o.methods.includes('net') && o.zones.includes(n.handZone!))) {
      issues.warnings.push(`location ${loc.id} hotspot ${h.id}: net node, but nothing in zone "${n.handZone}" is caught by net`);
    }
  }

  for (const r of Object.values(recipes)) {
    const where = `recipe ${r.id}`;
    r.inputs.forEach((i) => needItem(i.item, where));
    r.tools.forEach((t) => needItem(t, where));
    needItem(r.station, where);
    needItem(r.output.item, where);
  }
  for (const t of Object.values(junk)) t.entries.forEach((e) => needItem(e.item, `junk ${t.id}`));
  for (const r of Object.values(rigs)) for (const slot of ['rod', 'line', 'reel', 'hook', 'bait', 'lure', 'float', 'sinker'] as const) needItem(r[slot], `rig ${r.id}`);
  for (const r of Object.values(rumours)) {
    needSpecies(r.speciesId, `rumour ${r.id}`);
    for (const cell of r.fillsCells) {
      const [dim, val] = cell.split(':');
      if (!['phase', 'month', 'zone', 'bait'].includes(dim) || !val) err(`rumour ${r.id}: bad cell "${cell}"`);
      if (dim === 'zone') {
        const [l, z] = val.split('/');
        if (!locations[l]?.zones.some((lz) => lz.id === z)) err(`rumour ${r.id}: unknown zone "${val}"`);
      }
      if (dim === 'bait' && !baitTypes.has(val) && !['trap', 'hand', 'net'].includes(val)) err(`rumour ${r.id}: unknown bait type "${val}"`);
    }
  }
  const lessonIds = new Set<string>();
  for (const l of lessons) {
    const where = `lesson ${l.id}`;
    if (lessonIds.has(l.id)) err(`${where}: duplicate id`);
    for (const r of l.requires) if (!lessonIds.has(r)) err(`${where}: requires "${r}", which must come earlier`);
    lessonIds.add(l.id);
    if (!regions[l.regionId]) err(`${where}: missing region "${l.regionId}"`);
    l.unlocks.recipes.forEach((r) => !recipes[r] && err(`${where}: missing recipe "${r}"`));
    l.after.forEach((i) => needItem(i, where));
    for (const tr of l.triggers) for (const c of tr.if) checkCond(c, where, false);
    if (l.via) {
      const pg = pages.find((p) => p.id === l.via);
      if (!pg) err(`${where}: missing page "${l.via}"`);
      else if (pg.lesson !== l.id) err(`${where}: page ${l.via} does not name this lesson back`);
    }
    // Never stuck: some trigger must come from simply fishing, not from luck with one particular event.
    if (!l.triggers.some((tr) => tr.if.every((c) => c.type === 'stat' || c.type === 'held' || c.type === 'kinds' || c.type === 'hookless'))) {
      issues.warnings.push(`${where}: every trigger waits on a particular event; add one that only needs fishing`);
    }
  }
  const thoughtIds = new Set<string>();
  for (const th of thoughts) {
    const where = `thought ${th.id}`;
    if (thoughtIds.has(th.id)) err(`${where}: duplicate id`);
    thoughtIds.add(th.id);
    if (!regions[th.regionId]) err(`${where}: missing region "${th.regionId}"`);
    checkWhen(th.when, where, false);
  }
  // The region contract's fixed points (docs/SPEC.md section 14); tests/regions.test.ts holds the rest of it.
  for (const r of Object.values(regions)) {
    const where = `region ${r.id}`;
    const at = locations[r.arrival.locationId];
    if (!at) err(`${where}: arrival at missing location "${r.arrival.locationId}"`);
    else if (at.regionId !== r.id || at.kind !== 'spot') err(`${where}: arrival must be a fishing spot in this region, not "${at.id}"`);
    else if (!at.zones.some((z) => z.cast)) err(`${where}: arrival at ${at.id}, where nothing can be cast into`);
    if (!rigs[r.arrival.rig]) err(`${where}: arrival rig "${r.arrival.rig}" is not a rig preset`);
    const hasPort = Object.values(locations).some((l) => l.regionId === r.id && l.kind === 'port');
    if (hasPort && !r.townGoal) err(`${where}: a region with a port needs a townGoal, the castaway's first thought in town`);
    for (const b of r.badges ?? []) {
      if (Object.values(regions).some((o) => o !== r && o.badges?.some((x) => x.id === b.id)) || r.badges!.filter((x) => x.id === b.id).length > 1) err(`${where}: badge id "${b.id}" is used twice`);
      for (const sp of b.sameDay ?? []) {
        const lives = Object.values(locations).some((l) => l.regionId === r.id && (occByLocation[l.id] ?? []).some((o) => o.speciesId === sp));
        if (!species[sp]) err(`${where} badge ${b.id}: missing species "${sp}"`);
        else if (!lives) err(`${where} badge ${b.id}: "${sp}" does not live in this region`);
      }
    }
    for (const x of r.exhibits ?? []) {
      needItem(x.item, `${where} exhibit`);
      checkWhen(x.when, `${where} exhibit ${x.item}`, false);
      if (!x.when.length) err(`${where} exhibit ${x.item}: needs a "when", or it is on show before it is handed over`);
    }
    for (const m of ['arrival', 'leaving'] as const) {
      const marked = thoughts.filter((t) => t.regionId === r.id && t.marks === m);
      if (marked.length > 1) err(`${where}: ${marked.length} thoughts mark the ${m}; one is enough`);
    }
    // The runs: real fish, real places, a peak inside the run, and a fishable run that has fish to bring.
    for (const run of r.runs ?? []) {
      const rw = `${where} run ${run.id}`;
      const loc = locations[run.locationId];
      if (!species[run.speciesId]) err(`${rw}: missing species "${run.speciesId}"`);
      if (!loc) err(`${rw}: missing location "${run.locationId}"`);
      else {
        if (loc.regionId !== r.id) err(`${rw}: location "${loc.id}" is not in this region`);
        for (const z of run.zones) if (!loc.zones.some((x) => x.id === z)) err(`${rw}: location ${loc.id} has no zone "${z}"`);
        const occ = (occByLocation[loc.id] ?? []).filter((o) => o.speciesId === run.speciesId);
        if (run.fishable && !run.zones.every((z) => occ.some((o) => o.zones.includes(z)))) err(`${rw}: a fishable run needs an occurrence of ${run.speciesId} in each of its zones`);
        if (!run.fishable && run.zones.some((z) => occ.some((o) => o.zones.includes(z)))) err(`${rw}: a closed run's fish must not bite in its zones`);
      }
      const [a, p, e] = [run.start, run.peak, run.end].map(mmddDay);
      if (!(a < p && p < e)) err(`${rw}: start, peak and end must come in that order within one year`);
    }
    // Legal sizes and the blackboard (decisions entry 196): real kinds that live here, one line to each. What the
    // board promises, and whether it can be won, is checked once everything resolves (asks.ts, possible.ts).
    const lives = (sp: string) => occurrences.some((o) => o.speciesId === sp && locations[o.locationId]?.regionId === r.id);
    const twice = (list: { speciesId: string }[], what: string) => {
      for (const [i, l] of list.entries()) {
        if (!species[l.speciesId]) err(`${what}: missing species "${l.speciesId}"`);
        else if (!lives(l.speciesId)) err(`${what}: ${l.speciesId} does not live in this region`);
        if (list.findIndex((x) => x.speciesId === l.speciesId) !== i) err(`${what}: ${l.speciesId} has two lines`);
      }
    };
    twice(r.sizes ?? [], `${where} sizes`);
    if (r.blackboard) {
      const b = r.blackboard;
      twice(b.lines, `${where} blackboard`);
      if (!people[b.keeper]) err(`${where} blackboard: missing keeper "${b.keeper}"`);
      else if (locations[people[b.keeper].locationId]?.regionId !== r.id) err(`${where} blackboard: its keeper, ${b.keeper}, is not in this region`);
      for (const l of b.lines) if (l.gone) checkWhen(l.gone, `${where} blackboard ${l.speciesId} gone`, false);
      if (b.smallest?.when) checkWhen(b.smallest.when, `${where} blackboard smallest`, false);
    }
  }
  // The two lists (decisions entry 196).
  if (lists.faintUntil) checkWhen(lists.faintUntil, 'lists.json faintUntil', false);
  for (const [i, l] of (lists.own?.lines ?? []).entries()) {
    const where = `lists.json own line ${l.id}`;
    if (lists.own!.lines.findIndex((x) => x.id === l.id) !== i) err(`${where}: duplicate id`);
    if (!l.written.length) err(`${where}: needs a "written", or it is never written`);
    checkWhen(l.written, where, false);
    for (const m of l.marks) checkWhen(m.when, `${where} mark`, false);
  }

  for (const r of Object.values(recipes)) {
    if (r.known === 'discover' && !lessons.some((l) => l.unlocks.recipes.includes(r.id)) && !pages.some((p) => p.recipes.includes(r.id)) && !Object.values(quests).some((q) => q.reward.recipes?.includes(r.id))) {
      err(`recipe ${r.id}: nothing teaches it (no lesson, page or quest)`);
    }
  }
  // What hotspots and unlocks wait on must exist; a zone that waits on the world must still leave the place a bank to cast from.
  for (const r of Object.values(regions)) for (const u of r.unlock) checkCond(u, `region ${r.id} unlock`, false);
  for (const loc of Object.values(locations)) {
    for (const h of loc.scene.hotspots) if (h.when) checkWhen(h.when, `hotspot ${loc.id}/${h.id}`, false);
    for (const u of loc.unlock) checkCond(u, `location ${loc.id} unlock`, false);
    for (const z of loc.zones) for (const u of z.unlock ?? []) {
      checkCond(u, `location ${loc.id} zone ${z.id} unlock`, false);
      if (u.type === 'carrying' && !u.why) err(`location ${loc.id} zone ${z.id}: locked by something to carry, and never says why`);
    }
    for (const z of loc.zones) if (z.closed) {
      const where = `location ${loc.id} zone ${z.id} closed`;
      if (!z.when) err(`${where}: the zone has no season to wait for`);
      // The season opens it on a {date}, and the tide at a {time}; water that waits on both can be closed by either.
      const conds = z.when?.flat() ?? [];
      const slots = [...(conds.some((c) => c.type !== 'tide') || !conds.length ? ['{date}'] : []), ...(onTide(conds) ? ['{time}'] : [])];
      for (const l of z.closed) if (slots.filter((x) => S.sayOf(l).includes(x)).length !== 1) err(`${where}: "${S.sayOf(l).slice(0, 40)}" never says when: put ${slots.join(' or ')} in it`);
      if (slots.length < 2) checkLines(z.closed, where);
      else for (const x of slots) checkLines(z.closed.filter((l) => S.sayOf(l).includes(x)), `${where} until ${x}`);
    }
    // Where a painting has ground between its waters, each zone says where its own is, and water that can close or be
    // locked beside water that stays open is shown closed there, so it needs both the place and the words (entry 152).
    const own = (z: S.Zone) => !!loc.scene.zoneBackgrounds?.[z.id];
    const together = loc.zones.filter((z) => (z.cast || z.noFishing) && !own(z)).sort((a, b) => a.minCastRange - b.minCastRange);
    const painted = together.filter((z) => z.painted);
    for (const z of loc.zones) if (z.painted && !together.includes(z)) err(`location ${loc.id} zone ${z.id}: only open water in the place's main painting is placed in it (painted)`);
    if (painted.length && painted.length < together.length) err(`location ${loc.id}: some zones say where in the painting they are and ${together.filter((z) => !z.painted).map((z) => z.id).join(', ')} does not`);
    if (!painted.length && together.length > 1 && together.some((z) => z.cast && (z.unlock || (z.when && !goesWithTide(loc, z))))) err(`location ${loc.id}: a zone here can close while another is open, and none says where in the painting it is (painted)`);
    for (const [i, z] of painted.entries()) {
      const where = `location ${loc.id} zone ${z.id} painted`;
      const p = z.painted!;
      if (p.near <= p.far) err(`${where}: the near edge is not below the far one`);
      if ((p.left ?? 0) >= (p.right ?? 1)) err(`${where}: its left is not left of its right`);
      const before = painted[i - 1]?.painted;
      if (before && before.far < p.near) err(`${where}: it overlaps ${painted[i - 1].id}, the zone before it`);
      if (z.cast && z.when && !z.closed && !goesWithTide(loc, z)) err(`location ${loc.id} zone ${z.id}: its season closes it in sight of open water, and it has no "closed" line to say why`);
    }
    // A hole in the ice (decisions entry 153): one to a place, all of it in the painting, and nothing in it that could
    // only be seen on open water. That no other water is open on the same day is checked in tests/regions.test.ts.
    const holes = loc.zones.filter((z) => z.hole);
    if (holes.length > 1) err(`location ${loc.id}: more than one zone is a hole (${holes.map((z) => z.id).join(', ')})`);
    for (const z of holes) {
      const where = `location ${loc.id} zone ${z.id} hole`;
      const { x, y, rx, ry } = z.hole!;
      if (!z.cast) err(`${where}: nothing can be let down it (cast is false)`);
      if (x - rx < 0 || x + rx > 1 || y - ry < 0 || y + ry > 1) err(`${where}: it runs off the painting`);
      if (z.painted || z.structure) err(`${where}: a hole is its own place in the painting and has no cover in it`);
      if (loc.sightZones.includes(z.id)) err(`${where}: no fish can be seen to cast to`);
      if (loc.events.some((e) => e.zone === z.id) || loc.takers.some((t) => t.zones.includes(z.id))) err(`${where}: a water event or a taker needs open water`);
      if (Object.values(legendaries).some((l) => l.spawn.locationId === loc.id && l.signs.some((g) => g.zone === z.id))) err(`${where}: a legend's sign needs open water`);
      if (occurrences.some((o) => o.locationId === loc.id && o.zones.includes(z.id) && o.methods.includes('sight'))) err(`${where}: an animal passing needs open water`);
    }
    // With no water to cast into, the zone that opens next says why (decisions entry 149).
    const always = (z: S.Zone, tide: S.WaterLevel) => z.cast && !z.unlock && (!z.when || z.when.some((g) => g.every((c) => c.type === 'tide' && c.states.includes(tide))));
    /** Whatever the date, is there one of these to cast into at every state of the tide? */
    const everyDay = (zones: S.Zone[]) => S.WATER.every((tide) => zones.some((z) => always(z, tide)));
    for (const level of new Set<S.WaterLevel | null>(regions[loc.regionId]?.water ?? [null])) {
      const there = loc.zones.filter((z) => z.cast && zoneExists(z, level));
      if (everyDay(there)) continue;
      for (const z of there) if (z.when && !z.closed) err(`location ${loc.id} zone ${z.id}: some days there is nowhere to cast here, and it has no "closed" line to say why`);
    }
    if (loc.kind === 'spot' && loc.zones.some((z) => z.cast) && !everyDay(loc.zones)) {
      issues.warnings.push(`location ${loc.id}: every castable zone is seasonal or locked; some days there may be nowhere to cast`);
    }
  }
  let lastPageLesson = -1;
  for (const p of pages) {
    if (p.lesson) {
      const li = lessons.findIndex((l) => l.id === p.lesson);
      if (li < 0) err(`page ${p.id}: unknown lesson "${p.lesson}"`);
      else if (li < lastPageLesson) err(`page ${p.id}: its lesson comes before the previous page's, so the pages would arrive out of order`);
      lastPageLesson = li;
    }
    p.recipes.forEach((r) => !recipes[r] && err(`page ${p.id}: missing recipe "${r}"`));
    p.rumours.forEach((r) => !rumours[r] && err(`page ${p.id}: missing rumour "${r}"`));
    p.names.forEach((l) => !legendaries[l] && err(`page ${p.id}: names unknown legend "${l}"`));
    p.clues.forEach((cid) => {
      const [lid, dim] = cid.split(':');
      if (!legendaries[lid]?.clues.some((x) => x.dimension === dim)) err(`page ${p.id}: gives unknown clue "${cid}"`);
      else if (!p.names.includes(lid)) err(`page ${p.id}: gives a clue to "${lid}" without naming him`);
    });
  }
  for (const l of Object.values(legendaries)) {
    needSpecies(l.speciesId, `legendary ${l.id}`);
    if (l.spawn.phases.length && l.spawn.phases.every((p) => p === 'dawn' || p === 'dusk')) err(`legendary ${l.id}: his best time is more than dawn or dusk (spec section 14)`);
    if (!locations[l.spawn.locationId]) err(`legendary ${l.id}: missing location`);
    else if (!locations[l.spawn.locationId].zones.some((z) => z.id === l.spawn.zone)) err(`legendary ${l.id}: missing zone "${l.spawn.zone}"`);
    for (const c of l.clues) {
      const src = c.sourceQuestId;
      const cid = `${l.id}:${c.dimension}`;
      // A wing's clue is written into the curator's letter about that wing.
      const person = src.startsWith('person:') ? people[src.slice(7)] : null;
      const ok = src.startsWith('museum:') ? !!letters.find((x) => x.id === `wing-${src.slice(7)}`)?.scene.some((b) => b.clue === cid)
        : src.startsWith('letter:') ? !!letters.find((x) => x.id === src.slice(7))?.scene.some((b) => b.clue === cid)
        : src.startsWith('page:') ? !!pages.find((x) => x.id === src.slice(5))?.clues.includes(cid)
        : person ? [person.meet, ...person.remarks.map((r) => r.scene), ...person.topics.map((t) => t.scene)].some((sc) => sc.some((b) => b.clue === cid))
        : quests[src]?.reward.clues?.includes(cid);
      if (!ok) err(`legendary ${l.id}: clue "${c.dimension}" is not given by "${src}"`);
    }
  }
  const questsByPerson: Record<string, S.Quest[]> = {};
  for (const q of Object.values(quests)) {
    const where = `quest ${q.id}`;
    if (!people[q.personId]) err(`${where}: missing person "${q.personId}"`);
    (questsByPerson[q.personId] ??= []).push(q);
    const g = q.goal;
    // A time of day can make something better, never the only time for it: dawn and dusk are short, and may fall in the player's night (spec section 14).
    if ('phase' in g && (g.phase === 'dawn' || g.phase === 'dusk')) err(`${where}: an errand never needs ${g.phase} (spec section 14)`);
    if ('speciesId' in g) needSpecies(g.speciesId, where);
    if ('item' in g) needItem(g.item, where);
    if ('locationId' in g && g.locationId && !locations[g.locationId]) err(`${where}: missing location "${g.locationId}"`);
    if (g.type === 'donate' && g.regionId && !regions[g.regionId]) err(`${where}: missing region "${g.regionId}"`);
    if (g.type === 'donate' && g.speciesId && g.regionId) err(`${where}: a donate goal names a kind or a wing, not both`);
    if (g.type === 'deliverFish' && g.to) {
      if (!people[g.to]) err(`${where}: missing person "${g.to}"`);
      if (g.to === q.personId) err(`${where}: a fish for someone else goes to another person`);
      if (!q.handover) err(`${where}: a fish taken to ${g.to} needs a handover scene`);
    } else if (q.handover) err(`${where}: a handover scene is only for a fish taken to another person`);
    if (q.handover) checkScene(q.handover, `${where} handover`);
    if (g.type === 'heard' && !people[g.personId]?.topics.some((t) => t.id === g.topic)) err(`${where}: ${g.personId} has no topic "${g.topic}"`);
    // Fishing with someone: they must ride somewhere, and wherever the errand is fished.
    if ((g.type === 'catch' || g.type === 'catchAny' || g.type === 'taken' || g.type === 'visit') && g.with) {
      if (!people[g.with]) err(`${where}: missing person "${g.with}"`);
      const rides = companions.filter((c) => c.personId === g.with);
      if (!rides.length) err(`${where}: ${g.with} is not a companion anywhere, so ${g.type === 'visit' ? 'nobody can be taken anywhere' : 'nothing can be fished'} with them`);
      const at = 'locationId' in g ? g.locationId : undefined;
      if (at && !rides.some((c) => c.locationId === at)) err(`${where}: ${g.with} does not ride at ${at}`);
    }
    if (g.type === 'catch' || g.type === 'catchAny') [g.lure, g.rod].forEach((i) => i && needItem(i, where));
    if (g.type === 'catchAny' && g.regionId && !regions[g.regionId]) err(`${where}: missing region "${g.regionId}"`);
    if (g.type === 'catchAny' && g.maxGrade && !['small', 'average', 'large', 'trophy', 'record'].includes(g.maxGrade)) err(`${where}: unknown grade "${g.maxGrade}"`);
    if (g.type === 'taken' && g.takerId) {
      needSpecies(g.takerId, where);
      if (!Object.values(locations).some((l) => l.takers.some((t) => t.speciesId === g.takerId))) err(`${where}: ${g.takerId} takes fish nowhere`);
    }
    if (g.type === 'slam') g.speciesIds.forEach((sp) => needSpecies(sp, where));
    if (g.type === 'sight') {
      const evs = Object.values(locations).filter((l) => !g.locationId || l.id === g.locationId).flatMap((l) => l.events);
      if (!evs.some((e) => (!g.eventId || e.id === g.eventId) && (!g.kind || e.kind === g.kind))) err(`${where}: no water event matches this sighting goal`);
    }
    if (g.type === 'junk' && g.regionId && !regions[g.regionId]) err(`${where}: missing region "${g.regionId}"`);
    if (g.type === 'craft' && !Object.values(recipes).some((r) => r.output.item === g.item)) err(`${where}: no recipe makes "${g.item}", so it cannot be made by hand`);
    if (g.type === 'list' && !Object.values(items).some((i) => i.reads === 'list')) err(`${where}: there is no list to pencil`);
    // Alaska's catch fields: real baits, runs, zones and kinds; a named fish that exists.
    if (g.type === 'catch' || g.type === 'catchAny') {
      if (g.type === 'catch') g.eachBait?.forEach((i) => needItem(i, where));
      if (g.type === 'catchAny') g.speciesIds?.forEach((sp) => needSpecies(sp, where));
      if (g.countOver && !Object.values(regions).some((r) => r.runs?.some((x) => x.id === g.countOver!.run && x.count))) err(`${where}: no counted run "${g.countOver.run}"`);
      if (g.zoneId && !Object.values(locations).some((l) => (!g.locationId || l.id === g.locationId) && l.zones.some((z) => z.id === g.zoneId))) err(`${where}: no zone "${g.zoneId}"${g.locationId ? ` at ${g.locationId}` : ''}`);
      if (g.daysOpen && !Object.values(locations).some((l) => (!g.locationId || l.id === g.locationId) && l.zones.some((z) => (!g.zoneId || z.id === g.zoneId) && z.when?.flat().some((c) => c.type === 'date')))) err(`${where}: daysOpen, but no zone here opens on a date`);
      if (g.flesh && g.type === 'catch' && !species[g.speciesId]?.flesh) err(`${where}: ${g.speciesId} has no flesh share to roll`);
    }
    if (g.type === 'legend' && !legendaries[g.id]) err(`${where}: missing legend or named fish "${g.id}"`);
    // The reef's goals (decisions entry 196): only that what they name exists. Whether they can be met is in asks.ts and possible.ts.
    if (g.type === 'seen') {
      g.speciesIds?.forEach((sp) => needSpecies(sp, where));
      if (g.legend && !legendaries[g.legend]) err(`${where}: missing legend "${g.legend}"`);
      if (g.zoneId && !Object.values(locations).some((l) => (!g.locationId || l.id === g.locationId) && l.zones.some((z) => z.id === g.zoneId))) err(`${where}: no zone "${g.zoneId}"${g.locationId ? ` at ${g.locationId}` : ''}`);
    }
    if (g.type === 'escaped') needSpecies(g.takerId, where);
    if (g.type === 'board' && !regions[g.regionId]?.blackboard) err(`${where}: region "${g.regionId}" has no blackboard`);
    if (g.type === 'answer') checkScene(g.scene, `${where} question`);
    if (g.type === 'quiz') {
      checkScene(g.open, `${where} quiz open`);
      checkScene(g.lost, `${where} quiz lost`);
    }
    if (g.type === 'deliverFish') g.speciesIds?.forEach((sp) => needSpecies(sp, where));
    if (q.when) checkWhen(q.when, where, true);
    q.reward.items?.forEach((i) => needItem(i.item, where));
    q.reward.rumours?.forEach((r) => !rumours[r] && err(`${where}: missing rumour "${r}"`));
    q.reward.recipes?.forEach((r) => !recipes[r] && err(`${where}: missing recipe "${r}"`));
    for (const c of q.reward.clues ?? []) if (!isClue(c)) err(`${where}: unknown clue "${c}"`);
    checkScene(q.offer, `${where} offer`);
    checkScene(q.done, `${where} done`);
    checkSaid(q.reward, q.done, `${where} done`);
  }
  for (const list of Object.values(questsByPerson)) list.sort((a, b) => a.order - b.order);
  for (const p of Object.values(people)) {
    const where = `person ${p.id}`;
    if (!locations[p.locationId]) err(`${where}: missing location "${p.locationId}"`);
    checkScene(p.meet, `${where} meet`);
    checkLines(p.idle, `${where} idle`);
    if (p.daily) checkLines(p.daily.rumour, `${where} daily rumour`);
    const seen = new Set<string>();
    for (const r of p.remarks) {
      if (seen.has(`remark:${r.id}`)) err(`${where}: duplicate remark "${r.id}"`);
      seen.add(`remark:${r.id}`);
      checkWhen(r.when, `${where} remark ${r.id}`, true);
      if (r.unless) checkWhen(r.unless, `${where} remark ${r.id} unless`, true);
      checkScene(r.scene, `${where} remark ${r.id}`);
    }
    for (const t of p.topics) {
      if (seen.has(`topic:${t.id}`)) err(`${where}: duplicate topic "${t.id}"`);
      seen.add(`topic:${t.id}`);
      checkWhen(t.when, `${where} topic ${t.id}`, true);
      checkScene(t.scene, `${where} topic ${t.id}`);
      if (t.reward) {
        t.reward.items?.forEach((i) => needItem(i.item, `${where} topic ${t.id}`));
        t.reward.rumours?.forEach((r) => !rumours[r] && err(`${where} topic ${t.id}: missing rumour "${r}"`));
        t.reward.clues?.forEach((c) => !isClue(c) && err(`${where} topic ${t.id}: unknown clue "${c}"`));
        checkSaid(t.reward, t.scene, `${where} topic ${t.id}`);
      }
    }
    if (p.daily) {
      // The count's slots are the counted runs' own, in this person's region ({kings}, {reds}).
      const home = regions[locations[p.locationId]?.regionId ?? ''];
      const slots = new Set(['moon', 'fish', 'place', 'phase', ...(home?.runs ?? []).flatMap((r) => (r.count ? [r.count.slot] : []))]);
      const sets = S.dailyTemplates(p.daily);
      for (const [, list] of sets) {
        for (const t of list) for (const m of t.matchAll(/\{(\w+)\}/g)) if (!slots.has(m[1].toLowerCase())) err(`${where} daily: unknown slot "{${m[1]}}" in "${t}"`);
      }
      // A day must always have something to say, with no kind caught yet.
      for (const [tide, list] of sets) {
        if (!list.some((t) => !/\{(fish|place)\}/i.test(t))) err(`${where} daily: every ${tide} line names a caught fish, so a player who has caught none hears nothing: add one that does not`);
      }
      // Water lines are for a river: the person's region must have a water calendar.
      if (p.daily.water && !regions[locations[p.locationId]?.regionId ?? '']?.water) err(`${where} daily: water lines, but the region has no flood pulse`);
    }
  }
  // Every museum wing has the curator's letter, sent once the wing is finished: it pays, and says the wing's clue.
  const curator = Object.values(locations).flatMap((l) => l.scene.hotspots).find((h) => h.kind === 'museum')?.ref;
  for (const r of Object.keys(regions)) {
    const wing = occurrences.some((o) => {
      const sp = species[o.speciesId];
      return locations[o.locationId]?.regionId === r && sp && sp.kind !== 'sighting' && !sp.conservation.releaseOnly && !sp.gathersAs;
    });
    if (!wing || !curator) continue;
    const l = letters.find((x) => x.id === `wing-${r}`);
    if (!l) err(`region ${r}: no letter "wing-${r}" for its museum wing`);
    else {
      if (l.from !== curator) err(`letter ${l.id}: a wing's letter comes from the curator, ${curator}`);
      if (!l.when.every((g) => g.some((c) => c.type === 'flag' && c.flag === `wing:${r}`))) err(`letter ${l.id}: must wait for the flag "wing:${r}"`);
      if (!l.reward?.coins) err(`letter ${l.id}: a finished wing pays`);
    }
  }
  const seenLetters = new Set<string>();
  for (const l of letters) {
    const where = `letter ${l.id}`;
    if (seenLetters.has(l.id)) err(`${where}: duplicate id`);
    seenLetters.add(l.id);
    if (!people[l.from]) err(`${where}: missing person "${l.from}"`);
    checkWhen(l.when, where, true);
    checkScene(l.scene, where);
    if (l.reward) {
      l.reward.items?.forEach((i) => needItem(i.item, where));
      l.reward.rumours?.forEach((r) => !rumours[r] && err(`${where}: missing rumour "${r}"`));
      l.reward.recipes?.forEach((r) => !recipes[r] && err(`${where}: missing recipe "${r}"`));
      l.reward.clues?.forEach((c) => !isClue(c) && err(`${where}: unknown clue "${c}"`));
      checkSaid(l.reward, l.scene, where);
    }
  }
  for (const s of Object.values(shops)) {
    if (!locations[s.locationId]) err(`shop ${s.id}: missing location`);
    s.stock.forEach((e) => needItem(e.item, `shop ${s.id}`));
    s.stock.forEach((e) => needItem(e.requiresItem, `shop ${s.id} ${e.item}`));
    for (const e of s.stock) if (e.requiresItem && !e.lockedNote) issues.warnings.push(`shop ${s.id} ${e.item}: held back for ${e.requiresItem} with no lockedNote to say why`);
    for (const e of s.stock) {
      if (!e.requiresQuest) continue;
      if (!quests[e.requiresQuest]) err(`shop ${s.id} ${e.item}: unknown errand "${e.requiresQuest}"`);
      if (!e.lockedNote) err(`shop ${s.id} ${e.item}: held back for an errand with no lockedNote to say why`);
    }
    if (s.keeper && !people[s.keeper]) err(`shop ${s.id}: missing keeper "${s.keeper}"`);
  }

  // Research: every species, occurrence, water event, taker and run cites a checked source, and every species has
  // notes for its painting. Sources that no one has checked yet are allowed, and reported.
  if (research) {
    let pending = 0;
    const cite = (sources: S.SourceRef[] | undefined, where: string, what: string) => {
      if (!sources?.length) return err(`${where}: every ${what} needs a source`);
      for (const r of sources) {
        if (!r.url || !r.accessed || !r.supports) err(`${where}: source "${r.title}" needs a url, the date it was checked and what it supports`);
        if (r.accessed === 'pending-review') pending++;
      }
    };
    for (const sp of Object.values(species)) {
      cite(sp.sources, `species ${sp.id}`, 'species');
      if (!sp.visualNotes) err(`species ${sp.id}: no visualNotes for its painting`);
    }
    for (const o of occurrences) cite(o.sources, `occurrence ${o.speciesId} at ${o.locationId}`, 'occurrence');
    for (const l of Object.values(locations)) {
      for (const e of l.events) cite(e.sources, `location ${l.id} event ${e.id}`, 'water event');
      for (const t of l.takers) cite(t.sources, `location ${l.id} taker ${t.speciesId}`, 'taker');
    }
    for (const r of Object.values(regions)) if (r.tide) cite(r.tide.sources, `region ${r.id} tide`, 'tide');
    for (const l of Object.values(locations)) if (l.tide) cite(l.tide.sources, `location ${l.id} tide`, 'tide');
    for (const r of Object.values(regions)) for (const run of r.runs ?? []) cite(run.sources, `region ${r.id} run ${run.id}`, 'run');
    for (const r of Object.values(regions)) for (const x of r.closures ?? []) cite(x.sources, `region ${r.id} closure ${x.id}`, 'closed season');
    for (const r of Object.values(regions)) for (const x of r.sizes ?? []) cite(x.sources, `region ${r.id} size of ${x.speciesId}`, 'legal size');
    for (const l of Object.values(locations)) for (const h of l.scene.hotspots) if (h.cure) cite(h.cure.sources, `location ${l.id} hotspot ${h.id}`, 'smokehouse');
    if (pending) issues.warnings.push(`${pending} source references are marked "pending-review" (research pass has not verified them)`);
  }

  const seenComp = new Set<string>();
  for (const c of companions) {
    const where = `companion ${c.id}`;
    if (seenComp.has(c.id)) err(`${where}: duplicate id`);
    seenComp.add(c.id);
    if (!people[c.personId]) err(`${where}: missing person "${c.personId}"`);
    const loc = locations[c.locationId];
    if (!loc) err(`${where}: missing location "${c.locationId}"`);
    for (const zid of c.zones ?? []) if (loc && !loc.zones.some((z) => z.id === zid && z.cast)) err(`${where}: "${zid}" is not a zone a cast can reach`);
    if (c.when) checkWhen(c.when, where, true);
    for (const [cue, lines] of Object.entries(c.lines)) checkLines(lines, `${where} cue ${cue}`, true);
    for (const cue of Object.keys(c.lines)) {
      // A legend's own cues name him; land:<id> may name a kind or a legend.
      const [kind, id] = cue.split(':');
      if (id && (kind === 'legend' || (kind === 'lost' && !['snapped', 'pulled', 'spooled', 'cut'].includes(id)))) {
        if (!legendaries[id]) err(`${where} cue ${cue}: unknown legend "${id}"`);
      } else if (kind === 'land' && id && !['new', 'small', 'large', 'trophy', 'record'].includes(id) && !legendaries[id]) needSpecies(id, `${where} cue ${cue}`);
      else if (kind === 'event' && loc && !loc.events.some((e) => e.kind === id || e.id === id)) err(`${where} cue ${cue}: no water event of that kind or id happens here`);
    }
    if (!c.lines.land && !c.lines.arrive) issues.warnings.push(`${where}: no "land" or "arrive" lines, so it may never speak`);
  }

  legendRules(legendaries, { locations, people, quests, letters, regions, species, occByLocation }, checkWhen, issues, checkLines);
  // The other castaway's list: one line per legend, in order, and something to read it in.
  const listed = Object.values(legendaries).filter((l) => l.list);
  for (const l of listed) if (l.tier !== 'legend') err(`named fish ${l.id}: has a line on the list, which is for legends`);
  if (new Set(listed.map((l) => l.list!.order)).size < listed.length) err('the list: two legends share a line number');
  if (listed.length && !Object.values(items).some((i) => i.reads === 'list')) err('the list: no item reads it');

  const content: Content = {
    balance, regions, locations, species, occurrences, occByLocation, items, recipes, rumours, pages, lessons, thoughts, junk, rigs,
    legendaries, people, letters, quests, questsByPerson, shops, companions, lists, baitTypes: [...baitTypes],
  };
  const shut = closureIssues(content);
  issues.errors.push(...shut.errors);
  issues.warnings.push(...shut.warnings);
  // Only once every id resolves: these read items, zones and species through the assembled content.
  if (!issues.errors.length) {
    for (const m of gearLadderIssues(content)) err(m);
    for (const m of askIssues(content)) err(m);
    const stuck = possibleIssues(content);
    issues.errors.push(...stuck.errors);
    issues.warnings.push(...stuck.warnings);
  }
  return { content, issues };
}

/**
 * The legend rules (improvement spec 12, checks). A legend whose signs are written is held to all of them: two
 * routes to every clue, one a person, a letter or the museum and one a sign; signs of three kinds or more; every
 * person in his regions with something to say when he is seen, hooked and landed; and no route from another
 * region. One with no signs yet is only warned: its arc is still to be written.
 *
 * A named fish (spec 13.4) is held to its own: one or two conditions, each one a clue, all from one teller in
 * his region, and that teller with something to say when he is landed.
 */
function legendRules(
  legendaries: Record<string, S.Legendary>,
  c: { locations: Record<string, S.Location>; people: Record<string, S.Person>; quests: Record<string, S.Quest>; letters: S.Letter[]; regions: Record<string, S.Region>; species: Record<string, S.Species>; occByLocation: Record<string, S.Occurrence[]> },
  checkWhen: (when: S.Cond[][], where: string, personal: boolean) => void,
  issues: Issues,
  checkLines: (lines: S.Said[], where: string) => void,
): void {
  const err = (m: string) => issues.errors.push(m);
  const regionOfPerson = (id: string) => c.locations[c.people[id]?.locationId ?? '']?.regionId;
  // Who gives a clue: a person (by errand, letter or their own words), the museum of a region, or the pages,
  // which wash up in the first region, where the game begins.
  const firstRegion = Object.values(c.regions).sort((a, b) => a.order - b.order)[0]?.id;
  const teller = (src: string): { person?: string; region?: string } => {
    if (src.startsWith('museum:')) return { region: src.slice(7) };
    if (src.startsWith('page:')) return { region: firstRegion };
    const person = src.startsWith('person:') ? src.slice(7) : src.startsWith('letter:') ? c.letters.find((x) => x.id === src.slice(7))?.from : c.quests[src]?.personId;
    return { person, region: person ? regionOfPerson(person) : undefined };
  };
  for (const l of Object.values(legendaries)) {
    const where = `${l.tier === 'named' ? 'named fish' : 'legendary'} ${l.id}`;
    const home = c.locations[l.spawn.locationId];
    const regions = l.regions ?? (home ? [home.regionId] : []);
    for (const r of regions) if (!c.regions[r]) err(`${where}: missing region "${r}"`);
    const ids = new Set<string>();
    for (const g of l.signs) {
      if (ids.has(g.id)) err(`${where}: duplicate sign "${g.id}"`);
      ids.add(g.id);
      // A sign across the water can show where nobody may fish; one that comes to the line cannot.
      const sees = VIEW_SIGNS.has(g.kind) && home?.zones.some((z) => z.id === g.zone && z.noFishing);
      if (home && !sees && !home.zones.some((z) => z.id === g.zone && z.cast)) err(`${where} sign ${g.id}: "${g.zone}" is not a fishing zone at ${home.name}`);
      if (g.teaches && !l.clues.some((x) => x.dimension === g.teaches)) err(`${where} sign ${g.id}: teaches "${g.teaches}", which he has no clue for`);
      if (g.teaches && !g.taught) err(`${where} sign ${g.id}: teaches with no "taught" words`);
      if (g.after) checkWhen(g.after, `${where} sign ${g.id}`, false);
    }
    for (const p of l.fight?.phases ?? []) if (p.until <= 0 && p !== l.fight!.phases!.at(-1)) err(`${where}: a fight phase before the last needs "until" above 0`);
    for (const clue of l.clues) {
      const from = teller(clue.sourceQuestId).region;
      if (from && !regions.includes(from)) err(`${where}: clue "${clue.dimension}" comes from ${from}, outside his regions`);
    }
    // A protected kind goes back, so it has no keeping; any other kind is a choice with a story either way.
    const keepable = !c.species[l.speciesId]?.conservation.releaseOnly && !outOfSize(sizeLimits(c, l.spawn.locationId, l.speciesId, l.spawn.zone), l.lengthCm);
    if (l.story) {
      l.story.lost.forEach((g, i) => checkLines(g, `${where} story lost ${i + 1}`));
      for (const k of ['kept', 'released', 'again'] as const) if (l.story[k]) checkLines(l.story[k]!, `${where} story ${k}`);
    }
    if (l.story && keepable && (!l.story.keep || !l.story.kept)) err(`${where}: no words for keeping him`);
    if (l.story && !keepable && (l.story.keep || l.story.kept)) err(`${where}: words for keeping him, but his kind always goes back`);
    const speaks = (when: S.Cond[][], keys: string[], stages: string[]) => when.some((g) => g.some((x) =>
      (x.type === 'count' && keys.includes(x.key)) || (x.type === 'legend' && x.id === l.id && stages.includes(x.stage))));
    // Landed, whatever became of him: one remark that holds either way, or one for each.
    const landedRemark = (rs: S.Remark[]) => (keepable ? ['kept', 'released'] : ['released']).every((fate) => rs.some((r) => r.when.some((g) => g.some((x) =>
      (x.type === 'count' && x.key === `landed:${l.id}`) || (x.type === 'legend' && x.id === l.id && x.stage === 'landed' && (!x.fate || x.fate === fate))))));
    if (l.tier === 'named') {
      if (!l.story) err(`${where}: no story words for losing and landing him`);
      if (l.clues.length < 1 || l.clues.length > 2) err(`${where}: ${l.clues.length} conditions; a named fish has one or two`);
      // His conditions are exactly his clues: nothing he waits on that nobody tells.
      const s = l.spawn;
      const has = { where: true, when: s.phases.length > 0, season: s.months.length > 0, bait: s.rig.length > 0, moon: !!s.moon?.length, tide: !!s.tide };
      for (const [dim, on] of Object.entries(has)) {
        if (on !== l.clues.some((x) => x.dimension === dim)) err(`${where}: "${dim}" is ${on ? 'a condition nobody tells' : 'told, but no condition of his'}`);
      }
      const tellers = new Set(l.clues.map((x) => { const t = teller(x.sourceQuestId); return t.person ?? t.region; }));
      if (tellers.size > 1) err(`${where}: told by ${[...tellers].join(' and ')}; a named fish is one person's story`);
      const person = l.clues.map((x) => teller(x.sourceQuestId).person).find(Boolean);
      if (person && !landedRemark(c.people[person]?.remarks ?? [])) err(`${where}: ${person} tells his story, and has no remark for when he is landed`);
      continue;
    }
    if (!l.signs.length) {
      issues.warnings.push(`${where}: no signs yet, so the legend rules wait for his arc`);
      continue;
    }
    // Two routes per clue: a person, a letter or the museum, and a sign.
    for (const clue of l.clues) if (!l.signs.some((g) => g.teaches === clue.dimension)) err(`${where}: no sign teaches "${clue.dimension}", so it has one route`);
    if (new Set(l.signs.map((g) => g.kind)).size < 3) err(`${where}: signs of ${new Set(l.signs.map((g) => g.kind)).size} kinds; he needs three or more`);
    if (!l.story) err(`${where}: no story words for losing, keeping and letting him go`);
    // Everyone in his regions reacts when he is seen, hooked and landed.
    for (const p of Object.values(c.people)) {
      if (!regions.includes(regionOfPerson(p.id) ?? '')) continue;
      const rs = p.remarks ?? [];
      if (!rs.some((r) => speaks(r.when, [`sign:${l.id}`], ['seen']))) err(`${where}: ${p.id} has no remark for when he is seen`);
      if (!rs.some((r) => speaks(r.when, [`lost:${l.id}`, `hooked:${l.id}`], ['hooked']))) err(`${where}: ${p.id} has no remark for when he is hooked`);
      if (!landedRemark(rs)) err(`${where}: ${p.id} has no remark for when he is landed`);
      // Losing him is old news once he has been landed: a remark about the loss gives way.
      for (const r of rs) {
        if (speaks(r.when, [`lost:${l.id}`], []) && !(r.unless && speaks(r.unless, [`landed:${l.id}`], ['landed']))) {
          err(`${where}: ${p.id}'s remark "${r.id}" speaks of losing him, and would still be said after he is landed (add an unless)`);
        }
      }
    }
  }
}
