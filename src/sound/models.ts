/**
 * How real things make sound: a bubble in water, something struck, a string plucked, spray falling. Each adds itself
 * to a channel of samples, so a splash is a few hundred of these laid over each other. Pure (see dsp.ts).
 */
import { type Rng, range } from '../sim/rng';
import { Filter, TAU, blow, noise } from './dsp';

/**
 * An air bubble in water, which is what a splash, a drip and surf are mostly made of. It rings at 3 / radius (metres;
 * Minnaert 1933) and dies away faster the smaller it is; near the surface its pitch climbs as it goes. The damping
 * and the climb are van den Doel's ("Physically based models for liquid sounds", 2005), who found by asking listeners
 * that a climb of about 0.1 sounds right.
 */
export function bubble(out: Float32Array, rate: number, at: number, radius: number, gain: number, climb = 0.1): void {
  const f0 = 3 / radius;
  if (f0 > rate * 0.42) return;
  const damping = 0.13 / radius + 0.0072 * radius ** -1.5;
  const start = Math.round(at * rate);
  const n = Math.min(Math.ceil((6.9 / damping) * rate), out.length - start);
  const attack = Math.max(8, Math.round((0.25 / f0) * rate));
  const fall = Math.exp(-damping / rate);
  const sweep = (climb * damping) / rate;
  const top = (rate * 0.45) / f0;
  let phase = 0;
  let env = gain;
  for (let i = Math.max(0, -start); i < n; i++) {
    phase += (TAU * f0 * Math.min(top, 1 + sweep * i)) / rate;
    out[start + i] += Math.sin(phase) * (i < attack ? (env * i) / attack : env);
    env *= fall;
  }
}

/** Radii between `small` and `big` metres, small ones far commoner, as in breaking water (a power law; Deane and Stokes 2002). */
export function radius(rng: Rng, small: number, big: number, power = 2.2): number {
  const e = 1 - power;
  return (small ** e + rng.next() * (big ** e - small ** e)) ** (1 / e);
}

/** One way a struck thing rings: its pitch, how long it takes to die away (to a thousandth), and how strongly. */
export type Mode = readonly [hz: number, dies: number, gain: number];

/** Something struck: a click of the reel, a wooden bar, a coin. `hard` is how long the blow lasts, in seconds: short is bright. */
export function strike(out: Float32Array, rate: number, at: number, modes: readonly Mode[], gain: number, hard = 0.0002): void {
  const start = Math.round(at * rate);
  for (const [hz, dies, g] of modes) {
    if (hz > rate * 0.45) continue;
    const w = (TAU * hz) / rate;
    const r = Math.exp(-6.9 / (dies * rate));
    // a longer blow barely moves the higher ways of ringing
    const reach = gain * g * Math.exp(-((hz * hard * 1.6) ** 2));
    const c = 2 * r * Math.cos(w);
    let y1 = Math.sin(w) * r * reach;
    let y2 = 0;
    const n = Math.min(Math.ceil(dies * rate * 1.05), out.length - start);
    for (let i = Math.max(0, -start); i < n; i++) {
      out[start + i] += y1;
      const y = c * y1 - r * r * y2;
      y2 = y1;
      y1 = y;
    }
  }
}

/**
 * A puff of noise through a filter whose pitch can move: air, spray, line through guides. `shape` takes seconds from
 * its start. `rough` 0 to 1 breaks it up, as water is broken up and air isn't.
 */
export function gust(out: Float32Array, rate: number, rng: Rng, at: number, seconds: number, shape: (t: number) => { gain: number; hz: number; q?: number }, rough = 0, kind: 'band' | 'high' | 'low' = 'band'): void {
  const w = noise(rng);
  const first = shape(0);
  const f = new Filter(rate, first.hz, first.q ?? 0.8);
  const start = Math.round(at * rate);
  const n = Math.min(Math.ceil(seconds * rate), out.length - start);
  let gain = 0;
  let step = 0;
  let lump = 1;
  for (let i = 0; i < n; i++) {
    if (i % 32 === 0) {
      const s = shape(i / rate);
      f.set(s.hz, s.q ?? 0.8);
      // lumps a few milliseconds long, of very uneven size
      if (rough > 0 && i % 160 === 0) lump = 1 - rough + rough * 2.6 * rng.next() ** 2.4;
      step = (s.gain * lump - gain) / 32;
    }
    gain += step;
    f.run(w());
    if (start + i >= 0) out[start + i] += f[kind] * gain;
  }
}

