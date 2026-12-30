/**
 * The blackboard's rules (`Region.blackboard`, decisions entry 196): what each line stands at, which ones the player
 * holds, and which one the rival takes back and how much longer he makes it. Pure: the player's bests, the date and
 * the dice are passed in. The save and the morning are state/boards.ts.
 */
import type { Content } from '../content/assemble';
import type { Blackboard } from '../content/schema';
import { type CalDay, closedNow, closesNext, dayNumber } from './closures';
import { type Rng, int, pick } from './rng';

export type BoardLine = Blackboard['lines'][number];

/** A line the rival has taken back, and the length he has chalked on it. */
export interface TakenBack {
  speciesId: string;
  cm: number;
}

/** A length as the board has it: to the millimetre, as every length in the game is shown. */
export const chalked = (cm: number): number => Math.round(cm * 10) / 10;

/** The rival's length on a line now. */
export const rivalCm = (line: BoardLine, back?: TakenBack | null): number => (back?.speciesId === line.speciesId ? back.cm : line.cm);

/** Is the player's best longer than the rival's, as both would be chalked? */
export const longer = (line: BoardLine, bestCm: number | undefined, back?: TakenBack | null): boolean => bestCm != null && chalked(bestCm) > rivalCm(line, back);

/** The kinds whose lines have the player's name on them: longer than his, on a line that changes hands and is still there. */
export function linesHeld(board: Blackboard, best: (speciesId: string) => number | undefined, back?: TakenBack | null, rubbed: (speciesId: string) => boolean = () => false): string[] {
  return board.lines.filter((l) => !l.never && !rubbed(l.speciesId) && longer(l, best(l.speciesId), back)).map((l) => l.speciesId);
}

/** Can the line be won on this day: does it change hands, and is its kind open? */
export const lineOpen = (content: Content, regionId: string, line: BoardLine, day: CalDay): boolean => !line.never && !closedNow(content, regionId, line.speciesId, day);

/**
 * What the rival could put back over the player's bests today: each line he may take, with the lengths he may chalk.
 * One to three centimetres longer than the player's (`balance.blackboard.takeBackCm`), never past the line's own limit,
 * and never on a kind that is closed or will be within `closingDays`.
 */
export function takeBackChoices(content: Content, regionId: string, board: Blackboard, held: readonly string[], best: (speciesId: string) => number | undefined, day: CalDay): { speciesId: string; from: number; to: number }[] {
  const { takeBackCm: [least, most], closingDays } = content.balance.blackboard;
  return board.lines.flatMap((l) => {
    const cm = best(l.speciesId);
    if (!l.backCm || cm == null || !held.includes(l.speciesId)) return [];
    // Whole centimetres: from the first that is at least `least` longer than the player's.
    const from = Math.ceil(chalked(cm) + least);
    const to = Math.min(Math.floor(chalked(cm) + most), l.backCm);
    if (from > to || closedNow(content, regionId, l.speciesId, day)) return [];
    const next = closesNext(content, regionId, l.speciesId, day);
    if (next && dayNumber(next.from) - dayNumber(day) <= closingDays) return [];
    return [{ speciesId: l.speciesId, from, to }];
  });
}

/** The line he takes back this morning, or null if none of the player's fits. */
export function takeBack(choices: readonly { speciesId: string; from: number; to: number }[], rng: Rng): TakenBack | null {
  if (!choices.length) return null;
  const c = pick(rng, choices);
  return { speciesId: c.speciesId, cm: int(rng, c.from, c.to) };
}
