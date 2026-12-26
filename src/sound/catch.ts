/**
 * The sounds of a catch, from the rod going back to the fish in hand. Every one takes an `Rng`, so no two takes are
 * quite alike, and those a fish makes take its weight. Pure (see dsp.ts).
 *
 * Phone speakers have little below 400 Hz (level.ts), so the part of each that matters is above that, and what is
 * below is there for headphones.
 */
import { type Rng, clamp, lerp, range } from '../sim/rng';
import { type Sound, TAU, blow, ease, lay, loop, mix, silence, track, trim } from './dsp';
import { type Mode, bubble, gust, patter, pluck, radius, strike } from './models';

/** Three places across the ear to put parts of a sound, so that spray is spread out and the middle of it isn't. */
export class Spread {
  readonly mid: Float32Array;
  private readonly near: Float32Array;
  private readonly far: Float32Array;
  private wide = false;
  constructor(readonly seconds: number, readonly rate: number) {
    this.mid = track(seconds, rate);
    this.near = track(seconds, rate);
    this.far = track(seconds, rate);
  }
  any(rng: Rng): Float32Array {
    const u = rng.next();
    this.wide ||= u < 0.68;
    return u < 0.34 ? this.near : u < 0.68 ? this.far : this.mid;
  }
  done(width = 0.55): Sound {
    if (!this.wide) return { rate: this.rate, left: this.mid, right: this.mid };
    const s = silence(this.seconds, this.rate);
    lay(s, this.mid);
    lay(s, this.near, 0, 1, -width);
    lay(s, this.far, 0, 1, width);
    return s;
  }
}

/** What a fish's weight means for the sounds it makes. A metre of fish is about 12 kg. */
export function build(kg: number) {
  const length = (kg / 12) ** (1 / 3);
  return {
    length,
    /** 0 for a fish of 200 g, 1 for one of 60 kg, evenly by how many times heavier it is. */
    big: clamp(Math.log(kg / 0.2) / Math.log(300), 0, 1),
    /** Half the depth of its body: the hole it makes in the water. */
    girth: 0.11 * length,
    /** Tail beats a second as it runs: a small fish's is a flutter, a big one's a slow shove. */
    beat: clamp(3.2 / length ** 0.7, 2, 9),
  };
}

// ---------- tackle ----------

/** The rod comes through (a swish), then line pours off the spool until the lure lands `flight` seconds later. */
export function cast(rng: Rng, rate: number, flight = 0.85): Sound {
  const s = new Spread(0.24 + flight + 0.1, rate);
  const top = range(rng, 1250, 1600);
  // Air round a thin rod hums at 0.2 x speed / thickness: about 1.3 kHz for the tip of one at full speed.
  gust(s.mid, rate, rng, 0, 0.3, (t) => {
    const v = Math.sin(Math.PI * clamp(t / 0.27, 0, 1) ** 0.75);
    return { gain: 1.1 * v ** 1.7, hz: 260 + top * v, q: 1.6 };
  });
  // Line off a spool: a hiss that flutters once for each turn, slowing as the lure does.
  let phase = 0;
  let last = 0;
  const off = range(rng, 0.9, 1.1);
  gust(s.any(rng), rate, rng, 0.2, flight, (t) => {
    const u = t / flight;
    const turns = off * lerp(120, 46, u ** 0.7);
    phase += (t - last) * turns;
    last = t;
    const g = ease(0, 0.05, t) * (1 - u) ** 0.8;
    return { gain: 0.42 * g * (0.55 + 0.45 * Math.sin(TAU * phase)), hz: lerp(4200, 2300, u), q: 0.9 };
  });
  gust(s.mid, rate, rng, 0.2, flight, (t) => ({ gain: 0.16 * ease(0, 0.04, t) * (1 - t / flight), hz: 5200, q: 0.6 }));
  // Its knots and coils ticking through the rings.
  for (let t = 0.24; t < 0.2 + flight * 0.8; t += range(rng, 0.03, 0.11)) {
    strike(s.any(rng), rate, t, [[range(rng, 3000, 4200), 0.012, 1], [range(rng, 5200, 7000), 0.007, 0.6]], 0.05 * (1 - (t - 0.2) / flight) * range(rng, 0.4, 1));
  }
  return trim(s.done(0.35), 0.002, 0.04);
}

