/**
 * The dry-fly drift (decisions entry 136, `docs/FLY-PROTOTYPE.md`): where a fly floats, how much the line drags
 * it, what a mend does, and whether a trout rises to it, refuses it or spooks. Pure and steppable, like the fight,
 * so bots can drift thousands of flies; the toy page (`src/toys/fly/`) draws it. Tuning is `balance.fly`.
 *
 * Metres and seconds, in the pool's frame: x across (the angler stands at 0, the near bank is negative), y
 * upstream from the angler's feet, and the current flows down y, toward the angler.
 *
 * The model is kept simple enough to tune by hand on a phone:
 * - The current's speed depends only on x: slow water each side of a fast tongue, blended over the seams.
 * - The line lands straight from the rod tip to the fly, with some slack. Where it lies across water faster or
 *   slower than the fly's, the difference takes up that slack: the belly grows. Slack below zero is drag, and the
 *   line pulls the fly across the water, toward the rod and with the line's own current.
 * - The angler gathers line as the fly comes back, so a drift straight down one lane never drags.
 * - A mend lays slack back on the water. More than the line can hold, or a mend too soon after the last, nudges
 *   the fly: it twitches, which a trout sees as drag.
 */
import type { Balance, FlyTuning, Species } from '../content/schema';
import { fishPull, rollLength, weightFor } from './catch';
import { type Rng, clamp, lerp, normal, pick, range } from './rng';

export type { FlyTuning };
export type Fly = FlyTuning['flies'][number];

export interface Pt {
  x: number;
  y: number;
}

/** A trout's length from nose to tail in life, metres: the bots' trout, before the pool's `troutScale`. */
export const TROUT_BODY_M = 0.45;

/** How long a trout of this length is drawn, and so how long it is to a fly or line landing on it. */
export const bodyM = (f: FlyTuning, lengthCm = TROUT_BODY_M * 100): number => (lengthCm / 100) * f.pool.troutScale;

const smooth = (t: number): number => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};

/** The current's speed, m/s downstream, at x across the pool. */
export function laneSpeed(f: FlyTuning, x: number): number {
  const l = f.lanes;
  const into = smooth((x - l.tongueFromM) / l.seamM + 0.5);
  const out = Math.min(into, smooth((x - l.tongueToM) / l.seamM + 0.5));
  return l.nearMps * (1 - into) + l.tongueMps * (into - out) + l.farMps * out;
}

export type Lane = 'near' | 'tongue' | 'far';

export function laneAt(f: FlyTuning, x: number): Lane {
  return x < f.lanes.tongueFromM ? 'near' : x > f.lanes.tongueToM ? 'far' : 'tongue';
}

export const rodTip = (f: FlyTuning): Pt => ({ x: f.pool.rodXM, y: f.pool.rodYM });

export const stationOf = (t: FlyTuning['trout'][number]): Pt => ({ x: t.xM, y: t.yM });

/** The mean speed of the water under the line, which lies straight from the rod tip to the fly. */
export function lineSpeed(f: FlyTuning, fly: Pt, n = 16): number {
  const r = rodTip(f);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += laneSpeed(f, lerp(r.x, fly.x, (i + 0.5) / n));
  return sum / n;
}

export interface Drift {
  fly: Pt;
  /** Line free to take up a belly before it pulls the fly, metres; below zero the line is pulling. */
  slack: number;
  /** 0 floating free, 1 full drag. */
  drag: number;
  /** The line's water against the fly's, m/s: above zero the line runs faster and bellies downstream of the fly. */
  pull: number;
  /** The fly's motion over the water (zero on a clean drift) and over the bottom, m/s. */
  slip: Pt;
  vel: Pt;
  /** Seconds on the water. */
  t: number;
  /** When the last mend was, and seconds left of a nudge's twitch. */
  lastMend: number;
  twitch: number;
  mends: number;
  /** Has it dragged or twitched yet: a clean drift has not. */
  dragged: boolean;
}

/** The fly lands here, the line straight behind it with the cast's slack. */
export function landFly(f: FlyTuning, at: Pt): Drift {
  const v = laneSpeed(f, at.x);
  return {
    fly: { ...at }, slack: f.cast.slackM, drag: 0, pull: 0, slip: { x: 0, y: 0 }, vel: { x: 0, y: -v },
    t: 0, lastMend: -99, twitch: 0, mends: 0, dragged: false,
  };
}

