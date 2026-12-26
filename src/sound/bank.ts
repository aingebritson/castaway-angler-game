/**
 * Every sound there is, by name, and one way to make any of them: a `Job` is plain data, so it can be posted to a
 * worker, and the same job always gives the same sound. Pure (see dsp.ts).
 */
import { hashSeed, makeRng, type Rng } from '../sim/rng';
import * as c from './catch';
import type { Sound } from './dsp';
import { levelTo } from './level';
import * as m from './menus';
import { BACKGROUNDS, type BackgroundId, echoOf } from './places';
import type { Voice } from './score';
import * as t from './tunes';

interface Effect {
  /** Made with the fish's weight in kg, where a fish makes it. */
  make(rng: Rng, rate: number, kg: number): Sound;
  /**
   * How loud, in decibels (level.ts). Where the game already has a sound for the moment, this is that sound's own
   * loudness, measured from the real `GameAudio`, so that neither wins by being louder.
   */
  level: number;
  /** A sound that never plays twice the same has a few takes to choose from. */
  takes: number;
  fish?: true;
}

export const EFFECTS = {
  cast: { make: (r, rate) => c.cast(r, rate), level: -33.7, takes: 3 },
  plop: { make: c.plop, level: -31.2, takes: 4 },
  nibble: { make: c.nibble, level: -37.8, takes: 5 },
  bite: { make: c.bite, level: -26.2, takes: 3 },
  hook: { make: c.hook, level: -29, takes: 3 },
  snap: { make: c.snap, level: -29.9, takes: 2 },
  splash: { make: c.splash, level: -27.6, takes: 3, fish: true },
  jump: { make: c.jump, level: -28.6, takes: 2, fish: true },
  run: { make: c.run, level: -31, takes: 2, fish: true },
  landing: { make: c.landing, level: -30, takes: 2, fish: true },
  // the three that go on for as long as they are wanted
  reel: { make: c.reelLoop, level: -42.2, takes: 1 },
  drag: { make: c.dragLoop, level: -34, takes: 1 },
  strain: { make: c.strainLoop, level: -38, takes: 1 },
  tap: { make: m.tap, level: -41.9, takes: 4 },
  coin: { make: m.coin, level: -32.4, takes: 3 },
  craft: { make: m.craft, level: -31.8, takes: 2 },
  page: { make: m.page, level: -27.9, takes: 2 },
  catchString: { make: (r, rate) => t.catchTune(r, rate, 'string'), level: -25.3, takes: 1 },
  catchWood: { make: (r, rate) => t.catchTune(r, rate, 'wood'), level: -25.3, takes: 1 },
  newString: { make: (r, rate) => t.newSpeciesTune(r, rate, 'string'), level: -24.9, takes: 1 },
  newWood: { make: (r, rate) => t.newSpeciesTune(r, rate, 'wood'), level: -24.9, takes: 1 },
  music: { make: t.quietMusic, level: -30, takes: 1 },
} satisfies Record<string, Effect>;

export type EffectId = keyof typeof EFFECTS;

export type Job =
  | { of: 'effect'; id: EffectId; take: number; rate: number; kg?: number; seed?: number }
  | { of: 'voice'; place: BackgroundId; id: string; take: number; rate: number; seed?: number }
  | { of: 'bed'; place: BackgroundId; rate: number; seed?: number }
  | { of: 'echo'; place: BackgroundId; rate: number; seed?: number };

/** What tells one job's sound from another's. */
export const nameOf = (j: Job): string => [j.of, 'place' in j ? j.place : '', 'id' in j ? j.id : '', 'take' in j ? j.take : '', 'kg' in j ? (j.kg ?? '') : ''].join(':');

export function make(job: Job): Sound {
  const rng = makeRng(hashSeed(nameOf(job), job.seed ?? 1));
  switch (job.of) {
    case 'effect': {
      const e: Effect = EFFECTS[job.id];
      return levelTo(e.make(rng, job.rate, job.kg ?? 3), e.level);
    }
    case 'voice': {
      const v = (BACKGROUNDS[job.place].voices as Record<string, Voice>)[job.id];
      return levelTo(v.make(rng, job.rate, job.take), v.level);
    }
    case 'bed': {
      const { bed } = BACKGROUNDS[job.place];
      return levelTo(bed.make(rng, job.rate), bed.level);
    }
    case 'echo':
      return echoOf(rng, job.rate, BACKGROUNDS[job.place].space);
  }
}

/** Everything a background needs, the bed first, then one take of each voice so that it can start soon, then the rest. */
export function jobsFor(place: BackgroundId, rate: number, seed?: number): Job[] {
  const voices = Object.entries(BACKGROUNDS[place].voices as Record<string, Voice>);
  const most = Math.max(...voices.map(([, v]) => v.takes));
  const jobs: Job[] = [{ of: 'echo', place, rate, seed }, { of: 'bed', place, rate, seed }];
  for (let take = 0; take < most; take++) for (const [id, v] of voices) if (take < v.takes) jobs.push({ of: 'voice', place, id, take, rate, seed });
  return jobs;
}
