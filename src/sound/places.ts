/**
 * The backgrounds of the sound trial: open beach and flooded forest, by day and by night. They are named for the kind
 * of place, not for a place in the game: which place sounds like which is content's business (CLAUDE.md, code rule 5).
 *
 * Every animal here is one a source puts at that place, awake at that hour, and carries its source. How high a call is
 * was not in any source that could be read, so the pitches are from general knowledge of the calls and want checking
 * against recordings before the game uses them. An animal nobody could be found to vouch for is left out: that is why
 * no gull calls on the beach, and nothing sings there at night.
 */
import { type Rng, lerp, range } from '../sim/rng';
import { Spread, splash } from './catch';
import { Filter, type Sound, TAU, blow, ease, loop, noise, pink, trim } from './dsp';
import { bubble, gust, patter, radius, strike, whistle } from './models';
import type { Background, Space } from './score';

/** What comes back off a place, as one click would sound in it: the same shape for every sound made there. */
export function echoOf(rng: Rng, rate: number, space: Space): Sound {
  const s = new Spread(space.gap + space.seconds, rate);
  const made = (side: number): Float32Array => {
    const out = new Float32Array(s.mid.length);
    const w = noise(rng);
    const f = new Filter(rate, 4000);
    for (let i = Math.round((space.gap + side * 0.004) * rate); i < out.length; i++) {
      const t = i / rate - space.gap;
      if (i % 64 === 0) f.set(lerp(700, 7000, space.bright) * Math.exp((-1.4 * t) / space.seconds) + 300);
      out[i] = f.run(w()).low * Math.exp((-6.9 * t) / space.seconds) * ease(0, 0.03, t);
    }
    return out;
  };
  const left = made(0);
  const right = made(1);
  let power = 0;
  for (let i = 0; i < left.length; i++) power += (left[i] ** 2 + right[i] ** 2) / 2;
  const k = 1 / Math.sqrt(power);
  return trim({ rate, left: left.map((v) => v * k), right: right.map((v) => v * k) }, 0, 0.05);
}

/** Air moving: soft noise that swells and sinks, different in each ear, repeating without a seam. */
function air(rng: Rng, rate: number, seconds: number, low: number, high: number, sway: number): Sound {
  const cross = 2;
  const side = (): Float32Array => {
    const w = pink(rng);
    const a = new Filter(rate, high, 0.6);
    const b = new Filter(rate, low, 0.6);
    const p = [rng.next() * TAU, rng.next() * TAU, rng.next() * TAU];
    const out = new Float32Array(Math.round((seconds + cross) * rate));
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      if (i % 64 === 0) a.set(high * (1 + 0.25 * sway * Math.sin(t * 0.9 + p[2])), 0.6);
      const g = 1 + sway * (0.3 * Math.sin(t * 0.61 + p[0]) + 0.2 * Math.sin(t * 1.37 + p[1]));
      out[i] = b.run(a.run(w()).low).high * g;
    }
    return out;
  };
  return loop({ rate, left: side(), right: side() }, cross);
}

/**
 * One wave, from standing up to draining away: it breaks along the beach from one side to the other, runs hissing up
 * the sand, and sinks in with a fizz. Above about 500 Hz a breaking wave is the ringing of its own new bubbles (Loewen
 * and Melville 1991). `force` 0 to 1.
 */