/** A lure or a float comes down: a small slap, and then the bubble it dragged under. */
export function plop(rng: Rng, rate: number): Sound {
  const s = new Spread(0.55, rate);
  gust(s.mid, rate, rng, 0, 0.05, (t) => ({ gain: 0.7 * blow(t, 0.001, 0.035), hz: 2600, q: 0.6 }));
  const shut = range(rng, 0.024, 0.034);
  const r = range(rng, 0.0042, 0.0052);
  bubble(s.mid, rate, shut, r, 0.62, range(rng, 0.14, 0.2));
  bubble(s.mid, rate, shut + range(rng, 0.03, 0.05), r * range(rng, 0.55, 0.7), 0.24, 0.15);
  patter(s.any(rng), rate, rng, 0.05, 0.3, (t) => 60 * (1 - t / 0.3) ** 2, [0.0006, 0.0016], 0.12);
  patter(s.any(rng), rate, rng, 0.05, 0.3, (t) => 60 * (1 - t / 0.3) ** 2, [0.0006, 0.0016], 0.12);
  return trim(s.done(0.5), 0.0005, 0.05);
}

/** Something mouths the bait: two or three quick, dry, high ticks through the line, and hardly any water. */
export function nibble(rng: Rng, rate: number): Sound {
  const s = new Spread(0.24, rate);
  const taps = rng.next() < 0.4 ? 3 : 2;
  let t = 0;
  for (let i = 0; i < taps; i++) {
    const hz = range(rng, 2550, 3050);
    const g = i === 0 ? 1 : range(rng, 0.45, 0.8);
    strike(s.mid, rate, t, [[hz, 0.055, 1], [hz * 1.52, 0.02, 0.4], [hz * 2.4, 0.008, 0.25]], 0.55 * g);
    bubble(s.any(rng), rate, t + 0.004, range(rng, 0.0013, 0.0017), 0.1 * g, 0.2);
    t += range(rng, 0.055, 0.085);
  }
  return trim(s.done(0.4), 0.0003, 0.03);
}

/** It takes: the float goes under with a gulp, the rod knocks, and water closes over it. Low and wet where a nibble is high and dry. */
export function bite(rng: Rng, rate: number): Sound {
  const s = new Spread(0.7, rate);
  // the knock down the rod, at once, so that nothing waits for the water
  const knock = range(rng, 0.95, 1.05);
  strike(s.mid, rate, 0, [[205 * knock, 0.12, 0.8], [470 * knock, 0.1, 1], [760 * knock, 0.07, 0.75], [1330 * knock, 0.03, 0.4]], 0.7, 0.0004);
  gust(s.mid, rate, rng, 0, 0.16, (t) => ({ gain: 0.75 * blow(t, 0.003, 0.15), hz: lerp(1700, 700, clamp(t / 0.12, 0, 1)), q: 0.7 }));
  // the gulp: a big bubble and its smaller followers, each higher, as a bottle glugs
  const r = range(rng, 0.0068, 0.0078);
  bubble(s.mid, rate, 0.012, r, 0.85, 0.2);
  bubble(s.mid, rate, 0.075, r * 0.78, 0.65, 0.2);
  bubble(s.mid, rate, 0.13, r * 0.6, 0.42, 0.2);
  for (let i = 0; i < 16; i++) bubble(s.any(rng), rate, 0.02 + 0.3 * rng.next() ** 1.4, radius(rng, 0.0012, 0.0045), range(rng, 0.08, 0.24), 0.14);
  patter(s.any(rng), rate, rng, 0.12, 0.42, (t) => 110 * (1 - t / 0.42) ** 1.5, [0.0006, 0.002], 0.12);
  return trim(s.done(0.5), 0.0005, 0.06);
}

