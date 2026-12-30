/**
 * The one condition language (`Cond` in the schema): about the world (the hour, the month, the river, the moon)
 * or about the player (what they know, hold, caught, read, did). Lessons, thoughts, people, letters, companions,
 * errands' `when`, a legend's sign's `after`, hotspots and the unlocks of regions, places and zones are all judged
 * here. The simulation judges the world's part alone (`worldHolds` in sim/events.ts), with no player.
 */
import type { Content } from '../content/assemble';
import { type Cond, type Hotspot, type Said, sayOf } from '../content/schema';
import { gradeFor, sizePercentile } from '../sim/catch';
import { type World, worldHolds } from '../sim/events';
import { moonIndex } from '../sim/time';
import { tideAt } from '../sim/water';
import { type Ctx, fishKinds, has, placeState, sunAt } from './core';
import { legendReached } from './legends';
import type { GameState } from './state';
import { boatTier, waterNow } from './travel';

/** Counts and stats at the moment something opened, for "since then" (a lesson's counts). */
export type Base = Record<string, number>;

/** What a condition is judged against, beyond the player. */
export interface Scope {
  /** The person speaking, for "since" and "away". */
  personId?: string;
  /** Counts at the moment a lesson opened: its counts and stats are measured from then. */
  base?: Base;
  /** The place the condition is about, for the world's part and for `boat`: a place's or a zone's unlock. Else where the player is. */
  locationId?: string;
  /** A region's unlock: `boat` for its waters, the world's part at its first place. */
  regionId?: string;
}

const GRADE_RANK: Record<string, number> = { small: 0, average: 1, large: 2, trophy: 3, record: 4 };

/** How a "since" condition's inner condition is remembered from one talk or visit to the next. */
export const condKey = (c: Cond): string => JSON.stringify(c);

/** Is such a catch on record? See `caught` in the schema. */
function caughtOnRecord(c: Extract<Cond, { type: 'caught' }>, s: GameState, content: Content): boolean {
  const regionOf = (loc: string) => content.locations[loc]?.regionId;
  const ids = c.species ? [c.species] : Object.keys(s.guide);
  return ids.some((id) => {
    const e = s.guide[id];
    const sp = content.species[id];
    if (!e || e.state !== 'caught' || !sp || sp.kind === 'sighting') return false;
    if (c.grade) {
      // Only the personal best has a size on record, and it names its place.
      if (!e.pb || !sp.lengthWeight) return false;
      const g = gradeFor(sizePercentile(sp, e.pb.lengthCm, content.balance), content.balance, e.pb.lengthCm / sp.lengthCm.max);
      if (GRADE_RANK[g] < GRADE_RANK[c.grade]) return false;
      if (c.location && e.pb.locationId !== c.location) return false;
      return !c.region || regionOf(e.pb.locationId) === c.region;
    }
    if (c.location && placeState(e, c.location) !== 'caught') return false;
    if (c.region) {
      const places = Object.entries(e.cells).filter(([k, v]) => v === 'c' && (k.startsWith('zone:') || k.startsWith('at:'))).map(([k]) => k.slice(k.indexOf(':') + 1).split('/')[0]);
      if (!places.some((l) => regionOf(l) === c.region)) return false;
    }
    return true;
  });
}

/** The place a condition is judged at: the scope's place, the first place of the scope's region, or where the player is. */
function placeOf(s: GameState, ctx: Ctx, scope: Scope): string {
  if (scope.locationId) return scope.locationId;
  if (scope.regionId) return Object.values(ctx.content.locations).find((l) => l.regionId === scope.regionId)?.id ?? s.locationId;
  return s.locationId;
}

/** The world at a place now: its hour and calendar, its region's water, its tide, the moon. */
export function worldAt(ctx: Ctx, locationId: string): World {
  const sun = sunAt(ctx, locationId);
  const loc = ctx.content.locations[locationId];
  return { phase: sun.phase, month: sun.local.month, water: loc ? waterNow(ctx, loc.regionId) : null, moon: moonIndex(ctx.now), tide: tideAt(ctx.content, locationId, ctx.now)?.state ?? null, local: sun.local };
}

