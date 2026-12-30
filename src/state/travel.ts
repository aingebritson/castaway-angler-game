/**
 * Who can go where: boats, passages and charts, lessons, and the flood pulse.
 * Shared by the map, the fishing scene, the simulator and the tests.
 */
import type { Content } from '../content/assemble';
import { type Cond, type Location, type WaterLevel, type Zone, sayOf } from '../content/schema';
import { tideWords } from '../sim/tide';
import { type LocalTime, MONTHS, displayTz, formatClock, localTime, sayDay } from '../sim/time';
import { castBands, goesWithTide, nextWater, tideAt, waterLevel, zoneExists, zonesAt } from '../sim/water';
import type { Ctx } from './actions';
import { holds, sayable, worldAt } from './conditions';
import type { GameState } from './state';

/** The best boat the player owns that can be used in this region, or -1 for none. */
export function boatTier(s: GameState, c: Content, regionId: string): number {
  let t = -1;
  for (const id of Object.keys(s.inventory)) {
    const boat = s.inventory[id] > 0 ? c.items[id]?.boat : undefined;
    if (boat && (!boat.waters || boat.waters.includes(regionId))) t = Math.max(t, boat.tier);
  }
  return t;
}

/** Where a boat leaving a region makes landfall: the port of the next region by `order`, or null after the last. The raft off the island lands here. */
export function landfall(c: Content, fromRegionId: string): string | null {
  const from = c.regions[fromRegionId];
  if (!from) return null;
  const next = Object.values(c.regions).filter((r) => r.order > from.order).sort((a, b) => a.order - b.order)[0];
  return next ? Object.values(c.locations).find((l) => l.regionId === next.id && l.kind === 'port')?.id ?? null : null;
}

/** Calendar month (0..11) at a region, read at its first location's clock. */
export function regionMonth(ctx: Ctx, regionId: string): number {
  const loc = Object.values(ctx.content.locations).find((l) => l.regionId === regionId);
  return loc ? localTime(ctx.now, displayTz(loc, ctx.deviceTz)).month : 0;
}

/** Where the water stands in a region right now; null where there is no flood pulse. */
export function waterNow(ctx: Ctx, regionId: string): WaterLevel | null {
  return waterLevel(ctx.content, regionId, regionMonth(ctx, regionId));
}

/** The water a place's paintings go by (`scene.backgrounds`): what the tide is doing, where there is one, or where the river stands. */
export function levelNow(ctx: Ctx, locationId: string): WaterLevel | null {
  const loc = ctx.content.locations[locationId];
  return loc ? tideAt(ctx.content, locationId, ctx.now)?.state ?? waterNow(ctx, loc.regionId) : null;
}

/** What the tide is doing at a place, in one plain line by the place's own clock, or null where there is no tide. */
export function tideLine(ctx: Ctx, locationId: string): string | null {
  const t = tideAt(ctx.content, locationId, ctx.now);
  if (!t) return null;
  const tz = displayTz(ctx.content.locations[locationId], ctx.deviceTz);
  return tideWords(t, ctx.now, (at) => formatClock(localTime(at, tz)));
}

/** The tide at some places, for the map: one line with no names where it is the same at all of them, else one for each tide, with the places it is at. */
export function tideLines(ctx: Ctx, locationIds: readonly string[]): { line: string; names: string[] }[] {
  const out: { line: string; names: string[] }[] = [];
  for (const id of locationIds) {
    const line = tideLine(ctx, id);
    if (!line) continue;
    const name = ctx.content.locations[id].name;
    const same = out.find((x) => x.line === line);
    if (same) same.names.push(name);
    else out.push({ line, names: [name] });
  }
  return out.length === 1 && out[0].names.length === locationIds.length ? [{ line: out[0].line, names: [] }] : out;
}

export function regionOpen(s: GameState, ctx: Ctx, regionId: string): boolean {
  const r = ctx.content.regions[regionId];
  return !!r && r.unlock.every((u) => holds(u, s, ctx, { regionId }));
}

export function locationOpen(s: GameState, ctx: Ctx, locationId: string): boolean {
  const l = ctx.content.locations[locationId];
  return !!l && l.unlock.every((u) => holds(u, s, ctx, { locationId }));
}