function wave(rng: Rng, rate: number, force: number): Sound {
  const s = new Spread(9.5, rate);
  const crash = range(rng, 1, 1.5);
  const travel = range(rng, 0.3, 0.9);
  const from = [s.any(rng), s.any(rng), s.mid];
  for (let i = 0; i < 3; i++) {
    const at = crash + travel * i * 0.5;
    const tone = range(rng, 0.85, 1.2);
    const hit = lerp(0.3, 0.12, force);
    // it stands up
    gust(from[i], rate, rng, at - 1, 1.4, (t) => ({ gain: 0.3 * force * ease(0, 1, t) * (1 - ease(1, 1.4, t)), hz: 380, q: 0.5 }), 0.2);
    // falls, and goes on tumbling as white water
    gust(from[i], rate, rng, at, 5, (t) => ({ gain: lerp(0.4, 1, force) * (0.62 * blow(t, hit, 1.8) + 0.38 * blow(t, hit * 1.6, 5)), hz: tone * lerp(600, 740, force) * (1 - 0.06 * t), q: 0.42 }), 0.45);
    gust(from[i], rate, rng, at + 0.03, 5, (t) => ({ gain: lerp(0.13, 0.27, force) * (0.5 * blow(t, hit * 1.2, 2) + 0.5 * blow(t, 0.4, 5.5)), hz: tone * 2300, q: 0.45 }), 0.55);
    // runs up the sand
    const up = at + range(rng, 0.3, 0.6);
    gust(from[i], rate, rng, up, 5, (t) => ({ gain: 0.085 * ease(0, 1.3, t) * (1 - ease(1.6, 5, t)), hz: tone * lerp(2300, 3900, t / 5), q: 0.55 }), 0.5);
    // and sinks into it
    patter(from[i], rate, rng, up + 1, 5.4, (t) => 260 * ease(0, 1.4, t) * (1 - t / 5.4) ** 1.5, [0.0005, 0.0019], 0.035);
  }
  gust(s.mid, rate, rng, crash, 1.4, (t) => ({ gain: 0.8 * force * blow(t, 0.07, 1.6), hz: 170, q: 0.6 }), 0.3);
  return trim(s.done(0.85), 0.05, 0.8);
}

/** Dry palm leaves stirring. */
function leaves(rng: Rng, rate: number): Sound {
  const long = range(rng, 1.8, 3.2);
  const s = new Spread(long, rate);
  for (let i = 0; i < 3; i++) {
    const p = range(rng, 0.3, 0.6);
    gust(s.any(rng), rate, rng, 0, long, (t) => ({ gain: 0.3 * Math.sin(Math.PI * (t / long) ** p) ** 2, hz: range(rng, 3000, 5200), q: 0.7 }), 0.9);
  }
  for (let t = 0.2; t < long - 0.2; t += range(rng, 0.02, 0.14)) strike(s.any(rng), rate, t, [[range(rng, 2200, 4200), 0.008, 1], [range(rng, 4500, 8000), 0.005, 0.7]], 0.16 * Math.sin((Math.PI * t) / long) * rng.next(), 0.00005);
  return trim(s.done(0.6), 0.05, 0.2);
}

/** Great-tailed grackle, some way off: "whistles, beeps and squeals", from "sweet, tinkling notes" to a "rusty gate hinge". */
function grackle(rng: Rng, rate: number, take: number): Sound {
  const s = new Spread(1.7, rate);
  const k = range(rng, 0.94, 1.06);
  if (take % 3 === 0) {
    // a whistle sliding up, twice
    for (let i = 0, t = 0; i < 2; i++, t += 0.62) whistle(s.mid, rate, rng, t, [[0, 1900 * k, 0], [0.05, 2100 * k, 0.6], [0.3, 3700 * k, 1], [0.4, 4500 * k, 0]], 0.5 * (i ? 1 : 0.75), 0.05, 0.12);
  } else if (take % 3 === 1) {
    // tinkling
    for (let i = 0, t = 0; i < 6; i++, t += range(rng, 0.09, 0.13)) {
      const hz = k * [3900, 3300, 4200, 3500, 3100, 2800][i];
      whistle(s.mid, rate, rng, t, [[0, hz * 1.06, 0], [0.012, hz, 1], [0.07, hz * 0.97, 0]], 0.42, 0.03, 0.15);
    }
  } else {
    // the hinge: a squeal chopped into a rasp
    const x = new Float32Array(s.mid.length);
    whistle(x, rate, rng, 0, [[0, 1500 * k, 0], [0.06, 1750 * k, 1], [0.35, 2300 * k, 0.8], [0.62, 1950 * k, 0]], 0.5, 0.12, 0.5);
    whistle(x, rate, rng, 0, [[0, 3080 * k, 0], [0.06, 3600 * k, 1], [0.35, 4700 * k, 0.8], [0.62, 4000 * k, 0]], 0.2, 0.12, 0.3);
    const rasp = range(rng, 62, 80);
    for (let i = 0; i < x.length; i++) s.mid[i] += x[i] * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * rasp * (i / rate))) ** 2);
  }
  return trim(s.done(), 0.002, 0.1);
}

