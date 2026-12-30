/**
 * Size limits (decisions entries 121 and 196): how short and how long a fish of a kind may be to be kept at a place.
 * A region has legal sizes (`Region.sizes`), and one place may have a limit of its own (`Occurrence.keepMaxCm`).
 * Where both say how long, the shorter one holds. Pure.
 */
import type { Content } from '../content/assemble';

export interface Limits {
  /** Under this, it goes back. */
  minCm?: number;
  /** Over this, it goes back. */
  maxCm?: number;
}

/** The limits on a kind at a place; with a zone, only a limit of the place's own that covers that zone. */
export function sizeLimits(content: Pick<Content, 'locations' | 'regions' | 'occByLocation'>, locationId: string, speciesId: string, zoneId?: string): Limits {
  const legal = content.regions[content.locations[locationId]?.regionId ?? '']?.sizes?.find((l) => l.speciesId === speciesId);
  const here = (content.occByLocation[locationId] ?? []).find((o) => o.speciesId === speciesId && o.keepMaxCm != null && (!zoneId || o.zones.includes(zoneId)))?.keepMaxCm;
  const max = [legal?.maxCm, here].filter((n) => n != null);
  return { ...(legal?.minCm != null ? { minCm: legal.minCm } : {}), ...(max.length ? { maxCm: Math.min(...max) } : {}) };
}

/** The limit a fish of this length breaks, or null for one that may be kept. */
export function outOfSize(l: Limits, lengthCm: number): { under: number } | { over: number } | null {
  if (l.minCm != null && lengthCm < l.minCm) return { under: l.minCm };
  if (l.maxCm != null && lengthCm > l.maxCm) return { over: l.maxCm };
  return null;
}
