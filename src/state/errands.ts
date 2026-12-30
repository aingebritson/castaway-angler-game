/**
 * Errand progress: how what happens in play moves an errand along. Taking and handing in errands is in
 * port.ts. A fish is checked against a catch errand by one matcher, whether it is being landed or kept.
 */
import type { Phase, QuestGoal } from '../content/schema';
import { whenWorld } from '../sim/events';
import { runCount } from '../sim/runs';
import type { FishBite, Grade } from '../sim/catch';
import { mmddDay, moonIndex } from '../sim/time';
import { waterLevel } from '../sim/water';
import { companionHere } from './companions';
import type { GameState, KeptFish, QuestSave } from './state';
import { type Ctx, type GameEvent, type Reveal, log, sunAt, toast } from './core';
import { worldAt } from './conditions';

// ---------- quests (first port onward) ----------

function activeQuests(s: GameState, ctx: Ctx) {
  return Object.entries(s.quests)
    .filter(([, q]) => q.state === 'active')
    .map(([id, save]) => ({ quest: ctx.content.quests[id], save }))
    .filter((q) => q.quest);
}

/** An errand's goal is met: it waits to be handed in. `quiet`: its giver has just heard it, and there is nothing to go and tell them. */
export function questMet(s: GameState, ctx: Ctx, questId: string, quiet = false): void {
  const save = s.quests[questId];
  if (!save || save.state !== 'active') return;
  save.state = 'ready';
  if (quiet) return;
  const q = ctx.content.quests[questId];
  log(s, ctx, 'quest', `“${q.title}”: done. ${ctx.content.people[q.personId].name} will want to hear.`);
}

/** One more toward an errand's count. */
export function bump(s: GameState, ctx: Ctx, questId: string, need: number, n = 1): void {
  const save = s.quests[questId];
  if (!save || save.state !== 'active') return;
  save.progress += n;
  if (save.progress >= need) questMet(s, ctx, questId);
}

/** Errands running now. */
export function runningQuests(s: GameState, ctx: Ctx) {
  return activeQuests(s, ctx);
}

/** Is this person in the boat now (a companion here, in this zone, at this hour)? */
function aboard(s: GameState, ctx: Ctx, personId: string | undefined, zoneId: string): boolean {
  return !personId || companionHere(s, ctx, zoneId)?.personId === personId;
}

/** Was it taken on that lure, or that rod, if the errand names one? */
function onGear(s: GameState, g: { lure?: string; rod?: string }, source: Reveal['source']): boolean {
  if (g.lure && (source !== 'rod' || s.rig.method !== 'lure' || s.rig.lure !== g.lure)) return false;
  if (g.rod && (source !== 'rod' || s.rig.rod !== g.rod)) return false;
  return true;
}

type CatchGoal = Extract<QuestGoal, { type: 'catch' | 'catchAny' }>;

const HOUR = 3600_000;
const MINUTE = 60_000;

/** A run's posted count today: yesterday's figure at the sonar, or null for a run nobody counts. */
export function postedCount(ctx: Ctx, runId: string, locationId: string): number | null {
  for (const r of Object.values(ctx.content.regions)) {
    const run = r.runs?.find((x) => x.id === runId);
    if (!run) continue;
    const local = sunAt(ctx, locationId).local;
    return local.dayOfYear > 1 ? runCount(run, local.year, local.dayOfYear - 1) : runCount(run, local.year - 1, 365);
  }
  return null;
}

/** How a fish came to hand, as an errand's `method` names it. */
function methodOf(s: GameState, source: Reveal['source']): string {
  return source === 'rod' ? s.rig.method : source;
}

