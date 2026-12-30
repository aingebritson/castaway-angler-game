/**
 * The fight model (spec section 4). One control: hold to reel, release to give
 * line. Pure and steppable, so the simulator can fight ten thousand fish.
 */
import type { Balance, LegendPhase, Species, Zone } from '../content/schema';
import { type Rng, clamp, range } from './rng';

export type Archetype = Species['fight']['archetype'];
export type Structure = NonNullable<Zone['structure']>;
export type FightOutcome = 'fighting' | 'landed' | 'snapped' | 'pulled' | 'spooled' | 'cut';

/** Does this fish run for cover when hooked? Bulldogs and divers do unless flagged otherwise; others only when flagged. */
export function seeksCover(species: Species): boolean {
  const f = species.fight;
  return f.seeksCover ?? (f.archetype === 'bulldog' || f.archetype === 'diver');
}

export interface FightState {
  archetype: Archetype;
  /** Fish pull over rig power at full energy. */
  ratio: number;
  /** Seconds of fight the species has in it. */
  stamina: number;
  /** 1 fresh, 0 exhausted. */
  energy: number;
  /** Line out: 0 at the angler's feet, 1 is the end of the spool. */
  dist: number;
  /** 0 slack, 1 breaking strain. */
  tension: number;
  redTime: number;
  slackTime: number;
  elapsed: number;
  /** Current surge multiplier on the fish's pull. */
  surge: number;
  surgeLeft: number;
  nextSurge: number;
  /** A jumper in the air: the line goes slack unless the angler keeps reeling. */
  jumping: boolean;
  /** Bonus to the green band from the reel. */
  greenBonus: number;
  /** Line on the spool, in the same units as `dist`. A bigger reel lets a strong fish run further before it is gone. */
  capacity: number;
  outcome: FightOutcome;
  /** For the renderer: the fish's lateral position, -1..1. */
  side: number;
  sideVel: number;
  /** Cover this fish is running for: -1 left, 1 right, 0 whichever side is nearer. Null in open water or for a fish that does not seek it. */
  cover: { dir: -1 | 0 | 1; pull: number; kind: Structure['kind'] } | null;
  /** Seconds the fish has been in the cover; too long and the line is cut. */
  coverTime: number;
  /** The angler's sideways pull last step, -1..1, for the renderer. */
  steer: number;
  /** A legend's fight in stages (improvement spec 12.4), and the one he is in; null for any other fish. */
  phases: LegendPhase[] | null;
  phaseIx: number;
  /** The water's own cover, for the phases that do not bring their own. */
  baseCover: FightState['cover'];
}

export interface FightSetup {
  species: Species;
  ratio: number;
  /** Where the fish was hooked, 0..1 of cast range. */
  startDist: number;
  greenBonus?: number;
  /** Spool size; 1 without a reel. */
  capacity?: number;
  /** Legendary fish fight on far longer than their kind. */
  staminaMult?: number;
  /** The water's cover, if any: only a fish that seeks it runs for it. */
  structure?: Structure;
  /** A legend's fight phases: a run, jumps, a dive for cover, a second wind. */
  phases?: LegendPhase[];
}

const SURGE: Record<Archetype, { every: [number, number]; length: [number, number]; mult: number }> = {
  runner: { every: [3.5, 6.5], length: [1.6, 2.6], mult: 1.75 },
  diver: { every: [3, 5], length: [1.0, 1.5], mult: 1.55 },
  jumper: { every: [3, 5.5], length: [0.55, 0.8], mult: 1.5 },
  bulldog: { every: [6, 9], length: [1.2, 1.8], mult: 1.25 },
  thrasher: { every: [0.7, 1.5], length: [0.3, 0.45], mult: 1.5 },
  none: { every: [99, 99], length: [0, 0], mult: 1 },
};

/** How close a legend comes, as a share of the line, before his last phase. */
export const LEGEND_HOLD_OFF = 0.22;

/** A cover's name in a sentence, after "the". The edge of water closed to fishing is not something to snag on, so it has its own words. */
export const coverName = (kind: Structure['kind'] | undefined): string => (kind === 'line' ? 'no-fishing line' : kind ?? 'cover');

const coverOf = (st: Structure): NonNullable<FightState['cover']> => ({ dir: st.side === 'left' ? -1 : st.side === 'right' ? 1 : 0, pull: st.pull, kind: st.kind });