/** Something small on legs going through dry weed: quick, tiny, uneven steps, a stop, and a few more. */
function crab(rng: Rng, rate: number): Sound {
  const s = new Spread(2.6, rate);
  let t = 0.02;
  for (let spell = 0; spell < 3 && t < 2.3; spell++) {
    const steps = Math.floor(range(rng, 6, 18));
    for (let i = 0; i < steps && t < 2.4; i++) {
      const g = range(rng, 0.15, 1);
      strike(s.any(rng), rate, t, [[range(rng, 1500, 2600), 0.007, 0.8], [range(rng, 3000, 5600), 0.005, 1], [range(rng, 6000, 9000), 0.003, 0.6]], 0.4 * g, 0.00005);
      gust(s.any(rng), rate, rng, t, 0.03, (u) => ({ gain: 0.35 * g * blow(u, 0.003, 0.025), hz: 4200, q: 0.7 }), 0.6);
      t += range(rng, 0.025, 0.07);
    }
    t += range(rng, 0.2, 0.7);
  }
  return trim(s.done(0.3), 0.001, 0.1);
}

/** Still water moving against a trunk: a few low, soft bubbles. */
function lap(rng: Rng, rate: number): Sound {
  const s = new Spread(1.5, rate);
  const n = Math.floor(range(rng, 3, 9));
  for (let i = 0; i < n; i++) bubble(s.any(rng), rate, 0.05 + 0.9 * rng.next(), radius(rng, 0.0024, 0.0062, 1.4), range(rng, 0.15, 0.5), 0.06);
  gust(s.mid, rate, rng, 0, 1.2, (t) => ({ gain: 0.09 * Math.sin(Math.PI * Math.min(1, t / 1.2)) ** 2, hz: 700, q: 0.6 }), 0.7);
  return trim(s.done(0.5), 0.005, 0.2);
}

/** One drop off a leaf, high up, into still water. */
function drip(rng: Rng, rate: number): Sound {
  const s = new Spread(0.3, rate);
  const r = range(rng, 0.0011, 0.0027);
  strike(s.mid, rate, 0, [[range(rng, 4000, 6000), 0.004, 1]], 0.12);
  bubble(s.mid, rate, range(rng, 0.008, 0.02), r, 0.5, range(rng, 0.12, 0.2));
  if (rng.next() < 0.4) bubble(s.mid, rate, range(rng, 0.05, 0.09), r * 0.6, 0.2, 0.15);
  return trim(s.done(), 0.0005, 0.03);
}

/**
 * A palm fruit falls from the canopy. Half the time something under it has been waiting (the place's own water event:
 * tambaqui and pacu take fruit as it lands).
 */
function fruit(rng: Rng, rate: number, take: number): Sound {
  const s = new Spread(2, rate);
  gust(s.mid, rate, rng, 0, 0.06, (t) => ({ gain: 0.6 * blow(t, 0.001, 0.045), hz: 1500, q: 0.6 }));
  const r = range(rng, 0.0046, 0.0062);
  bubble(s.mid, rate, 0.036, r, 0.7, 0.16);
  bubble(s.mid, rate, 0.085, r * 0.62, 0.3, 0.14);
  patter(s.any(rng), rate, rng, 0.08, 0.4, (t) => 50 * (1 - t / 0.4), [0.0007, 0.0018], 0.14);
  if (take % 2) {
    const x = splash(rng, rate, 1.5);
    const at = Math.round(range(rng, 0.45, 0.8) * rate);
    for (let i = 0; i < x.left.length && at + i < s.mid.length; i++) s.mid[at + i] += 0.45 * x.left[i];
  }
  return trim(s.done(0.6), 0.0005, 0.2);
}

