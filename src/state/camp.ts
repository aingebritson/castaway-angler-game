/**
 * Living off the land: what is picked up (a bottle opens, a crate breaks open), gathering, bottles and their
 * pages, crafting, cleaning and smoking fish, traps, and the raft off the island.
 */
import type { Content } from '../content/assemble';
import type { GatherNode, Hotspot, Location } from '../content/schema';
import { type CatchCtx, type Rig, candidatePool, resolveHandCatch } from '../sim/catch';
import { weighted } from '../sim/rng';
import { craftCheck, nodeOpen, pickProvisions, recipeView, refreshNode, resolveTrap, soakPhases, tablePick } from '../sim/world';
import { hearOf } from './legends';
import { teach } from './lessons';
import { zonesNow } from './travel';
import type { GameState } from './state';
import { type Ctx, type GameEvent, type Reveal, addItem, autoEquip, countEvent, entry, has, isDark, log, rigOf, sunAt, takeItem, tidyRig, toast, withRng } from './core';
import { creelLimit, grantClue, keepFish, recordCatch } from './catching';
import { bump, runningQuests } from './errands';

// ---------- pickups ----------

export function gain(s: GameState, ctx: Ctx, itemId: string, qty: number, events: GameEvent[]): void {
  if (itemId === 'message-bottle') {
    events.push(...openBottle(s, ctx));
    return;
  }
  if (itemId === 'crate') {
    events.push(toast('A waterlogged crate. I prise it open.', '📦'));
    withRng(s, (rng) => {
      const table = ctx.content.junk['beach-wrack'].entries.filter((e) => e.item !== 'message-bottle');
      for (let i = 0; i < 3; i++) {
        const e = weighted(rng, table, (t) => t.weight);
        if (e) gain(s, ctx, e.item, 1, events);
      }
    });
    return;
  }
  addItem(s, itemId, qty);
  autoEquip(s, ctx.content, itemId);
  events.push({ type: 'gain', itemId, qty });
}

export function pickup(s: GameState, ctx: Ctx, ref: string): GameEvent[] {
  const events: GameEvent[] = [];
  if (ref === 'start-rod' && !s.flags.hasRod) {
    s.flags.hasRod = true;
    for (const id of ['old-rod', 'old-line', 'rusty-hook']) gain(s, ctx, id, 1, events);
    log(s, ctx, 'story', 'Found a fishing rod tangled in the wrack: cracked, salt-stiff, one rusty hook still on the line. It is the best thing I own. It is the only thing I own.');
    events.push(toast('An old rod, a length of line and one rusty hook.', '🎣', 'good'));
    return events;
  }
  // Any other pickup is a single thing, found once: its description goes in the log.
  const it = ctx.content.items[ref];
  if (it && !s.everHeld[ref]) {
    gain(s, ctx, ref, 1, events);
    log(s, ctx, 'story', it.desc);
  }
  return events;
}

// ---------- gathering ----------

function nodeKey(locationId: string, hotspotId: string): string {
  return `${locationId}/${hotspotId}`;
}

export function nodeStatus(s: GameState, ctx: Ctx, loc: Location, h: Hotspot) {
  const def = h.node as GatherNode;
  const sun = sunAt(ctx, loc.id);
  const save = refreshNode(def, s.nodes[nodeKey(loc.id, h.id)], ctx.now, sun.local.dayKey);
  return { def, save, open: nodeOpen(def, sun.phase), needsTool: !!def.requiresTool && !has(s, def.requiresTool), sun };
}