/** Is the fly dragging, as a trout sees it: pulled by the line, or twitched by a mend. */
export const isDragging = (d: Drift): boolean => d.drag > 0.02 || d.twitch > 0;

/** The way the line pulls a fly: toward the rod's side of the pool, and downstream (line faster) or back (slower). */
function pullDir(f: FlyTuning, d: Drift): Pt {
  const across = clamp(f.pool.rodXM - d.fly.x, -1, 1);
  const along = d.pull > 0.005 ? -1 : d.pull < -0.005 ? 1 : 0;
  const len = Math.hypot(across, along);
  return len > 1e-6 ? { x: across / len, y: along / len } : { x: 0, y: 0 };
}

/** Advance the drift by dt seconds. Mutates and returns `d`. */
export function stepDrift(d: Drift, f: FlyTuning, dt: number): Drift {
  d.t += dt;
  d.twitch = Math.max(0, d.twitch - dt);
  const water = laneSpeed(f, d.fly.x);
  d.pull = lineSpeed(f, d.fly) - water;
  d.slack = Math.max(-f.drag.fullM, d.slack - f.drag.build * Math.abs(d.pull) * dt);
  d.drag = clamp(-d.slack / f.drag.fullM, 0, 1);
  const dir = pullDir(f, d);
  const skate = d.drag * f.drag.skateMps;
  d.slip = { x: dir.x * skate, y: dir.y * skate };
  d.vel = { x: d.slip.x, y: -water + d.slip.y };
  d.fly.x = clamp(d.fly.x + d.vel.x * dt, f.pool.nearBankM, f.pool.farBankM);
  d.fly.y += d.vel.y * dt;
  if (isDragging(d)) d.dragged = true;
  return d;
}

export interface MendResult {
  /** Slack the mend had no room for, metres. */
  excess: number;
  /** Too big or too soon: the fly moved and twitched. */
  nudged: boolean;
}

/** A flick of the rod: the belly lifts and is laid back upstream. */
export function mend(d: Drift, f: FlyTuning): MendResult {
  const m = f.mend;
  const soon = d.t - d.lastMend < m.restS;
  const excess = Math.max(0, d.slack + m.slackM - m.maxSlackM);
  d.slack = Math.min(m.maxSlackM, d.slack + m.slackM);
  d.drag = clamp(-d.slack / f.drag.fullM, 0, 1);
  const kick = Math.max(0, excess - m.toleranceM) + (soon ? 0.5 : 0);
  if (kick > 0) {
    // The lifted line tugs the fly toward the rod and a little upstream.
    const across = Math.sign(f.pool.rodXM - d.fly.x) || 1;
    const dist = m.nudge * kick;
    d.fly.x += across * dist * 0.85;
    d.fly.y += dist * 0.5;
    d.twitch = Math.max(d.twitch, m.twitchS * clamp(kick / 0.5, 0.3, 1));
    d.dragged = true;
  }
  d.mends++;
  d.lastMend = d.t;
  return { excess, nudged: kick > 0 };
}

/** Is this point in a trout's window: just upstream of its nose, in its lane? */
export function inWindow(f: FlyTuning, trout: Pt, p: Pt): boolean {
  return p.y >= trout.y && p.y <= trout.y + f.window.lengthM && Math.abs(p.x - trout.x) <= f.window.halfWidthM;
}

/** Seconds until the fly reaches the trout's nose at the speed it is moving now: when the trout meets it. */
export function meetIn(d: Drift, trout: Pt): number {
  return clamp((d.fly.y - trout.y) / Math.max(0.05, -d.vel.y), 0.25, 1.4);
}

const segDist = (p: Pt, a: Pt, b: Pt): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

const cross = (o: Pt, a: Pt, b: Pt): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** The closest two segments come; zero where they cross. */
function segSegDist(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
}

/** Where the fly line ends and the leader begins, on a line straight from the rod tip to the fly; null if all leader. */
export function leaderStart(f: FlyTuning, fly: Pt): Pt | null {
  const r = rodTip(f);
  const len = Math.hypot(fly.x - r.x, fly.y - r.y);
  if (len <= f.cast.leaderM) return null;
  const k = 1 - f.cast.leaderM / len;
  return { x: lerp(r.x, fly.x, k), y: lerp(r.y, fly.y, k) };
}

export type SpookCause = 'fly' | 'line';