/** The strike: the rod sweeps up, the line snaps tight out of the water, and the hook goes home. */
export function hook(rng: Rng, rate: number): Sound {
  const s = new Spread(0.55, rate);
  gust(s.mid, rate, rng, 0, 0.11, (t) => {
    const v = Math.sin(Math.PI * clamp(t / 0.105, 0, 1) ** 0.6);
    return { gain: 1.1 * v, hz: 500 + 1700 * v, q: 1.5 };
  });
  const tight = 0.062;
  // tight line ripping out of the surface
  gust(s.any(rng), rate, rng, tight - 0.02, 0.14, (t) => ({ gain: 0.55 * blow(t, 0.01, 0.11), hz: lerp(2400, 5200, clamp(t / 0.08, 0, 1)), q: 1 }));
  const hz = range(rng, 560, 640);
  pluck(s.mid, rate, rng, tight, hz, 1.5, 0.22, 0.35, 0.09);
  strike(s.mid, rate, tight, [[330, 0.09, 0.7], [690, 0.07, 1], [1480, 0.03, 0.5]], 0.6, 0.0003);
  // the drag gives a few clicks
  let t = tight + 0.07;
  for (let i = 0; i < 3; i++, t += range(rng, 0.022, 0.034)) dragClick(s.mid, rate, rng, t, 0.42 * (1 - i * 0.2), 0.4);
  return trim(s.done(0.4), 0.001, 0.05);
}

/** The line parts: a crack, the loose end whipping back, and the rod shivering straight. */
export function snap(rng: Rng, rate: number): Sound {
  const s = new Spread(0.8, rate);
  strike(s.mid, rate, 0, [[1750, 0.02, 0.8], [3100, 0.016, 1], [4700, 0.012, 0.8], [7300, 0.008, 0.6]], 1.3, 0.00003);
  gust(s.mid, rate, rng, 0, 0.02, (t) => ({ gain: 1.5 * blow(t, 0.0006, 0.012), hz: 2600 }), 0, 'high');
  gust(s.any(rng), rate, rng, 0.012, 0.2, (t) => ({ gain: 0.7 * blow(t, 0.012, 0.17), hz: lerp(5200, 900, clamp(t / 0.15, 0, 1) ** 0.6), q: 1.4 }));
  // the rod's tip flutters, slower and slower air
  const flutter = range(rng, 15, 18);
  gust(s.mid, rate, rng, 0.05, 0.65, (t) => ({ gain: 0.42 * Math.exp(-5.2 * t) * Math.abs(Math.sin(Math.PI * flutter * t)) ** 1.5, hz: 620 + 300 * Math.exp(-6 * t), q: 1.3 }));
  strike(s.mid, rate, 0.004, [[240, 0.2, 0.6], [530, 0.12, 0.8], [905, 0.06, 0.4]], 0.4, 0.0004);
  return trim(s.done(0.4), 0.0003, 0.06);
}

// ---------- the reel ----------

/** One tooth of the reel passing its pawl as line comes in: small, with a little of the reel's body in it. */
const REEL: readonly Mode[] = [[1180, 0.016, 0.55], [2350, 0.014, 1], [3720, 0.01, 0.75], [5600, 0.006, 0.4]];
/** The same for the drag's clicker, which is meant to be heard: harder and brighter. */
const DRAG: readonly Mode[] = [[860, 0.02, 0.5], [1720, 0.016, 0.9], [2940, 0.013, 1], [4480, 0.009, 0.7], [6900, 0.005, 0.35]];

function click(modes: readonly Mode[], out: Float32Array, rate: number, rng: Rng, at: number, gain: number): void {
  const k = range(rng, 0.975, 1.025);
  strike(out, rate, at, modes.map(([hz, d, g]) => [hz * k * range(rng, 0.99, 1.01), d * range(rng, 0.8, 1.2), g * range(rng, 0.7, 1.2)] as const), gain, 0.00006);
}

/** `weight` 0 to 1: a bigger fish's line drives the pawl harder and duller. */
export function dragClick(out: Float32Array, rate: number, rng: Rng, at: number, gain: number, weight: number): void {
  const k = lerp(1.12, 0.84, weight);
  click(DRAG.map(([hz, d, g]) => [hz * k, d * lerp(0.8, 1.25, weight), g] as const), out, rate, rng, at, gain);
}