/** The catch fields Alaska's errands add (`CatchMore` in the schema), checked as the fish is landed. */
function catchMoreHolds(s: GameState, ctx: Ctx, g: CatchGoal, save: QuestSave, f: CatchFacts): boolean {
  if (g.alone && companionHere(s, ctx, f.zoneId)) return false;
  if (g.zoneId && g.zoneId !== f.zoneId) return false;
  if (g.method && methodOf(s, f.source) !== g.method) return false;
  if (g.minKg && f.weightG < g.minKg * 1000) return false;
  if (g.inEvent && !f.inEvent) return false;
  if (g.maxCm && f.lengthCm > g.maxCm) return false;
  if (g.seenFirst && !save.sighted?.includes(f.speciesId)) return false;
  if (g.withinH && (save.since == null || ctx.now - save.since > g.withinH * HOUR)) return false;
  if (g.when && !whenWorld(g.when, worldAt(ctx, s.locationId))) return false;
  if (g.countOver && (postedCount(ctx, g.countOver.run, f.locationId) ?? 0) <= g.countOver.over) return false;
  if (g.daysOpen) {
    const zone = ctx.content.locations[f.locationId]?.zones.find((z) => z.id === f.zoneId);
    const opens = zone?.when?.flat().find((c) => c.type === 'date');
    if (!opens || opens.type !== 'date') return false;
    const since = (sunAt(ctx, f.locationId).local.dayOfYear - mmddDay(opens.from) + 365) % 365;
    if (since >= g.daysOpen) return false;
  }
  return true;
}

/** A fish as a catch errand sees it, whether it has just been landed or is being kept. */
interface CatchFacts {
  speciesId: string;
  locationId: string;
  zoneId: string;
  phase: Phase;
  source: Reveal['source'];
  lengthCm: number;
  weightG: number;
  grade: Grade;
  inEvent?: boolean;
  /** The bait on the hook as it took: an item id, or none for a lure, a trap or a hand. */
  bait?: string | null;
  /** Known only once it is kept and cleaned. */
  flesh?: KeptFish['flesh'];
}

/**
 * Does this fish meet a catch errand? One matcher for a fish as it is landed and as it is kept (decisions
 * entry 125), so an errand that counts only kept fish is held to every filter the others are.
 */
function catchMatches(s: GameState, ctx: Ctx, g: CatchGoal, save: QuestSave, f: CatchFacts): boolean {
  if (g.type === 'catch' && g.speciesId !== f.speciesId) return false;
  if (g.type === 'catchAny' && g.speciesIds && !g.speciesIds.includes(f.speciesId)) return false;
  if (g.locationId && g.locationId !== f.locationId) return false;
  if (g.type === 'catchAny' && g.regionId && g.regionId !== ctx.content.locations[f.locationId]?.regionId) return false;
  if (g.type === 'catch' && g.minCm && f.lengthCm < g.minCm) return false;
  if (g.phase && g.phase !== f.phase) return false;
  if (g.type === 'catchAny') {
    if (g.grade && !gradeAtLeast(f.grade, g.grade)) return false;
    if (g.maxGrade && gradeAtLeast(f.grade, g.maxGrade) && f.grade !== g.maxGrade) return false;
    if (g.moon && !g.moon.includes(moonIndex(ctx.now))) return false;
  }
  if (g.flesh && f.flesh !== g.flesh) return false;
  if (!aboard(s, ctx, g.with, f.zoneId) || !onGear(s, g, f.source)) return false;
  return catchMoreHolds(s, ctx, g, save, f);
}

/** Count a fish that meets a catch errand: once for each bait, zone or kind where the errand says so. */
function countCatch(s: GameState, ctx: Ctx, questId: string, g: CatchGoal, save: QuestSave, f: CatchFacts): void {
  if (g.type === 'catch' && g.eachBait) {
    const bait = f.bait ?? null;
    save.seen ??= [];
    if (!bait || !g.eachBait.includes(bait) || save.seen.includes(bait)) return;
    save.seen.push(bait);
    bump(s, ctx, questId, g.eachBait.length);
    return;
  }
  if (g.apart) return countApart(s, ctx, questId, g.apart, g.type === 'catchAny' && g.distinct, save, f);
  const once = g.type === 'catch' && g.distinctZones ? `${f.locationId}/${f.zoneId}` : g.type === 'catchAny' && g.distinct ? f.speciesId : null;
  if (once) {
    save.seen ??= [];
    if (save.seen.includes(once)) return;
    save.seen.push(once);
  }
  bump(s, ctx, questId, g.count);
}