/** A boto comes up to breathe: "a forceful snort", a short breath in, and the water closing. */
function boto(rng: Rng, rate: number): Sound {
  const s = new Spread(1.7, rate);
  const k = range(rng, 0.9, 1.1);
  gust(s.mid, rate, rng, 0.02, 0.42, (t) => ({ gain: 0.95 * blow(t, 0.018, 0.4) * (1 - ease(0.25, 0.42, t)), hz: k * lerp(1250, 800, t / 0.42), q: 0.8 }), 0.15);
  gust(s.mid, rate, rng, 0.02, 0.3, (t) => ({ gain: 0.3 * blow(t, 0.02, 0.26), hz: 3000 * k, q: 0.6 }), 0.3);
  gust(s.mid, rate, rng, 0.55, 0.3, (t) => ({ gain: 0.22 * Math.sin((Math.PI * t) / 0.3), hz: k * lerp(900, 1700, t / 0.3), q: 1.2 }));
  for (let i = 0; i < 14; i++) bubble(s.any(rng), rate, 0.75 + 0.6 * rng.next() ** 1.5, radius(rng, 0.0015, 0.005, 1.6), range(rng, 0.06, 0.2), 0.08);
  return trim(s.done(0.4), 0.002, 0.2);
}

/** Undulated tinamou: a low whistle of three or four notes, the last long and rising, from deep in the trees. */
function tinamou(rng: Rng, rate: number, take: number): Sound {
  const s = new Spread(2.6, rate);
  const hz = 1080 * range(rng, 0.97, 1.03);
  const notes: [number, number, number, number][] = take % 2
    ? [[0, 0.42, 1, 1.01], [0.62, 0.16, 1.02, 1.02], [0.9, 0.75, 1, 1.12]]
    : [[0, 0.42, 1, 1.01], [0.6, 0.15, 1.02, 1.02], [0.84, 0.15, 1.02, 1.02], [1.1, 0.75, 1, 1.12]];
  for (const [t, long, a, b] of notes) whistle(s.mid, rate, rng, t, [[0, hz * a * 0.985, 0], [0.05, hz * a, 1], [long * 0.7, hz * (a + b) * 0.5, 0.95], [long, hz * b, 0]], 0.5, 0.02, 0.03);
  return trim(s.done(), 0.002, 0.2);
}

/** Common potoo: up to eight whistles, each lower and softer than the last. */
function potoo(rng: Rng, rate: number, take: number): Sound {
  const s = new Spread(7.6, rate);
  const n = 6 + (take % 3);
  let hz = 1010 * range(rng, 0.97, 1.03);
  for (let i = 0, t = 0; i < n; i++) {
    const long = 0.62 - 0.02 * i;
    const g = 0.93 ** (i * 1.6);
    whistle(s.mid, rate, rng, t, [[0, hz * 0.94, 0], [0.09, hz * 1.03, g], [0.24, hz, g * 0.85], [long, hz * 0.86, 0]], 0.5, 0.03, 0.06);
    t += long + range(rng, 0.2, 0.27);
    hz *= range(rng, 0.89, 0.92);
  }
  return trim(s.done(), 0.002, 0.3);
}

/** A cricket's song: each stroke of its wings a pure pulse that swells and drops a little, in chirps of a few. */
const cricket = (hz: number, pulses: number, perPulse: number, chirps: number, long: readonly [number, number]) => (rng: Rng, rate: number): Sound => {
  const s = new Spread(range(rng, ...long), rate);
  const out = s.mid;
  for (let t = 0.02; t < s.seconds - pulses * perPulse - 0.05; t += range(rng, 0.94, 1.08) / chirps) {
    for (let p = 0; p < pulses; p++) {
      const at = Math.round((t + p * perPulse) * rate);
      const dur = perPulse * 0.62;
      const g = (0.55 + (0.45 * (p + 1)) / pulses) * range(rng, 0.85, 1);
      let phase = 0;
      for (let i = 0; i < dur * rate && at + i < out.length; i++) {
        const u = i / (dur * rate);
        phase += (TAU * hz * (1.012 - 0.03 * u)) / rate;
        out[at + i] += g * 0.4 * Math.sin(Math.PI * u ** 0.75) ** 1.5 * Math.sin(phase);
      }
    }
  }
  // it comes in and goes out, rather than starting and stopping
  return trim(s.done(), 0.35, 0.5);
};