/**
 * A closed place shows on the map only when you can see why: it needs a better boat, or
 * other water, or an item it says it wants. One waiting on something not yet learned stays off the map until it opens,
 * like a resource not yet found.
 */
export function onMap(s: GameState, ctx: Ctx, locationId: string): boolean {
  const l = ctx.content.locations[locationId];
  if (!l) return false;
  return l.unlock.every((u) => u.type === 'boat' || u.type === 'water' || (u.type === 'carrying' && !!u.why) || holds(u, s, ctx, { locationId }));
}

/**
 * The zones a location has right now: as the flood pulse leaves them, open in this season (a river mouth
 * from its opening day, a lake's ice), and, given the player, only those they can reach.
 */
export function zonesNow(ctx: Ctx, locationId: string, s?: GameState): Zone[] {
  const loc = ctx.content.locations[locationId];
  if (!loc) return [];
  const w = worldAt(ctx, locationId);
  return zonesAt(loc, w.water, w).filter((z) => !s || !z.unlock || z.unlock.every((u) => holds(u, s, ctx, { locationId })));
}

/** How far a cast must go to land in a zone here now: nothing for the nearest the player can fish, which starts at the feet (`castBands`). */
export function reachFor(s: GameState, ctx: Ctx, locationId: string, zone: Zone): number {
  return castBands(zonesNow(ctx, locationId, s)).find((b) => b.zone === zone)?.from ?? zone.minCastRange;
}


/** Said where nothing better is written. */
const OUT_OF_REACH = 'Out of reach for now.';

/** The first of a place's or a zone's unlocks the player does not meet, in their words, or null when all are met. */
function whyLocked(unlock: readonly Cond[], name: string, s: GameState, ctx: Ctx, locationId: string): string | null {
  const u = unlock.find((x) => !holds(x, s, ctx, { locationId }));
  if (!u) return null;
  if (u.type === 'know') return 'I have not found a reason to go there yet. Keep fishing.';
  if (u.type === 'water') {
    const { regionId } = ctx.content.locations[locationId];
    const next = nextWater(ctx.content, regionId, regionMonth(ctx, regionId), u.levels);
    return `Not at this water. ${name} is only there when the river is ${u.levels.join(' or ')}${next ? `; that comes again about ${MONTHS[next.month]}` : ''}.`;
  }
  if (u.type === 'boat') return 'Too far for what I have to float in. The boatyard has something that would reach it.';
  if (u.type === 'carrying' && u.why) return u.why;
  return OUT_OF_REACH;
}

/** Why a place is closed, in the player's words, or null when it is open. */
export function lockReason(s: GameState, ctx: Ctx, locationId: string): string | null {
  const l = ctx.content.locations[locationId];
  return l ? whyLocked(l.unlock, l.name, s, ctx, locationId) : null;
}

/** Why the player cannot fish one zone of a place yet, in their words, or null when they can. */
export function zoneLock(s: GameState, ctx: Ctx, locationId: string, zone: Zone): string | null {
  return whyLocked(zone.unlock ?? [], zone.name, s, ctx, locationId);
}

const DAY = 86_400_000;
const TEN_MIN = 600_000;

/** When the tide next lets a zone be fished that only the tide has closed now, or null where it is not the tide that has it closed. */
function tideOpens(ctx: Ctx, locationId: string, zone: Zone): number | null {
  if (!zone.when?.flat().some((c) => c.type === 'tide')) return null;
  const loc = ctx.content.locations[locationId];
  const w = worldAt(ctx, locationId);
  if (zonesAt(loc, w.water, w).includes(zone) || !zonesAt(loc, w.water, w, true).includes(zone)) return null;
  // Every state of the tide comes round within a day and a bit.
  for (let at = Math.ceil((ctx.now + 1) / TEN_MIN) * TEN_MIN; at < ctx.now + 2 * DAY; at += TEN_MIN) if (zonesNow({ ...ctx, now: at }, locationId).includes(zone)) return at;
  return null;
}

/**
 * The next zone to open where a cast could land, whatever the player holds, and the day it does, on the place's own
 * calendar. Each day ahead is looked at from noon there, so a change of the clocks cannot step over one. Of two that
 * open together, one the player can fish comes first. Given a zone, only that one is looked for. A day counts whatever
 * the tide does in it. Null when none opens within a year.
 */
