/**
 * The tools every sound here is made with: noise, filters, envelopes, and laying one sound into another. Pure, as all
 * of `src/sound/` is: numbers and an `Rng` in, samples out, the same in Node as in the browser. Nothing here knows
 * about Web Audio (that is `src/platform/soundboard.ts`).
 */
import type { Rng } from '../sim/rng';

/** A finished sound: two channels of samples from -1 to 1 (or one, pointed at twice), and how many of them make a second. */
export interface Sound {
  rate: number;
  left: Float32Array;
  right: Float32Array;
}

export const TAU = Math.PI * 2;
export const db = (d: number): number => 10 ** (d / 20);

/** Its channels, once each: a sound with nothing to either side keeps one channel and points at it twice. */
export const channels = (s: Sound): Float32Array[] => (s.left === s.right ? [s.left] : [s.left, s.right]);
export const secondsOf = (s: Sound): number => s.left.length / s.rate;
export const track = (seconds: number, rate: number): Float32Array => new Float32Array(Math.max(1, Math.ceil(seconds * rate)));
export const silence = (seconds: number, rate: number): Sound => ({ rate, left: track(seconds, rate), right: track(seconds, rate) });

/** Even noise from -1 to 1. It has its own small generator, seeded from the `Rng`: a second of sound wants 48,000. */
export function noise(rng: Rng): () => number {
  let s = Math.floor(rng.next() * 4294967295) | 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return s / 2147483648;
  };
}

/** Noise that falls 3 dB an octave, as most of nature does (Paul Kellet's filter). Roughly -1 to 1. */
export function pink(rng: Rng): () => number {
  const w = noise(rng);
  let a = 0;
  let b = 0;
  let c = 0;
  return () => {
    const x = w();
    a = 0.99765 * a + x * 0.099046;
    b = 0.963 * b + x * 0.2965164;
    c = 0.57 * c + x * 1.0526913;
    return (a + b + c + x * 0.1848) * 0.22;
  };
}

/** A filter whose pitch can move as it runs (a state-variable filter, Simper's form). Returns low, band and high. */
export class Filter {
  low = 0;
  band = 0;
  high = 0;
  private a = 0;
  private b = 0;
  private g = 0;
  private k = 1;
  private a1 = 0;
  constructor(private readonly rate: number, freq: number, q = 0.707) {
    this.set(freq, q);
  }
  set(freq: number, q = 1 / this.k): void {
    this.g = Math.tan(Math.PI * Math.min(freq / this.rate, 0.49));
    this.k = 1 / q;
    this.a1 = 1 / (1 + this.g * (this.g + this.k));
  }
  run(x: number): this {
    const v3 = x - this.b;
    const v1 = this.a1 * this.a + this.g * this.a1 * v3;
    const v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    this.low = v2;
    this.band = v1 * this.k;
    this.high = x - this.k * v1 - v2;
    return this;
  }
}

/** Rises from 0 to 1 over `attack` seconds, then falls away, reaching a thousandth of itself `decay` seconds later. */
export function blow(t: number, attack: number, decay: number): number {
  if (t < 0) return 0;
  if (t < attack) return 0.5 - 0.5 * Math.cos((Math.PI * t) / attack);
  return Math.exp((-6.9 * (t - attack)) / decay);
}

/** 0 at `a`, 1 at `b`, smooth between. */
export function ease(a: number, b: number, t: number): number {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** Lays one channel of sound into `into` at a time, a level and a place from left (-1) to right (1). */
export function lay(into: Sound, x: Float32Array, at = 0, gain = 1, pan = 0): void {
  const start = Math.round(at * into.rate);
  const angle = ((pan + 1) * Math.PI) / 4;
  const l = gain * Math.cos(angle) * Math.SQRT2;
  const r = gain * Math.sin(angle) * Math.SQRT2;
  const n = Math.min(x.length, into.left.length - start);
  for (let i = Math.max(0, -start); i < n; i++) {
    into.left[start + i] += x[i] * l;
    into.right[start + i] += x[i] * r;
  }
}

/** Lays a whole sound into another. `speed` plays it faster and higher, as a tape would. */
export function mix(into: Sound, s: Sound, at = 0, gain = 1, pan = 0, speed = 1): void {
  const start = Math.round(at * into.rate);
  const l = gain * Math.min(1, 1 - pan);
  const r = gain * Math.min(1, 1 + pan);
  const step = (speed * s.rate) / into.rate;
  if (step === 1) {
    const n = Math.min(s.left.length, into.left.length - start);
    for (let i = Math.max(0, -start); i < n; i++) {
      into.left[start + i] += s.left[i] * l;
      into.right[start + i] += s.right[i] * r;
    }
    return;
  }
  const n = Math.min(Math.floor((s.left.length - 1) / step), into.left.length - start);
  for (let i = Math.max(0, -start); i < n; i++) {
    const p = i * step;
    const j = Math.floor(p);
    const f = p - j;
    into.left[start + i] += (s.left[j] + (s.left[j + 1] - s.left[j]) * f) * l;
    into.right[start + i] += (s.right[j] + (s.right[j + 1] - s.right[j]) * f) * r;
  }
}

export function peakOf(s: Sound): number {
  let p = 0;
  for (const c of channels(s)) for (let i = 0; i < c.length; i++) p = Math.max(p, Math.abs(c[i]));
  return p;
}

export function scale(s: Sound, k: number): Sound {
  for (const c of channels(s)) for (let i = 0; i < c.length; i++) c[i] *= k;
  return s;
}

/** Fades both ends, so that no sound starts or stops on a step (a step is a click). */
export function trim(s: Sound, fadeIn = 0.0008, fadeOut = 0.02): Sound {
  const n = s.left.length;
  const a = Math.min(n, Math.round(fadeIn * s.rate));
  const b = Math.min(n, Math.round(fadeOut * s.rate));
  for (const c of channels(s)) {
    for (let i = 0; i < a; i++) c[i] *= i / a;
    for (let i = 0; i < b; i++) c[n - 1 - i] *= i / b;
  }
  return s;
}

/** Takes out what no speaker plays and every speaker suffers for: anything under `freq`. */
export function cutLow(s: Sound, freq: number): Sound {
  for (const c of channels(s)) {
    const f = new Filter(s.rate, freq);
    for (let i = 0; i < c.length; i++) c[i] = f.run(c[i]).high;
  }
  return s;
}

/** Joins the end of a sound to its start over `cross` seconds, so it can repeat with no seam. It comes out that much shorter. */
export function loop(s: Sound, cross: number): Sound {
  const n = Math.round(cross * s.rate);
  const len = s.left.length - n;
  const join = (c: Float32Array): Float32Array => {
    const out = c.slice(0, len);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      // equal power: the two ends are different noise, so their powers add
      out[i] = c[i] * Math.sin((u * Math.PI) / 2) + c[len + i] * Math.cos((u * Math.PI) / 2);
    }
    return out;
  };
  const left = join(s.left);
  return { rate: s.rate, left, right: s.right === s.left ? left : join(s.right) };
}