export function gather(s: GameState, ctx: Ctx, hotspotId: string): GameEvent[] {
  const loc = ctx.content.locations[s.locationId];
  const h = loc?.scene.hotspots.find((x) => x.id === hotspotId);
  if (!loc || !h?.node) return [];
  const { def, save, open, needsTool, sun } = nodeStatus(s, ctx, loc, h);
  const key = nodeKey(loc.id, h.id);
  s.nodes[key] = save;
  if (needsTool) return [toast(`Too tough to take by hand. I need a ${ctx.content.items[def.requiresTool!].name.toLowerCase()}.`, '✋', 'warn')];
  if (!open) return [toast(def.phases?.includes('night') ? 'Nothing stirring. They come out when the light goes.' : 'Nothing here at this hour.', '🌗')];
  if (save.stock <= 0) return [toast('Picked clean for now. It will come back.', '⏳')];

  const events: GameEvent[] = [];
  const take = () => {
    const wasFull = save.stock >= def.max;
    s.nodes[key] = { ...save, stock: save.stock - 1, t: wasFull ? ctx.now : save.t };
  };

  if (def.handZone) {
    if (sun.phase === 'night' && isDark(s, ctx) && def.handZone !== 'swash') return [toast('Too dark to see what I am reaching for.', '🌑', 'warn')];
    const rig = rigOf(s, ctx.content) ?? bareHands(ctx.content);
    const cctx: CatchCtx = { content: ctx.content, locationId: loc.id, zoneId: def.handZone, phase: sun.phase, month: sun.local.month, local: sun.local, rig, method: def.method ?? 'hand' };
    const reveal = withRng(s, (rng) => {
      const pickd = weighted(rng, candidatePool(cctx), (c) => c.weight);
      if (!pickd) return null;
      return recordCatch(s, ctx, resolveHandCatch(cctx, pickd.species.id, rng), def.handZone!, def.method === 'net' ? 'net' : 'hand');
    });
    if (!reveal) return [toast('Nothing here right now.', '🌊')];
    take();
    if (reveal.bagged) {
      const bonus = has(s, 'bait-basket') ? 1 : 0;
      gain(s, ctx, reveal.bagged.item, reveal.bagged.qty + bonus, events);
      if (reveal.isNew) events.push({ type: 'reveal', reveal });
    } else events.push({ type: 'reveal', reveal });
    return events;
  }

  let itemId = def.item ?? null;
  if (def.table) {
    const nth = def.max - save.stock;
    itemId = tablePick(def, s.seed, `${key}@${save.day ?? ''}`, nth);
  }
  if (!itemId) return [];
  take();
  const item = ctx.content.items[itemId];
  const bonus = item?.kind === 'bait' && has(s, 'bait-basket') ? 1 : 0;
  gain(s, ctx, itemId, 1 + bonus, events);
  return events;
}

function bareHands(content: Content): Rig {
  const none = Object.values(content.items).find((i) => i.rod && i.rod.tier === 0)!;
  const line = Object.values(content.items).find((i) => i.line)!;
  return { rod: none, line, reel: null, hook: null, bait: null, lure: null, float: null, sinker: null, method: 'bait' };
}

// ---------- bottles, pages, rumours ----------

export function applyRumour(s: GameState, ctx: Ctx, rumourId: string): void {
  const r = ctx.content.rumours[rumourId];
  if (!r) return;
  const e = entry(s, r.speciesId);
  if (e.rumours.includes(rumourId)) return;
  e.rumours.push(rumourId);
  for (const cell of r.fillsCells) if (!e.cells[cell]) e.cells[cell] = 'r';
  const sp = ctx.content.species[r.speciesId];
  const who = e.state === 'caught' ? sp.commonName : 'A fish I have not caught';
  log(s, ctx, 'rumour', `${who}: “${r.text}” (${r.source})`, { speciesId: r.speciesId });
}

/**
 * A bottle on the line. When a lesson is waiting on the other castaway's
 * page, this is it: the page teaches the lesson. Otherwise it is just glass.
 */
export function openBottle(s: GameState, ctx: Ctx): GameEvent[] {
  s.stats.castsSinceBottle = 0;
  const lesson = s.stage ? ctx.content.lessons.find((l) => l.id === s.stage!.lesson) : null;
  const page = lesson?.via ? ctx.content.pages.find((p) => p.id === lesson.via) : null;
  if (!lesson || !page || s.lessons.includes(lesson.id)) {
    s.stage = null;
    addItem(s, 'sea-glass', 1);
    return [toast('An empty bottle, worn frosty by the sand. The glass is a pretty green.', '🍾'), { type: 'gain', itemId: 'sea-glass', qty: 1 }];
  }
  const seen = s.stage!.seen;
  s.stage = null;
  s.pagesFound = Math.max(s.pagesFound + 1, page.order);
  log(s, ctx, 'page', `${page.title}. ${page.text}`);
  for (const r of page.rumours) applyRumour(s, ctx, r);
  for (const l of page.names) hearOf(s, ctx, l);
  for (const c of page.clues) grantClue(s, ctx, c);
  teach(s, ctx, lesson, seen);
  if (page.bearing) log(s, ctx, 'story', 'A bearing. West-south-west, two days. There is somewhere to go.');
  return [{ type: 'page', pageId: page.id, lessonId: lesson.id, seen }];
}

