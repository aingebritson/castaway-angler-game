/**
 * Reducers. Each takes a draft GameState (already cloned by the store), a
 * context carrying content and the clock, and returns events for the UI.
 * No browser APIs here: this file runs in Node for tests and the simulator.
 */
import type { Content } from '../content/assemble';
import type { GatherNode, Hotspot, Item, Location, Phase, QuestGoal } from '../content/schema';
import { type World, whenWorld } from '../sim/events';
import { runCount } from '../sim/runs';
import {
  type Bite, type Boost, type CatchCtx, type FishBite, type Grade, type Rig, type WaitPlan,
  type Cruiser, type SightReaction,
  baitType, candidatePool, fishValue, formatLength, legendChance, legendaryBite, planWait, resolveBite, resolveHandCatch, sightReaction, sizeClass,
} from '../sim/catch';
import { type Rng, chance, makeRng, weighted } from '../sim/rng';
import { type SunInfo, mmddDay, moonIndex, sunInfo } from '../sim/time';
import { waterLevel } from '../sim/water';
import { craftCheck, nodeOpen, pickProvisions, recipeView, refreshNode, resolveTrap, soakPhases, tablePick } from '../sim/world';
import { companionHere } from './companions';
import { noteObs } from './known';
import { hearOf, legendBites, legendLanded, legendLost } from './legends';
import { teach } from './lessons';
import { type SceneMsg, leaving } from './talk';
import { zonesNow } from './travel';
import type { GameState, GuideEntry, JournalKind, KeptFish, QuestSave } from './state';

export interface Ctx {
  content: Content;
  /** Epoch ms from the injectable clock. */
  now: number;
  deviceTz: string;
}

export interface Reveal {
  speciesId: string;
  lengthCm: number;
  weightG: number;
  grade: Grade;
  isNew: boolean;
  isPB: boolean;
  releaseOnly: boolean;
  /** Over this place's size limit, in cm: it goes back, though its kind is not protected. */
  limitCm?: number;
  source: 'rod' | 'hand' | 'trap' | 'net';
  locationId: string;
  legendaryId?: string;
  /** Bait creatures go straight into the bag. */
  bagged?: { item: string; qty: number };
  value: number;
  /** The personal best before this one, for "4 cm short of your best". */
  prevBestCm?: number;
  /** What a companion said as it came in. */
  companion?: { personId: string; text: string };
}

export type GameEvent =
  | { type: 'toast'; text: string; glyph?: string; tone?: 'good' | 'warn' | 'info' }
  | { type: 'gain'; itemId: string; qty: number }
  | { type: 'page'; pageId: string; lessonId?: string; seen?: string }
  | { type: 'reveal'; reveal: Reveal }
  | { type: 'sfx'; id: string }
  | { type: 'haul'; reveals: Reveal[]; soakH: number }
  | { type: 'lesson'; lessonId: string; seen: string }
  | { type: 'thought'; lines: string[]; thoughtId?: string; mind?: boolean }
  | { type: 'scene'; scene: SceneMsg }
  | { type: 'ending' };

const toast = (text: string, glyph?: string, tone: 'good' | 'warn' | 'info' = 'info'): GameEvent => ({ type: 'toast', text, glyph, tone });

// ---------- helpers ----------

export function sunAt(ctx: Ctx, locationId: string): SunInfo {
  const loc = ctx.content.locations[locationId];
  return sunInfo(ctx.now, loc, ctx.deviceTz, ctx.content.balance);
}

export function withRng<T>(s: GameState, fn: (rng: Rng) => T): T {
  const rng = makeRng(s.rng);
  const out = fn(rng);
  s.rng = rng.state();
  return out;
}

export const has = (s: GameState, itemId: string): boolean => (s.inventory[itemId] ?? 0) > 0;

/** Count an event that a lesson may be waiting for. */
export function countEvent(s: GameState, key: string, n = 1): void {
  s.counts[key] = (s.counts[key] ?? 0) + n;
}

export function addItem(s: GameState, itemId: string, qty = 1): void {
  s.inventory[itemId] = (s.inventory[itemId] ?? 0) + qty;
  s.everHeld[itemId] = true;
}

export function takeItem(s: GameState, itemId: string, qty = 1): boolean {
  if ((s.inventory[itemId] ?? 0) < qty) return false;
  s.inventory[itemId] -= qty;
  if (s.inventory[itemId] <= 0) delete s.inventory[itemId];
  return true;
}

export function log(s: GameState, ctx: Ctx, kind: JournalKind, text: string, extra: { speciesId?: string; locationId?: string } = {}): void {
  s.journal.push({ id: s.nextJournalId++, at: ctx.now, kind, text, locationId: extra.locationId ?? s.locationId, speciesId: extra.speciesId });
  if (s.journal.length > 400) {
    const drop = s.journal.findIndex((e) => !e.pinned && e.kind !== 'page' && e.kind !== 'story');
    if (drop >= 0) s.journal.splice(drop, 1);
  }
}

export function entry(s: GameState, speciesId: string): GuideEntry {
  return (s.guide[speciesId] ??= { state: 'rumoured', count: 0, released: 0, cells: {}, rumours: [], obs: {} });
}

export function speciesCaught(s: GameState, content: Content): number {
  return Object.entries(s.guide).filter(([id, e]) => e.state === 'caught' && content.species[id]?.kind !== 'sighting').length;
}

/** Kinds of fish caught: not crabs picked up for bait, lobster from a trap or animals only seen. */
export function fishKinds(s: GameState, content: Content): number {
  return Object.entries(s.guide).filter(([id, e]) => e.state === 'caught' && content.species[id]?.kind === 'fish').length;
}

export type Here = 'caught' | 'seen' | 'told';

/** What the guide knows of an animal at one place: caught there, seen there, told it lives there, or nothing. */
export function placeState(e: GuideEntry | undefined, locationId: string): Here | null {
  if (!e) return null;
  let told = false;
  for (const [k, v] of Object.entries(e.cells)) {
    if (k.startsWith(`zone:${locationId}/`)) {
      if (v === 'c') return 'caught';
      told = true;
    }
  }
  if (e.cells[`at:${locationId}`]) return 'caught';
  if (e.cells[`seen:${locationId}`]) return 'seen';
  return told ? 'told' : null;
}

