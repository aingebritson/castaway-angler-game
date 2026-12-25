/**
 * The lie of the trial's coral flat (decisions entry 143): where there is water at a given moment, and so where a
 * cast or a fish can be. Pure, in the fishing scene's own terms: `x` across the screen 0..1, `d` how far out, 0 at
 * the feet and 1 at the horizon.
 *
 * From the feet out: a bank that is always dry, the flat, a rim of coral with one gap in it (the gutter), and the
 * deep edge beyond. The tide comes in and goes out over the rim, and the last of it leaves by the gutter.
 */
import type { WaterLevel } from '../../content/schema';
import { K, Y_NEAR } from '../../scenes/fishing/types';
import { clamp } from '../../sim/rng';
import type { PoolId } from './animals';

export const HORIZON = 0.34;
/** The coral rim, and where near water ends and outer water begins for a cast. */
export const RIM = { from: 0.46, split: 0.5, to: 0.56 };
export const GUTTER = { x: 0.6, half: 0.075 };
/** The water pouring out of the gutter, beyond the rim. */
export const PLUME = { x: 0.6, d: 0.68, rx: 0.17, rd: 0.08 };

/** The tide as the place shows it: how full this tide is, which way it is going, and which of the four waters that is. */
export interface View {
  fill: number;
  up: boolean;
  state: WaterLevel;
}

export interface Spot {
  x: number;
  d: number;
}

const Y_FAR = HORIZON + 0.018;
const FULL = 1 - 1 / (1 + K);

/** Screen height of a distance out, as the fishing scene has it. */
export const yOf = (d: number): number => Y_NEAR - (Y_NEAR - Y_FAR) * ((1 - 1 / (1 + K * d)) / FULL);

/** And back. */
export function dOf(y: number): number {
  const f = clamp((Y_NEAR - y) / (Y_NEAR - Y_FAR), 0, 0.999);
  return clamp((1 / (1 - f * FULL) - 1) / K, 0, 1);
}

export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Pools left on the flat at low water: centre and half-size on the screen. */
export const POOLS = [
  { x: 0.29, y: 0.772, rx: 0.215, ry: 0.042 },
  { x: 0.77, y: 0.7, rx: 0.18, ry: 0.031 },
  { x: 0.37, y: 0.638, rx: 0.155, ry: 0.022 },
  { x: 0.76, y: 0.592, rx: 0.115, ry: 0.0145 },
  { x: 0.13, y: 0.578, rx: 0.08, ry: 0.0105 },
] as const;

/** How much of the flat the sea has covered, 0..1. None of it until the tide is a little way up. */
const covered = (fill: number): number => Math.pow(clamp((fill - 0.12) / 0.73, 0, 1), 0.6);

/** The near edge of the sea on the flat at `x`: water from here out, ground from here in. */
export function waterline(x: number, v: View): number {
  const c = covered(v.fill);
  const wavy = (0.014 * Math.sin(x * 11) + 0.01 * Math.sin(x * 23 + 2)) * Math.min(1, 4 * c * (1 - c));
  // Going out, the sides dry first and what is left runs down the middle to the gutter.
  const sides = v.up ? 0 : 1.1 * c * (1 - c) * Math.abs(x - GUTTER.x);
  return clamp(RIM.from * (1 - c) + wavy + sides, 0, RIM.from);
}

/** How far the rim stands out of the water, 0..1. It is bare for most of the way out, and the sea is soon over it on the way in. */
export const rimBare = (v: View): number => (v.up ? 1 - smooth(0.1, 0.32, v.fill) : 1 - smooth(0.74, 0.94, v.fill));

/** How hard the flat is pouring out through the gutter, 0..1. */
export const pouring = (v: View): number => (v.up ? 0 : smooth(0.08, 0.26, v.fill) * (1 - smooth(0.86, 0.98, v.fill)));