/** Does a cast landing here spook this trout: the fly on it, or the fly line across it ("lining")? */
export function landingSpooks(f: FlyTuning, trout: Pt, fly: Pt, body = bodyM(f)): SpookCause | null {
  const tail = { x: trout.x, y: trout.y - body };
  if (segDist(fly, trout, tail) < f.spook.flyM) return 'fly';
  const end = leaderStart(f, fly);
  if (end && segSegDist(rodTip(f), end, trout, tail) < f.spook.lineM) return 'line';
  return null;
}

export type Verdict = 'take' | 'refuse' | 'ignore';

/** How well a fly matches what the trout are eating now. */
export const flyMatch = (fly: Fly, hatch: boolean): number => (hatch ? fly.hatch : fly.quiet);

/** The chances a trout takes, or comes up and refuses, a fly drifting into its window. */
export function riseOdds(f: FlyTuning, fly: Fly, hatch: boolean, dragging: boolean): { take: number; refuse: number } {
  const r = f.rise;
  const take = dragging ? r.drag : lerp(r.wrong, r.clean, flyMatch(fly, hatch));
  const refuse = (1 - take) * r.refuse * (hatch ? 1 : r.quietLook);
  return { take, refuse };
}

export function decideRise(f: FlyTuning, fly: Fly, hatch: boolean, dragging: boolean, rng: Rng): Verdict {
  const o = riseOdds(f, fly, hatch, dragging);
  const u = rng.next();
  return u < o.take ? 'take' : u < o.take + o.refuse ? 'refuse' : 'ignore';
}

export type Strike = 'early' | 'hooked' | 'late';

/**
 * A tap `upS` seconds after a trout started up to take the fly, which it has held for `heldS` (null while it is
 * still coming up). It hooks from `pauseS` after the trout starts up, before or after it reaches the fly, until it
 * has held the fly `lateS`. Round one opened the window only half a second after the take, so the tap a player
 * makes as the trout moves was always too quick (decisions entry 136, round two).
 */
export function strikeAt(f: FlyTuning, upS: number, heldS: number | null): Strike {
  if (upS < f.strike.pauseS) return 'early';
  return heldS !== null && heldS > f.strike.lateS ? 'late' : 'hooked';
}

/** Seconds after the take that an unstruck trout lets go of the fly. */
export const spitAfter = (f: FlyTuning): number => f.strike.lateS;

/** A person's thumb on a rise: a tap this many seconds after they see a trout start up for the fly. */
export const humanTap = (rng: Rng): number => range(rng, 0.2, 0.6);

/** Is the hatch on, this many seconds into a session? A session starts with it on. */
export function hatchOn(f: FlyTuning, t: number): boolean {
  const cycle = f.hatch.onS + f.hatch.offS;
  return ((t % cycle) + cycle) % cycle < f.hatch.onS;
}

/** The fly that best matches the water now. */
export function bestFly(f: FlyTuning, hatch: boolean): Fly {
  return f.flies.reduce((a, b) => (flyMatch(b, hatch) > flyMatch(a, hatch) ? b : a));
}

export interface HookedTrout {
  lengthCm: number;
  weightG: number;
  /** Its pull over the rig's power, as the fight takes it. */
  ratio: number;
}

/** A trout on the line against the light rig, sized as the game sizes the species unless its length is given. */
export function hookedTrout(species: Species, f: FlyTuning, b: Balance, rng: Rng, length?: number): HookedTrout {
  const lengthCm = length ?? rollLength(species, rng, 0, b);
  const weightG = weightFor(species, lengthCm, rng);
  return { lengthCm, weightG, ratio: fishPull(species, weightG, b) / f.rig.power };
}

// ---------- bots ----------

/** Three simulated anglers who cast alike and differ only in their mending. */
export type Mender = 'well' | 'sometimes' | 'never';
export const MENDERS: Mender[] = ['well', 'sometimes', 'never'];

/**
 * A bot's thumb on a drift. `well` mends as soon as a mend fits, before any drag; `sometimes` mends only on half
 * its drifts (`attentive`), and only once the drag is plain to see; `never` lets every drift go.
 */
export function botMends(d: Drift, f: FlyTuning, who: Mender, attentive: boolean): boolean {
  if (who === 'never' || d.t - d.lastMend < f.mend.restS) return false;
  if (who === 'well') return Math.abs(d.pull) > 0.02 && d.slack + f.mend.slackM - f.mend.maxSlackM <= f.mend.toleranceM;
  return attentive && d.drag > 0.3;
}

