/**
 * Who is out in the tide pools at one low water. Pure: the same low, the same player and the same notebook always give
 * the same animals, so leaving a pool and coming back changes nothing.
 *
 * Day or night, how low the tide goes (which decides whether the outer pool is bare) and which pool make an animal
 * likelier. None of them makes one impossible: an animal with nothing in its favour still turns up now and then,
 * because someone who always plays at one hour may not see a low after dark for months (docs/REEF-PLAN.md, section 4).
 */
import { hashSeed, makeRng, weighted } from './rng';

export interface PoolAnimal<Pool extends string = string> {
  id: string;
  /** The pool it is likeliest in. */
  home: Pool;
  /** How readily it comes out by day and after dark. Never 0. */
  day: number;
  night: number;
  /** Under 1 for the rare ones. */
  chance: number;
}

export interface LowWater<Pool extends string = string> {
  /** The instant the water turned, which is what tells one low from another. */
  at: number;
  night: boolean;
  /** The pools standing bare: more of them on the lowest tides. */
  pools: readonly Pool[];
}

export interface InPool<Pool extends string = string> {
  id: string;
  pool: Pool;
}

export const POOL_ODDS = {
  /** How likely an animal is in a pool that is not its own, against its own. */
  stray: 0.12,
  /** How much likelier one the player has not drawn is. */
  unseen: 2,
  /** How often four are out where three would do. */
  fourth: 0.5,
  /** The most in one pool. */
  crowd: 2,
};

/**
 * Three or four animals, with somebody in every bare pool.
 *
 * `drawn` says at which low each animal was first drawn (that low's `at`). Only lows before this one count, so
 * drawing an animal does not send the others away while the player is still there.
 */
export function whoIsOut<Pool extends string>(animals: readonly PoolAnimal<Pool>[], low: LowWater<Pool>, drawn: Readonly<Record<string, number>>, seed: number, odds = POOL_ODDS): InPool<Pool>[] {
  const rng = makeRng(hashSeed(String(Math.round(low.at / 60e3)), seed));
  const out: InPool<Pool>[] = [];
  const weight = (a: PoolAnimal<Pool>, pool: Pool): number =>
    (a.home === pool ? 1 : odds.stray) * (low.night ? a.night : a.day) * a.chance * (drawn[a.id] < low.at ? 1 : odds.unseen);
  const add = (pools: readonly Pool[]): void => {
    const free = animals.filter((a) => !out.some((o) => o.id === a.id));
    const choice = weighted(rng, pools.flatMap((pool) => free.map((a) => ({ a, pool }))), (c) => weight(c.a, c.pool));
    if (choice) out.push({ id: choice.a.id, pool: choice.pool });
  };

  const many = Math.max(low.pools.length, rng.next() < odds.fourth ? 4 : 3);
  // Which pool is filled first matters, since an animal is only in one: a different one leads each time.
  const lead = Math.floor(rng.next() * low.pools.length);
  low.pools.forEach((_, i) => add([low.pools[(i + lead) % low.pools.length]]));
  while (out.length < Math.min(many, animals.length)) {
    const room = low.pools.filter((pool) => out.filter((o) => o.pool === pool).length < odds.crowd);
    if (!room.length) break;
    add(room);
  }
  return out;
}