// ---------- camp ----------

export function craft(s: GameState, ctx: Ctx, recipeId: string): GameEvent[] {
  const r = ctx.content.recipes[recipeId];
  if (!r) return [];
  if (recipeView(r, s.recipesKnown) !== 'known') return [toast('I do not know how to make that yet.', '✋', 'warn')];
  const events: GameEvent[] = [];
  if (r.special === 'provisions') {
    const p = ctx.content.balance.provisions;
    const picks = pickProvisions(s.larder, p.fish, p.species);
    if (!picks) return [toast(`Provisions need ${p.fish} smoked fish of at least ${p.species} kinds.`, '🍱', 'warn')];
    s.larder = s.larder.filter((_, i) => !picks.includes(i));
  } else {
    const check = craftCheck(r, s.inventory);
    if (!check.ok) return [toast('I do not have everything for that yet.', '✋', 'warn')];
    for (const i of r.inputs) takeItem(s, i.item, i.qty);
  }
  const first = !s.everHeld[r.output.item];
  gain(s, ctx, r.output.item, r.output.qty, events);
  // Something someone asked to have made by hand.
  for (const { quest } of runningQuests(s, ctx)) {
    if (quest.goal.type === 'craft' && quest.goal.item === r.output.item) bump(s, ctx, quest.id, quest.goal.qty, r.output.qty);
  }
  tidyRig(s, ctx.content);
  const out = ctx.content.items[r.output.item];
  if (first && !['material', 'bait'].includes(out.kind)) log(s, ctx, 'craft', `Made a ${out.name.toLowerCase()}. ${out.desc}`);
  events.push({ type: 'sfx', id: 'craft' }, toast(`Made: ${out.name}${r.output.qty > 1 ? ` ×${r.output.qty}` : ''}`, out.glyph, 'good'));
  return events;
}

export function cleanFish(s: GameState, ctx: Ctx, uid: number): GameEvent[] {
  if (!has(s, 'stone-knife') && !has(s, 'fillet-knife')) return [toast('I need a knife to clean fish.', '🔪', 'warn')];
  const i = s.creel.findIndex((f) => f.uid === uid);
  if (i < 0) return [];
  const [fish] = s.creel.splice(i, 1);
  countEvent(s, 'cleaned');
  const events: GameEvent[] = [{ type: 'sfx', id: 'craft' }];
  gain(s, ctx, 'cut-bait', ctx.content.balance.camp.cleanBait, events);
  gain(s, ctx, 'fish-bone', ctx.content.balance.camp.cleanBones, events);
  const extra = ctx.content.species[fish.speciesId]?.cleanGives;
  if (extra) gain(s, ctx, extra, 1, events);
  return events;
}

export function releaseKept(s: GameState, _ctx: Ctx, uid: number): GameEvent[] {
  s.creel = s.creel.filter((f) => f.uid !== uid);
  return [toast('Slipped it back.', '🌊')];
}

/**
 * A rack fish can hang on, at a place (decisions entry 137): a town's smokehouse (`Hotspot.cure`, tuned by
 * `balance.smokehouse`), or the island's rack over the camp fire, which the player builds (`balance.camp`).
 * Null where there is neither.
 */
export function rackAt(content: Content, locationId: string): { name: string; slots: number; ms: number; made: string; needs?: string } | null {
  const hs = content.locations[locationId]?.scene.hotspots ?? [];
  const cure = hs.find((h) => h.cure)?.cure;
  const b = content.balance;
  if (cure) return { name: cure.name, slots: b.smokehouse.slots, ms: b.smokehouse.hours * 3_600_000, made: cure.made };
  if (hs.some((h) => h.station === 'fire')) return { name: 'Rack', slots: b.camp.rackSlots, ms: b.camp.smokeMin * 60_000, made: 'Smoked', needs: 'drying-rack' };
  return null;
}

