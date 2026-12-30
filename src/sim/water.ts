/**
 * The flood pulse (spec section 7, region 2). A river region carries a water
 * level for each calendar month; zones and places that exist only at some
 * levels come and go with it. Pure: the month is passed in.
 */
import type { Content } from '../content/assemble';
import type { Location, WaterLevel, Zone } from '../content/schema';
import { type World, whenWorld } from './events';
import { type TideNow, tideNow } from './tide';

/**
 * The band of cast distance each castable zone covers, as the fishing scene reads it (`zoneAt`): in order of
 * `minCastRange`, each from its own up to the next one's, the last out to the far end of the water (1). The
 * first runs from the feet, since a cast short of it lands in it too. Two zones that start at the same distance
 * leave the first with no water at all.
 */
export function castBands(zones: readonly Zone[]): { zone: Zone; from: number; to: number }[] {
  const cast = zones.filter((z) => z.cast).sort((a, b) => a.minCastRange - b.minCastRange);
  return cast.map((zone, i) => ({ zone, from: i ? zone.minCastRange : 0, to: cast[i + 1]?.minCastRange ?? 1 }));
}

/** Where the water stands in a region this month, or null for regions without a flood pulse. */
export function waterLevel(content: Content, regionId: string, month: number): WaterLevel | null {
  return content.regions[regionId]?.water?.[month] ?? null;
}

/** The tide at a place, by its own figures or its region's; null where there is none. */
export function tideAt(content: Content, locationId: string, at: number): TideNow | null {
  const loc = content.locations[locationId];
  const f = loc?.tide ?? content.regions[loc?.regionId ?? '']?.tide;
  return f ? tideNow(f, at) : null;
}

/** Does a zone exist at this water level? Zones without a `water` list always do. */
export function zoneExists(zone: Zone, level: WaterLevel | null): boolean {
  return !zone.water || (level != null && zone.water.includes(level));
}

/** The zones of a location as they stand at this water level and, given the world, in this season. */
export function zonesAt(loc: Location, level: WaterLevel | null, w?: World): Zone[] {
  return loc.zones.filter((z) => zoneExists(z, level) && (!z.when || !w || whenWorld(z.when, w)));
}

/**
 * The painting of a place: a seasonal zone's own while that zone is open, then the water level's, then the scene's.
 * `zones` are the ones the date and the water leave open, never only those the player can reach: what is in the
 * bag does not change the season (decisions entry 149).
 */
export function backgroundAt(loc: Location, level: WaterLevel | null, zones: readonly string[] = []): string {
  const byZone = Object.entries(loc.scene.zoneBackgrounds ?? {}).find(([z]) => zones.includes(z))?.[1];
  return byZone || (level && loc.scene.backgrounds?.[level]) || loc.scene.background;
}

/**
 * The next month (0..11) after `month` when the water reaches one of `levels`,
 * and how many months away that is. Null if it never does.
 */
export function nextWater(content: Content, regionId: string, month: number, levels: readonly WaterLevel[]): { month: number; inMonths: number } | null {
  const cal = content.regions[regionId]?.water;
  if (!cal) return null;
  for (let k = 1; k <= 12; k++) {
    const m = (month + k) % 12;
    if (levels.includes(cal[m])) return { month: m, inMonths: k };
  }
  return null;
}
