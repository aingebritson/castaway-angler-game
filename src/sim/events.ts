/**
 * The water around the line (spec section 11): events that show on the water
 * for a while and bring fish with them, and predators that take a hooked fish.
 * Pure, so the simulator and the scene share them.
 */
import type { Location, Phase, Taker, WaterEvent, WaterLevel, WorldCond } from '../content/schema';
import { type Rng, range } from './rng';
import { type LocalTime, mmddDay } from './time';

/** The world at one instant, as events and takers see it. */
export interface World {
  phase: Phase;
  month: number;
  water: WaterLevel | null;
  moon: number;
  /** What the tide is doing, where there is one; without it a tide condition never holds. */
  tide?: WaterLevel | null;
  /** The local date and clock, for date, weekday and hour conditions; without it they never hold. */
  local?: LocalTime;
}

/** Is a day of the year inside a "MM-DD" window, both ends included? Windows that end before they start run over the new year. */
export function inDates(day: number, from: string, to: string): boolean {
  const a = mmddDay(from);
  const b = mmddDay(to);
  return a <= b ? day >= a && day <= b : day >= a || day <= b;
}

/** Is a local hour inside [from, to)? A window past midnight wraps. */
export function inHours(hour: number, from: number, to: number): boolean {
  return from <= to ? hour >= from && hour < to : hour >= from || hour < to;
}

export function worldHolds(c: WorldCond, w: World): boolean {
  switch (c.type) {
    case 'phase':
      return c.phases.includes(w.phase);
    case 'month':
      return c.months.includes(w.month);
    case 'water':
      return !!w.water && c.levels.includes(w.water);
    case 'tide':
      return !!w.tide && c.states.includes(w.tide);
    case 'moon':
      return c.moons.includes(w.moon);
    case 'date':
      return !!w.local && inDates(w.local.dayOfYear, c.from, c.to);
    case 'weekday':
      return !!w.local && c.days.includes(w.local.weekday);
    case 'hours':
      return !!w.local && inHours(w.local.hour, c.from, c.to);
  }
}

/** Any one group, all holding; no groups at all means always. */
export function whenWorld(when: WorldCond[][] | undefined, w: World): boolean {
  return !when || when.some((g) => g.every((c) => worldHolds(c, w)));
}

/** The same with the tide left out of it: does the season, the hour and the rest of it allow this, whatever the water is doing? */
export function whenButTide(when: WorldCond[][] | undefined, w: World): boolean {
  return !when || when.some((g) => g.every((c) => c.type === 'tide' || worldHolds(c, w)));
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

/** Predators hunting this zone now that would go for a hooked fish this long. One with world conditions hunts only when `w` is given and they hold. */
export function takersFor(loc: Location, zoneId: string, phase: Phase, lengthCm: number, onLine?: string, w?: World): Taker[] {
  return loc.takers.filter((t) => t.zones.includes(zoneId) && (!t.phases || t.phases.includes(phase)) && (!t.when || (!!w && whenWorld(t.when, w)))
    && lengthCm >= t.preyCm[0] && lengthCm <= t.preyCm[1] && t.speciesId !== onLine);
}

/**
 * The chance that one of them has a fish that is on the line for `secs`. One that gives warning has it only if it came
 * with more than that much of the fight still to go (decisions entry 196).
 */
export const takenChance = (takers: Taker[], secs: number): number => 1 - takers.reduce((q, t) => q * Math.pow(1 - t.perS, Math.max(0, secs - (t.warnS ?? 0))), 1);

/** Does one of them take the fish in this slice of the fight? Returns the taker, or null. */
export function rollTaker(takers: Taker[], dt: number, rng: Rng): Taker | null {
  for (const t of takers) if (rng.next() < t.perS * dt) return t;
  return null;
}