/**
 * Evaluate a hotspot condition such as "flag:hasRod", "has:torch", "everHeld:woven-trap",
 * "quest:alvarez-1" (done) or "took:alvarez-1" (accepted). "a|b" holds when either does.
 */
export function cond(s: GameState, expr: string | undefined): boolean {
  if (!expr) return true;
  if (expr.includes('|')) return expr.split('|').some((x) => cond(s, x));
  const neg = expr.startsWith('!');
  const [kind, ...rest] = (neg ? expr.slice(1) : expr).split(':');
  const val = rest.join(':');
  const v = kind === 'flag' ? !!s.flags[val] : kind === 'has' ? has(s, val) : kind === 'everHeld' ? !!s.everHeld[val] : kind === 'quest' ? s.quests[val]?.state === 'done' : kind === 'took' ? !!s.quests[val]
    : kind === 'know' ? s.lessons.includes(val) : kind === 'recipe' ? s.recipesKnown.includes(val) : false;
  return neg ? !v : v;
}

export function hotspotVisible(s: GameState, h: Hotspot): boolean {
  return cond(s, h.showIf) && !(h.hideIf && cond(s, h.hideIf));
}

/** The rig as items, or null without a rod and line. */
export function rigOf(s: GameState, content: Content): Rig | null {
  const g = (id: string | null): Item | null => (id && has(s, id) ? content.items[id] ?? null : null);
  const rod = g(s.rig.rod);
  const line = g(s.rig.line);
  if (!rod || !line) return null;
  return { rod, line, reel: g(s.rig.reel), hook: g(s.rig.hook), bait: g(s.rig.bait), lure: g(s.rig.lure), float: g(s.rig.float), sinker: g(s.rig.sinker), method: s.rig.method };
}

/** Why the player cannot cast, in the castaway's words, or null when ready. */
export function rigProblem(s: GameState, content: Content): string | null {
  const rig = rigOf(s, content);
  if (!rig) return 'I have nothing to fish with.';
  if (rig.method === 'lure') return rig.lure ? null : 'No lure tied on. Open the rig to change it.';
  if (!rig.hook) return 'No hook. Two shells will grind into one.';
  if (!rig.bait) return s.flags.launched ? 'No bait on the hook. Open the rig, or buy some in town.' : 'No bait on the hook. The wet sand on the beach is full of sand fleas.';
  return null;
}

export function describeRig(rig: Rig): string {
  const parts = [rig.rod.name, rig.line.name];
  if (rig.method === 'lure') parts.push(rig.lure?.name ?? 'no lure');
  else parts.push(rig.hook?.name ?? 'no hook', rig.bait?.name ?? 'no bait');
  return parts.join(', ').toLowerCase();
}

export const isDark = (s: GameState, ctx: Ctx): boolean => sunAt(ctx, s.locationId).phase === 'night' && !has(s, 'torch') && !has(s, 'lantern');

/** Put a newly gained item on the rig when its slot is empty, or when it is a plain upgrade. */
function autoEquip(s: GameState, content: Content, itemId: string): void {
  const it = content.items[itemId];
  if (!it) return;
  const cur = (slot: keyof GameState['rig']) => (s.rig[slot] && has(s, s.rig[slot] as string) ? content.items[s.rig[slot] as string] : null);
  if (it.rod && (cur('rod')?.rod?.tier ?? -1) < it.rod.tier) s.rig.rod = itemId;
  if (it.line && (cur('line')?.line?.strength ?? -1) < it.line.strength) s.rig.line = itemId;
  if (it.reel && (cur('reel')?.reel?.greenBonus ?? -1) < it.reel.greenBonus) s.rig.reel = itemId;
  if (it.hook && !cur('hook')) s.rig.hook = itemId;
  if (it.bait && !cur('bait')) s.rig.bait = itemId;
  if (it.lure && !cur('lure')) s.rig.lure = itemId;
  if (it.float && !cur('float')) s.rig.float = itemId;
  if (it.sinker && !cur('sinker')) s.rig.sinker = itemId;
}

/** Drop rig slots whose item has run out, and reach for a spare of the same kind. */
function tidyRig(s: GameState, content: Content): void {
  const spare = (kind: Item['kind']) => Object.keys(s.inventory).find((id) => has(s, id) && content.items[id]?.kind === kind) ?? null;
  for (const slot of ['hook', 'bait', 'lure', 'float', 'sinker'] as const) {
    const id = s.rig[slot];
    if (id && !has(s, id)) s.rig[slot] = slot === 'bait' ? null : spare(slot);
  }
  // The last lure gone: back to hook and bait rather than a line with nothing on it.
  if (s.rig.method === 'lure' && !s.rig.lure) s.rig.method = 'bait';
}

