/**
 * Errand progress: how what happens in play moves an errand along. Taking and handing in errands is in
 * port.ts. A fish is checked against a catch errand by one matcher, whether it is being landed or kept.
 */
import type { Phase, QuestGoal } from '../content/schema';
import { type World, whenWorld } from '../sim/events';
import { runCount } from '../sim/runs';
import type { FishBite, Grade } from '../sim/catch';
import { mmddDay, moonIndex } from '../sim/time';
import { waterLevel } from '../sim/water';
import { companionHere } from './companions';
import type { GameState, KeptFish, QuestSave } from './state';
import { type Ctx, type Reveal, log, sunAt } from './core';

// ---------- quests (first port onward) ----------

function activeQuests(s: GameState, ctx: Ctx) {
  return Object.entries(s.quests)
    .filter(([, q]) => q.state === 'active')
    .map(([id, save]) => ({ quest: ctx.content.quests[id], save }))
    .filter((q) => q.quest);
}

/** An errand's goal is met: it waits to be handed in. */
export function questMet(s: GameState, ctx: Ctx, questId: string): void {
  const save = s.quests[questId];
  if (!save || save.state !== 'active') return;
  save.state = 'ready';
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

/** The world where the player is now, for an errand's `when`. */
function worldHere(s: GameState, ctx: Ctx): World {
  const sun = sunAt(ctx, s.locationId);
  const loc = ctx.content.locations[s.locationId];
  return { phase: sun.phase, month: sun.local.month, water: loc ? waterLevel(ctx.content, loc.regionId, sun.local.month) : null, moon: moonIndex(ctx.now), local: sun.local };
}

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
  if (g.withinH && (save.since == null || ctx.now - save.since > g.withinH * 3600_000)) return false;
  if (g.when && !whenWorld(g.when, worldHere(s, ctx))) return false;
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
    const bait = f.source === 'rod' && s.rig.method === 'bait' ? s.rig.bait : null;
    save.seen ??= [];
    if (!bait || !g.eachBait.includes(bait) || save.seen.includes(bait)) return;
    save.seen.push(bait);
    bump(s, ctx, questId, g.eachBait.length);
    return;
  }
  const once = g.type === 'catch' && g.distinctZones ? `${f.locationId}/${f.zoneId}` : g.type === 'catchAny' && g.distinct ? f.speciesId : null;
  if (once) {
    save.seen ??= [];
    if (save.seen.includes(once)) return;
    save.seen.push(once);
  }
  bump(s, ctx, questId, g.count);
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

/** A fish kept: errands that count only what is kept, and those that want it white. */
export function onKeepQuests(s: GameState, ctx: Ctx, kept: KeptFish, r: Reveal): void {
  const f: CatchFacts = { ...kept, zoneId: r.zoneId, phase: r.phase, source: r.source, inEvent: r.inEvent };
  for (const { quest, save } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if ((g.type !== 'catch' && g.type !== 'catchAny') || !(g.kept || g.flesh)) continue;
    if (catchMatches(s, ctx, g, save, f)) countCatch(s, ctx, quest.id, g, save, f);
  }
}

export function onCatchQuests(s: GameState, ctx: Ctx, bite: FishBite, phase: Phase, zoneId: string, source: Reveal['source']): void {
  const f: CatchFacts = { speciesId: bite.speciesId, locationId: s.locationId, zoneId, phase, source, lengthCm: bite.lengthCm, weightG: bite.weightG, grade: bite.grade, inEvent: bite.inEvent };
  for (const { quest, save } of activeQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type === 'legend') {
      if (bite.legendaryId === g.id) questMet(s, ctx, quest.id);
    } else if (g.type === 'catch' || g.type === 'catchAny') {
      // Those that count only kept fish wait for keepFish.
      if (g.kept || g.flesh) continue;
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
    if (g.type === 'release' && g.speciesId === r.speciesId) bump(s, ctx, quest.id, g.count);
  }
}

/** The player has arrived somewhere: errands that only ask them to go there. */
export function onVisitQuests(s: GameState, ctx: Ctx, locationId: string): void {
  for (const { quest, save } of activeQuests(s, ctx)) {
    if (quest.goal.type === 'visit' && quest.goal.locationId === locationId) {
      save.state = 'ready';
      log(s, ctx, 'quest', `“${quest.title}”: done. ${ctx.content.people[quest.personId].name} will want to hear.`);
    }
  }
}