/** Two at one place with hours between them: the first of each kind at each place is remembered, and any later one is measured from it. */
function countApart(s: GameState, ctx: Ctx, questId: string, hours: number, distinct: boolean, save: QuestSave, f: CatchFacts): void {
  const times = (save.times ??= {});
  const here = `${f.locationId}|`;
  const key = here + (distinct ? f.speciesId : '');
  const waited = Object.entries(times).some(([k, at]) => k.startsWith(here) && (!distinct || k !== key) && ctx.now - at >= hours * HOUR);
  if (!waited) {
    times[key] ??= ctx.now;
    save.progress = 1;
    return;
  }
  save.progress = 2;
  questMet(s, ctx, questId);
}

/**
 * Exactly so many kept in one local day (`limit`). At the count the errand is done; one more the same day, before it is
 * handed in, undoes it, and it starts again the next day.
 */
function countLimit(s: GameState, ctx: Ctx, questId: string, limit: number, save: QuestSave, f: CatchFacts): GameEvent[] {
  const day = sunAt(ctx, f.locationId).local.dayKey;
  if (save.day !== day) {
    // Done on an earlier day, and only waiting to be told.
    if (save.state === 'ready') return [];
    save.day = day;
    save.progress = 0;
  }
  save.progress++;
  if (save.progress === limit) questMet(s, ctx, questId);
  if (save.progress !== limit + 1) return [];
  save.state = 'active';
  const kind = ctx.content.species[f.speciesId].commonName.toLowerCase();
  log(s, ctx, 'quest', `“${ctx.content.quests[questId].title}”: I kept one ${kind} too many. I can start again tomorrow.`);
  return [toast(`That is one over ${limit}. I will have to start again tomorrow.`, '🧺', 'warn')];
}

/** A `limit` errand has just been taken: what was kept earlier today counts toward the day. */
export function startLimit(s: GameState, ctx: Ctx, questId: string): void {
  const g = ctx.content.quests[questId]?.goal;
  const save = s.quests[questId];
  if (g?.type !== 'catch' || !g.limit || !save) return;
  const dayOf = (at: number, locationId: string) => sunAt({ ...ctx, now: at }, locationId).local.dayKey;
  const kept = [...s.creel, ...s.larder].filter((f) => f.speciesId === g.speciesId && (!g.locationId || g.locationId === f.locationId) && dayOf(f.at, f.locationId) === dayOf(ctx.now, f.locationId));
  if (!kept.length) return;
  save.day = dayOf(ctx.now, kept[0].locationId);
  save.progress = kept.length;
  if (kept.length === g.limit) questMet(s, ctx, questId);
}

/** Zones fished with a finder aboard: each one counts once toward reading the water. */
export function onScanQuests(s: GameState, ctx: Ctx, zoneId: string): void {
  for (const { quest, save } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'scan' || (g.locationId && g.locationId !== s.locationId)) continue;
    const where = `${s.locationId}/${zoneId}`;
    save.seen ??= [];
    if (save.seen.includes(where)) continue;
    save.seen.push(where);
    bump(s, ctx, quest.id, g.count);
  }
}

/** A fish kept: errands that count only what is kept, those that want it white, and those that want so many in a day and no more. */
export function onKeepQuests(s: GameState, ctx: Ctx, kept: KeptFish, r: Reveal): GameEvent[] {
  const events: GameEvent[] = [];
  const f: CatchFacts = { ...kept, zoneId: r.zoneId, phase: r.phase, source: r.source, inEvent: r.inEvent, bait: r.bait };
  for (const { quest, save } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if ((g.type !== 'catch' && g.type !== 'catchAny') || !(g.kept || g.flesh) || limitOf(g)) continue;
    if (catchMatches(s, ctx, g, save, f)) countCatch(s, ctx, quest.id, g, save, f);
  }
  // One that is done and not yet handed in is still undone by a fish too many.
  for (const [id, save] of Object.entries(s.quests)) {
    const g = ctx.content.quests[id]?.goal;
    if (save.state === 'done' || g?.type !== 'catch' || !g.limit) continue;
    if (catchMatches(s, ctx, g, save, f)) events.push(...countLimit(s, ctx, id, g.limit, save, f));
  }
  return events;
}

const limitOf = (g: CatchGoal): number | undefined => (g.type === 'catch' ? g.limit : undefined);