/** Lays whatever rings on past `seconds` over the start, so a sound made of separate blows repeats with no seam. */
function fold(s: Sound, seconds: number): Sound {
  const n = Math.round(seconds * s.rate);
  const wrap = (c: Float32Array): Float32Array => {
    const out = c.slice(0, n);
    for (let i = n; i < c.length; i++) out[i - n] += c[i];
    return out;
  };
  const left = wrap(s.left);
  return { rate: s.rate, left, right: s.right === s.left ? left : wrap(s.right) };
}

/** Clicks a second in `reelLoop` and `dragLoop` as made. Playing the loop faster or slower moves them. */
export const REEL_CLICKS = 21;
export const DRAG_CLICKS = 62;

/** Four turns of the handle. No two teeth sound alike, and the hand pushes harder on the way down. Repeats without a seam. */
export function reelLoop(rng: Rng, rate: number): Sound {
  const teeth = 13;
  const turns = 4;
  const seconds = (teeth * turns) / REEL_CLICKS;
  const s = new Spread(seconds + 0.05, rate);
  const tooth = Array.from({ length: teeth }, () => range(rng, 0.6, 1));
  for (let i = 0; i < teeth * turns; i++) {
    const push = Math.sin((TAU * i) / teeth);
    const at = (i + 0.16 * push + range(rng, -0.05, 0.05)) / REEL_CLICKS + 0.012;
    click(REEL, s.mid, rate, rng, at, 0.5 * tooth[i % teeth] * (1 + 0.25 * push));
    // the pawl falls back a moment after the tooth passes
    click(REEL, i % 2 ? s.any(rng) : s.mid, rate, rng, at + 0.0095, 0.16 * range(rng, 0.6, 1.2));
  }
  return fold(s.done(0.25), seconds);
}

/** The drag slipping at a steady speed. Repeats without a seam. */
export function dragLoop(rng: Rng, rate: number): Sound {
  const n = 124;
  const seconds = n / DRAG_CLICKS;
  const s = new Spread(seconds + 0.05, rate);
  const tooth = Array.from({ length: 31 }, () => range(rng, 0.7, 1));
  for (let i = 0; i < n; i++) dragClick(s.mid, rate, rng, (i + range(rng, -0.06, 0.06)) / DRAG_CLICKS + 0.004, 0.42 * tooth[i % 31], 0.5);
  return fold(s.done(0.25), seconds);
}

/**
 * Line and rod under strain: the line hums as it cuts wind and water, higher the tighter it is, and the rod creaks.
 * Played faster and louder as the strain rises. Repeats without a seam.
 */
export function strainLoop(rng: Rng, rate: number): Sound {
  const seconds = 4;
  const s = new Spread(seconds + 0.3, rate);
  // noise squeezed to a narrow band wanders in pitch and strength as wind on a line does, where a tone would not
  const air = new Spread(seconds + 0.5, rate);
  for (const hz of [1210, 1290]) {
    const w = [range(rng, 0.5, 0.9), range(rng, 1.1, 1.7), rng.next() * TAU, rng.next() * TAU];
    gust(air.any(rng), rate, rng, 0, seconds + 0.5, (t) => {
      const v = 0.6 + 0.25 * Math.sin(TAU * w[0] * t + w[2]) + 0.15 * Math.sin(TAU * w[1] * t + w[3]);
      return { gain: 0.42 * v, hz: hz * (0.97 + 0.05 * v), q: 24 };
    });
  }
  // a creak is a run of small slips, each a tap on the same piece of wood
  for (let t = range(rng, 0.1, 0.4); t < seconds; t += range(rng, 0.35, 0.9)) {
    const slips = Math.floor(range(rng, 5, 13));
    const wood = range(rng, 0.85, 1.2);
    let u = t;
    for (let i = 0; i < slips; i++) {
      strike(s.mid, rate, u, [[520 * wood, 0.035, 1], [890 * wood, 0.028, 0.8], [1510 * wood, 0.016, 0.45]], 0.13 * range(rng, 0.5, 1) * Math.sin((Math.PI * (i + 1)) / (slips + 1)), 0.0002);
      u += range(rng, 0.012, 0.02) * (1 + i * 0.05);
    }
  }
  const out = fold(s.done(0.4), seconds);
  mix(out, loop(air.done(0.6), 0.5));
  return out;
}