export function startFight(setup: FightSetup, rng: Rng): FightState {
  const phases = setup.phases?.length ? setup.phases : null;
  const a = phases ? phases[0].archetype : setup.species.fight.archetype;
  const baseCover = setup.structure && seeksCover(setup.species) ? coverOf(setup.structure) : null;
  return {
    archetype: a,
    ratio: setup.ratio,
    stamina: Math.max(1, setup.species.fight.stamina * (setup.staminaMult ?? 1)),
    energy: 1,
    dist: clamp(0.3 + 0.45 * setup.startDist, 0.2, 0.8),
    tension: 0.3,
    redTime: 0,
    slackTime: 0,
    elapsed: 0,
    surge: 1,
    surgeLeft: 0,
    nextSurge: range(rng, 0.8, SURGE[a].every[0]),
    jumping: false,
    greenBonus: setup.greenBonus ?? 0,
    capacity: setup.capacity ?? 1,
    outcome: 'fighting',
    side: range(rng, -0.3, 0.3),
    sideVel: 0,
    cover: phases?.[0].cover ? coverOf(phases[0].cover) : baseCover,
    coverTime: 0,
    steer: 0,
    phases,
    phaseIx: 0,
    baseCover,
  };
}

/** A legend moves on to his next way of fighting: new rhythm, perhaps cover to make for, perhaps a second wind. */
function enterPhase(s: FightState, ix: number, rng: Rng): void {
  const p = s.phases![ix];
  s.phaseIx = ix;
  s.archetype = p.archetype;
  s.cover = p.cover ? coverOf(p.cover) : s.baseCover;
  s.coverTime = 0;
  if (p.energy != null) s.energy = Math.max(s.energy, p.energy);
  s.surge = 1;
  s.surgeLeft = 0;
  s.jumping = false;
  s.nextSurge = range(rng, 0.3, 1.2);
}

/** Which way the cover lies from the fish right now: -1 left, 1 right, 0 none. */
export function coverDir(s: FightState): number {
  if (!s.cover) return 0;
  return s.cover.dir || (s.side < 0 ? -1 : 1);
}

/** How far into its cover the fish is, 0 (none) to 1 (at the edge). */
export function inCover(s: FightState): number {
  const d = coverDir(s);
  return d ? clamp(s.side * d, 0, 1) : 0;
}

/** The fish's pull right now, relative to rig power. */
export function currentForce(s: FightState, b: Balance): number {
  const f = b.fight;
  const base = s.ratio * (f.tiredFloor + (1 - f.tiredFloor) * s.energy);
  const bulldog = s.archetype === 'bulldog' ? 1.15 : 1;
  return base * s.surge * bulldog;
}

/**
 * Advance the fight by dt seconds. Mutates and returns `s`. `steer` is the
 * thumb sliding sideways while it holds, -1 (left) to 1 (right): it pulls the
 * fish that way, and only while reeling.
 */
