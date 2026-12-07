/**
 * Lessons: the castaway learns to fish by fishing. A lesson opens once its
 * prerequisites are learned and the things they taught have been made. From
 * then on it waits for something to happen (a missed bite, a short cast, a
 * line parting) and is taught the moment it does:
 *
 * - on a card in the castaway's words, or
 * - when it comes from the other castaway's journal, by a bottle on the very
 *   next cast, holding the page that explains it.
 *
 * Counts are measured from when the lesson opened, so each one follows from
 * what the player does with what they last made.
 */
import type { Content } from '../content/assemble';
import type { Lesson, LessonCond, LessonTrigger } from '../content/schema';
import { gradeFor, sizePercentile } from '../sim/catch';
import { legendReached } from './legends';
import { type Ctx, type GameEvent, fishKinds, has, log, placeState, sunAt } from './actions';
import type { GameState } from './state';

type Base = Record<string, number>;

/** Who a condition is about: the person speaking, for "since" and "away". */
export interface Scope {
  personId?: string;
}

const GRADE_RANK: Record<string, number> = { small: 0, average: 1, large: 2, trophy: 3, record: 4 };

/** How a "since" condition's inner condition is remembered from one talk or visit to the next. */
export const condKey = (c: LessonCond): string => JSON.stringify(c);

