/**
 * What every reducer shares (docs/ARCHITECTURE.md section 3): the context and the events a reducer returns,
 * the clock and the dice, the bag, the log and the field guide's entries, the hotspot condition strings, the
 * rig and equipment, travel, and the journal's pins and notes.
 * No browser APIs here: this file runs in Node for tests and the simulator.
 */
import type { Content } from '../content/assemble';
import type { Hotspot, Item, Phase } from '../content/schema';
import type { Grade, Rig } from '../sim/catch';
import { type Rng, makeRng } from '../sim/rng';
import { type SunInfo, sunInfo } from '../sim/time';
import { type SceneMsg, leaving } from './talk';
import type { GameState, GuideEntry, JournalKind } from './state';
import { onVisitQuests } from './errands';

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
  /** Where and when it was caught, and whether in a water event: what an errand checks when the fish is kept. */
  zoneId: string;
  phase: Phase;
  inEvent?: boolean;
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

export const toast = (text: string, glyph?: string, tone: 'good' | 'warn' | 'info' = 'info'): GameEvent => ({ type: 'toast', text, glyph, tone });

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
export function autoEquip(s: GameState, content: Content, itemId: string): void {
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
export function tidyRig(s: GameState, content: Content): void {
  const spare = (kind: Item['kind']) => Object.keys(s.inventory).find((id) => has(s, id) && content.items[id]?.kind === kind) ?? null;
  for (const slot of ['hook', 'bait', 'lure', 'float', 'sinker'] as const) {
    const id = s.rig[slot];
    if (id && !has(s, id)) s.rig[slot] = slot === 'bait' ? null : spare(slot);
  }
  // The last lure gone: back to hook and bait rather than a line with nothing on it.
  if (s.rig.method === 'lure' && !s.rig.lure) s.rig.method = 'bait';
}

// ---------- travel ----------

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
  onVisitQuests(s, ctx, locationId);
  return [{ type: 'sfx', id: 'travel' }];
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
