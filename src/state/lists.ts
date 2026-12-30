/**
 * The castaway's own list (`content/lists.json`, decisions entry 196): lines written and marked as things happen, none
 * of which need be a fish. The other castaway's list is made from the legends (state/legends.ts); this also says when
 * that one stops promising more.
 */
import type { Content } from '../content/assemble';
import { whenHolds } from './conditions';
import { type Ctx, type GameEvent, log, toast } from './core';
import type { GameState } from './state';

/** A line as it stands on the page. */
export interface OwnLine {
  id: string;
  text: string;
  /** Someone else's handwriting, by number; none for the castaway's. */
  hand?: number;
  /** What has been written against it. */
  mark?: string;
}

/** The castaway's page: the lines written so far, in the order they are given. */
export function ownLines(s: GameState, content: Content): OwnLine[] {
  return (content.lists.own?.lines ?? []).flatMap((l) => {
    const rec = s.ownList[l.id];
    return rec ? [{ id: l.id, text: l.text, ...(l.hand ? { hand: l.hand } : {}), ...(rec.mark != null ? { mark: l.marks[rec.mark]?.text } : {}) }] : [];
  });
}

/** Does the other castaway's list still say that there are lines too faint to read? */
export const listFaint = (s: GameState, ctx: Ctx): boolean => !ctx.content.lists.faintUntil || !whenHolds(ctx.content.lists.faintUntil, s, ctx);

/** After every action: lines to write, and lines to mark. A mark stays, and gives way only to one listed before it. */
export function checkOwnList(s: GameState, ctx: Ctx): GameEvent[] {
  const own = ctx.content.lists.own;
  if (!own) return [];
  const wrote: string[] = [];
  const marked: string[] = [];
  for (const l of own.lines) {
    let rec = s.ownList[l.id];
    if (!rec) {
      if (!whenHolds(l.written, s, ctx)) continue;
      rec = s.ownList[l.id] = { at: ctx.now };
      wrote.push(l.text);
    }
    const i = l.marks.findIndex((m) => whenHolds(m.when, s, ctx));
    if (i < 0 || (rec.mark != null && rec.mark <= i)) continue;
    rec.mark = i;
    marked.push(`${l.text} ${l.marks[i].text}`);
  }
  if (wrote.length) log(s, ctx, 'story', `${own.title}: ${wrote.map((t) => `“${t}”`).join(' ')}`);
  for (const t of marked) log(s, ctx, 'story', `${own.title}: “${t}”`);
  return [
    ...(wrote.length ? [toast(wrote.length > 1 ? `${wrote.length} new lines on my list.` : 'A new line on my list.', '✏️')] : []),
    ...(marked.length ? [toast('I marked a line on my list.', '✏️', 'good')] : []),
  ];
}