// ---------- the fish ----------

/**
 * A fish hitting the water: the slap, the hole closing over it into bubbles, and what it threw up coming down again.
 * A bigger fish makes a bigger hole, so lower bubbles, and throws water higher, so it goes on longer.
 */
export function splashInto(s: Spread, rng: Rng, at: number, kg: number, gain = 1): void {
  const { rate } = s;
  const { big, girth } = build(kg);
  // the slap
  const slap = lerp(0.05, 0.16, big);
  gust(s.mid, rate, rng, at, slap * 1.6, (t) => ({ gain: gain * lerp(0.8, 1.35, big) * blow(t, lerp(0.001, 0.004, big), slap), hz: lerp(3400, 1050, big), q: 0.5 }), 0.2);
  if (big > 0.1) gust(s.mid, rate, rng, at, slap * 2, (t) => ({ gain: gain * 0.8 * big * blow(t, 0.006, slap * 1.8), hz: 300, q: 0.7 }), 0.2);
  // the sheet of water it throws out, breaking up as it goes
  const spray = lerp(0.24, 1.25, big);
  for (let i = 0; i < 3; i++) {
    const wide = range(rng, 0.8, 1.25);
    gust(s.any(rng), rate, rng, at + 0.01, spray, (t) => ({ gain: gain * lerp(0.2, 0.42, big) * blow(t, lerp(0.02, 0.1, big), spray), hz: wide * lerp(4200, 1350, big) * (1 - 0.35 * (t / spray)), q: 0.5 }), 0.75);
  }
  // the hole closes over its air
  const shut = 1.1 * Math.sqrt(girth / 9.8);
  const count = Math.round(lerp(10, 130, big));
  const most = clamp(girth * 0.11, 0.0036, 0.013);
  for (let i = 0; i < count; i++) {
    const t = shut * 0.7 + rng.next() ** 1.7 * lerp(0.09, 0.75, big);
    const r = radius(rng, lerp(0.0011, 0.002, big), most, 2);
    bubble(rng.next() < 0.4 ? s.mid : s.any(rng), rate, at + t, r, gain * lerp(0.32, 0.17, big) * (r / most) ** 0.5 * range(rng, 0.3, 1), range(rng, 0.06, 0.16));
  }
  // and what went up comes down
  const up = 2 * Math.sqrt((2 * lerp(0.05, 0.55, big)) / 9.8);
  const rain = lerp(0.34, 1.7, big);
  for (let i = 0; i < 3; i++) {
    patter(s.any(rng), rate, rng, at + up * 0.4, rain, (t) => lerp(45, 190, big) * ease(0, up * 0.5, t) * (1 - t / rain) ** 1.6, [0.0007, lerp(0.0018, 0.0042, big)], gain * lerp(0.17, 0.2, big));
  }
}

export const splashSeconds = (kg: number): number => lerp(0.75, 2.6, build(kg).big);

export function splash(rng: Rng, rate: number, kg: number): Sound {
  const s = new Spread(splashSeconds(kg), rate);
  splashInto(s, rng, 0, kg);
  return trim(s.done(lerp(0.4, 0.75, build(kg).big)), 0.0005, 0.12);
}

/** How long a jump keeps a fish out of the water. */
export const airOf = (kg: number): number => lerp(0.38, 0.85, build(kg).big);

