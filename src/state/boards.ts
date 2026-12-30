/**
 * The blackboard (`Region.blackboard`, decisions entry 196): whose name is on each line, the one the rival takes back,
 * the lines rubbed out, and the errands that wait on it. The rules are sim/board.ts. Whose a line is is never stored: it
 * follows from the player's longest of each kind, whenever and wherever it was caught, so letting a fish go costs nothing.
 */
import type { Blackboard } from '../content/schema';
import { type BoardLine, chalked, linesHeld, longer, rivalCm, takeBack, takeBackChoices } from '../sim/board';
import { closedNow } from '../sim/closures';
import { whenHolds } from './conditions';
import { type Ctx, type GameEvent, countEvent, log, sunAt, toast, withRng } from './core';
import { questMet, runningQuests } from './errands';
import type { BoardSave, GameState } from './state';

const HOUR = 3600_000;

const boardOf = (ctx: Ctx, regionId: string): Blackboard | undefined => ctx.content.regions[regionId]?.blackboard;

/** The player's longest of a kind, on record in the field guide. */
const bestOf = (s: GameState) => (speciesId: string): number | undefined => s.guide[speciesId]?.pb?.lengthCm;

/** The day at the board, from one morning to the next: at three in the morning it is still last night. */
function boardDay(ctx: Ctx, b: Blackboard): string {
  const at = ctx.content.people[b.keeper].locationId;
  return sunAt({ ...ctx, now: ctx.now - ctx.content.balance.blackboard.morningHour * HOUR }, at).local.dayKey;
}

/** A line is rubbed out the morning after its reason first held. */
const isRubbed = (rec: BoardSave | undefined, today: string) => (speciesId: string): boolean => !!rec?.rubbed?.[speciesId] && today > rec.rubbed[speciesId];

const heldNow = (s: GameState, b: Blackboard, rec: BoardSave | undefined, today: string): string[] => linesHeld(b, bestOf(s), rec?.back, isRubbed(rec, today));

/** The kinds whose lines have the player's name on them now. */
export function boardHeld(s: GameState, ctx: Ctx, regionId: string): string[] {
  const b = boardOf(ctx, regionId);
  return b ? heldNow(s, b, s.boards[regionId], boardDay(ctx, b)) : [];
}

/** One line as it is chalked. */
export interface ChalkLine {
  speciesId: string;
  /** The name and the length on it. */
  name: string;
  cm: number;
  mine: boolean;
  /** The player's own best, beside a line that is not theirs. */
  bestCm?: number;
  /** The rival has put this one back over the player's. */
  back?: boolean;
  /** Rubbed out: only the gap is left. */
  gone?: boolean;
  /** Its kind is closed to fishing now. */
  closed?: boolean;
  /** The player's best is longer, and the line stays as it is: what the keeper says. */
  refused?: string;
}

function chalkLine(s: GameState, ctx: Ctx, regionId: string, b: Blackboard, l: BoardLine, rec: BoardSave | undefined, today: string): ChalkLine {
  const best = bestOf(s)(l.speciesId);
  const gone = isRubbed(rec, today)(l.speciesId);
  const beaten = longer(l, best, rec?.back);
  const mine = beaten && !l.never && !gone;
  return {
    speciesId: l.speciesId, name: mine ? b.yours : b.rival, cm: mine ? chalked(best!) : rivalCm(l, rec?.back), mine,
    ...(best != null && !mine && !gone ? { bestCm: chalked(best) } : {}),
    ...(rec?.back?.speciesId === l.speciesId && !mine ? { back: true } : {}),
    ...(gone ? { gone: true } : {}),
    ...(closedNow(ctx.content, regionId, l.speciesId, sunAt(ctx, ctx.content.people[b.keeper].locationId).local) ? { closed: true } : {}),
    ...(l.never && beaten && !gone ? { refused: l.never } : {}),
  };
}

export interface BoardView {
  lines: ChalkLine[];
  held: number;
  /** The line for the smallest fish, once it has been added. */
  smallest: { name: string; cm: number; mine: boolean; bestCm?: number; speciesId?: string } | null;
}

/** The board as it hangs on the wall now, in the order it is written. */
export function boardView(s: GameState, ctx: Ctx, regionId: string): BoardView | null {
  const b = boardOf(ctx, regionId);
  if (!b) return null;
  const rec = s.boards[regionId];
  const today = boardDay(ctx, b);
  const lines = b.lines.map((l) => chalkLine(s, ctx, regionId, b, l, rec, today));
  const least = b.smallest;
  const small = rec?.small;
  const mine = !!least && !!small && chalked(small.lengthCm) < least.cm;
  return {
    lines, held: lines.filter((l) => l.mine).length,
    smallest: least && (!least.when || whenHolds(least.when, s, ctx, { personId: b.keeper, regionId }))
      ? { name: mine ? b.yours : least.name, cm: mine ? chalked(small.lengthCm) : least.cm, mine, ...(small && !mine ? { bestCm: chalked(small.lengthCm) } : {}), ...(small ? { speciesId: small.speciesId } : {}) } : null,
  };
}