function nextOpening(s: GameState, ctx: Ctx, locationId: string, only?: Zone): { zone: Zone; day: LocalTime } | null {
  const tz = displayTz(ctx.content.locations[locationId], ctx.deviceTz);
  const noon = ctx.now + (12 * 60 - localTime(ctx.now, tz).minutesOfDay) * 60_000;
  for (let d = 1; d <= 366; d++) {
    const now = noon + d * DAY;
    const w = worldAt({ ...ctx, now }, locationId);
    const open = zonesAt(ctx.content.locations[locationId], w.water, w, true).filter((z) => z.cast && (!only || z === only));
    if (open.length) return { zone: open.find((z) => !zoneLock(s, ctx, locationId, z)) ?? open[0], day: localTime(now, tz) };
  }
  return null;
}

/** What the castaway says of a zone that is closed, with the day its season opens it, or the time the tide does. */
function sayClosed(s: GameState, ctx: Ctx, locationId: string, zone: Zone | undefined, slot: '{date}' | '{time}', when: string): string {
  const line = sayable((zone?.closed ?? []).filter((l) => sayOf(l).includes(slot)), s, ctx, { locationId })[0];
  return line ? line.replace(slot, when) : OUT_OF_REACH;
}

/** Why the castable zones of a place, or the one given, are closed now, whatever the player holds: the one that opens soonest says so. */
function whyClosed(s: GameState, ctx: Ctx, locationId: string, only?: Zone): string {
  const loc = ctx.content.locations[locationId];
  const tide = loc.zones.filter((z) => z.cast && (!only || z === only)).map((zone) => ({ zone, at: tideOpens(ctx, locationId, zone) ?? Infinity })).sort((a, b) => a.at - b.at)[0];
  if (tide && tide.at < Infinity) return sayClosed(s, ctx, locationId, tide.zone, '{time}', formatClock(localTime(tide.at, displayTz(loc, ctx.deviceTz))));
  const next = nextOpening(s, ctx, locationId, only);
  return next ? sayClosed(s, ctx, locationId, next.zone, '{date}', sayDay(next.day)) : OUT_OF_REACH;
}

/**
 * The water that is in a place's painting and that the player cannot fish now, with why, in the castaway's words: its
 * season has it closed, or they lack what it wants (decisions entry 152). Only where the zones say where in the
 * painting they are (`Zone.painted`).
 */
export function closedWater(s: GameState, ctx: Ctx, locationId: string): { zone: Zone; why: string }[] {
  const loc = ctx.content.locations[locationId];
  if (!loc?.zones.some((z) => z.painted)) return [];
  const { water } = worldAt(ctx, locationId);
  const mine = zonesNow(ctx, locationId, s);
  const open = zonesNow(ctx, locationId);
  return loc.zones.filter((z) => z.cast && z.painted && zoneExists(z, water ?? null) && !mine.includes(z) && !goesWithTide(loc, z)).map((zone) => ({
    zone,
    why: (open.includes(zone) ? zoneLock(s, ctx, locationId, zone) : null) ?? whyClosed(s, ctx, locationId, zone),
  }));
}

/** Is this a place to look at and not to fish: all its water is closed to fishing for good (`Zone.noFishing`)? */
export function lookOnly(loc: Location): boolean {
  return loc.zones.some((z) => z.noFishing) && !loc.zones.some((z) => z.cast);
}

/**
 * Why no cast can be made here now, in the castaway's words (decisions entry 149). Null when one can, and where there
 * is never any water to cast into (a port, the camp). Water nobody may fish says why. Water that is there but locked
 * says what it wants. With all of it out of season, the zone that opens next says so, and when.
 */
export function whyNoCast(s: GameState, ctx: Ctx, locationId: string): string | null {
  const loc = ctx.content.locations[locationId];
  if (!loc) return null;
  if (lookOnly(loc)) return (zonesNow(ctx, locationId).find((z) => z.noFishing) ?? loc.zones.find((z) => z.noFishing))!.noFishing!.why;
  if (!loc.zones.some((z) => z.cast) || zonesNow(ctx, locationId, s).some((z) => z.cast)) return null;
  const locked = zonesNow(ctx, locationId).find((z) => z.cast);
  if (locked) return zoneLock(s, ctx, locationId, locked);
  return whyClosed(s, ctx, locationId);
}