/** Up through the surface with water streaming off it, a moment of nothing but drops, and down again harder. */
export function jump(rng: Rng, rate: number, kg: number, air = airOf(kg)): Sound {
  const { big, beat } = build(kg);
  const s = new Spread(air + splashSeconds(kg), rate);
  const out = lerp(0.12, 0.34, big);
  gust(s.mid, rate, rng, 0, out * 1.5, (t) => ({ gain: lerp(0.45, 0.8, big) * blow(t, out * 0.16, out), hz: lerp(1900, 750, big) * (1 + 1.1 * Math.min(1, t / out)), q: 0.6 }));
  for (let i = 0; i < lerp(5, 28, big); i++) bubble(s.any(rng), rate, rng.next() * out, radius(rng, 0.0014, lerp(0.004, 0.012, big), 1.8), range(rng, 0.08, 0.24), 0.12);
  // it shakes in the air, throwing drops off with each beat
  for (const c of [s.any(rng), s.any(rng)]) patter(c, rate, rng, out * 0.5, air, (t) => lerp(35, 120, big) * (1 - (0.7 * t) / air) * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * beat * t))), [0.0007, lerp(0.0016, 0.003, big)], 0.13);
  splashInto(s, rng, air, kg);
  return trim(s.done(lerp(0.4, 0.75, big)), 0.001, 0.12);
}

/** How long a run lasts, in seconds. */
export const runSeconds = (kg: number): number => lerp(0.8, 4.2, build(kg).big ** 1.2);

/**
 * It runs, and the drag gives line. The clicks speed up as it gets going and sag as it tires, and surge with each beat
 * of its tail. The line tears through the water ahead of them. A small fish's run is a zip; a big one's goes on and on.
 */
export function run(rng: Rng, rate: number, kg: number): Sound {
  const { big, beat } = build(kg);
  const long = runSeconds(kg);
  const s = new Spread(long + 0.2, rate);
  const fast = lerp(44, 104, big);
  const pace = (t: number): number => {
    const u = t / long;
    const shape = ease(0, lerp(0.25, 0.3, big), u) * (1 - 0.55 * ease(0.55, 1, u));
    return fast * (0.25 + 0.75 * shape) * (1 + lerp(0.12, 0.24, big) * Math.sin(TAU * beat * t - 1));
  };
  const tooth = Array.from({ length: 31 }, () => range(rng, 0.7, 1));
  let i = 0;
  for (let t = 0; t < long; i++) {
    const v = pace(t) / fast;
    const end = 1 - 0.7 * ease(0.8, 1, t / long);
    dragClick(s.mid, rate, rng, t, 0.5 * tooth[i % 31] * (0.6 + 0.4 * v) * end, big);
    t += (1 / pace(t)) * range(rng, 0.95, 1.05);
  }
  gust(s.any(rng), rate, rng, 0, long, (t) => {
    const v = pace(t) / fast;
    return { gain: lerp(0.09, 0.26, big) * v ** 1.5 * ease(0, 0.08, t) * (1 - ease(0.85, 1, t / long)), hz: lerp(2600, 1300, big) * (0.7 + 0.5 * v), q: 0.8 };
  });
  return trim(s.done(0.35), 0.0005, 0.08);
}

/** The last of it: tail slaps at the top, then up it comes, pouring water, and the drips slow down. */
export function landing(rng: Rng, rate: number, kg: number): Sound {
  const { big, beat } = build(kg);
  const slaps = Math.round(lerp(3, 5, big));
  const gap = lerp(1.1, 0.85, big) / beat;
  const lift = 0.05 + slaps * gap * 1.15;
  const s = new Spread(lift + lerp(1.1, 2.1, big), rate);
  for (let i = 0, t = 0; i < slaps; i++, t += gap * range(rng, 0.85, 1.3)) splashInto(s, rng, t, kg * range(rng, 0.12, 0.3), range(rng, 0.5, 0.85));
  const pour = lerp(0.3, 0.8, big);
  for (let i = 0; i < 2; i++) patter(s.any(rng), rate, rng, lift - gap, pour + gap, (t) => lerp(110, 300, big) * ease(0, gap * 1.6, t) * (1 - t / (pour + gap)) ** 1.2, [0.0008, lerp(0.002, 0.0036, big)], 0.17);
  for (let t = lift + pour * 0.7, wait = 0.05; t < s.seconds - 0.12; t += wait * range(rng, 0.7, 1.3), wait *= 1.35) bubble(s.any(rng), rate, t, range(rng, 0.0015, 0.003), range(rng, 0.12, 0.26), 0.17);
  return trim(s.done(0.5), 0.0005, 0.1);
}

