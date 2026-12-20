/**
 * Companions (spec section 11.5): a person who keeps the player company while
 * they fish and says a short line when something happens. The scene decides
 * when a line may be said; this decides who is there and what they say.
 */
import type { Companion } from '../content/schema';
import type { Rng } from '../sim/rng';
import { type Ctx, sunAt } from './actions';
import type { GameState } from './state';
import { sayable, whenHolds } from './conditions';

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
 * the ones in `recent` while there is another to say. A line that waits on
 * something (decisions entry 134) is said only once it holds, so it needs the
 * state to judge it by; with none, only the plain lines are said.
 */
export function companionLine(c: Companion, cues: string[], recent: string[], rng: Rng, s?: GameState, ctx?: Ctx): string | null {
  for (const cue of cues) {
    const all = c.lines[cue] ?? [];
    const lines = s && ctx ? sayable(all, s, ctx, { personId: c.personId }) : all.filter((l): l is string => typeof l === 'string');
    if (!lines.length) continue;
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
