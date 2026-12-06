/**
 * The water around the line (spec section 11): events that show on the water
 * for a while and bring fish with them, and predators that take a hooked fish.
 * Pure, so the simulator and the scene share them.
 */
import type { Location, Phase, Taker, WaterEvent, WaterLevel, WorldCond } from '../content/schema';
import { type Rng, range } from './rng';

/** The world at one instant, as events and takers see it. */
export interface World {
  phase: Phase;
  month: number;
  water: WaterLevel | null;
  moon: number;
}

export function worldHolds(c: WorldCond, w: World): boolean {
  switch (c.type) {
    case 'phase':
      return c.phases.includes(w.phase);
    case 'month':
      return c.months.includes(w.month);
    case 'water':
      return !!w.water && c.levels.includes(w.water);
    case 'moon':
      return c.moons.includes(w.moon);
  }
}

/** Any one group, all holding; no groups at all means always. */
export function whenWorld(when: WorldCond[][] | undefined, w: World): boolean {
  return !when || when.some((g) => g.every((c) => worldHolds(c, w)));
}

/** The events that can show over one zone right now. */
export function eventsFor(loc: Location, zoneId: string, w: World): WaterEvent[] {
  return loc.events.filter((e) => e.zone === zoneId && whenWorld(e.when, w));
}

const mid = (r: [number, number]) => (r[0] + r[1]) / 2;

/** Showings per hour, and the share of the time it is on the water. */
export function eventRate(e: WaterEvent): { perHour: number; share: number } {
  const cycle = mid(e.every) + mid(e.lasts);
  return { perHour: 3600 / cycle, share: mid(e.lasts) / cycle };
}

/** First wait before an event shows: anywhere in its cycle, so arriving does not reset the water. */
export function firstWait(e: WaterEvent, rng: Rng): number {
  return range(rng, 0, mid(e.every) + mid(e.lasts));
}

export const nextWait = (e: WaterEvent, rng: Rng): number => range(rng, e.every[0], e.every[1]);
export const duration = (e: WaterEvent, rng: Rng): number => range(rng, e.lasts[0], e.lasts[1]);

/** Predators hunting this zone now that would go for a hooked fish this long. */
export function takersFor(loc: Location, zoneId: string, phase: Phase, lengthCm: number, onLine?: string): Taker[] {
  return loc.takers.filter((t) => t.zones.includes(zoneId) && (!t.phases || t.phases.includes(phase)) && lengthCm >= t.preyCm[0] && lengthCm <= t.preyCm[1] && t.speciesId !== onLine);
}

/** Does one of them take the fish in this slice of the fight? Returns the taker, or null. */
export function rollTaker(takers: Taker[], dt: number, rng: Rng): Taker | null {
  for (const t of takers) if (rng.next() < t.perS * dt) return t;
  return null;
}
