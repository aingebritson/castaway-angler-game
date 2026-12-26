/**
 * The game's tunes, written out as notes and played on made instruments: a plucked string, or bars of wood. Our own
 * melodies in a plain major key, copying nobody's tradition. Pure (see dsp.ts).
 */
import { type Rng, range } from '../sim/rng';
import { Spread } from './catch';
import { Filter, type Sound, channels, cutLow, trim } from './dsp';
import { gust, pluck, woodBar } from './models';

/** When, in beats; how high, in half steps from the D above middle C; how strongly; and how long it rings, in beats. */
export type Note = readonly [beat: number, step: number, strength: number, rings?: number];
export type Style = 'string' | 'wood';

const D5 = 587.33;
const hz = (step: number): number => D5 * 2 ** (step / 12);

/** A fish landed: up, a turn, and home. */
export const CATCH: readonly Note[] = [[0, -5, 0.6], [0.5, 0, 0.75], [1, 4, 0.95], [1.75, 2, 0.6], [2.25, 0, 0.9, 4], [2.25, -5, 0.45, 4], [2.3, -12, 0.5, 4]];
/** A species never caught before: the same start, but it climbs on past home and opens out. */
export const NEW_SPECIES: readonly Note[] = [
  [0, -5, 0.6], [0.5, 0, 0.75], [1, 4, 0.9], [1.75, 7, 0.95, 2], [1.75, -5, 0.35, 2],
  [2.75, 9, 0.7], [3.25, 7, 0.75], [3.75, 4, 0.7],
  [4.5, 7, 0.95, 5], [4.42, 4, 0.55, 5], [4.34, 0, 0.6, 5], [4.26, -5, 0.5, 5], [4.18, -12, 0.55, 5],
];

/** One string of a small guitar-like thing: the pluck, then the wood of the box answering. */
function stringNote(s: Spread, rng: Rng, at: number, f: number, strength: number, rings: number): void {
  const dies = Math.min(3.2, rings) * Math.min(1.15, (500 / f) ** 0.35);
  pluck(rng.next() < 0.5 ? s.mid : s.any(rng), s.rate, rng, at, f * range(rng, 0.9988, 1.0012), 0.9 * strength, dies, 0.72 - 0.3 * strength, range(rng, 0.17, 0.23));
  gust(s.mid, s.rate, rng, at, 0.03, (t) => ({ gain: 0.1 * strength * Math.exp(-t * 180), hz: 420, q: 1.5 }));
}

function play(notes: readonly Note[], style: Style, rng: Rng, rate: number, beat: number, tail: number): Sound {
  const end = Math.max(...notes.map((n) => n[0]));
  const s = new Spread(end * beat + tail, rate);
  for (const [b, step, strength, rings = 1.6] of notes) {
    const at = 0.002 + b * beat + (b > 0 ? range(rng, -0.006, 0.008) : 0);
    const g = strength * range(rng, 0.92, 1.05);
    if (style === 'string') stringNote(s, rng, at, hz(step), g, Math.max(0.7, rings * beat * 2.2));
    else woodBar(rng.next() < 0.5 ? s.mid : s.any(rng), rate, rng, at, hz(step), 0.6 * g, Math.min(1.5, 0.55 + rings * 0.14) * (587 / hz(step)) ** 0.4);
  }
  const out = s.done(0.45);
  if (style === 'string') box(out);
  return trim(cutLow(out, 90), 0.0005, 0.25);
}

/** A hollow wooden box behind the strings: it favours a few low notes and rounds off the top. */
function box(s: Sound): void {
  for (const c of channels(s)) {
    const a = new Filter(s.rate, 230, 3);
    const b = new Filter(s.rate, 460, 2.5);
    const top = new Filter(s.rate, 4200, 0.6);
    for (let i = 0; i < c.length; i++) c[i] = top.run(c[i] + 0.35 * a.run(c[i]).band + 0.3 * b.run(c[i]).band).low;
  }
}

export const catchTune = (rng: Rng, rate: number, style: Style): Sound => play(CATCH, style, rng, rate, 0.3, 1.5);
export const newSpeciesTune = (rng: Rng, rate: number, style: Style): Sound => play(NEW_SPECIES, style, rng, rate, 0.3, 2);

/** The quiet music's melody (a bar is four beats) and the chord under each bar, as steps from the D above middle C. */
const MELODY: readonly Note[] = [
  [0, 4, 0.8, 1.5], [1.5, 2, 0.5, 0.5], [2, 0, 0.7, 2], [4, -5, 0.6, 3],
  [8, -3, 0.6], [9, 0, 0.65], [10, 2, 0.75, 2], [12, 0, 0.65, 3],
  [16, 4, 0.8, 1.5], [17.5, 5, 0.5, 0.5], [18, 4, 0.7, 2], [20, 2, 0.6], [21, 0, 0.6], [22, -3, 0.6, 2],
  [25, -7, 0.5], [26, -3, 0.6], [27, 0, 0.65], [28, 2, 0.75, 3],
  [32, 4, 0.8, 1.5], [33.5, 2, 0.5, 0.5], [34, 0, 0.7, 2], [36, 7, 0.85, 3],
  [40, 5, 0.65], [41, 4, 0.65], [42, 2, 0.7, 2], [44, 4, 0.7, 3],
  [48, 0, 0.65], [49, 2, 0.6], [50, -3, 0.65, 2], [52, -5, 0.55, 1.5], [53.5, -3, 0.5, 0.5], [54, 2, 0.65, 2],
  [56, 0, 0.75, 5],
];
const CHORDS: readonly (readonly [number, number, number])[] = [
  [-24, -12, -5], [-24, -12, -8], [-19, -12, -7], [-24, -12, -5], [-15, -8, -3], [-19, -12, -7], [-22, -10, -7], [-17, -10, -5],
  [-24, -12, -5], [-24, -12, -8], [-19, -12, -7], [-24, -12, -5], [-15, -8, -3], [-17, -10, -5], [-24, -12, -5],
];

/** About a minute of quiet music: one string, slowly, with wood answering in the second half. It ends; it doesn't repeat. */
export function quietMusic(rng: Rng, rate: number): Sound {
  const beat = 0.93;
  const s = new Spread(60 * beat + 5, rate);
  const wood = new Spread(s.seconds, rate);
  const late = () => range(rng, -0.012, 0.03);
  for (const [b, step, strength, rings = 1] of MELODY) {
    stringNote(s, rng, 0.05 + b * beat + late(), hz(step), strength, 1.2 + rings * 0.9);
    if (b >= 32 && b % 2 === 0) woodBar(wood.any(rng), rate, rng, 0.05 + b * beat + late(), hz(step), 0.12 * strength, 1.1);
  }
  CHORDS.forEach((chord, bar) => {
    const last = bar === CHORDS.length - 1;
    chord.forEach((step, i) => stringNote(s, rng, 0.05 + (bar * 4 + (last ? 0.12 : [0, 1.5, 2.5][i]) * (last ? i : 1)) * beat + late(), hz(step), 0.42 - 0.06 * i, 3));
    if (!last && bar % 2) stringNote(s, rng, 0.05 + (bar * 4 + 3.5) * beat + late(), hz(chord[1]), 0.26, 2);
  });
  const out = s.done(0.4);
  box(out);
  const w = wood.done(0.6);
  for (let i = 0; i < out.left.length; i++) { out.left[i] += w.left[i]; out.right[i] += w.right[i]; }
  return trim(cutLow(out, 70), 0.001, 2);
}
