/**
 * The tide at a place: how high the sea stands, which of the four waters the
 * place is showing, and when it next turns. Pure: every function takes the
 * place's figures and the instant (epoch ms).
 *
 * A tide is a sum of waves, each with a fixed speed the sun and moon give it
 * and a size and timing the coast gives it. The speeds are here; the sizes and
 * timings are a place's own figures. Figures fitted to one year hold for the
 * years around it, but the moon's 18.6-year swing slowly changes the size of
 * the daily waves (by up to a sixth), so refit them now and then.
 */
import type { WaterLevel as Water } from '../content/schema';
import { clamp } from './rng';

/** Degrees an hour. M2 and S2 are the moon's and sun's twice-a-day pull, K1 and O1 the once-a-day ones; the rest correct them. */
export const WAVE_SPEED = {
  M2: 28.9841042, S2: 30, N2: 28.4397295, K2: 30.0821373, K1: 15.0410686, O1: 13.9430356, P1: 14.9589314,
} as const;
export type WaveName = keyof typeof WAVE_SPEED;

export interface TideFigures {
  /** Average sea level, metres above the chart's zero. */
  mean: number;
  /** The instant the waves' `peak` angles are measured from (an ISO date and time in content, `Tide` in the schema). */
  from: number;
  /** `m` is half the wave's height from trough to crest; `peak` is how many degrees after `from` it first crests. */
  waves: { wave: WaveName; m: number; peak: number }[];
}

export interface Turn {
  at: number;
  high: boolean;
  /** Height at the turn, metres above the chart's zero. */
  m: number;
}

export interface TideNow {
  /** Metres above the chart's zero. */
  m: number;
  /** 0 at the low this water came from or is going to, 1 at the high: how full this tide is, by its own measure. */
  fill: number;
  state: Water;
  last: Turn;
  next: Turn;
  nextHigh: Turn;
  nextLow: Turn;
}

/** Low is the bottom of a tide's own range up to this share of it, and high the same at the top. At 0.15 the four waters last about as long as each other. */
export const TIDE_EDGE = 0.15;

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const RAD = Math.PI / 180;
const WATERS: Water[] = ['low', 'rising', 'high', 'falling'];

/** Metres above the chart's zero. */
export function tideHeight(f: TideFigures, at: number): number {
  const h = (at - f.from) / HOUR;
  let m = f.mean;
  for (const w of f.waves) m += w.m * Math.cos((WAVE_SPEED[w.wave] * h - w.peak) * RAD);
  return m;
}

/** Metres an hour, up or down. */
export function tideRate(f: TideFigures, at: number): number {
  const h = (at - f.from) / HOUR;
  let r = 0;
  for (const w of f.waves) r -= w.m * WAVE_SPEED[w.wave] * RAD * Math.sin((WAVE_SPEED[w.wave] * h - w.peak) * RAD);
  return r;
}

/** Every high and low between two instants, in order. */
export function tideTurns(f: TideFigures, from: number, to: number): Turn[] {
  const step = HOUR / 4;
  const turns: Turn[] = [];
  const start = Math.floor(from / step) * step;
  let was = tideRate(f, start);
  for (let t = start + step; t < to + step; t += step) {
    const r = tideRate(f, t);
    if (was > 0 !== r > 0) {
      let a = t - step, b = t;
      for (let i = 0; i < 16; i++) {
        const mid = (a + b) / 2;
        if (tideRate(f, mid) > 0 === was > 0) a = mid; else b = mid;
      }
      const at = Math.round(b);
      if (at >= from && at <= to) turns.push({ at, high: was > 0, m: tideHeight(f, at) });
    }
    was = r;
  }
  return turns;
}

/**
 * Reads the tide at any instant, keeping the turns it has worked out, so a
 * scene can ask every frame.
 *
 * The state is read against the high and low either side of the instant,
 * never against a fixed depth: the lowest waters of the month come at the
 * same hours each time, so with a fixed depth someone who always plays at one
 * hour might never see a place drained (`npx tsx scripts/tide-waits.ts`).
 */
export function tideReader(f: TideFigures): (at: number) => TideNow {
  let turns: Turn[] = [];
  let i = 0;
  return (at) => {
    // The two turns before and the three after are always within four days, on any coast.
    if (!turns.length || at < turns[0].at || at >= turns[turns.length - 3].at) turns = tideTurns(f, at - 4 * DAY, at + 12 * DAY);
    if (i + 1 >= turns.length || at < turns[i].at || at >= turns[i + 1].at) {
      let lo = 0, hi = turns.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (turns[mid].at <= at) lo = mid; else hi = mid; }
      i = lo;
    }
    const last = turns[i], next = turns[i + 1], after = turns[i + 2];
    const m = tideHeight(f, at);
    const [low, high] = next.high ? [last, next] : [next, last];
    const fill = clamp((m - low.m) / (high.m - low.m), 0, 1);
    const state: Water = fill <= TIDE_EDGE ? 'low' : fill >= 1 - TIDE_EDGE ? 'high' : next.high ? 'rising' : 'falling';
    return { m, fill, state, last, next, nextHigh: next.high ? next : after, nextLow: next.high ? after : next };
  };
}