/** The fish hanging where the player stands. */
export const rackHere = (s: GameState): GameState['rack'] => s.rack.filter((r) => r.at === s.locationId);

/** Fish that can be cured: anything with fins or a shell, but not a clam. */
export const curable = (content: Content, speciesId: string): boolean => content.species[speciesId]?.kind !== 'mollusc';

export function rackAdd(s: GameState, ctx: Ctx, uid: number): GameEvent[] {
  const rack = rackAt(ctx.content, s.locationId);
  if (!rack) return [];
  if (rack.needs && !has(s, rack.needs)) return [toast('I need a drying rack over the fire.', '🪜', 'warn')];
  if (rackHere(s).length >= rack.slots) return [toast(`The ${rack.name.toLowerCase()} is full.`, '🪜', 'warn')];
  const i = s.creel.findIndex((f) => f.uid === uid);
  if (i < 0 || !curable(ctx.content, s.creel[i].speciesId)) return [];
  const [fish] = s.creel.splice(i, 1);
  s.rack.push({ fish, startedAt: ctx.now, at: s.locationId });
  return [{ type: 'sfx', id: 'craft' }, toast(rack.needs ? 'Split and hung over the smoke.' : 'Split and left to cure.', '🔥')];
}

/** How long a slot's cure takes, by where it hangs. */
const cureMs = (slot: { at: string }, ctx: Ctx): number => rackAt(ctx.content, slot.at)?.ms ?? ctx.content.balance.camp.smokeMin * 60_000;

export const rackReady = (slot: { startedAt: number; at: string }, ctx: Ctx): boolean => ctx.now - slot.startedAt >= cureMs(slot, ctx);

/** How far along a slot is, 0 to 1, and the minutes left. */
export function rackProgress(slot: { startedAt: number; at: string }, ctx: Ctx): { k: number; minLeft: number } {
  const ms = cureMs(slot, ctx);
  return { k: Math.min(1, (ctx.now - slot.startedAt) / ms), minLeft: Math.max(0, Math.ceil((ms - (ctx.now - slot.startedAt)) / 60_000)) };
}

export function rackCollect(s: GameState, ctx: Ctx): GameEvent[] {
  const here = (r: GameState['rack'][number]) => r.at === s.locationId;
  const done = s.rack.filter((r) => here(r) && rackReady(r, ctx));
  const rack = rackAt(ctx.content, s.locationId);
  if (!done.length) return [toast(rack?.needs ? 'Not ready. Smoke takes its time.' : 'Not ready. Curing takes its time.', '⏳')];
  s.rack = s.rack.filter((r) => !done.includes(r));
  // A town's smokehouse says how it cured them; the island's rack smoked them.
  for (const r of done) s.larder.push({ ...r.fish, smoked: true, ...(rack?.needs ? {} : { curedAt: s.locationId }) });
  const word = (rack?.made ?? 'Smoked').toLowerCase();
  return [{ type: 'sfx', id: 'keep' }, toast(`${done.length} ${word} fish into the larder.`, '🍱', 'good')];
}

// ---------- traps ----------

/** Where a trap sits at a location: the first zone anything can be trapped in. */
export function trapZone(content: Content, locationId: string, all = content.locations[locationId]?.zones ?? []): string | null {
  // Only zones that exist right now (the flood pulse can take one away), and none that is closed to fishing.
  const zones = all.filter((z) => !z.noFishing);
  const occ = (content.occByLocation[locationId] ?? []).find((o) => o.methods.includes('trap') && o.zones.some((z) => zones.some((lz) => lz.id === z)));
  return occ?.zones.find((z) => zones.some((lz) => lz.id === z && lz.cast)) ?? occ?.zones.find((z) => zones.some((lz) => lz.id === z)) ?? null;
}