function gain(s: GameState, ctx: Ctx, itemId: string, qty: number, events: GameEvent[]): void {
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

// ---------- travel and pickups ----------

export function travel(s: GameState, ctx: Ctx, locationId: string): GameEvent[] {
  const loc = ctx.content.locations[locationId];
  if (!loc) return [];
  const firstInRegion = !Object.keys(s.visited).some((l) => ctx.content.locations[l]?.regionId === loc.regionId);
  const from = ctx.content.locations[s.locationId];
  if (from && from.id !== locationId) leaving(s, ctx, from.id);
  // Leaving one region for another: when, for people who notice how long you were gone.
  if (from && from.regionId !== loc.regionId) {
    (s.trips[from.regionId] ??= {}).leftAt = ctx.now;
    (s.trips[loc.regionId] ??= {}).backAt = ctx.now;
    // "trip:<region>": how many times the player has come into a region from another, for people who notice.
    countEvent(s, `trip:${loc.regionId}`);
  }
  s.locationId = locationId;
  const voyage = ctx.content.regions[loc.regionId]?.voyage;
  if (firstInRegion && voyage) log(s, ctx, 'story', voyage, { locationId });
  if (!s.visited[locationId]) {
    s.visited[locationId] = true;
    log(s, ctx, 'travel', `${loc.name}. ${loc.blurb}`, { locationId });
  }
  for (const { quest, save } of activeQuests(s, ctx)) {
    if (quest.goal.type === 'visit' && quest.goal.locationId === locationId) {
      save.state = 'ready';
      log(s, ctx, 'quest', `“${quest.title}”: done. ${ctx.content.people[quest.personId].name} will want to hear.`);
    }
  }
  return [{ type: 'sfx', id: 'travel' }];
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

// ---------- fishing ----------

export function catchCtx(s: GameState, ctx: Ctx, zoneId: string, method: CatchCtx['method']): CatchCtx | null {
  const rig = rigOf(s, ctx.content);
  if (!rig) return null;
  const sun = sunAt(ctx, s.locationId);
  return {
    content: ctx.content, locationId: s.locationId, zoneId, phase: sun.phase, month: sun.local.month, local: sun.local, rig, method,
    dark: isDark(s, ctx), moon: moonIndex(ctx.now), finder: finderTier(s, ctx.content),
  };
}

/** The best fish finder carried, 0 for none. */
export function finderTier(s: GameState, content: Content): number {
  let t = 0;
  for (const id of Object.keys(s.inventory)) if (s.inventory[id] > 0 && content.items[id]?.finder) t = Math.max(t, content.items[id].finder!.tier);
  return t;
}

/** The line is in the water. Returns how long until something happens. */
export function beginCast(s: GameState, ctx: Ctx, zoneId: string, power = 0.5, boost?: Boost): WaitPlan | null {
  const c = catchCtx(s, ctx, zoneId, s.rig.method);
  if (!c) return null;
  c.boost = boost;
  s.stats.casts++;
  countEvent(s, `cast:${s.locationId}/${zoneId}`);
  if (power >= 0.92) countEvent(s, 'longCast');
  if (c.phase === 'dusk' || c.phase === 'night') countEvent(s, 'darkCast');
  if (c.phase === 'night') countEvent(s, 'nightCast');
  s.stats.castsSinceBottle++;
  s.zonesSeen[`${s.locationId}/${zoneId}`] = true;
  if (c.finder) onScanQuests(s, ctx, zoneId);
  const plan = withRng(s, (rng) => planWait(c, rng));
  // A page is waiting: this cast brings it in, without keeping anyone waiting.
  if (s.stage) return { ...plan, active: true, waitS: Math.min(plan.waitS, 3), nibbles: 0 };
  // The very first fish comes quickly, after a nibble or two, so the player learns the rhythm.
  if (s.stats.catches === 0 && plan.active) return { ...plan, waitS: Math.min(plan.waitS, 3 + 2 * (s.stats.casts - 1)), nibbles: Math.max(1, plan.nibbles) };
  return plan;
}

/** Something takes the bait (or does not). `boost`: the bait is in a water event, and the fish it carries are more likely. */
export function rollBite(s: GameState, ctx: Ctx, zoneId: string, boost?: Boost): Bite {
  const c = catchCtx(s, ctx, zoneId, s.rig.method);
  if (!c) return { kind: 'none' };
  c.boost = boost;
  const b = ctx.content.balance;
  return withRng(s, (rng): Bite => {
    // A legend takes when all his conditions hold, out of his best months now and then; a kept one is gone.
    for (const leg of Object.values(ctx.content.legendaries)) {
      if (!legendBites(s, ctx.content, leg.id)) continue;
      const p = legendChance(leg, c);
      if (p > 0 && chance(rng, p)) return legendaryBite(leg, c);
    }
    if (s.stage) return { kind: 'junk', itemId: 'message-bottle' };
    let bite = resolveBite(c, rng);
    // Until the first catch, the water is kind: a fish, small enough to land, with time to strike.
    for (let i = 0; i < 8 && s.stats.catches === 0 && !(bite.kind === 'fish' && bite.outcome !== 'overmatched'); i++) bite = resolveBite(c, rng);
    if (s.stats.catches === 0 && bite.kind === 'fish') bite = { ...bite, hookWindowS: Math.max(2.2, bite.hookWindowS * 1.8) };
    // Taken in a water event while it lasted, for errands that ask for one.
    if (boost && bite.kind === 'fish') bite = { ...bite, inEvent: true };
    return bite;
  });
}

/** A sighted fish has reached the bait. Does it eat? */
export function reactToBait(s: GameState, ctx: Ctx, zoneId: string, fish: Cruiser): SightReaction {
  const c = catchCtx(s, ctx, zoneId, 'sight');
  if (!c) return { kind: 'refuse', reason: 'bait' };
  s.zonesSeen[`${s.locationId}/${zoneId}`] = true;
  return withRng(s, (rng) => sightReaction(c, fish, rng));
}

export function useBait(s: GameState, ctx: Ctx): void {
  if (s.rig.method === 'bait' && s.rig.bait) {
    takeItem(s, s.rig.bait);
    tidyRig(s, ctx.content);
  }
}

/** Record a landed animal in the guide and journal. Does not decide keep or release. */
export function recordCatch(s: GameState, ctx: Ctx, bite: FishBite, zoneId: string, source: Reveal['source'], phaseOverride?: Phase): Reveal {
  const sp = ctx.content.species[bite.speciesId];
  const sun = sunAt(ctx, s.locationId);
  const phase = phaseOverride ?? sun.phase;
  const e = entry(s, sp.id);
  const isNew = e.state !== 'caught';
  if (isNew && sp.kind === 'fish') countEvent(s, 'newKind');
  e.state = 'caught';
  e.count++;
  e.firstAt ??= ctx.now;
  e.cells[`phase:${phase}`] = 'c';
  e.cells[`month:${sun.local.month}`] = 'c';
  e.cells[`zone:${s.locationId}/${zoneId}`] = 'c';
  s.zonesSeen[`${s.locationId}/${zoneId}`] = true;
  if (s.today.day !== sun.local.dayKey) s.today = { day: sun.local.dayKey, ids: [] };
  if (!s.today.ids.includes(sp.id)) s.today.ids.push(sp.id);
  if (['albula-vulpes', 'trachinotus-falcatus', 'megalops-atlanticus'].every((id) => s.today.ids.includes(id))) s.flags['badge:slam'] = true;
  const rig = rigOf(s, ctx.content);
  const bt = source === 'rod' ? (rig ? baitType(rig) : null) : source;
  if (bt) e.cells[`bait:${bt}`] = 'c';
  noteObs(e, 'caught', `${s.locationId}/${zoneId}`, phase, sun.local.month, bt, bite.lengthCm);
  const prevBestCm = e.pb?.lengthCm;
  const isPB = !e.pb || bite.lengthCm > e.pb.lengthCm;
  if (isPB) {
    e.pb = {
      lengthCm: bite.lengthCm, weightG: bite.weightG, at: ctx.now, locationId: s.locationId,
      rig: source === 'rod' && rig ? describeRig(rig) : source === 'trap' ? 'trap' : source === 'net' ? 'hand net' : 'by hand',
    };
  }
  const loc = ctx.content.locations[s.locationId];
  if (!sp.gathersAs) {
    s.stats.catches++;
    // "catch:<region>": fish caught in each region, for people who count them.
    countEvent(s, `catch:${loc.regionId}`);
  }
  const size = sp.lengthWeight ? `, ${formatLength(bite.lengthCm)}` : '';
  if (bite.legendaryId) {
    legendLanded(s, ctx, bite.legendaryId, bite);
  } else if (isNew) {
    log(s, ctx, 'catch', `First ${sp.commonName.toLowerCase()}${size}, ${source === 'trap' ? 'from the trap' : source === 'hand' ? 'taken by hand' : source === 'net' ? 'in the net' : `at ${loc.name}`} at ${phase}.`, { speciesId: sp.id });
  } else if (isPB && (bite.grade === 'large' || bite.grade === 'trophy' || bite.grade === 'record')) {
    log(s, ctx, 'pb', `New best ${sp.commonName.toLowerCase()}: ${formatLength(bite.lengthCm)}${bite.grade !== 'large' ? `, a ${bite.grade}` : ''}.`, { speciesId: sp.id });
  }
  onCatchQuests(s, ctx, bite, phase, zoneId, source);
  // A size limit at this place: a Kenai rainbow over 41 cm goes back, though a lake's may be kept.
  const limitCm = (ctx.content.occByLocation[s.locationId] ?? []).find((o) => o.speciesId === sp.id && o.keepMaxCm != null)?.keepMaxCm;
  const overLimit = limitCm != null && bite.lengthCm > limitCm;
  return {
    speciesId: sp.id, lengthCm: bite.lengthCm, weightG: bite.weightG, grade: bite.grade, isNew, isPB: isPB && !isNew,
    releaseOnly: sp.conservation.releaseOnly || overLimit, ...(overLimit ? { limitCm } : {}), source, locationId: s.locationId, legendaryId: bite.legendaryId,
    bagged: sp.gathersAs, value: fishValue(sp, bite.grade, ctx.content.balance), prevBestCm,
  };
}

/** A fish is in hand after a cast. */
export function landFish(s: GameState, ctx: Ctx, bite: FishBite, zoneId: string): Reveal {
  useBait(s, ctx);
  const r = recordCatch(s, ctx, bite, zoneId, 'rod');
  // a bait fish on the rod (a sardinha) goes into the bait bag, as it does from the net
  if (r.bagged) {
    addItem(s, r.bagged.item, r.bagged.qty);
    autoEquip(s, ctx.content, r.bagged.item);
  }
  // The ship's rusty hook gives out on the fifth fish: the first thing the castaway has to work out.
  if (s.rig.hook === 'rusty-hook' && s.stats.catches >= 5 && !s.lessons.includes('hooks')) {
    takeItem(s, 'rusty-hook');
    tidyRig(s, ctx.content);
  }
  return r;
}

export type LossReason = 'snapped' | 'pulled' | 'spooled' | 'cut' | 'missed';

/** The one that got away. */
export function loseFish(s: GameState, ctx: Ctx, bite: FishBite, zoneId: string, reason: LossReason): GameEvent[] {
  const events: GameEvent[] = [];
  const sp = ctx.content.species[bite.speciesId];
  const loc = ctx.content.locations[s.locationId];
  const zone = loc.zones.find((z) => z.id === zoneId);
  const sun = sunAt(ctx, s.locationId);
  if (reason === 'missed') {
    countEvent(s, 'missed');
    if (s.rig.method === 'bait' && !withRng(s, (rng) => chance(rng, ctx.content.balance.bite.missKeepBaitChance))) {
      useBait(s, ctx);
      events.push(toast('Missed it. The bait is gone.', '💨', 'warn'));
    } else events.push(toast('Missed it.', '💨', 'warn'));
    return events;
  }
  s.stats.lost++;
  // What it took, before the bait is gone.
  const rig = rigOf(s, ctx.content);
  const took = rig ? baitType(rig) : null;
  useBait(s, ctx);
  const hookName = s.rig.hook ? ctx.content.items[s.rig.hook]?.name.toLowerCase() : null;
  if (bite.tooBig && hookName) {
    // Too long for the hook: it opens out. The hook comes back bent, the rod was never the problem.
    countEvent(s, 'pulled');
    events.push(toast(`The hook straightened. That fish was too big for the ${hookName}.`, '🪝', 'warn'));
  } else if (reason === 'snapped' || reason === 'spooled' || reason === 'cut') {
    countEvent(s, reason === 'cut' ? 'cut' : 'snapped');
    const lost = s.rig.method === 'lure' ? s.rig.lure : s.rig.hook;
    const cover = zone?.structure?.kind ?? 'cover';
    if (lost) {
      takeItem(s, lost);
      tidyRig(s, ctx.content);
      const what = ctx.content.items[lost].name.toLowerCase();
      events.push(toast(reason === 'cut' ? `Broke off in the ${cover}. Lost the ${what}.` : `The line parted. Lost the ${what}.`, '💥', 'warn'));
    } else if (reason === 'cut') events.push(toast(`Broke off in the ${cover}.`, '💥', 'warn'));
  } else {
    countEvent(s, 'pulled');
    events.push(toast('The hook pulled free.', '🪝', 'warn'));
  }
  // "lostBig" (and "lostBig:<region>"): a big one, for people who hear about it; "lost:<legend>" for a legend.
  if (bite.legendaryId) countEvent(s, `lost:${bite.legendaryId}`);
  if (bite.legendaryId || bite.tooBig || gradeAtLeast(bite.grade, 'large')) {
    countEvent(s, 'lostBig');
    countEvent(s, `lostBig:${loc.regionId}`);
  }
  onLoseQuests(s, ctx, bite);
  const e = entry(s, sp.id);
  if (e.state === 'rumoured') e.state = 'sighted';
  // It was on the line here: the guide knows the place, if not yet the animal.
  e.cells[`seen:${s.locationId}`] = 'c';
  noteObs(e, 'seen', `${s.locationId}/${zoneId}`, sun.phase, sun.local.month, took);
  if (bite.legendaryId) {
    events.push(...legendLost(s, ctx, bite.legendaryId));
  } else if (bite.outcome !== 'auto') {
    const how = bite.tooBig && hookName ? `opened out the ${hookName} like wire` : reason === 'snapped' ? 'broke the line'
      : reason === 'cut' ? `ran into the ${zone?.structure?.kind ?? 'cover'} and cut me off` : reason === 'spooled' ? 'took every yard of line I had and kept going' : 'threw the hook';
    const over = bite.tooBig && hookName ? ' Too big for that hook. I need a bigger one.' : bite.outcome === 'overmatched' ? ' I could do nothing with it. Not with this gear.' : '';
    log(s, ctx, 'away', `Something ${sizeClass(bite.lengthCm)} took the ${s.rig.method === 'lure' ? 'lure' : 'bait'} in the ${zone?.name.toLowerCase() ?? 'water'} at ${sun.phase} and ${how}.${over}`, { speciesId: sp.id });
  }
  return events;
}

/**
 * A predator took the fish on the line (spec section 11.4). The fish is gone and half of it comes back, the
 * predator goes in the guide as seen here, and the journal tells it. The first time in a region, a thought.
 */
export function takenFish(s: GameState, ctx: Ctx, bite: FishBite, zoneId: string, takerId: string, legend?: string): GameEvent[] {
  const events: GameEvent[] = [];
  const sp = ctx.content.species[bite.speciesId];
  const taker = ctx.content.species[takerId];
  const loc = ctx.content.locations[s.locationId];
  const zone = loc.zones.find((z) => z.id === zoneId);
  if (!sp || !taker) return events;
  s.stats.lost++;
  countEvent(s, 'taken');
  // A legend's take is his sign, with its own words: it is not the region's first predator.
  if (!legend) {
    countEvent(s, `taken:${loc.regionId}`);
    countEvent(s, `taken:${takerId}`);
    onTakenQuests(s, ctx, takerId, zoneId);
  }
  useBait(s, ctx);
  // Seen, in the place it hunts: the guide learns where, if not yet what it is like on the line.
  if (!legend) events.push(...sighting(s, ctx, takerId, zoneId).filter((e) => e.type === 'sfx'));
  const who = legend ?? `A ${taker.commonName.toLowerCase()}`;
  const knife = has(s, 'stone-knife') || has(s, 'fillet-knife');
  log(s, ctx, 'away', `${who} took the ${sp.commonName.toLowerCase()} I was bringing in, in the ${zone?.name.toLowerCase() ?? 'water'}. I wound in the front half.${knife ? ' It made bait.' : ''}`, { speciesId: takerId });
  events.push(toast(`${who} took it. Half came back.`, legend ? '✨' : '🦈', 'warn'));
  if (knife) gain(s, ctx, 'cut-bait', 1, events);
  return events;
}

/** A water event shows for the first time: the castaway notes it. */
export function waterEventSeen(s: GameState, ctx: Ctx, eventId: string): GameEvent[] {
  const key = `event:${s.locationId}/${eventId}`;
  const ev = ctx.content.locations[s.locationId]?.events.find((e) => e.id === eventId);
  if (!ev) return [];
  // Every sighting counts for an errand that counts them; only the first is news.
  onSightQuests(s, ctx, eventId, ev.kind);
  if (s.flags[key]) return [];
  s.flags[key] = true;
  countEvent(s, `event:${ev.kind}`);
  log(s, ctx, 'sighting', ev.first);
  return [toast(ev.first, EVENT_GLYPH[ev.kind], 'info')];
}

export const EVENT_GLYPH: Record<string, string> = { birds: '🐦', boil: '💥', tailing: '🐟', school: '🐠', rollers: '🌊', nervous: '〰️' };

export function stolenBait(s: GameState, ctx: Ctx): GameEvent[] {
  countEvent(s, 'stolen');
  useBait(s, ctx);
  return [toast('Something small stripped the hook. Too small for this hook to catch.', '🐟', 'warn')];
}

export function landJunk(s: GameState, ctx: Ctx, itemId: string): GameEvent[] {
  const events: GameEvent[] = [];
  const it = ctx.content.items[itemId];
  if (itemId !== 'message-bottle' && itemId !== 'crate') {
    events.push(toast(`Not a fish: ${it?.name.toLowerCase() ?? itemId}.`, it?.glyph));
    onJunkQuests(s, ctx);
  }
  gain(s, ctx, itemId, 1, events);
  return events;
}

/** A silhouette the player has noticed, in the water it was swimming over. Sighting-only animals are fully recorded by seeing them. */
export function sighting(s: GameState, ctx: Ctx, speciesId: string, zoneId?: string): GameEvent[] {
  const sp = ctx.content.species[speciesId];
  if (!sp) return [];
  const e = entry(s, speciesId);
  // Where it was seen, so the guide shows it under this place and no other.
  e.cells[`${sp.kind === 'sighting' ? 'at' : 'seen'}:${s.locationId}`] = 'c';
  if (sp.kind !== 'sighting') {
    const sun = sunAt(ctx, s.locationId);
    noteObs(e, 'seen', zoneId ? `${s.locationId}/${zoneId}` : s.locationId, sun.phase, sun.local.month, null);
  }
  if (sp.kind === 'sighting') {
    const isNew = e.state !== 'caught';
    e.state = 'caught';
    e.count++;
    e.firstAt ??= ctx.now;
    const sun = sunAt(ctx, s.locationId);
    e.cells[`phase:${sun.phase}`] = 'c';
    e.cells[`month:${sun.local.month}`] = 'c';
    if (isNew) {
      log(s, ctx, 'sighting', `Saw a ${sp.commonName.toLowerCase()} at ${ctx.content.locations[s.locationId].name}.`, { speciesId });
      return [toast(`${sp.commonName}. Noted in the field guide.`, '👁', 'good'), { type: 'sfx', id: 'discover' }];
    }
    return [toast(sp.commonName, '👁')];
  }
  if (e.state === 'caught') return [toast(sp.commonName, '👁')];
  if (e.state !== 'sighted') {
    e.state = 'sighted';
    log(s, ctx, 'sighting', `A shape in the water at ${ctx.content.locations[s.locationId].name} that I do not know. Sketched it.`, { speciesId });
    return [toast('A shape I do not know. Sketched it in the field guide.', '👁', 'good'), { type: 'sfx', id: 'discover' }];
  }
  return [toast('That shape again. Still no name for it.', '👁')];
}

/** A sighted fish looked at the bait and left. The reason is a clue. */
export function refusal(s: GameState, ctx: Ctx, speciesId: string, reason: 'bait' | 'small-hook', zoneId?: string): GameEvent[] {
  const key = `refused:${speciesId}:${reason}:${s.rig.method === 'lure' ? s.rig.lure : s.rig.bait}`;
  const text = reason === 'small-hook' ? 'It mouthed the bait and dropped it. The hook is too big for that one.' : 'It looked, and turned away. It wants something else.';
  // Seen here and now. What it turned down is not what it takes, so no bait goes on record.
  const sun = sunAt(ctx, s.locationId);
  noteObs(entry(s, speciesId), 'seen', zoneId ? `${s.locationId}/${zoneId}` : s.locationId, sun.phase, sun.local.month, null);
  if (!s.flags[key]) {
    s.flags[key] = true;
    const e = entry(s, speciesId);
    if (e.state === 'rumoured') e.state = 'sighted';
    e.cells[`seen:${s.locationId}`] = 'c';
    log(s, ctx, 'sighting', `A fish at ${ctx.content.locations[s.locationId].name} came to the ${s.rig.method === 'lure' ? 'lure' : 'bait'}, looked, and turned away. It wants something I am not offering.`, { speciesId });
  }
  return [toast(text, '🐟', 'warn')];
}

// ---------- the catch, once landed ----------

export function keepFish(s: GameState, ctx: Ctx, r: Reveal): GameEvent[] {
  const sp = ctx.content.species[r.speciesId];
  if (sp.conservation.releaseOnly || r.releaseOnly) return releaseFish(s, ctx, r);
  if (s.creel.length >= creelLimit(s, ctx.content)) {
    countEvent(s, 'creelFull');
    return [toast('The basket is full. Release it, or clean, smoke or sell what is in it.', '🧺', 'warn')];
  }
  const f: KeptFish = { uid: s.nextUid++, speciesId: r.speciesId, lengthCm: r.lengthCm, weightG: r.weightG, grade: r.grade, at: ctx.now, locationId: r.locationId };
  const events: GameEvent[] = [{ type: 'sfx', id: 'keep' }];
  // A king is red or white inside, and nobody knows which until it is cleaned.
  const fixed = r.legendaryId ? ctx.content.legendaries[r.legendaryId]?.flesh : undefined;
  if (sp.flesh || fixed) {
    f.flesh = fixed ?? (withRng(s, (rng) => rng.next()) < sp.flesh!.white ? 'white' : 'red');
    countEvent(s, `flesh:${f.flesh}`);
    if (f.flesh === 'white') events.push(toast(`Cleaned it, and the meat is white as halibut. A white ${sp.commonName.toLowerCase()}.`, '🐟'));
  }
  s.creel.push(f);
  countEvent(s, 'kept');
  onKeepQuests(s, ctx, f);
  return events;
}

export function creelLimit(s: GameState, content: Content): number {
  return content.balance.creelLimit + (has(s, 'cooler') ? 12 : 0);
}

export function releaseFish(s: GameState, ctx: Ctx, r: Reveal): GameEvent[] {
  entry(s, r.speciesId).released++;
  onReleaseQuests(s, ctx, r);
  const events: GameEvent[] = [{ type: 'sfx', id: 'release' }];
  const sp = ctx.content.species[r.speciesId];
  if (sp.conservation.releaseOnly && sp.kind !== 'sighting' && has(s, 'tag-kit')) {
    const pay = Math.round(ctx.content.balance.economy.tagPayment * (1 + r.lengthCm / 100));
    s.coins += pay;
    s.stats.coinsEarned += pay;
    s.stats.tagged++;
    log(s, ctx, 'catch', `Tagged and released a ${sp.commonName.toLowerCase()}, ${formatLength(r.lengthCm)}. Dr Reyes pays ${pay} coins for the record.`, { speciesId: sp.id });
    events.push(toast(`Tagged and released. +${pay} coins for the data.`, '🏷️', 'good'), { type: 'sfx', id: 'coin' });
  }
  return events;
}

/** Learn one condition of a legendary's spawn rule. */
export function grantClue(s: GameState, ctx: Ctx, clueId: string): boolean {
  if (s.clues.includes(clueId)) return false;
  const [lid, dim] = clueId.split(':');
  const leg = ctx.content.legendaries[lid];
  const clue = leg?.clues.find((c) => c.dimension === dim);
  if (!clue) return false;
  s.clues.push(clueId);
  log(s, ctx, 'clue', `${leg.name}: ${clue.text}`, { speciesId: leg.speciesId });
  return true;
}

export function fishToBait(s: GameState, ctx: Ctx, r: Reveal): GameEvent[] {
  if (!has(s, 'stone-knife') && !has(s, 'fillet-knife')) return [toast('I need a knife to cut bait.', '🔪', 'warn')];
  const events: GameEvent[] = [];
  countEvent(s, 'cleaned');
  gain(s, ctx, 'cut-bait', ctx.content.balance.camp.cleanBait, events);
  gain(s, ctx, 'fish-bone', ctx.content.balance.camp.cleanBones, events);
  return events;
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

export function rackAdd(s: GameState, ctx: Ctx, uid: number): GameEvent[] {
  if (!has(s, 'drying-rack')) return [toast('I need a drying rack over the fire.', '🪜', 'warn')];
  if (s.rack.length >= ctx.content.balance.camp.rackSlots) return [toast('The rack is full.', '🪜', 'warn')];
  const i = s.creel.findIndex((f) => f.uid === uid);
  if (i < 0) return [];
  const [fish] = s.creel.splice(i, 1);
  s.rack.push({ fish, startedAt: ctx.now });
  return [{ type: 'sfx', id: 'craft' }, toast('Split and hung over the smoke.', '🔥')];
}

export const rackReady = (slot: { startedAt: number }, ctx: Ctx): boolean => ctx.now - slot.startedAt >= ctx.content.balance.camp.smokeMin * 60_000;

export function rackCollect(s: GameState, ctx: Ctx): GameEvent[] {
  const done = s.rack.filter((r) => rackReady(r, ctx));
  if (!done.length) return [toast('Not ready. Smoke takes its time.', '⏳')];
  s.rack = s.rack.filter((r) => !rackReady(r, ctx));
  for (const r of done) s.larder.push({ ...r.fish, smoked: true });
  return [{ type: 'sfx', id: 'keep' }, toast(`${done.length} smoked fish into the larder.`, '🍱', 'good')];
}

// ---------- traps ----------

/** Where a trap sits at a location: the first zone anything can be trapped in. */
export function trapZone(content: Content, locationId: string, zones = content.locations[locationId]?.zones ?? []): string | null {
  // Only zones that exist right now (the flood pulse can take one away).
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
  const haul = resolveTrap(trap, ctx.now, ctx.content, s.seed, soakPhases(soakH, sun.phase), sun.local.month, rig.rod, rig.line);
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
    const r = recordCatch(s, ctx, bite, trap.zoneId, 'trap', phases[k % phases.length]);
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

// ---------- journal and settings ----------

export function togglePin(s: GameState, _ctx: Ctx, entryId: number): GameEvent[] {
  const e = s.journal.find((j) => j.id === entryId);
  if (e) e.pinned = !e.pinned;
  return [];
}

export function setNote(s: GameState, _ctx: Ctx, locationId: string, text: string): GameEvent[] {
  if (text.trim()) s.notes[locationId] = text.slice(0, 600);
  else delete s.notes[locationId];
  return [];
}

export function equip(s: GameState, ctx: Ctx, slot: keyof Omit<GameState['rig'], 'method'>, itemId: string | null): GameEvent[] {
  if (itemId && !has(s, itemId)) return [];
  s.rig[slot] = itemId;
  if (slot === 'lure' && itemId) s.rig.method = 'lure';
  if ((slot === 'bait' || slot === 'hook') && itemId) s.rig.method = 'bait';
  tidyRig(s, ctx.content);
  return [{ type: 'sfx', id: 'tap' }];
}

export function setMethod(s: GameState, _ctx: Ctx, method: 'bait' | 'lure'): GameEvent[] {
  s.rig.method = method;
  return [{ type: 'sfx', id: 'tap' }];
}

// ---------- quests (first port onward) ----------

function activeQuests(s: GameState, ctx: Ctx) {
  return Object.entries(s.quests)
    .filter(([, q]) => q.state === 'active')
    .map(([id, save]) => ({ quest: ctx.content.quests[id], save }))
    .filter((q) => q.quest);
}

/** An errand's goal is met: it waits to be handed in. */
export function questMet(s: GameState, ctx: Ctx, questId: string): void {
  const save = s.quests[questId];
  if (!save || save.state !== 'active') return;
  save.state = 'ready';
  const q = ctx.content.quests[questId];
  log(s, ctx, 'quest', `“${q.title}”: done. ${ctx.content.people[q.personId].name} will want to hear.`);
}

/** One more toward an errand's count. */
export function bump(s: GameState, ctx: Ctx, questId: string, need: number, n = 1): void {
  const save = s.quests[questId];
  if (!save || save.state !== 'active') return;
  save.progress += n;
  if (save.progress >= need) questMet(s, ctx, questId);
}

/** Errands running now. */
export function runningQuests(s: GameState, ctx: Ctx) {
  return activeQuests(s, ctx);
}

/** Is this person in the boat now (a companion here, in this zone, at this hour)? */
function aboard(s: GameState, ctx: Ctx, personId: string | undefined, zoneId: string): boolean {
  return !personId || companionHere(s, ctx, zoneId)?.personId === personId;
}

/** Was it taken on that lure, or that rod, if the errand names one? */
function onGear(s: GameState, g: { lure?: string; rod?: string }, source: Reveal['source']): boolean {
  if (g.lure && (source !== 'rod' || s.rig.method !== 'lure' || s.rig.lure !== g.lure)) return false;
  if (g.rod && (source !== 'rod' || s.rig.rod !== g.rod)) return false;
  return true;
}

type CatchGoal = Extract<QuestGoal, { type: 'catch' | 'catchAny' }>;

/** The world where the player is now, for an errand's `when`. */
function worldHere(s: GameState, ctx: Ctx): World {
  const sun = sunAt(ctx, s.locationId);
  const loc = ctx.content.locations[s.locationId];
  return { phase: sun.phase, month: sun.local.month, water: loc ? waterLevel(ctx.content, loc.regionId, sun.local.month) : null, moon: moonIndex(ctx.now), local: sun.local };
}

/** A run's posted count today: yesterday's figure at the sonar, or null for a run nobody counts. */
export function postedCount(ctx: Ctx, runId: string, locationId: string): number | null {
  for (const r of Object.values(ctx.content.regions)) {
    const run = r.runs?.find((x) => x.id === runId);
    if (!run) continue;
    const local = sunAt(ctx, locationId).local;
    return local.dayOfYear > 1 ? runCount(run, local.year, local.dayOfYear - 1) : runCount(run, local.year - 1, 365);
  }
  return null;
}

/** How a fish came to hand, as an errand's `method` names it. */
function methodOf(s: GameState, source: Reveal['source']): string {
  return source === 'rod' ? s.rig.method : source;
}

/** The catch fields Alaska's errands add (`CatchMore` in the schema), checked as the fish is landed. */
function catchMoreHolds(s: GameState, ctx: Ctx, g: CatchGoal, save: QuestSave, bite: FishBite, zoneId: string, source: Reveal['source']): boolean {
  if (g.alone && companionHere(s, ctx, zoneId)) return false;
  if (g.zoneId && g.zoneId !== zoneId) return false;
  if (g.method && methodOf(s, source) !== g.method) return false;
  if (g.minKg && bite.weightG < g.minKg * 1000) return false;
  if (g.inEvent && !bite.inEvent) return false;
  if (g.withinH && (save.since == null || ctx.now - save.since > g.withinH * 3600_000)) return false;
  if (g.when && !whenWorld(g.when, worldHere(s, ctx))) return false;
  if (g.countOver && (postedCount(ctx, g.countOver.run, s.locationId) ?? 0) <= g.countOver.over) return false;
  if (g.daysOpen) {
    const zone = ctx.content.locations[s.locationId]?.zones.find((z) => z.id === zoneId);
    const opens = zone?.when?.flat().find((c) => c.type === 'date');
    if (!opens || opens.type !== 'date') return false;
    const since = (sunAt(ctx, s.locationId).local.dayOfYear - mmddDay(opens.from) + 365) % 365;
    if (since >= g.daysOpen) return false;
  }
  return true;
}

/** Zones fished with a finder aboard: each one counts once toward reading the water. */
function onScanQuests(s: GameState, ctx: Ctx, zoneId: string): void {
  for (const { quest, save } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'scan' || (g.locationId && g.locationId !== s.locationId)) continue;
    const where = `${s.locationId}/${zoneId}`;
    save.seen ??= [];
    if (save.seen.includes(where)) continue;
    save.seen.push(where);
    bump(s, ctx, quest.id, g.count);
  }
}

/** A fish kept: errands that count only what is kept, and those that want it white. */
function onKeepQuests(s: GameState, ctx: Ctx, f: KeptFish): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if ((g.type !== 'catch' && g.type !== 'catchAny') || !(g.kept || g.flesh)) continue;
    if (g.type === 'catch' && g.speciesId !== f.speciesId) continue;
    if (g.type === 'catchAny' && g.speciesIds && !g.speciesIds.includes(f.speciesId)) continue;
    if (g.locationId && g.locationId !== f.locationId) continue;
    if (g.type === 'catch' && g.minCm && f.lengthCm < g.minCm) continue;
    if (g.minKg && f.weightG < g.minKg * 1000) continue;
    if (g.flesh && f.flesh !== g.flesh) continue;
    if (g.when && !whenWorld(g.when, worldHere(s, ctx))) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

function onCatchQuests(s: GameState, ctx: Ctx, bite: FishBite, phase: Phase, zoneId: string, source: Reveal['source']): void {
  const regionId = ctx.content.locations[s.locationId]?.regionId;
  for (const { quest, save } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type === 'legend') {
      if (bite.legendaryId === g.id) questMet(s, ctx, quest.id);
    } else if (g.type === 'catch') {
      if (g.speciesId !== bite.speciesId) continue;
      if (g.minCm && bite.lengthCm < g.minCm) continue;
      if (g.phase && g.phase !== phase) continue;
      if (g.locationId && g.locationId !== s.locationId) continue;
      if (!aboard(s, ctx, g.with, zoneId) || !onGear(s, g, source)) continue;
      if (g.kept || g.flesh || !catchMoreHolds(s, ctx, g, save, bite, zoneId, source)) continue;
      if (g.eachBait) {
        const bait = source === 'rod' && s.rig.method === 'bait' ? s.rig.bait : null;
        save.seen ??= [];
        if (!bait || !g.eachBait.includes(bait) || save.seen.includes(bait)) continue;
        save.seen.push(bait);
        bump(s, ctx, quest.id, g.eachBait.length);
        continue;
      }
      if (g.distinctZones) {
        const where = `${s.locationId}/${zoneId}`;
        save.seen ??= [];
        if (save.seen.includes(where)) continue;
        save.seen.push(where);
      }
      bump(s, ctx, quest.id, g.count);
    } else if (g.type === 'catchAny') {
      if (g.locationId && g.locationId !== s.locationId) continue;
      if (g.speciesIds && !g.speciesIds.includes(bite.speciesId)) continue;
      if (g.kept || g.flesh || !catchMoreHolds(s, ctx, g, save, bite, zoneId, source)) continue;
      if (g.regionId && g.regionId !== regionId) continue;
      if (g.phase && g.phase !== phase) continue;
      if (g.grade && !gradeAtLeast(bite.grade, g.grade as Grade)) continue;
      if (g.maxGrade && gradeAtLeast(bite.grade, g.maxGrade as Grade) && bite.grade !== g.maxGrade) continue;
      if (g.moon && !g.moon.includes(moonIndex(ctx.now))) continue;
      if (!aboard(s, ctx, g.with, zoneId) || !onGear(s, g, source)) continue;
      if (g.distinct) {
        save.seen ??= [];
        if (save.seen.includes(bite.speciesId)) continue;
        save.seen.push(bite.speciesId);
      }
      bump(s, ctx, quest.id, g.count);
    } else if (g.type === 'slam') {
      if (!g.speciesIds.includes(bite.speciesId)) continue;
      // The day starts again at the first of the set landed on a new local day.
      const day = sunAt(ctx, s.locationId).local.dayKey;
      if (save.day !== day) {
        save.day = day;
        save.seen = [];
        save.progress = 0;
      }
      save.seen ??= [];
      if (save.seen.includes(bite.speciesId)) continue;
      save.seen.push(bite.speciesId);
      bump(s, ctx, quest.id, g.speciesIds.length);
    }
  }
}

/** A predator took the fish on the line. */
function onTakenQuests(s: GameState, ctx: Ctx, takerId: string, zoneId: string): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'taken') continue;
    if (g.takerId && g.takerId !== takerId) continue;
    if (!aboard(s, ctx, g.with, zoneId)) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

/** A water event came up where the player could see it. */
function onSightQuests(s: GameState, ctx: Ctx, eventId: string, kind: string): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'sight') continue;
    if (g.locationId && g.locationId !== s.locationId) continue;
    if (g.eventId && g.eventId !== eventId) continue;
    if (g.kind && g.kind !== kind) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