const GRACKLE = 'Great-tailed grackle (Quiscalus mexicanus): heard on Turneffe atoll, beside the island, all day from first light (https://www.dailykos.com/stories/2014/6/1/1303223/, https://dailykos.com/stories/2024/6/16/2246852/). A great range of notes, from thin and sweet to a rusty hinge (https://en.wikipedia.org/wiki/Great-tailed_grackle)';
const CRABS = 'Caribbean hermit crab (Coenobita clypeatus): about 1,000 on the sandy shores of Carrie Bow Cay, Belize (https://www.scientificamerican.com/article/vacancy-hermit-crab-social-networks/, search excerpt), most active at night (https://www.sfzoo.org/land-hermit-crab/, search excerpt). The Atlantic ghost crab, already on this beach, forages at night too (research/castaway-island/dossier.md)';
const TINAMOU = 'Undulated tinamou (Crypturellus undulatus): heard behind the flooded edges of the Rio Jau, a branch of the Negro (https://fieldguides.com/triplists/mao15b.html). A deep whistle of three or four notes, given all through the day (https://en.wikipedia.org/wiki/Undulated_tinamou)';
const POTOO = 'Common potoo (Nyctibius griseus): seen on a night boat ride on the Rio Jau (https://fieldguides.com/triplists/mao15b.html). A run of up to eight mournful whistles, each lower than the last (https://wildambience.com/?p=234326) and softer too (https://en.wikipedia.org/wiki/Common_potoo)';
const BOTO = 'Amazon river dolphin (Inia geoffrensis): already a sighting on this river; enters the flooded forest at high water and is active by day and by night (research/rio-negro/dossier.md). It breathes out with a loud snort as it surfaces (https://www.pbs.org/wnet/nature/blog/amazon-river-dolphins-in-decline)';
const CRICKETS = 'Crickets (no one species): recorded at 141 sites in eight Amazon habitats, in lower and narrower bands than cicadas and katydids, more of them under a closed canopy, insects loudest before sunrise (do Nascimento and others, https://ecoevorxiv.org/repository/view/6292/, search excerpt). Narrow bands between 3 and 9 kHz in the eastern Brazilian Amazon (https://pmc.ncbi.nlm.nih.gov/articles/PMC11070251, search excerpt)';
const FRUIT = 'The place\'s own water event, igapo-fruit (content/locations/rio-negro.json), and its sources';

const SHORE: Space = { seconds: 0.35, bright: 0.5, gap: 0.03 };
const TREES: Space = { seconds: 1.5, bright: 0.35, gap: 0.025 };