const readers = new WeakMap<TideFigures, (at: number) => TideNow>();

/** The tide by these figures at an instant. The turns are kept with the figures, so it is cheap to ask often. */
export function tideNow(f: TideFigures, at: number): TideNow {
  let read = readers.get(f);
  if (!read) readers.set(f, (read = tideReader(f)));
  return read(at);
}

/** Within this long of a high or low, it is that high or low. */
const AT_TURN = HOUR / 4;

/**
 * What the water is doing, in one plain line: "Coming in. High at 2:40 pm, falling after." `clock` says an instant as a
 * time of day at the place. The words were tried on the trial page (decisions entry 143): no "ebb", "flood", "neap"
 * or "spring".
 */
export function tideWords(t: TideNow, now: number, clock: (at: number) => string): string {
  const high = clock(t.nextHigh.at), low = clock(t.nextLow.at);
  const near = [t.last, t.next].find((x) => Math.abs(x.at - now) < AT_TURN);
  if (near) {
    const after = near === t.last ? t.next : t.next.high ? t.nextLow : t.nextHigh;
    return near.high ? `As high as it gets. Low at ${clock(after.at)}.` : `As low as it gets. High at ${clock(after.at)}.`;
  }
  switch (t.state) {
    case 'low': return t.next.high ? `Low, and just starting to rise. High at ${high}.` : `Nearly all gone out. Low at ${low}, rising after.`;
    case 'rising': return `Coming in. High at ${high}, falling after.`;
    case 'high': return t.next.high ? `Nearly full. High at ${high}, falling after.` : `Full, and just starting to fall. Low at ${low}.`;
    case 'falling': return `Going out. Low at ${low}, rising after.`;
  }
}

/**
 * Which way the tide is going, as someone looking at it would say (decisions entry 196): by whether it is making for a
 * high or a low, whatever its state. `turning`: within `turnMin` minutes of one or the other, when nobody could tell.
 */
export function tideWay(t: TideNow, at: number, turnMin: number): { way: 'rising' | 'falling'; turning: boolean } {
  return { way: t.next.high ? 'rising' : 'falling', turning: Math.min(at - t.last.at, t.next.at - at) <= turnMin * 60e3 };
}

/** The least of a tide's range that shows wet as soon as it is going out: just after a high it has hardly fallen, and the mark must still be plain. */
const LEAST_WET = 0.14;

/**
 * The wet wood on a pile, above the water (decisions entry 196): `up`, how far above the water it reaches, as a share
 * of the tide's whole range, and `wet`, 0 to 1, how plainly it shows. A falling tide leaves the pile wet up to where it
 * stood; a rising one has dry wood right down to it. The mark comes and goes over the `turnMin` minutes after each
 * turn, while a question about it is right either way.
 */
export function wetMark(t: TideNow, at: number, turnMin: number): { up: number; wet: number } {
  const since = turnMin > 0 ? clamp((at - t.last.at) / (turnMin * 60e3), 0, 1) : 1;
  return t.next.high ? { up: 1 - t.fill, wet: 1 - since } : { up: Math.max(LEAST_WET, 1 - t.fill), wet: since };
}

export interface Waits {
  /** The start hour, 0 to 23. */
  hour: number;
  /** Most days in a row that someone who plays then goes without seeing each water. */
  days: Record<Water, number>;
}

/**
 * For someone who plays an hour a day, starting at the same time each day: the
 * longest they go without seeing each water for a quarter of an hour. `from` is
 * a midnight where they play.
 */
export function longestWaits(stateAt: (at: number) => Water, from: number, days: number): Waits[] {
  const look = 5 * 60e3;
  return Array.from({ length: 24 }, (_, hour) => {
    const worst: Record<Water, number> = { low: 0, rising: 0, high: 0, falling: 0 };
    const seen: Record<Water, number> = { low: -1, rising: -1, high: -1, falling: -1 };
    for (let d = 0; d < days; d++) {
      const looks: Record<Water, number> = { low: 0, rising: 0, high: 0, falling: 0 };
      for (let t = 0; t <= HOUR; t += look) looks[stateAt(from + d * DAY + hour * HOUR + t)]++;
      for (const s of WATERS) if (looks[s] > 3) { worst[s] = Math.max(worst[s], d - seen[s]); seen[s] = d; }
    }
    for (const s of WATERS) worst[s] = Math.max(worst[s], days - seen[s]);
    return { hour, days: worst };
  });
}

/** Cooktown, on the Great Barrier Reef: fitted to the 8,688 hourly heights that could be read from Maritime Safety Queensland's 2026 tide book, which it misses by 8 cm on average. */
export const COOKTOWN_TIDE: TideFigures = {
  mean: 1.626,
  from: Date.UTC(2026, 0, 1),
  waves: [
    { wave: 'M2', m: 0.52, peak: 280.5 }, { wave: 'S2', m: 0.319, peak: 307.2 }, { wave: 'N2', m: 0.173, peak: 272.4 },
    { wave: 'K2', m: 0.112, peak: 94 }, { wave: 'K1', m: 0.343, peak: 25.7 }, { wave: 'O1', m: 0.172, peak: 323.2 }, { wave: 'P1', m: 0.095, peak: 46.6 },
  ],
};
