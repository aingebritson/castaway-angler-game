/**
 * A place's background: a quiet bed that repeats without a seam, and over it things that happen when they happen
 * (a wave, a drip, a bird), each a separate sound with its own wait. The bed is too soft and too even to follow, and
 * nothing else comes round again on time, so there is no loop to notice. Pure (see dsp.ts): `perform` only says what
 * to play and when, so a browser can play it for hours and a test can play it in no time.
 */
import { type Rng, range } from '../sim/rng';
import { type Sound, db } from './dsp';

/** Something that sounds now and then. */
export interface Voice {
  /** How many different recordings of it to make; the same one never plays twice running. */
  takes: number;
  make(rng: Rng, rate: number, take: number): Sound;
  /** Its loudness at full strength, in decibels (level.ts). */
  level: number;
  /** Seconds from the start of one to the start of the next, and to the first. */
  every: readonly [number, number];
  first?: readonly [number, number];
  /** How far under full strength it can come, in decibels, and where from, left (-1) to right (1). */
  under?: number;
  pan?: readonly [number, number];
  /** Played this much slower or faster, and so lower or higher. */
  speed?: readonly [number, number];
  /** How much of it comes back off the place around it, 0 to 1. */
  echo?: number;
  /** Decibels it rises and falls by over a minute or so, as waves come in sets. */
  sets?: number;
  /** For an animal: who it is, and why it is right to hear it here at this hour. */
  who?: string;
  source?: string;
}

/** How a place gives sound back: how long it takes to die away, how much of the top survives, how soon it starts. */
export interface Space {
  seconds: number;
  bright: number;
  gap: number;
}

export interface Background {
  bed: { make(rng: Rng, rate: number): Sound; level: number };
  voices: Readonly<Record<string, Voice>>;
  space: Space;
}

/** One sound to play: which take of which voice, when in seconds from the start, and how. */
export interface Cue {
  at: number;
  voice: string;
  take: number;
  gain: number;
  pan: number;
  speed: number;
  echo: number;
}

/** Plays a background: each call gives what comes next, in order, up to `until` seconds from the start. */
export function perform(bg: Background, rng: Rng): (until: number) => Cue[] {
  const phase = rng.next() * 60;
  const players = Object.entries(bg.voices).map(([voice, v]) => ({ voice, v, next: range(rng, ...(v.first ?? ([0, v.every[1]] as const))), last: -1 }));
  return (until) => {
    const out: Cue[] = [];
    for (const p of players) {
      const { v } = p;
      while (p.next < until) {
        // two slow swings that never line up again: sets of waves
        const t = p.next + phase;
        const set = v.sets ? (-v.sets * (2 - Math.sin(t / 7.3) - Math.sin(t / 11.9))) / 4 : 0;
        let take = Math.floor(rng.next() * (p.last < 0 ? v.takes : v.takes - 1));
        if (p.last >= 0 && take >= p.last) take++;
        take %= v.takes;
        p.last = take;
        out.push({ at: p.next, voice: p.voice, take, gain: db(set - rng.next() * (v.under ?? 0)), pan: range(rng, ...(v.pan ?? ([0, 0] as const))), speed: range(rng, ...(v.speed ?? ([1, 1] as const))), echo: v.echo ?? 0 });
        p.next += range(rng, ...v.every);
      }
    }
    return out.sort((a, b) => a.at - b.at);
  };
}