/** Where a bot drops the fly for this trout: a little above its window, with a human's scatter. */
export function botAim(f: FlyTuning, trout: Pt, rng: Rng): Pt {
  const lead = f.window.lengthM + range(rng, 0.2, 1.2);
  return { x: trout.x + normal(rng) * 0.22, y: trout.y + lead + normal(rng) * 0.45 };
}

export interface DriftCounts {
  casts: number;
  /** Casts that drifted: those that did not spook the trout they were meant for. */
  drifts: number;
  /** Drifts that were not dragging as they reached a trout's window, or never dragged if they reached none. */
  clean: number;
  /** Trout that came up to take the fly; each is struck by a human's tap (`humanTap`). */
  rises: number;
  refusals: number;
  spooks: number;
  mends: number;
  /** What the tap on each rise did: hooked the trout, or came too quick or too late. */
  hooks: number;
  early: number;
  late: number;
  /** Seconds fished. */
  seconds: number;
}

/** When a tap lands on a rise: seconds after the trout started up, and how long it had held the fly by then. */
export type StrikeRule = (upS: number, heldS: number | null) => Strike;

export interface SessionOpts {
  casts: number;
  /** On, off, or switching on its cycle. */
  hatch: boolean | 'cycle';
  rng: Rng;
  /** The fly tied on; by default the one that best matches the water at each cast. */
  flyId?: string;
  /** How a tap is judged; by default `strikeAt` with this tuning. */
  strike?: StrikeRule;
}

/** A bot fishes the pool: it picks a trout on its station, casts above it and drifts, until it has made `casts`. */
export function simulateSession(f: FlyTuning, who: Mender, o: SessionOpts): DriftCounts {
  const dt = 1 / 30;
  const stations = f.trout.map(stationOf);
  const away = stations.map(() => 0);
  const c: DriftCounts = { casts: 0, drifts: 0, clean: 0, rises: 0, refusals: 0, spooks: 0, mends: 0, hooks: 0, early: 0, late: 0, seconds: 0 };
  const judge: StrikeRule = o.strike ?? ((up, held) => strikeAt(f, up, held));
  let time = 0;
  while (c.casts < o.casts) {
    const hatch = o.hatch === 'cycle' ? hatchOn(f, time) : o.hatch;
    const fly = (o.flyId && f.flies.find((x) => x.id === o.flyId)) || bestFly(f, hatch);
    const holding = stations.map((_, i) => i).filter((i) => away[i] <= time);
    if (!holding.length) {
      time += 5;
      continue;
    }
    const target = pick(o.rng, holding);
    const at = botAim(f, stations[target], o.rng);
    c.casts++;
    time += 2.5;
    const decided = new Set<number>();
    for (const i of holding) {
      if (!landingSpooks(f, stations[i], at)) continue;
      c.spooks++;
      away[i] = time + f.spook.awayS;
      decided.add(i);
    }
    if (decided.has(target)) continue;
    c.drifts++;
    const d = landFly(f, at);
    const attentive = o.rng.next() < 0.5;
    let judged: boolean | null = null;
    while (d.t < 30) {
      if (botMends(d, f, who, attentive)) mend(d, f);
      stepDrift(d, f, dt);
      let took = false;
      for (const i of holding) {
        if (decided.has(i) || !inWindow(f, stations[i], d.fly)) continue;
        decided.add(i);
        judged ??= !isDragging(d);
        const v = decideRise(f, fly, hatch, isDragging(d), o.rng);
        if (v === 'take') {
          c.rises++;
          // The trout comes up to meet the fly, and a person taps a moment after it starts.
          const meet = meetIn(d, stations[i]);
          const tap = humanTap(o.rng);
          const verdict = judge(tap, tap >= meet ? tap - meet : null);
          if (verdict === 'hooked') c.hooks++;
          else if (verdict === 'early') c.early++;
          else c.late++;
          away[i] = time + d.t + f.spook.awayS;
          took = true;
          break;
        }
        if (v === 'refuse') c.refusals++;
      }
      // The drift is done once the fly has passed the trout it was meant for, or come back to the rod.
      if (took || d.fly.y < stations[target].y - 1.5 || d.fly.y < f.pool.rodYM + 1) break;
    }
    if (judged ?? !d.dragged) c.clean++;
    c.mends += d.mends;
    time += d.t + 1.5;
  }
  c.seconds = time;
  return c;
}
