/**
 * The new sounds (src/sound/, decisions entry 148), made in Node. Nobody can listen here, so this holds down what can be
 * measured: nothing broken or clipped, a big fish heard as a big fish, a nibble never taken for a bite and neither one
 * late or drowned, and backgrounds that go round without a seam.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { heardFor, middle, onPhoneShare, playPlace, standsOut, startsAt } from '../scripts/lib/listen';
import { makeRng } from '../src/sim/rng';
import { EFFECTS, type EffectId, type Job, jobsFor, make, nameOf } from '../src/sound/bank';
import { runSeconds } from '../src/sound/catch';
import { type Sound, channels, peakOf, secondsOf } from '../src/sound/dsp';
import { levelOf } from '../src/sound/level';
import { BACKGROUNDS, type BackgroundId } from '../src/sound/places';
import { type Voice, perform } from '../src/sound/score';

// Making every sound takes seconds, and longer while the rest of the suite runs beside it. How long is not what is tested.
vi.setConfig({ testTimeout: 30_000 });

const RATE = 48000;
const PLACES = Object.keys(BACKGROUNDS) as BackgroundId[];
const effect = (id: EffectId, take = 0, kg?: number, seed?: number) => make({ of: 'effect', id, take, rate: RATE, kg, seed });
/** What a sound's samples have in common with another's, 1 being the same sound. */
const same = (a: Sound, b: Sound) => a.left.length === b.left.length && a.left.every((v, i) => v === b.left[i]) && a.right.every((v, i) => v === b.right[i]);

/** Most of a minute at each place, made once. */
const played = new Map<BackgroundId, Sound>();
const heard = (p: BackgroundId): Sound => {
  if (!played.has(p)) played.set(p, playPlace(p, 45).sound);
  return played.get(p)!;
};

/** Every job there is, for a fish of each size where a fish makes the sound. */
const effects: Job[] = (Object.keys(EFFECTS) as EffectId[]).flatMap((id) => {
  const e: { takes: number; fish?: true } = EFFECTS[id];
  return (e.fish ? [0.3, 3, 60] : [undefined]).flatMap((kg) => Array.from({ length: e.takes }, (_, take) => ({ of: 'effect' as const, id, take, rate: id === 'music' ? 24000 : RATE, kg })));
});
const all = [...effects, ...PLACES.flatMap((p) => jobsFor(p, 24000))];

describe('every sound', () => {
  it('has only good numbers, is never silent and never clips', () => {
    for (const job of all) {
      const s = make(job);
      for (const c of channels(s)) expect(c.every(Number.isFinite), nameOf(job)).toBe(true);
      expect(peakOf(s), nameOf(job)).toBeGreaterThan(0.001);
      expect(peakOf(s), nameOf(job)).toBeLessThan(0.9);
    }
  });

  it('ends quietly rather than being cut off', () => {
    for (const job of effects) {
      if (job.of === 'effect' && ['reel', 'drag', 'strain'].includes(job.id)) continue;
      const s = make(job);
      expect(Math.abs(s.left.at(-1)!), nameOf(job)).toBeLessThan(peakOf(s) / 200);
    }
  });

  it('is the same from the same seed, and another from another', () => {
    for (const job of all.filter((j) => !('take' in j) || (j.take === 0 && j.id !== 'music'))) {
      const s = make(job);
      expect(same(s, make(job)), nameOf(job)).toBe(true);
      expect(same(s, make({ ...job, seed: 2 })), nameOf(job)).toBe(false);
    }
  });

  it('gives a different sound for each take', () => {
    expect(same(effect('nibble', 0), effect('nibble', 1))).toBe(false);
    expect(same(effect('splash', 0, 3), effect('splash', 1, 3))).toBe(false);
  });

  it('is mostly where a phone speaker can play it', () => {
    for (const job of effects) expect(onPhoneShare(make(job)), nameOf(job)).toBeGreaterThan(0.5);
  });
});