export function stepFight(s: FightState, reeling: boolean, dt: number, rng: Rng, b: Balance, steer = 0): FightState {
  if (s.outcome !== 'fighting') return s;
  const f = b.fight;
  s.steer = reeling ? clamp(steer, -1, 1) : 0;
  const shape = SURGE[s.archetype];
  s.elapsed += dt;

  // Surges: each archetype has its own rhythm, which is what makes fish feel different.
  if (s.surgeLeft > 0) {
    s.surgeLeft -= dt;
    if (s.surgeLeft <= 0) {
      s.surge = 1;
      s.jumping = false;
      s.nextSurge = range(rng, shape.every[0], shape.every[1]) * (0.7 + 0.6 * (1 - s.energy));
    }
  } else if (s.energy > 0.08) {
    s.nextSurge -= dt;
    // Divers make one last dive when they see the angler.
    const lastDive = s.archetype === 'diver' && s.dist < 0.22 && s.nextSurge > 0.4 && s.energy > 0.2;
    if (s.nextSurge <= 0 || lastDive) {
      s.surgeLeft = range(rng, shape.length[0], shape.length[1]);
      s.surge = shape.mult * (0.55 + 0.45 * s.energy) + (lastDive ? 0.2 : 0);
      s.surge = Math.max(1, s.surge);
      s.jumping = s.archetype === 'jumper';
      if (lastDive) s.nextSurge = 99;
      // A fish that knows where its cover is runs for it; others go where they like.
      const toward = coverDir(s);
      s.sideVel += toward ? toward * range(rng, 0.6, 1.8) * s.cover!.pull : range(rng, -1.6, 1.6);
    }
  }

  const force = currentForce(s, b);
  const drag = 1 - 0.35 * s.greenBonus; // a smoother reel takes the edge off

  // Tension chases a target set by what the angler and the fish are doing.
  let target: number;
  if (reeling) target = (f.reelBase + f.reelForce * force) * drag * (1 + f.steerStrain * Math.abs(s.steer));
  else target = f.idleForce * force;
  if (s.jumping && !reeling) target = 0; // a jump throws slack
  s.tension += (target - s.tension) * clamp(f.tensionRate * dt, 0, 1);
  if (s.jumping && !reeling) s.tension *= 1 - clamp(6 * dt, 0, 1);
  s.tension = clamp(s.tension, 0, 1.25);

  // Line. A strong fish resists by its strength, a fresh one by its freshness, whichever is more, and comes as
  // it tires. Given slack, a running fish takes line fast; one the rod's match or more takes it steadily; a
  // lesser one that is not running stays where it is while it is fresh.
  const fresh = f.hold * clamp((s.energy - f.holdUntil) / Math.max(0.01, f.holdFrom - f.holdUntil), 0, 1);
  if (reeling) {
    const gain = f.reelSpeed * Math.max(0, 1 - Math.max(0.9 * force, fresh));
    const loss = f.runSpeed * Math.max(0, force - 1) * 1.6;
    s.dist += (loss - gain) * dt;
  } else {
    const pace = s.surge > 1 ? 1.5 : force >= 1 ? 1 : 1 - 0.8 * fresh;
    s.dist += f.runSpeed * force * pace * dt;
  }

  // A legend will not come in before his last stand: however hard he is reeled, he holds off at a distance.
  if (s.phases && s.phaseIx < s.phases.length - 1) s.dist = Math.max(s.dist, LEGEND_HOLD_OFF);

  // The fish tires faster under tension.
  const tireScale = s.archetype === 'bulldog' ? 0.8 : 1;
  s.energy = clamp(s.energy - ((f.drainBase + f.drainTension * Math.min(1, s.tension)) / s.stamina) * tireScale * dt, 0, 1);
  if (s.phases && s.phaseIx < s.phases.length - 1 && s.energy < s.phases[s.phaseIx].until) enterPhase(s, s.phaseIx + 1, rng);

  if (s.tension > f.redAt) s.redTime += dt;
  else s.redTime = Math.max(0, s.redTime - dt * 1.5);
  if (s.tension < f.slackAt) s.slackTime += dt * (s.jumping ? 2.2 : 1);
  else s.slackTime = Math.max(0, s.slackTime - dt * 2);

  // Sideways: the fish wanders, a fish with cover drifts toward it while it has the strength, and the thumb pulls it back.
  const toward = coverDir(s);
  const drift = toward ? toward * s.cover!.pull * f.coverDrift * s.energy : 0;
  s.sideVel += (range(rng, -1, 1) * (0.6 + 2 * s.energy) + drift + s.steer * f.steer - s.side * 1.2 - s.sideVel * 1.5) * dt;
  s.side = clamp(s.side + s.sideVel * dt, -1, 1);
  if (s.cover) {
    if (inCover(s) > f.coverAt) s.coverTime += dt;
    else s.coverTime = Math.max(0, s.coverTime - dt * 1.5);
  }

  if (s.dist <= 0) {
    s.dist = 0;
    s.outcome = 'landed';
  } else if (s.cover && inCover(s) > f.coverAt && rng.next() < dt / f.coverS) s.outcome = 'cut';
  else if (s.redTime >= f.snapS) s.outcome = 'snapped';
  else if (s.slackTime >= f.slackS) s.outcome = 'pulled';
  else if (s.dist >= s.capacity) {
    s.dist = s.capacity;
    s.outcome = 'spooled';
  }
  return s;
}

/** A competent, not perfect, angler: reel until the gauge runs yellow, then ease off. */
export function botReels(s: FightState, b: Balance): boolean {
  if (s.jumping) return true;
  const yellow = b.fight.yellowAt + 0.1 * s.greenBonus;
  // A fish going into its cover is worth a little more strain.
  const room = s.cover && inCover(s) > 0.45 ? 0.16 : 0.1;
  if (s.tension > yellow + room) return false;
  if (s.redTime > 0.5) return false;
  return true;
}

/** The bot's thumb: steer away from the cover once the fish is heading into it. */
export function botSteers(s: FightState): number {
  const d = coverDir(s);
  if (!d) return 0;
  const k = s.side * d;
  return k > 0.25 ? -d * clamp((k - 0.25) * 2.5, 0, 1) : 0;
}

export interface FightResult {
  outcome: FightOutcome;
  seconds: number;
}

/** Run a whole fight with the bot at the reel. `steering` false: a bot that never slides its thumb. */
export function simulateFight(setup: FightSetup, rng: Rng, b: Balance, maxS = 240, steering = true): FightResult {
  const s = startFight(setup, rng);
  const dt = 1 / 30;
  while (s.outcome === 'fighting' && s.elapsed < maxS) stepFight(s, botReels(s, b), dt, rng, b, steering ? botSteers(s) : 0);
  return { outcome: s.outcome === 'fighting' ? 'pulled' : s.outcome, seconds: s.elapsed };
}
