/**
 * How loud a sound is, so that new sounds can be set beside old ones fairly and no two takes of one sound differ.
 * It is a number to match with, not a judgement of the sound.
 */
import { Filter, type Sound, db, scale } from './dsp';

/**
 * What a phone's own speaker leaves of a sound: little under 400 Hz (Audiokinetic measured an iPhone 7 Plus falling
 * away from there, and other phones from higher). A guess at the middle of them, not one phone's true curve.
 */
export const PHONE_HZ = 400;

export function onPhone(c: Float32Array, rate: number): Float32Array {
  const a = new Filter(rate, PHONE_HZ, 0.54);
  const b = new Filter(rate, PHONE_HZ, 1.31);
  return c.map((x) => b.run(a.run(x).high).high);
}

/**
 * Decibels in the loudest fifth of a second, about as long as an ear adds sound up over. The weighting is the
 * broadcast one (ITU-R BS.1770: the top lifted 4 dB, the bottom cut), after the phone's speaker or, for headphones, without it.
 */
export function loudness(s: Sound, through: 'phone' | 'headphones' = 'phone', seconds = 0.2): number {
  const n = s.left.length;
  const power = new Float32Array(n);
  for (const c of [s.left, s.right]) {
    const x = through === 'phone' ? onPhone(c, s.rate) : c;
    const shelf = new Filter(s.rate, 1500);
    const low = new Filter(s.rate, 38, 0.5);
    for (let i = 0; i < n; i++) {
      const v = low.run(x[i]).high;
      power[i] += (v + 0.585 * shelf.run(v).high) ** 2;
    }
  }
  const w = Math.round(seconds * s.rate);
  let sum = 0;
  let best = 0;
  for (let i = 0; i < n; i++) {
    sum += power[i];
    if (i >= w) sum -= power[i - w];
    best = Math.max(best, sum);
  }
  return 10 * Math.log10(Math.max(best / w, 1e-12));
}

/**
 * How loud a sound is, for setting it beside another: halfway between a phone's speaker and headphones. For nearly every
 * sound the two agree. Where they don't (the old bite is almost all below what a phone plays) neither is the whole truth.
 */
export const levelOf = (s: Sound, seconds?: number): number => (loudness(s, 'phone', seconds) + loudness(s, 'headphones', seconds)) / 2;

export const levelTo = (s: Sound, target: number): Sound => scale(s, db(target - levelOf(s)));