describe('the fish', () => {
  it('splashes lower and longer the bigger it is', () => {
    for (let take = 0; take < EFFECTS.splash.takes; take++) {
      const [small, mid, big] = [0.3, 3, 60].map((kg) => effect('splash', take, kg));
      expect(heardFor(mid)).toBeGreaterThan(heardFor(small) * 1.3);
      expect(heardFor(big)).toBeGreaterThan(heardFor(mid) * 1.3);
      expect(middle(small)).toBeGreaterThan(middle(big) * 1.4);
    }
  });

  it('jumps and runs for longer the bigger it is, and its drag sings lower', () => {
    for (const id of ['jump', 'run'] as const) {
      const [small, mid, big] = [0.3, 3, 60].map((kg) => effect(id, 0, kg));
      expect(heardFor(small), id).toBeLessThan(heardFor(mid));
      expect(heardFor(mid), id).toBeLessThan(heardFor(big));
      expect(middle(small), id).toBeGreaterThan(middle(big));
    }
    expect(runSeconds(60)).toBeGreaterThan(runSeconds(0.3) * 3);
  });
});

describe('the nibble and the bite', () => {
  const nibbles = Array.from({ length: EFFECTS.nibble.takes }, (_, i) => effect('nibble', i));
  const bites = Array.from({ length: EFFECTS.bite.takes }, (_, i) => effect('bite', i));

  it('start at once', () => {
    for (const s of [...nibbles, ...bites]) expect(startsAt(s)).toBeLessThan(0.01);
    expect(startsAt(effect('hook'))).toBeLessThan(0.02);
  });

  it('are never alike: a bite is far lower and louder from its first moment, and goes on longer', () => {
    const first = (s: Sound, seconds = 0.06): Sound => ({ rate: s.rate, left: s.left.slice(0, seconds * s.rate), right: s.right.slice(0, seconds * s.rate) });
    for (const n of nibbles) {
      for (const b of bites) {
        expect(middle(first(n))).toBeGreaterThan(middle(first(b)) * 2.5);
        expect(levelOf(first(b))).toBeGreaterThan(levelOf(first(n)) + 6);
        expect(levelOf(b)).toBeGreaterThan(levelOf(n) + 8);
        expect(heardFor(b)).toBeGreaterThan(heardFor(n) * 1.2);
      }
    }
  });

  it('are heard over every place, even at its loudest', () => {
    for (const p of PLACES) {
      const behind = heard(p);
      for (const id of ['nibble', 'bite'] as const) {
        const cue = make({ of: 'effect', id, take: 0, rate: behind.rate });
        expect(standsOut(cue, behind).loud, `${id} at ${p}`).toBeGreaterThan(id === 'bite' ? 12 : 4);
      }
    }
  });
});

describe('a sound that goes round', () => {
  /** How loud each twentieth of a second is, in decibels, with the seam in the middle of the first. */
  function steps(s: Sound, at: number, n: number): number[] {
    const w = Math.round(s.rate * 0.05);
    const len = s.left.length;
    return Array.from({ length: n }, (_, k) => {
      let sum = 0;
      for (let i = 0; i < w; i++) sum += s.left[(((at + k * w + i - w / 2) % len) + len) % len] ** 2;
      return 10 * Math.log10(sum / w + 1e-12);
    });
  }
  const loops = [...(['reel', 'drag', 'strain'] as const).map((id): Job => ({ of: 'effect', id, take: 0, rate: RATE })), ...PLACES.map((place): Job => ({ of: 'bed', place, rate: 24000 }))];

  it.each(loops.map((j) => [nameOf(j), j] as const))('%s has no seam', (_, job) => {
    const s = make(job);
    for (const c of channels(s)) {
      // no step from the last sample to the first that isn't usual inside it
      let usual = 0;
      for (let i = 1; i < c.length; i++) usual = Math.max(usual, Math.abs(c[i] - c[i - 1]));
      expect(Math.abs(c[0] - c.at(-1)!)).toBeLessThanOrEqual(usual);
    }
    // and no dip or bump there
    const n = Math.floor(s.left.length / Math.round(s.rate * 0.05));
    const [seam, ...rest] = steps(s, 0, n);
    expect(seam).toBeGreaterThanOrEqual(Math.min(...rest) - 0.5);
    expect(seam).toBeLessThanOrEqual(Math.max(...rest) + 0.5);
  });
});

