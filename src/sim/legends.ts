/**
 * A legend's signs, as pure arithmetic (improvement spec 12.2): which can show
 * in this world, and how soon one is likely. The scene draws them; tests use
 * the same sums to hold the spec's promises about how often he is seen. And how
 * many casts he takes to come, from his chance on each.
 */
import type { Legendary, Sign } from '../content/schema';
import { type CatchCtx, legendChance } from './catch';
import { type World, whenWorld } from './events';

/** Signs seen across the water, even out of casting range. A follow needs a lure; a take needs a fish on. */
export const VIEW_SIGNS: ReadonlySet<Sign['kind']> = new Set(['shadow', 'jump', 'swirl', 'scatter']);

/** Legends whose signs show at this location. */
export function legendsWithSigns(legendaries: Record<string, Legendary>, locationId: string): Legendary[] {
  return Object.values(legendaries).filter((l) => l.spawn.locationId === locationId && l.signs.length > 0);
}

/** Can this sign show in this world? Its `after` is the player's, and is checked by the caller. */
export function signShows(sign: Sign, w: World): boolean {
  return whenWorld(sign.when, w);
}

/** Chance this sign shows in `dt` seconds of the right kind of fishing. */
export function signChance(sign: Sign, dt: number): number {
  return 1 - (1 - sign.perMinute) ** (dt / 60);
}

/**
 * How many casts fished for him, in this water on this rig, until this share of players (0 to 1) have had him on the
 * line. `from`: casts already counted. Infinity where he cannot take at all.
 */
export function castsToHook(leg: Legendary, ctx: CatchCtx, share: number, from = 0): number {
  if (legendChance(leg, ctx) <= 0) return Infinity;
  let without = 1;
  let n = 0;
  while (without > 1 - share) without *= 1 - legendChance(leg, ctx, from + n++);
  return n;
}

/** Mean minutes of fishing in view of his water before the first sign seen across it, in this world. */
export function minutesToSign(signs: Sign[], w: World): number {
  const rate = signs.filter((g) => VIEW_SIGNS.has(g.kind) && signShows(g, w)).reduce((a, g) => a - Math.log(1 - g.perMinute), 0);
  return rate > 0 ? 1 / rate : Infinity;
}
