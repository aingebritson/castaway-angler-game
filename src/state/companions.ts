/**
 * Companions (spec section 11.5): a person who keeps the player company while
 * they fish and says a short line when something happens. The scene decides
 * when a line may be said; this decides who is there and what they say.
 */
import type { Companion } from '../content/schema';
import type { Rng } from '../sim/rng';
import { type Ctx, sunAt } from './actions';
import type { GameState } from './state';
import { whenHolds } from './conditions';

/** Who is fishing beside the player now, in this zone, if anyone. Only someone the player has met. */
export function companionHere(s: GameState, ctx: Ctx, zoneId?: string): Companion | null {
  const phase = sunAt(ctx, s.locationId).phase;
  for (const c of ctx.content.companions) {
    if (c.locationId !== s.locationId) continue;
    if (zoneId && c.zones && !c.zones.includes(zoneId)) continue;
    if (c.phases && !c.phases.includes(phase)) continue;
    if (!s.people[c.personId]?.heard.includes('meet')) continue;
    if (c.when && !whenHolds(c.when, s, ctx, { personId: c.personId })) continue;
    return c;
  }
  return null;
}

/**
 * The line for the first of these cues the companion has words for, avoiding
 * the ones in `recent` while there is another to say.
 */
export function companionLine(c: Companion, cues: string[], recent: string[], rng: Rng): string | null {
  for (const cue of cues) {
    const lines = c.lines[cue];
    if (!lines?.length) continue;
    const fresh = lines.filter((l) => !recent.includes(l));
    const pool = fresh.length ? fresh : lines;
    return pool[Math.floor(rng.next() * pool.length)];
  }
  return null;
}

/** Cues for a landed fish, most particular first: a line about the kind itself beats a general one about it being new. */
export function landCues(speciesId: string, grade: string, isNew: boolean): string[] {
  const out: string[] = [];
  if (grade === 'record' || grade === 'trophy') out.push(`land:${grade}`);
  out.push(`land:${speciesId}`);
  if (isNew) out.push('land:new');
  if (grade === 'large') out.push('land:large');
  out.push('land');
  return out;
}