export function onCatchQuests(s: GameState, ctx: Ctx, bite: FishBite, phase: Phase, zoneId: string, source: Reveal['source'], bait: string | null = null): void {
  const f: CatchFacts = { speciesId: bite.speciesId, locationId: s.locationId, zoneId, phase, source, lengthCm: bite.lengthCm, weightG: bite.weightG, grade: bite.grade, inEvent: bite.inEvent, bait };
  for (const { quest, save } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type === 'legend') {
      if (bite.legendaryId === g.id) questMet(s, ctx, quest.id);
    } else if (g.type === 'catch' || g.type === 'catchAny') {
      // Those that count only kept fish wait for keepFish.
      if (g.kept || g.flesh || limitOf(g)) continue;
      if (catchMatches(s, ctx, g, save, f)) countCatch(s, ctx, quest.id, g, save, f);
    } else if (g.type === 'slam') {
      if (!g.speciesIds.includes(bite.speciesId)) continue;
      // The day starts again at the first of the set landed on a new local day.
      const day = sunAt(ctx, s.locationId).local.dayKey;
      if (save.day !== day) {
        save.day = day;
        save.seen = [];
        save.progress = 0;
      }
      save.seen ??= [];
      if (save.seen.includes(bite.speciesId)) continue;
      save.seen.push(bite.speciesId);
      bump(s, ctx, quest.id, g.speciesIds.length);
    }
  }
}

/** A predator took the fish on the line. */
export function onTakenQuests(s: GameState, ctx: Ctx, takerId: string, zoneId: string): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'taken') continue;
    if (g.takerId && g.takerId !== takerId) continue;
    if (!aboard(s, ctx, g.with, zoneId)) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

/** A fish was landed with a predator coming up behind it. */
export function onEscapedQuests(s: GameState, ctx: Ctx, takerId: string): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'escaped' || (g.takerId && g.takerId !== takerId) || (g.locationId && g.locationId !== s.locationId)) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

/** What a `seen` goal counts up to: kinds, days, or once. */
export const seenNeed = (g: Extract<QuestGoal, { type: 'seen' }>): number => g.days ?? g.kinds ?? 1;

/**
 * An animal was tapped in the water, or a sign of a legend witnessed. `fishing`: it came to a fish on the line, which
 * is no sight for an errand that wants the rod left alone.
 */
export function onSeenQuests(s: GameState, ctx: Ctx, what: { speciesId?: string; legend?: string; zoneId?: string; fishing?: boolean }): void {
  const loc = ctx.content.locations[s.locationId];
  const pastTheLine = !!loc?.zones.find((z) => z.id === what.zoneId)?.noFishing;
  for (const { quest, save } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if ((g.type === 'catch' || g.type === 'catchAny') && g.seenFirst && what.speciesId && pastTheLine) {
      save.sighted ??= [];
      if (!save.sighted.includes(what.speciesId)) save.sighted.push(what.speciesId);
    }
    if (g.type !== 'seen') continue;
    if ((g.locationId && g.locationId !== s.locationId) || (g.zoneId && g.zoneId !== what.zoneId) || (g.noCast && what.fishing)) continue;
    if (g.legend ? what.legend !== g.legend : !what.speciesId || (g.speciesIds && !g.speciesIds.includes(what.speciesId))) continue;
    const one = g.days ? sunAt(ctx, s.locationId).local.dayKey : g.kinds ? what.speciesId! : 'seen';
    save.seen ??= [];
    if (save.seen.includes(one)) continue;
    save.seen.push(one);
    bump(s, ctx, quest.id, seenNeed(g));
  }
}

/** Start a `seen` goal over. */
function unsee(save: QuestSave): void {
  save.seen = [];
  save.progress = 0;
}

/** A cast: an errand to watch with the rod left alone starts over. */
export function onCastQuests(s: GameState, ctx: Ctx): void {
  for (const { quest, save } of activeQuests(s, ctx)) if (quest.goal.type === 'seen' && quest.goal.noCast && save.seen?.length) unsee(save);
}