describe('a place', () => {
  it.each(PLACES)('%s runs for ten minutes without falling into a pattern', (place) => {
    const cues = perform(BACKGROUNDS[place], makeRng(4))(600);
    for (const [id, v] of Object.entries(BACKGROUNDS[place].voices) as [string, Voice][]) {
      const mine = cues.filter((c) => c.voice === id);
      expect(mine.length, id).toBeGreaterThan(0);
      for (let i = 1; i < mine.length; i++) {
        const wait = mine[i].at - mine[i - 1].at;
        expect(wait).toBeGreaterThanOrEqual(v.every[0] - 1e-9);
        expect(wait).toBeLessThanOrEqual(v.every[1] + 1e-9);
        if (v.takes > 1) expect(mine[i].take, `${id} twice running`).not.toBe(mine[i - 1].take);
      }
    }
    expect(cues.every((c, i) => i === 0 || c.at >= cues[i - 1].at)).toBe(true);
  });

  it('misses nothing and repeats nothing, asked for a little at a time', () => {
    const next = perform(BACKGROUNDS.forestDay, makeRng(9));
    const seen = new Set<string>();
    for (let until = 0.5; until <= 120; until += 0.5) {
      for (const c of next(until)) {
        expect(c.at).toBeLessThan(until);
        expect(c.at).toBeGreaterThanOrEqual(until - 0.5);
        expect(seen.has(`${c.voice} ${c.at}`)).toBe(false);
        seen.add(`${c.voice} ${c.at}`);
      }
    }
    expect(seen.size).toBeGreaterThan(30);
  });

  it('is never loud, and never falls silent', () => {
    for (const p of PLACES) {
      const sound = heard(p);
      expect(peakOf(sound), p).toBeLessThan(0.5);
      const w = sound.rate / 2;
      for (let i = w; i + w < sound.left.length; i += w) {
        const bit: Sound = { rate: sound.rate, left: sound.left.slice(i, i + w), right: sound.right.slice(i, i + w) };
        expect(levelOf(bit), `${p} at ${i / sound.rate} s`).toBeGreaterThan(-52);
      }
    }
  });

  it('names and sources every animal', () => {
    const animals = PLACES.flatMap((p) => Object.values(BACKGROUNDS[p].voices as Record<string, Voice>)).filter((v) => v.who);
    expect(animals.length).toBeGreaterThan(4);
    for (const v of animals) expect(v.source, v.who).toMatch(/https?:\/\/|research\//);
  });
});

it('the music lasts about a minute', () => {
  const s = make({ of: 'effect', id: 'music', take: 0, rate: 24000 });
  expect(secondsOf(s)).toBeGreaterThan(50);
  expect(secondsOf(s)).toBeLessThan(75);
});

it('stays pure: numbers and an Rng in, samples out, with no browser, clock or chance of its own', () => {
  const dir = join(import.meta.dirname, '../src/sound');
  for (const f of readdirSync(dir)) {
    const src = readFileSync(join(dir, f), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    expect(code, f).not.toMatch(/Math\.random|Date\.now|performance\.|AudioContext|AudioBuffer|\bwindow\.|\bdocument\./);
    for (const [, from] of src.matchAll(/from '([^']+)'/g)) expect(from, f).toMatch(/^\.\/[a-z]+$|^\.\.\/sim\/rng$/);
  }
});