/** Drops falling back on the water: each a tick and a tiny bubble. `density` is drops a second at a time from the start. */
export function patter(out: Float32Array, rate: number, rng: Rng, at: number, seconds: number, density: (t: number) => number, size: readonly [number, number], gain: number): void {
  const slot = 0.002;
  for (let t = 0; t < seconds; t += slot) {
    for (let drops = Math.floor(density(t) * slot + rng.next()); drops > 0; drops--) {
      const r = radius(rng, size[0], size[1]);
      // bigger bubbles are louder (their first push grows with their size), and no two drops hit alike
      bubble(out, rate, at + t + rng.next() * slot, r, gain * (r / size[1]) ** 0.6 * range(rng, 0.25, 1), range(rng, 0.03, 0.18));
    }
  }
}

/**
 * A plucked string (Karplus and Strong 1983, tuned as Jaffe and Smith showed): a burst of noise goes round a loop as
 * long as one wave, losing a little of its top each time. `dies` is seconds to a thousandth; `soft` 0 to 1 is how much
 * flesh is on the finger; `where` is how far along the string it is plucked.
 */
export function pluck(out: Float32Array, rate: number, rng: Rng, at: number, hz: number, gain: number, dies = 1.6, soft = 0.5, where = 0.18): void {
  const period = rate / hz;
  // the loop's averaging filter delays it 0.38 of a sample, the tuning filter the rest
  const len = Math.floor(period - 0.38 - 0.1);
  const part = period - 0.38 - len;
  const tune = (1 - part) / (1 + part);
  const line = new Float32Array(len);
  const w = noise(rng);
  let lp = 0;
  const smooth = 0.25 + 0.6 * soft;
  for (let i = 0; i < len; i++) line[i] = lp = lp * smooth + w() * (1 - smooth);
  const comb = Math.max(1, Math.round(len * where));
  const shaped = line.map((v, i) => v - 0.9 * line[(i - comb + len) % len]);
  let mean = 0;
  for (const v of shaped) mean += v / len;
  let power = 0;
  for (let i = 0; i < len; i++) { shaped[i] -= mean; power += shaped[i] ** 2 / len; }
  const k = gain * 0.3 / Math.sqrt(power);
  const loss = 0.001 ** (1 / (hz * dies));
  const start = Math.round(at * rate);
  const n = Math.min(Math.ceil(dies * 1.1 * rate), out.length - start);
  let p = 0;
  let last = 0;
  let ax = 0;
  let ay = 0;
  for (let i = 0; i < n; i++) {
    const v = shaped[p];
    const avg = (v * 0.62 + last * 0.38) * loss;
    last = v;
    const y = tune * (avg - ay) + ax;
    ax = avg;
    ay = y;
    shaped[p] = y;
    p = p + 1 === len ? 0 : p + 1;
    if (start + i >= 0) out[start + i] += v * k * Math.min(1, i / 24);
  }
}

/** A wooden bar over a hollow, struck with a soft beater. The ratios are those of a bar cut so that it rings in tune. */
export function woodBar(out: Float32Array, rate: number, rng: Rng, at: number, hz: number, gain: number, dies = 0.7): void {
  const off = () => range(rng, 0.997, 1.003);
  strike(out, rate, at, [
    [hz, dies, 1],
    [hz * 3.93 * off(), dies * 0.22, 0.32 * range(rng, 0.8, 1.2)],
    [hz * 9.24 * off(), dies * 0.07, 0.12 * range(rng, 0.7, 1.3)],
  ], gain, 0.00012);
  // the beater itself
  gust(out, rate, rng, at, 0.03, (t) => ({ gain: gain * 0.3 * blow(t, 0.001, 0.025), hz: 900, q: 0.7 }));
}

/** A breathy whistle that glides through points of [seconds, hertz, loudness], as a bird's or a person's does. */
export function whistle(out: Float32Array, rate: number, rng: Rng, at: number, points: readonly (readonly [number, number, number])[], gain: number, breath = 0.04, overtone = 0.05): void {
  const w = noise(rng);
  const f = new Filter(rate, points[0][1], 12);
  const start = Math.round(at * rate);
  const end = points[points.length - 1][0];
  const wander = range(rng, 4, 7);
  let seg = 0;
  let phase = 0;
  for (let i = 0; i < end * rate && start + i < out.length; i++) {
    const t = i / rate;
    while (seg < points.length - 2 && t > points[seg + 1][0]) seg++;
    const [t0, h0, g0] = points[seg];
    const [t1, h1, g1] = points[seg + 1];
    const u = Math.min(1, (t - t0) / (t1 - t0));
    const s = u * u * (3 - 2 * u);
    const hz = h0 * (h1 / h0) ** s * (1 + 0.003 * Math.sin(TAU * wander * t));
    const g = g0 + (g1 - g0) * s;
    if (i % 32 === 0) f.set(hz, 12);
    phase += (TAU * hz) / rate;
    if (start + i >= 0) out[start + i] += gain * g * (Math.sin(phase) + overtone * Math.sin(2 * phase) + breath * 4 * f.run(w()).band);
  }
}