/** The player is leaving a place: what had to happen in one visit starts over. */
export function leaveQuests(s: GameState, ctx: Ctx): void {
  for (const { quest, save } of activeQuests(s, ctx)) {
    const g = quest.goal;
    delete save.sighted;
    if (g.type === 'seen' && (g.oneVisit || g.noCast) && save.seen?.length) unsee(save);
    if (g.type === 'visit' && g.stay) {
      delete save.stayMs;
      delete save.stayAt;
      save.progress = 0;
    }
  }
}

/** A water event came up where the player could see it. */
export function onSightQuests(s: GameState, ctx: Ctx, eventId: string, kind: string): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'sight') continue;
    if (g.locationId && g.locationId !== s.locationId) continue;
    if (g.eventId && g.eventId !== eventId) continue;
    if (g.kind && g.kind !== kind) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

/** Rubbish came up on the line. */
export function onJunkQuests(s: GameState, ctx: Ctx): void {
  const regionId = ctx.content.locations[s.locationId]?.regionId;
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'junk') continue;
    if (g.regionId && g.regionId !== regionId) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

const GRADE_ORDER: Grade[] = ['small', 'average', 'large', 'trophy', 'record'];
export const gradeAtLeast = (g: Grade, min: Grade): boolean => GRADE_ORDER.indexOf(g) >= GRADE_ORDER.indexOf(min);

/** A specimen given to the museum, in person or preserved. Errands naming a kind or a wing are checked by the museum. */
export function onDonateQuests(s: GameState, ctx: Ctx): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type === 'donate' && !g.speciesId && !g.regionId) bump(s, ctx, quest.id, g.count);
  }
}

/** A fish got away on the line. */
export function onLoseQuests(s: GameState, ctx: Ctx, bite: FishBite): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'lose') continue;
    if (g.locationId && g.locationId !== s.locationId) continue;
    if (g.minCm && bite.lengthCm < g.minCm) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

export function onReleaseQuests(s: GameState, ctx: Ctx, r: Reveal): void {
  for (const { quest } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'release' || (g.speciesId && g.speciesId !== r.speciesId) || (g.undersize && r.underCm == null)) continue;
    bump(s, ctx, quest.id, g.count);
  }
}

/** Errands to be here that are running now: with whoever they name aboard, if anyone. */
function visitsHere(s: GameState, ctx: Ctx) {
  return activeQuests(s, ctx).flatMap(({ quest, save }) => {
    const g = quest.goal;
    return g.type === 'visit' && g.locationId === s.locationId ? [{ quest, save, g, held: !g.with || companionHere(s, ctx)?.personId === g.with }] : [];
  });
}

/** Does an errand here wait on the clock, or on somebody coming aboard? While one does, the game calls `passTime` every few seconds. */
export const waitingHere = (s: GameState, ctx: Ctx): boolean => visitsHere(s, ctx).length > 0;

/** The player has arrived somewhere: errands that only ask them to go there, and the start of a stay. */
export function onVisitQuests(s: GameState, ctx: Ctx): void {
  passTime(s, ctx);
}

/**
 * Time passes at a place with the game open. An errand to go there is done as soon as whoever it names is aboard; one
 * to stay counts real minutes, a few seconds at a time. A gap longer than `balance.errands.stayGapS` is the game shut,
 * or the phone in a pocket, and does not count.
 */
export function passTime(s: GameState, ctx: Ctx): GameEvent[] {
  const events: GameEvent[] = [];
  for (const { quest, save, g, held } of visitsHere(s, ctx)) {
    if (!held) {
      delete save.stayAt;
      continue;
    }
    if (!g.stay) {
      questMet(s, ctx, quest.id);
      continue;
    }
    const gap = ctx.now - (save.stayAt ?? ctx.now);
    save.stayAt = ctx.now;
    save.stayMs = (save.stayMs ?? 0) + (gap > 0 && gap <= ctx.content.balance.errands.stayGapS * 1000 ? gap : 0);
    save.progress = Math.min(g.stay, Math.floor(save.stayMs / MINUTE));
    if (save.progress < g.stay) continue;
    questMet(s, ctx, quest.id);
    events.push(toast(`${g.stay} minutes. ${ctx.content.people[quest.personId].name} will want to hear.`, '⏳', 'good'));
  }
  return events;
}
