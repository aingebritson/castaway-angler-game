/** Closed seasons as the field guide tells them (decisions entry 193): what is closed now and when it opens, and when it closes next. */
import { type ClosedTime, closedNow, closesNext } from '../sim/closures';
import { sayDay } from '../sim/time';
import { type Ctx, sunAt } from './core';
import type { GameState } from './state';

export interface ClosedSeason {
  regionId: string;
  /** Closed today, or the next time it will be. */
  now: boolean;
  time: ClosedTime;
  /** "Closed to fishing until the 1st of February." */
  text: string;
}

/** The closed seasons of a kind in one region, by the calendar there: null where it has none. */
export function closedSeason(ctx: Ctx, regionId: string, speciesId: string): ClosedSeason | null {
  const at = ctx.content.regions[regionId]?.closures && Object.values(ctx.content.locations).find((l) => l.regionId === regionId);
  if (!at) return null;
  const { local } = sunAt(ctx, at.id);
  const now = closedNow(ctx.content, regionId, speciesId, local);
  if (now) return { regionId, now: true, time: now, text: `Closed to fishing until ${sayDay(now.opens)}.` };
  const next = closesNext(ctx.content, regionId, speciesId, local);
  return next && { regionId, now: false, time: next, text: `Closed to fishing from ${sayDay(next.from)}, and open again on ${sayDay(next.opens)}.` };
}

/** The same in every region the player has been to. */
export function closedSeasons(s: GameState, ctx: Ctx, speciesId: string): ClosedSeason[] {
  const been = new Set(Object.keys(s.visited).map((l) => ctx.content.locations[l]?.regionId));
  return Object.keys(ctx.content.regions).filter((r) => been.has(r)).map((r) => closedSeason(ctx, r, speciesId)).filter((x) => !!x);
}
