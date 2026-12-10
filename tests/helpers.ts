/**
 * What most tests start from: the content, a clock, and a player in a known state. A test file that needs
 * something of its own builds on these rather than writing its own.
 */
import type { Content } from '../src/content/assemble';
import { loadContentNode } from '../src/content/loadNode';
import { type Ctx, addItem, travel } from '../src/state/actions';
import { type GameState, newGame } from '../src/state/state';

export const { content } = loadContentNode();

/** A context at a moment (an ISO time or epoch milliseconds), on a device in this time zone. */
export function ctxAt(when: string | number, deviceTz = 'America/Belize', c: Content = content): Ctx {
  return { content: c, now: typeof when === 'string' ? Date.parse(when) : when, deviceTz };
}

/** A rig preset's tackle into the bag, one of each (or `bait` of the bait), and on the line. */
export function equip(s: GameState, rigId: string, opts: { bait?: number; c?: Content } = {}): GameState {
  const p = (opts.c ?? content).rigs[rigId];
  for (const slot of ['rod', 'line', 'reel', 'hook', 'bait', 'lure', 'float', 'sinker'] as const) {
    const id = p[slot];
    if (id) addItem(s, id, slot === 'bait' ? opts.bait ?? 1 : 1);
  }
  s.rig = {
    rod: p.rod, line: p.line, reel: p.reel ?? null, hook: p.hook ?? null, bait: p.bait ?? null, lure: p.lure ?? null, float: p.float ?? null,
    sinker: p.sinker ?? null, method: p.method === 'sight' ? (p.lure ? 'lure' : 'bait') : p.method,
  };
  return s;
}

/** Just off the raft at Port Esperanza: the island's bamboo rod, braided line and bone hook rigged, the raft in the bag. */
export function arriveInCayes(ctx: Ctx, seed = 11): GameState {
  const s = newGame(seed, ctx.now);
  s.flags.launched = true;
  s.flags.hasRod = true;
  for (const id of ['bamboo-rod', 'braided-line', 'bone-hook', 'raft']) addItem(s, id, 1);
  s.rig = { ...s.rig, rod: 'bamboo-rod', line: 'braided-line', hook: 'bone-hook' };
  travel(s, ctx, 'port-esperanza');
  return s;
}