/** Does one condition hold? */
export function holds(c: Cond, s: GameState, ctx: Ctx, scope: Scope = {}): boolean {
  const base = scope.base;
  switch (c.type) {
    case 'phase':
    case 'month':
    case 'water':
    case 'tide':
    case 'moon':
    case 'date':
    case 'weekday':
    case 'hours':
      return worldHolds(c, worldAt(ctx, placeOf(s, ctx, scope)));
    case 'stat':
      return (s.stats[c.stat] ?? 0) - (base?.[`stat:${c.stat}`] ?? 0) >= c.min;
    case 'count':
      return (s.counts[c.key] ?? 0) - (base?.[c.key] ?? 0) >= c.min;
    case 'held':
      return !!s.everHeld[c.item];
    case 'kinds':
      return fishKinds(s, ctx.content) >= c.min;
    case 'at':
      return s.locationId === c.location;
    case 'hookless':
      return !!s.flags.hasRod && !Object.keys(s.inventory).some((id) => has(s, id) && ctx.content.items[id]?.kind === 'hook');
    case 'day':
      return s.days.n >= c.min;
    case 'pages':
      return s.pagesFound >= c.min;
    case 'know':
      return s.lessons.includes(c.lesson);
    case 'flag':
      return !!s.flags[c.flag];
    case 'quest':
      return c.done ? s.quests[c.quest]?.state === 'done' : !!s.quests[c.quest];
    case 'met':
      return !!s.people[c.person]?.heard.includes('meet');
    case 'caught':
      return caughtOnRecord(c, s, ctx.content);
    case 'clue':
      return c.id.includes(':') ? s.clues.includes(c.id) : s.clues.some((x) => x.startsWith(`${c.id}:`));
    case 'visited':
      if (c.location) return !!s.visited[c.location];
      return Object.keys(s.visited).some((l) => ctx.content.locations[l]?.regionId === c.region);
    case 'away': {
      // Back in the region: how long the last trip away lasted. Still away (a letter): how long it has been so far.
      const where = scope.personId ? ctx.content.people[scope.personId]?.locationId : s.locationId;
      const region = ctx.content.locations[where ?? '']?.regionId;
      const trip = s.trips[region ?? ''];
      if (!trip?.leftAt) return false;
      const here = ctx.content.locations[s.locationId]?.regionId === region;
      const gone = here ? (trip.backAt ?? 0) - trip.leftAt : ctx.now - trip.leftAt;
      return gone >= c.days * 86_400_000;
    }
    case 'carrying':
      if (c.species) return [...s.creel, ...s.larder].some((f) => f.speciesId === c.species);
      if (c.items) return c.items.some((i) => has(s, i));
      return c.item ? has(s, c.item) : s.creel.length > 0;
    case 'letter':
      return !!s.letters[c.id];
    case 'legend':
      return legendReached(s, ctx.content, c.id, c.stage) && (!c.fate || s.legends?.[c.id]?.fate === c.fate);
    case 'recipe':
      return s.recipesKnown.includes(c.recipe);
    case 'boat':
      return boatTier(s, ctx.content, scope.regionId ?? ctx.content.locations[placeOf(s, ctx, scope)]?.regionId ?? '') >= c.tier;
    case 'not':
      return !holds(c.cond, s, ctx, scope);
    case 'since': {
      // Only people remember when you last talked.
      if (!scope.personId || !holds(c.cond, s, ctx, scope)) return false;
      const p = s.people[scope.personId];
      const before = c.last === 'talk' ? (p?.lastTalkAt ? p.talkHeld : undefined) : p?.visitHeld;
      return !before || !before.includes(condKey(c.cond));
    }
  }
}

/** Any one group, all holding. */
export function whenHolds(when: Cond[][], s: GameState, ctx: Ctx, scope?: Scope): boolean {
  return when.some((group) => group.every((c) => holds(c, s, ctx, scope)));
}

/** The lines of a list that can be said now: the plain ones, and those whose `when` holds (decisions entry 134). */
export function sayable(lines: readonly Said[], s: GameState, ctx: Ctx, scope?: Scope): string[] {
  return lines.filter((l) => typeof l === 'string' || whenHolds(l.when, s, ctx, scope)).map(sayOf);
}

/** Is this hotspot on the scene for this player now? */
export function hotspotVisible(s: GameState, ctx: Ctx, h: Hotspot): boolean {
  return !h.when || whenHolds(h.when, s, ctx);
}