/** The board this person keeps, by region, if they keep one. */
export function boardKeptBy(ctx: Ctx, personId: string): { regionId: string; board: Blackboard } | null {
  const r = Object.values(ctx.content.regions).find((x) => x.blackboard?.keeper === personId);
  return r ? { regionId: r.id, board: r.blackboard! } : null;
}

/** The player reads the board. The rival is in it from here on. */
export function openBoard(s: GameState, ctx: Ctx, regionId: string): GameEvent[] {
  const b = boardOf(ctx, regionId);
  if (!b) return [];
  const rec = (s.boards[regionId] ??= { held: [] });
  if (!rec.openedAt) {
    rec.openedAt = ctx.now;
    rec.held = heldNow(s, b, rec, boardDay(ctx, b));
  }
  return [];
}

/** A fish has come in on a hook: is it the smallest yet in a region that keeps a line for that? */
export function smallestOnBoard(s: GameState, ctx: Ctx, speciesId: string, lengthCm: number): void {
  const regionId = ctx.content.locations[s.locationId]?.regionId;
  if (!regionId || !boardOf(ctx, regionId)?.smallest) return;
  const rec = (s.boards[regionId] ??= { held: [] });
  if (!rec.small || lengthCm < rec.small.lengthCm) rec.small = { speciesId, lengthCm, at: ctx.now };
}

/** The morning after the player holds enough lines, the rival has one of them back: once, and only one that fits (sim/board.ts). */
function rivalsMorning(s: GameState, ctx: Ctx, regionId: string, b: Blackboard, rec: BoardSave, held: string[], today: string): boolean {
  if (!rec.openedAt || rec.back || held.length < ctx.content.balance.blackboard.takeBackAt) return false;
  rec.since ??= today;
  if (today <= rec.since) return false;
  const date = sunAt(ctx, ctx.content.people[b.keeper].locationId).local;
  const choices = takeBackChoices(ctx.content, regionId, b, held, bestOf(s), date);
  // None of them fits: he waits for the next one won, and no dice are thrown.
  if (!choices.length) return false;
  rec.back = { ...withRng(s, (rng) => takeBack(choices, rng))!, day: today };
  countEvent(s, `lineBack:${regionId}`);
  return true;
}

/**
 * After every action: lines the player has just won, the rival's morning, lines rubbed out, and the errands that count
 * lines. `counts` keeps "lines:<region>", the most held at once, and "lineBack:<region>", for whatever waits on them.
 */
export function checkBoards(s: GameState, ctx: Ctx): GameEvent[] {
  const events: GameEvent[] = [];
  for (const [regionId, r] of Object.entries(ctx.content.regions)) {
    const b = r.blackboard;
    if (!b || !Object.keys(s.visited).some((l) => ctx.content.locations[l]?.regionId === regionId)) continue;
    const rec = (s.boards[regionId] ??= { held: [] });
    const today = boardDay(ctx, b);
    for (const l of b.lines) if (l.gone && !rec.rubbed?.[l.speciesId] && whenHolds(l.gone, s, ctx, { personId: b.keeper, regionId })) (rec.rubbed ??= {})[l.speciesId] = today;
    let held = heldNow(s, b, rec, today);
    if (rivalsMorning(s, ctx, regionId, b, rec, held, today)) held = heldNow(s, b, rec, today);
    if (rec.openedAt) for (const id of held) if (!rec.held.includes(id)) {
      const kind = ctx.content.species[id].commonName.toLowerCase();
      log(s, ctx, 'pb', `${b.name}: the ${kind} line is mine, at ${chalked(bestOf(s)(id)!)} cm.`, { speciesId: id });
      events.push(toast(`Longer than ${b.rival}’s ${kind}. That line is mine.`, '✏️', 'good'));
    }
    if (held.join() !== rec.held.join()) rec.held = held;
    if (held.length > (s.counts[`lines:${regionId}`] ?? 0)) s.counts[`lines:${regionId}`] = held.length;
    for (const { quest, save } of runningQuests(s, ctx)) {
      const g = quest.goal;
      if (g.type !== 'board' || g.regionId !== regionId) continue;
      const n = g.back ? Number(!!rec.back && held.includes(rec.back.speciesId)) : held.length;
      save.progress = n;
      if (n >= g.count) questMet(s, ctx, quest.id);
    }
  }
  return events;
}