/** Is such a catch on record? See `caught` in the schema. */
function caughtOnRecord(c: Extract<LessonCond, { type: 'caught' }>, s: GameState, content: Content): boolean {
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

/**
 * Does one condition hold? Shared by lessons, thoughts, people and letters.
 * Lessons pass the counts at the moment they opened; people pass themselves as `scope`.
 */
export function holds(c: LessonCond, s: GameState, ctx: Ctx, base?: Base, scope?: Scope): boolean {
  switch (c.type) {
    case 'stat':
      return (s.stats[c.stat] ?? 0) - (base?.[`stat:${c.stat}`] ?? 0) >= c.min;
    case 'count':
      return (s.counts[c.key] ?? 0) - (base?.[c.key] ?? 0) >= c.min;
    case 'held':
      return !!s.everHeld[c.item];
    case 'kinds':
      return fishKinds(s, ctx.content) >= c.min;
    case 'phase':
      return c.phases.includes(sunAt(ctx, s.locationId).phase);
    case 'weekday':
      return c.days.includes(sunAt(ctx, s.locationId).local.weekday);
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
    case 'caught':
      return caughtOnRecord(c, s, ctx.content);
    case 'clue':
      return c.id.includes(':') ? s.clues.includes(c.id) : s.clues.some((x) => x.startsWith(`${c.id}:`));
    case 'visited':
      if (c.location) return !!s.visited[c.location];
      return Object.keys(s.visited).some((l) => ctx.content.locations[l]?.regionId === c.region);
    case 'away': {
      // Back in the region: how long the last trip away lasted. Still away (a letter): how long it has been so far.
      const where = scope?.personId ? ctx.content.people[scope.personId]?.locationId : s.locationId;
      const region = ctx.content.locations[where ?? '']?.regionId;
      const trip = s.trips[region ?? ''];
      if (!trip?.leftAt) return false;
      const here = ctx.content.locations[s.locationId]?.regionId === region;
      const gone = here ? (trip.backAt ?? 0) - trip.leftAt : ctx.now - trip.leftAt;
      return gone >= c.days * 86_400_000;
    }
    case 'carrying':
      if (c.species) return [...s.creel, ...s.larder].some((f) => f.speciesId === c.species);
      return c.item ? has(s, c.item) : s.creel.length > 0;
    case 'letter':
      return !!s.letters[c.id];
    case 'legend':
      return legendReached(s, ctx.content, c.id, c.stage) && (!c.fate || s.legends?.[c.id]?.fate === c.fate);
    case 'since': {
      // Only people remember when you last talked.
      if (!scope?.personId || !holds(c.cond, s, ctx, base, scope)) return false;
      const p = s.people[scope.personId];
      const before = c.last === 'talk' ? (p?.lastTalkAt ? p.talkHeld : undefined) : p?.visitHeld;
      return !before || !before.includes(condKey(c.cond));
    }
  }
}

/** Prerequisites learned and their lessons put to use. */
export function lessonOpen(l: Lesson, s: GameState): boolean {
  return !s.lessons.includes(l.id) && l.requires.every((r) => s.lessons.includes(r)) && l.after.every((i) => !!s.everHeld[i]);
}

const snapshot = (s: GameState): Base => ({ ...s.counts, 'stat:casts': s.stats.casts, 'stat:catches': s.stats.catches, 'stat:lost': s.stats.lost });

/** The trigger that teaches this lesson right now, if any. */
export function lessonTrigger(l: Lesson, s: GameState, ctx: Ctx): LessonTrigger | null {
  if (!lessonOpen(l, s)) return null;
  const base = s.opened[l.id];
  return l.triggers.find((t) => t.if.every((c) => holds(c, s, ctx, base))) ?? null;
}

/** The next lesson the player is working towards: prerequisites met, not yet learned. */
export function nextLesson(s: GameState, content: Content): Lesson | null {
  const region = content.locations[s.locationId]?.regionId;
  return content.lessons.find((l) => l.regionId === region && !s.lessons.includes(l.id) && l.requires.every((r) => s.lessons.includes(r))) ?? null;
}

export function teach(s: GameState, ctx: Ctx, l: Lesson, seen: string): void {
  s.lessons.push(l.id);
  for (const r of l.unlocks.recipes) if (!s.recipesKnown.includes(r)) s.recipesKnown.push(r);
  for (const f of l.unlocks.flags) s.flags[f] = true;
  log(s, ctx, 'lesson', `${l.title}. ${seen}`);
}

/** Teach at most one lesson whose moment has come. Called after every action. */
export function checkLessons(s: GameState, ctx: Ctx): GameEvent[] {
  if (!s.flags.hasRod || s.flags.launched) return [];
  // The opening walkthrough has the floor until the first fish is in hand.
  if (s.stats.catches === 0 && !s.flags.tutDone) return [];
  // Start each open lesson's clock the moment it opens.
  for (const l of ctx.content.lessons) if (!s.opened[l.id] && lessonOpen(l, s)) s.opened[l.id] = snapshot(s);
  for (const l of ctx.content.lessons) {
    const t = lessonTrigger(l, s, ctx);
    if (!t) continue;
    if (l.via) {
      // The page comes up on the next cast; one bottle at a time.
      if (s.stage) continue;
      s.stage = { lesson: l.id, seen: t.seen };
      return [];
    }
    teach(s, ctx, l, t.seen);
    return [{ type: 'lesson', lessonId: l.id, seen: t.seen }, { type: 'sfx', id: 'page' }];
  }
  return [];
}

/**
 * Saves from before lessons existed: count as learned every lesson whose
 * recipe the player has already made, and everything it depended on.
 * Players who have left the island have learned them all.
 */
export function syncLessons(s: GameState, content: Content): void {
  const learn = new Set(s.lessons);
  const add = (id: string) => {
    if (learn.has(id)) return;
    learn.add(id);
    content.lessons.find((l) => l.id === id)?.requires.forEach(add);
  };
  for (const l of content.lessons) {
    const madeIt = l.unlocks.recipes.some((r) => s.everHeld[content.recipes[r]?.output.item]);
    if (s.flags.launched || madeIt || (l.unlocks.flags.length && l.unlocks.flags.every((f) => s.flags[f]))) add(l.id);
  }
  if (s.everHeld['stone-knife']) add('cutbait');
  if (s.visited.lagoon) add('sight');
  for (const l of content.lessons) {
    if (!learn.has(l.id) || s.lessons.includes(l.id)) continue;
    s.lessons.push(l.id);
    for (const r of l.unlocks.recipes) if (!s.recipesKnown.includes(r)) s.recipesKnown.push(r);
    for (const f of l.unlocks.flags) s.flags[f] = true;
  }
  if (s.stage && s.lessons.includes(s.stage.lesson)) s.stage = null;
  // Pages delivered so far, by the lessons they carry.
  s.pagesFound = Math.max(s.pagesFound, content.pages.filter((p) => p.lesson && s.lessons.includes(p.lesson)).length);
}
