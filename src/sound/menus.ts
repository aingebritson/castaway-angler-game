/** The sounds of the menus: small, dry and close, made of the same stuff as the island. Pure (see dsp.ts). */
import { type Rng, lerp, range } from '../sim/rng';
import { Spread } from './catch';
import { type Sound, blow, ease, trim } from './dsp';
import { type Mode, gust, strike } from './models';

/** A fingernail on driftwood. */
export function tap(rng: Rng, rate: number): Sound {
  const s = new Spread(0.12, rate);
  const k = range(rng, 0.96, 1.05);
  strike(s.mid, rate, 0, [[780 * k, 0.045, 0.8], [1420 * k, 0.03, 1], [2600 * k, 0.014, 0.5], [4300 * k, 0.007, 0.25]], 0.5, 0.00012);
  return trim(s.done(), 0.0003, 0.02);
}

/** Two coins dropped into a palm: they touch, bounce, and settle. No two coins ring the same. */
export function coin(rng: Rng, rate: number): Sound {
  const s = new Spread(0.6, rate);
  const ring = (k: number): Mode[] => [[3150 * k, 0.26, 0.5], [4870 * k, 0.3, 1], [7340 * k, 0.2, 0.75], [10200 * k, 0.12, 0.4]];
  const a = ring(range(rng, 0.97, 1.03));
  const b = ring(range(rng, 1.13, 1.22));
  let t = 0;
  let wait = range(rng, 0.075, 0.095);
  for (let i = 0; i < 5; i++) {
    strike(i % 2 ? s.any(rng) : s.mid, rate, t, i % 2 ? b : a, 0.4 * 0.62 ** i, 0.00002);
    strike(s.mid, rate, t, [[1500, 0.012, 1]], 0.2 * 0.6 ** i);
    t += wait;
    wait *= range(rng, 0.55, 0.7);
  }
  return trim(s.done(0.5), 0.0003, 0.08);
}

/** Work with the hands: two knocks of stone on wood, cord pulled tight, and a last knock home. */
export function craft(rng: Rng, rate: number): Sound {
  const s = new Spread(0.95, rate);
  const wood = range(rng, 0.95, 1.06);
  const knock = (t: number, g: number, k: number) => {
    strike(s.mid, rate, t, [[415 * wood * k, 0.09, 0.8], [930 * wood * k, 0.07, 1], [1610 * wood * k, 0.04, 0.6], [2900 * wood * k, 0.015, 0.3]], g, 0.0002);
    gust(s.any(rng), rate, rng, t, 0.03, (u) => ({ gain: 0.35 * g * blow(u, 0.001, 0.025), hz: 2400, q: 0.7 }));
  };
  knock(0, 0.55, 1);
  knock(range(rng, 0.15, 0.18), 0.45, 1.05);
  // cord over wood: many small slips, quickening
  let t = 0.36;
  for (let i = 0; i < 26; i++) {
    strike(s.any(rng), rate, t, [[range(rng, 1700, 2500), 0.008, 1], [range(rng, 3300, 4600), 0.005, 0.7]], 0.13 * ease(0, 8, i) * range(rng, 0.5, 1), 0.00006);
    t += lerp(0.013, 0.006, i / 26);
  }
  knock(t + 0.06, 0.62, 0.86);
  return trim(s.done(0.35), 0.0003, 0.08);
}

/** Old paper unrolled: it slides, crackles and is smoothed flat. */
export function page(rng: Rng, rate: number): Sound {
  const s = new Spread(1.05, rate);
  const parts: [number, number, number][] = [[0, 0.3, 0.8], [0.27, 0.34, 1], [0.66, 0.34, 0.5]];
  for (const [at, long, g] of parts) {
    const hz = range(rng, 2600, 3600);
    for (let i = 0; i < 2; i++) gust(s.any(rng), rate, rng, at, long, (t) => ({ gain: 0.36 * g * Math.sin(Math.PI * (t / long) ** 0.6) ** 1.5, hz: hz * (1 + 0.5 * (t / long)), q: 0.6 }), 0.8);
    for (let t = 0; t < long; t += range(rng, 0.003, 0.03)) {
      const f = range(rng, 1300, 4200);
      strike(s.any(rng), rate, at + t, [[f, 0.006, 1], [f * 2.1, 0.004, 0.7]], 0.42 * g * rng.next() ** 3 * Math.sin((Math.PI * t) / long + 0.2), 0.00005);
    }
  }
  return trim(s.done(0.5), 0.002, 0.08);
}