/** The pool nearest a point on the screen. The screen is about twice as tall as it is wide. */
export function nearestPool(x: number, y: number): number {
  let best = 0, bestD = Infinity;
  POOLS.forEach((p, i) => {
    const off = Math.max(0, Math.hypot((x - p.x) / p.rx, (y - p.y) / p.ry) - 1);
    const d = off * Math.hypot(p.rx, p.ry * 2) * 0.5 + Math.hypot(x - p.x, (y - p.y) * 2);
    if (d < bestD) { best = i; bestD = d; }
  });
  return best;
}

/** The same spot, or the nearest one well inside that pool. */
export function insidePool(i: number, s: Spot): Spot {
  const p = POOLS[i];
  const dx = (s.x - p.x) / p.rx, dy = (yOf(s.d) - p.y) / p.ry;
  const k = Math.max(1, Math.hypot(dx, dy) / 0.7);
  return { x: p.x + (dx / k) * p.rx, d: dOf(p.y + (dy / k) * p.ry) };
}

const insidePlume = (s: Spot): Spot => {
  const dx = (s.x - PLUME.x) / PLUME.rx, dd = (s.d - PLUME.d) / PLUME.rd;
  const k = Math.max(1, Math.hypot(dx, dd) / 0.85);
  return { x: PLUME.x + (dx / k) * PLUME.rx, d: PLUME.d + (dd / k) * PLUME.rd };
};

/** Where a cast at this spot lands: there if it is water worth fishing, or else the nearest that is. Never on dry ground. */
export function castTo(s: Spot, v: View): Spot {
  const outer = s.d >= RIM.split;
  if (v.state === 'falling' && outer) return insidePlume(s);
  if (v.state !== 'high' && outer) return { x: s.x, d: Math.max(s.d, RIM.to + 0.035) };
  if (v.state === 'low') return insidePool(nearestPool(s.x, yOf(s.d)), s);
  if (outer) return s;
  // Late in a falling tide the sides are dry right out to the rim: slide in toward the middle, where the last of it is.
  let x = s.x;
  for (let i = 0; i < 40 && waterline(x, v) > RIM.from - 0.04; i++) x += (GUTTER.x - x) * 0.15;
  return { x, d: Math.max(0.05, s.d, waterline(x, v) + 0.03) };
}

/** Where a fish hooked at `from` can go: it stays in its pool, or outside a bare rim, or off the dry part of the flat. */
export function fishTo(s: Spot, from: Spot, v: View): Spot {
  if (from.d >= RIM.split && rimBare(v) > 0.4) return { x: s.x, d: Math.max(s.d, RIM.to + 0.02) };
  if (v.state === 'low') return insidePool(nearestPool(from.x, yOf(from.d)), s);
  return { x: s.x, d: Math.max(s.d, Math.min(waterline(s.x, v) + 0.015, RIM.from)) };
}

/** The pool in the rim itself. The sea covers it at an ordinary low, and only the lowest tides leave it bare. */
export const OUTER = { x: 0.25, y: 0.503, rx: 0.15, ry: 0.0135 } as const;

/** The pools worth crouching over, and where each is on the flat. The two small far ones hold nothing. */
export const LOOK_IN: Record<PoolId, { x: number; y: number; rx: number; ry: number }> = { sand: POOLS[0], coral: POOLS[1], deep: POOLS[2], outer: OUTER };

/** The pool under a tap, or `puddle` for the two small ones. Forgiving: a thumb is wider than the far pools are tall. */
export function poolAt(x: number, y: number, bare: readonly PoolId[]): PoolId | 'puddle' | null {
  let best: PoolId | 'puddle' | null = null, bestK = 1;
  const list = [...bare.map((id) => ({ id, p: LOOK_IN[id] })), ...POOLS.slice(3).map((p) => ({ id: 'puddle' as const, p }))];
  for (const { id, p } of list) {
    const k = Math.hypot((x - p.x) / (p.rx + 0.06), (y - p.y) / (p.ry + 0.026));
    if (k < bestK) { best = id; bestK = k; }
  }
  return best;
}