/** Rubbish came up on the line. */
function onJunkQuests(s: GameState, ctx: Ctx): void {
  const regionId = ctx.content.locations[s.locationId]?.regionId;
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'junk') continue;
    if (g.regionId && g.regionId !== regionId) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

const GRADE_ORDER: Grade[] = ['small', 'average', 'large', 'trophy', 'record'];
export const gradeAtLeast = (g: Grade, min: Grade): boolean => GRADE_ORDER.indexOf(g) >= GRADE_ORDER.indexOf(min);

/** A specimen given to the museum, in person or preserved. Errands naming a kind or a wing are checked by the museum. */
export function onDonateQuests(s: GameState, ctx: Ctx): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type === 'donate' && !g.speciesId && !g.regionId) bump(s, ctx, quest.id, g.count);
  }
}

/** A fish got away on the line. */
function onLoseQuests(s: GameState, ctx: Ctx, bite: FishBite): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'lose') continue;
    if (g.locationId && g.locationId !== s.locationId) continue;
    if (g.minCm && bite.lengthCm < g.minCm) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

function onReleaseQuests(s: GameState, ctx: Ctx, r: Reveal): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type === 'release' && g.speciesId === r.speciesId) bump(s, ctx, quest.id, g.count);
  }
}

export type { KeptFish };
