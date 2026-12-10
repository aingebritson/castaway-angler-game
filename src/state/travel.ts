/**
 * Who can go where: boats, passages and charts, lessons, and the flood pulse.
 * Shared by the map, the fishing scene, the simulator and the tests.
 */
import type { Content } from '../content/assemble';
import type { WaterLevel, Zone } from '../content/schema';
import { displayTz, localTime } from '../sim/time';
import { nextWater, waterLevel, zonesAt } from '../sim/water';
import type { Ctx } from './actions';
import { holds, worldAt } from './conditions';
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

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Why a place is closed, in the player's words, or null when it is open. */
export function lockReason(s: GameState, ctx: Ctx, locationId: string): string | null {
  const l = ctx.content.locations[locationId];
  if (!l) return null;
  for (const u of l.unlock) {
    if (holds(u, s, ctx, { locationId })) continue;
    if (u.type === 'know') return 'I have not found a reason to go there yet. Keep fishing.';
    if (u.type === 'water') {
      const next = nextWater(ctx.content, l.regionId, regionMonth(ctx, l.regionId), u.levels);
      return `Not at this water. ${l.name} is only there when the river is ${u.levels.join(' or ')}${next ? `; that comes again about ${MONTHS[next.month]}` : ''}.`;
    }
    if (u.type === 'boat') return 'Too far for what I have to float in. The boatyard has something that would reach it.';
    if (u.type === 'carrying' && u.why) return u.why;
    return 'Out of reach for now.';
  }
  return null;
}