export const BACKGROUNDS = {
  beachDay: {
    bed: { make: (rng, rate) => air(rng, rate, 12, 180, 1100, 0.7), level: -34 },
    voices: {
      wave: { takes: 6, make: (rng, rate, take) => wave(rng, rate, 0.45 + 0.1 * (take % 6)), level: -20, every: [3.6, 9.6], first: [0, 0.6], under: 5, pan: [-0.5, 0.5], speed: [0.86, 1.1], sets: 5 },
      leaves: { takes: 3, make: leaves, level: -40, every: [7, 24], first: [3, 10], under: 6, pan: [-0.9, 0.9], speed: [0.9, 1.1] },
      grackle: { takes: 6, make: grackle, level: -31, every: [16, 48], first: [6, 14], under: 7, pan: [-0.9, 0.9], speed: [0.97, 1.03], echo: 0.5, who: 'Great-tailed grackle', source: GRACKLE },
    },
    space: SHORE,
  },
  beachNight: {
    bed: { make: (rng, rate) => air(rng, rate, 12, 160, 700, 0.5), level: -37 },
    voices: {
      wave: { takes: 6, make: (rng, rate, take) => wave(rng, rate, 0.08 + 0.06 * (take % 6)), level: -21, every: [5, 12.5], first: [0, 0.6], under: 5, pan: [-0.35, 0.35], speed: [0.84, 0.98], sets: 5 },
      crab: { takes: 5, make: crab, level: -40, every: [11, 34], first: [5, 11], under: 5, pan: [-0.8, 0.8], speed: [0.9, 1.1], who: 'Hermit and ghost crabs', source: CRABS },
    },
    space: SHORE,
  },
  forestDay: {
    bed: { make: (rng, rate) => air(rng, rate, 12, 350, 1600, 0.9), level: -40 },
    voices: {
      lap: { takes: 6, make: lap, level: -33, every: [2.2, 7], under: 8, pan: [-0.8, 0.8], speed: [0.85, 1.15], echo: 0.35 },
      drip: { takes: 6, make: drip, level: -34, every: [1.1, 6], under: 12, pan: [-0.9, 0.9], speed: [0.85, 1.25], echo: 0.6 },
      fruit: { takes: 4, make: fruit, level: -27, every: [17, 52], first: [7, 16], under: 7, pan: [-0.8, 0.8], speed: [0.92, 1.1], echo: 0.6, source: FRUIT },
      tinamou: { takes: 4, make: tinamou, level: -31, every: [13, 40], first: [4, 10], under: 6, pan: [-0.8, 0.8], speed: [0.985, 1.015], echo: 1, who: 'Undulated tinamou', source: TINAMOU },
      boto: { takes: 3, make: boto, level: -29, every: [55, 130], first: [20, 45], under: 6, pan: [-0.7, 0.7], speed: [0.94, 1.06], echo: 0.5, who: 'Amazon river dolphin', source: BOTO },
    },
    space: TREES,
  },
  forestNight: {
    bed: { make: (rng, rate) => air(rng, rate, 12, 300, 1000, 0.4), level: -42 },
    voices: {
      // Each cricket is one animal in one spot, so its pitch and its side never change.
      cricketNear: { takes: 3, make: cricket(3650, 3, 0.034, 1.9, [4, 7.5]), level: -33, every: [6, 12], first: [0, 1], under: 3, pan: [-0.65, -0.65], echo: 0.4, who: 'Cricket', source: CRICKETS },
      cricketSlow: { takes: 3, make: cricket(4350, 5, 0.026, 0.95, [5, 9]), level: -36, every: [8, 17], first: [0, 4], under: 4, pan: [0.8, 0.8], echo: 0.5, who: 'Cricket', source: CRICKETS },
      cricketFar: { takes: 3, make: cricket(5200, 24, 0.0185, 1.25, [5, 9]), level: -39, every: [7, 14], first: [1, 3], under: 5, pan: [0.3, 0.3], echo: 0.8, who: 'Cricket', source: CRICKETS },
      lap: { takes: 5, make: lap, level: -32, every: [3, 9], under: 8, pan: [-0.8, 0.8], speed: [0.85, 1.1], echo: 0.4 },
      drip: { takes: 6, make: drip, level: -33, every: [2, 8], under: 12, pan: [-0.9, 0.9], speed: [0.85, 1.25], echo: 0.7 },
      fruit: { takes: 4, make: fruit, level: -26, every: [22, 60], first: [10, 22], under: 7, pan: [-0.8, 0.8], speed: [0.92, 1.1], echo: 0.7, source: FRUIT },
      potoo: { takes: 3, make: potoo, level: -28, every: [38, 85], first: [6, 14], under: 5, pan: [-0.7, 0.7], speed: [0.98, 1.02], echo: 1, who: 'Common potoo', source: POTOO },
      boto: { takes: 3, make: boto, level: -28, every: [60, 140], first: [30, 55], under: 6, pan: [-0.7, 0.7], speed: [0.94, 1.06], echo: 0.6, who: 'Amazon river dolphin', source: BOTO },
    },
    space: TREES,
  },
} satisfies Record<string, Background>;

export type BackgroundId = keyof typeof BACKGROUNDS;