export function trapSet(s: GameState, ctx: Ctx, trapItemId: string, baitId: string | null): GameEvent[] {
  const zoneId = trapZone(ctx.content, s.locationId, zonesNow(ctx, s.locationId, s));
  if (!zoneId) return [toast('Nowhere to set a trap here.', '🪤', 'warn')];
  if (s.traps.some((t) => t.locationId === s.locationId)) return [toast('There is already a trap down here.', '🪤')];
  if (!takeItem(s, trapItemId)) return [toast('No trap to set.', '🪤', 'warn')];
  if (baitId && !takeItem(s, baitId)) baitId = null;
  tidyRig(s, ctx.content);
  s.traps.push({ locationId: s.locationId, zoneId, itemId: trapItemId, baitId, setAt: ctx.now });
  return [{ type: 'sfx', id: 'splash' }, toast(baitId ? 'Trap baited and sunk. Now to leave it alone.' : 'Trap sunk without bait. It may still catch something.', '🪤', 'good')];
}

export function trapPeek(s: GameState, ctx: Ctx) {
  const trap = s.traps.find((t) => t.locationId === s.locationId);
  if (!trap) return null;
  const def = ctx.content.items[trap.itemId].trap!;
  const soakH = (ctx.now - trap.setAt) / 3_600_000;
  return { trap, soakH, ready: soakH >= def.minSoakH, def };
}

export function trapHaul(s: GameState, ctx: Ctx): GameEvent[] {
  const i = s.traps.findIndex((t) => t.locationId === s.locationId);
  if (i < 0) return [];
  const trap = s.traps[i];
  const sun = sunAt(ctx, s.locationId);
  const rig = rigOf(s, ctx.content) ?? bareHands(ctx.content);
  const soakH = (ctx.now - trap.setAt) / 3_600_000;
  const haul = resolveTrap(trap, ctx.now, ctx.content, s.seed, soakPhases(soakH, sun.phase), sun.local.month, rig.rod, rig.line, sun.local);
  s.traps.splice(i, 1);
  addItem(s, trap.itemId, 1);
  const events: GameEvent[] = [{ type: 'sfx', id: 'splash' }];
  if (!haul.ready) {
    if (trap.baitId) addItem(s, trap.baitId, 1);
    return [...events, toast('Pulled it early. Empty; it wants at least an hour.', '🪤')];
  }
  const reveals: Reveal[] = [];
  haul.catches.forEach((bite, k) => {
    const phases = soakPhases(soakH, sun.phase);
    const r = recordCatch(s, ctx, bite, trap.zoneId, 'trap', { phase: phases[k % phases.length] });
    reveals.push(r);
    if (r.releaseOnly) entry(s, r.speciesId).released++;
    // bait animals (prawns from a matapi) go into the bag, not the creel
    else if (r.bagged) addItem(s, r.bagged.item, r.bagged.qty);
    else if (s.creel.length < creelLimit(s, ctx.content)) keepFish(s, ctx, r);
  });
  const names = reveals.map((r) => ctx.content.species[r.speciesId].commonName.toLowerCase());
  log(s, ctx, 'trap', names.length ? `Hauled the trap after ${Math.round(haul.soakH)} hours: ${names.join(', ')}.` : `Hauled the trap after ${Math.round(haul.soakH)} hours. Empty, and the bait gone.`);
  events.push({ type: 'haul', reveals, soakH: haul.soakH });
  return events;
}

// ---------- the raft ----------

export const RAFT_PARTS = ['raft-hull', 'raft-lashings', 'raft-mast', 'raft-sail', 'raft-oar', 'provisions'];

export function raftStatus(s: GameState) {
  const parts = RAFT_PARTS.map((id) => ({ id, done: has(s, id) }));
  return { parts, bearing: !!s.flags.bearing, ready: parts.every((p) => p.done) && !!s.flags.bearing };
}

export function launchRaft(s: GameState, ctx: Ctx): GameEvent[] {
  if (!raftStatus(s).ready) return [toast('The raft is not ready.', '⛵', 'warn')];
  for (const p of RAFT_PARTS) takeItem(s, p);
  s.flags.launched = true;
  addItem(s, 'raft', 1);
  log(s, ctx, 'story', 'Pushed the raft through the surf at slack water and did not look back until the island was a line of palms on the horizon. Then I looked back for a long time.');
  return [{ type: 'ending' }];
}
