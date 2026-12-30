/**
 * The catch model (spec section 5). One weighted draw over the species that
 * could plausibly be at this spot, in this zone, at this real time, for this rig.
 */
import type { Content } from '../content/assemble';
import type { Balance, ClueDimension, Item, Legendary, Method, Occurrence, Phase, Rarity, Species, WaterLevel } from '../content/schema';
import { closedHere } from './closures';
import { type Rng, chance, clamp, lerp, normCdf, normal, range, weighted } from './rng';
import { runWeight } from './runs';
import type { LocalTime } from './time';

export interface Rig {
  rod: Item;
  line: Item;
  reel: Item | null;
  hook: Item | null;
  bait: Item | null;
  lure: Item | null;
  float: Item | null;
  sinker: Item | null;
  /** What is tied on: bait under a float, or a lure. */
  method: 'bait' | 'lure';
}

export type Grade = 'small' | 'average' | 'large' | 'trophy' | 'record';

export interface CatchCtx {
  content: Content;
  locationId: string;
  zoneId: string;
  phase: Phase;
  /** 0 = January, in the location's calendar. */
  month: number;
  /** The local date, for the runs; without it a run fish keeps to its occurrence's months. */
  local?: LocalTime;
  rig: Rig;
  method: Method;
  /** Night without a light: the float is hard to read. */
  dark?: boolean;
  /** Moon index 0..7, reserved for M4 conditions. */
  moon?: number;
  /** What the tide is doing here, where there is one. */
  tide?: WaterLevel | null;
  /** Best fish finder carried, 0 for none. Some fish are only found where a finder shows them. */
  finder?: number;
  /** A water event the bait is in: the fish it carries are this many times as likely. */
  boost?: Boost;
}

/** What a water event does to the fish under it. */
export interface Boost {
  species?: string[];
  tags?: string[];
  mult: number;
}

/** Is this species one the event carries? */
export function boosted(boost: Boost | undefined, species: Species): boolean {
  if (!boost) return false;
  if (boost.species?.includes(species.id)) return true;
  return !!boost.tags?.some((t) => EVENT_TAGS[t]?.(species));
}

/** Event tags name kinds of fish by what they are, so one event can carry several species. */
export const EVENT_TAGS: Record<string, (sp: Species) => boolean> = {
  jacks: (sp) => sp.family === 'Carangidae',
  mackerels: (sp) => sp.family === 'Scombridae',
  snappers: (sp) => sp.family === 'Lutjanidae',
  grunts: (sp) => sp.family === 'Haemulidae',
  baitfish: (sp) => sp.family === 'Clupeidae' || sp.family === 'Engraulidae',
};

export interface Candidate {
  occ: Occurrence;
  species: Species;
  weight: number;
  affinity: number;
}

export interface FishBite {
  kind: 'fish';
  speciesId: string;
  lengthCm: number;
  weightG: number;
  grade: Grade;
  percentile: number;
  /** Fish pull divided by rig power. */
  ratio: number;
  outcome: 'auto' | 'fight' | 'overmatched';
  hookWindowS: number;
  legendaryId?: string;
  /** Longer than the hook holds: it straightens the hook, whatever the rod. */
  tooBig?: boolean;
  /** How rare it is here: only the commonest fish land on their own. Common when not given. */
  rarity?: Rarity;
  /** Taken with the bait in a water event while it lasted. */
  inEvent?: boolean;
}

export type Bite =
  | FishBite
  | { kind: 'none' } // nothing in the pool wants this rig here and now
  | { kind: 'nibble' } // something big looked and left
  | { kind: 'stolen'; speciesId: string } // a fish too small for the hook took the bait
  | { kind: 'junk'; itemId: string };

export const rigPower = (rig: Rig): number => Math.min(rig.rod.rod?.power ?? 0, rig.line.line?.strength ?? 0);

/** Line on the spool, in fight distance units: a reel lets a strong fish run further before it is gone. */
export const spoolOf = (rig: Rig): number => 1 + 0.6 * (rig.reel?.reel?.capacity ?? 0);

/** A lure at full speed comes in this much of a cast each second; in its band it goes at that fraction of it. */
export const RETRIEVE_PER_S = 0.115;
/** Where a retrieve ends: the lure is at the feet, and comes out of the water. */
export const RETRIEVE_END = 0.035;

export const castRange = (rig: Rig): number => (rig.rod.rod?.range ?? 0) + (rig.sinker?.sinker?.rangeBonus ?? 0);

/** Affinity keys offered by whatever is on the end of the line. */
export function terminalTags(rig: Rig): string[] {
  if (rig.method === 'lure') return rig.lure?.lure ? [rig.lure.lure.type] : [];
  return rig.bait?.bait?.tags ?? [];
}

/** The bait type recorded in the field guide grid. */
export function baitType(rig: Rig): string | null {
  return terminalTags(rig)[0] ?? null;
}

export function sizeShift(rig: Rig): number {
  const terminal = rig.method === 'lure' ? rig.lure?.lure?.sizeShift ?? 0 : rig.bait?.bait?.sizeShift ?? 0;
  return (rig.hook?.hook?.sizeShift ?? 0) + terminal;
}

function affinityFor(occ: Occurrence, ctx: CatchCtx): number {
  const tags = terminalTags(ctx.rig);
  const best = tags.reduce((m, t) => Math.max(m, occ.affinity[t] ?? 0), 0);
  switch (ctx.method) {
    case 'bait':
    case 'lure':
    case 'sight':
      return best;
    case 'trap':
    case 'net':
      return (occ.affinity[ctx.method] ?? 1) * (tags.length ? Math.max(0.5, best) : 0.5);
    case 'hand':
      return 1;
  }
}

/** Presence weight: is the species here now, regardless of what the player offers? */
export function presenceWeight(occ: Occurrence, ctx: PresenceCtx): number {
  const run = ctx.local && ctx.zoneId ? runWeight(ctx.content, occ.locationId, ctx.zoneId, occ.speciesId, ctx.local.year, ctx.local.dayOfYear) : null;
  const tide = (ctx.tide && occ.tideMod?.[ctx.tide]) ?? 1;
  return ctx.content.balance.rarityWeights[occ.rarity] * occ.phaseMod[ctx.phase] * (run ?? occ.monthMod[ctx.month] ?? 1) * tide;
}

/** What presence needs: the place, the hour, the month and the tide, and the date where a run may bring the fish. */
export type PresenceCtx = Pick<CatchCtx, 'content' | 'phase' | 'month' | 'local' | 'tide'> & { zoneId?: string };

/**
 * What a fish finder shows under one zone right now: how many kinds are down
 * there at this hour and month, whatever the rig, and how many of them are
 * not yet in the field guide. Sighting-only animals do not show on a finder.
 */
export function finderReadout(ctx: Pick<CatchCtx, 'content' | 'locationId' | 'zoneId' | 'phase' | 'month' | 'local' | 'tide'>, known: (speciesId: string) => boolean): { kinds: number; unknown: number } {
  const ids = new Set<string>();
  for (const occ of ctx.content.occByLocation[ctx.locationId] ?? []) {
    if (!occ.zones.includes(ctx.zoneId)) continue;
    const sp = ctx.content.species[occ.speciesId];
    if (!sp || sp.kind === 'sighting' || !occ.methods.some((m) => m === 'bait' || m === 'lure' || m === 'sight')) continue;
    if (presenceWeight(occ, ctx) > 0) ids.add(sp.id);
  }
  let unknown = 0;
  for (const id of ids) if (!known(id)) unknown++;
  return { kinds: ids.size, unknown };
}

/** Step 1 and 2: build the pool and weight it. */
export function candidatePool(ctx: CatchCtx): Candidate[] {
  const out: Candidate[] = [];
  if (ctx.content.locations[ctx.locationId]?.zones.find((z) => z.id === ctx.zoneId)?.noFishing) return out;
  const tier = ctx.rig.rod.rod?.tier ?? 0;
  for (const occ of ctx.content.occByLocation[ctx.locationId] ?? []) {
    if (!occ.zones.includes(ctx.zoneId)) continue;
    if (!occ.methods.includes(ctx.method)) continue;
    if (occ.minGear?.rodTier != null && tier < occ.minGear.rodTier) continue;
    if (occ.minGear?.requiresFinder && !(ctx.finder && ctx.finder > 0)) continue;
    const species = ctx.content.species[occ.speciesId];
    if (!species || closedHere(ctx.content, ctx.locationId, occ.speciesId, ctx.local)) continue;
    const affinity = affinityFor(occ, ctx);
    let weight = presenceWeight(occ, ctx) * affinity;
    if (ctx.rig.sinker && occ.affinity.sinker != null) weight *= occ.affinity.sinker;
    if (boosted(ctx.boost, species)) weight *= ctx.boost!.mult;
    if (weight > 0) out.push({ occ, species, weight, affinity });
  }
  return out;
}

export function sizeSigma(species: Species, balance: Balance): number {
  const { common, max } = species.lengthCm;
  return clamp(Math.log((0.9 * max) / common) / balance.size.sigmaZ, balance.size.sigmaMin, balance.size.sigmaMax);
}

/**
 * Right-skewed (log-normal) length with its median at the common length.
 * `shift` moves the roll in sigma units: bigger hooks and baits find bigger fish.
 */
export function rollLength(species: Species, rng: Rng, shift: number, balance: Balance): number {
  const sigma = sizeSigma(species, balance);
  let raw = species.lengthCm.common * Math.exp(sigma * (normal(rng) + shift * balance.size.shiftMult));
  // Nothing grows past the species maximum; the giants crowd just under it.
  if (raw > species.lengthCm.max) raw = species.lengthCm.max * (1 - 0.08 * rng.next());
  return Math.round(clamp(raw, species.lengthCm.min, species.lengthCm.max) * 10) / 10;
}

/** A length for a fish in this place: where only the bigger ones come (the occurrence's `minCm`), a smaller roll is drawn again. */
export function rollLengthHere(species: Species, occ: Pick<Occurrence, 'minCm'>, rng: Rng, shift: number, balance: Balance): number {
  let cm = rollLength(species, rng, shift, balance);
  if (!occ.minCm) return cm;
  for (let i = 0; cm < occ.minCm && i < 12; i++) cm = rollLength(species, rng, shift, balance);
  return Math.max(cm, occ.minCm);
}

/** Where a length sits in the species' baseline distribution, 0..1. */
export function sizePercentile(species: Species, lengthCm: number, balance: Balance): number {
  return normCdf(Math.log(lengthCm / species.lengthCm.common) / sizeSigma(species, balance));
}

/**
 * A record is a fish near the largest of its kind ever recorded, so it can only come from
 * the very top of the species; a trophy is one in thirty or so.
 */
export function gradeFor(percentile: number, balance: Balance, ofMax = 0): Grade {
  const g = balance.size.grades;
  if (ofMax >= g.record) return 'record';
  if (percentile >= g.trophy) return 'trophy';
  if (percentile >= g.large) return 'large';
  if (percentile < g.small) return 'small';
  return 'average';
}

/** W = a * L^b, with a little individual variation in condition. */
export function weightFor(species: Species, lengthCm: number, rng: Rng | null): number {
  if (!species.lengthWeight) return 0;
  const cond = rng ? range(rng, 0.93, 1.07) : 1;
  return Math.round(species.lengthWeight.a * Math.pow(lengthCm, species.lengthWeight.b) * cond);
}

/** How hard a fish pulls, in the same units as rig power. */
export function fishPull(species: Species, weightG: number, balance: Balance): number {
  if (species.fight.archetype === 'none' || weightG <= 0) return 0;
  return species.fight.strengthFactor * Math.pow(weightG / 1000, balance.power.pullExp);
}

/** Step 5: compare a specific fish to the rig. */
export function makeFishBite(ctx: CatchCtx, species: Species, lengthCm: number, weightG: number, rarity: Rarity = 'common'): FishBite {
  const b = ctx.content.balance;
  const power = rigPower(ctx.rig);
  const ratio = power > 0 ? fishPull(species, weightG, b) / power : 99;
  const hook = ctx.rig.method === 'lure' ? null : ctx.rig.hook?.hook;
  const tooBig = !!hook && lengthCm > hook.maxCm;
  // Only the commonest fish come in on their own: anything rarer always fights, if briefly.
  const outcome = ratio > 1 || tooBig ? 'overmatched' : ratio < b.power.autoLandRatio && b.power.autoLandRarities.includes(rarity) ? 'auto' : 'fight';
  const percentile = sizePercentile(species, lengthCm, b);
  let hookWindowS = lerp(b.bite.hookWindowMaxS, b.bite.hookWindowMinS, clamp(ratio, 0, 1));
  hookWindowS *= 1 + (ctx.rig.float?.float?.windowBonus ?? 0);
  if (ctx.dark) hookWindowS *= b.bite.darkWindowMult;
  return {
    kind: 'fish', speciesId: species.id, lengthCm, weightG, grade: gradeFor(percentile, b, lengthCm / species.lengthCm.max), percentile,
    ratio: tooBig ? Math.max(ratio, 1.6) : ratio, outcome, hookWindowS, rarity, ...(tooBig ? { tooBig } : {}),
  };
}

/** Steps 3 to 5 for a blind cast: junk roll, species draw, size roll, rig comparison. */
export function resolveBite(ctx: CatchCtx, rng: Rng): Bite {
  const b = ctx.content.balance;
  const zone = ctx.content.locations[ctx.locationId]?.zones.find((z) => z.id === ctx.zoneId);
  if (zone && chance(rng, zone.junkRate)) {
    const table = ctx.content.junk[zone.junkTable];
    const entry = table ? weighted(rng, table.entries, (e) => e.weight) : null;
    if (entry) return { kind: 'junk', itemId: entry.item };
  }
  const pool = candidatePool(ctx);
  if (!pool.length) return { kind: 'none' };
  const hook = ctx.rig.method === 'lure' ? null : ctx.rig.hook?.hook;
  let tooSmall: string | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const pickd = weighted(rng, pool, (c) => c.weight);
    if (!pickd) return { kind: 'none' };
    const lengthCm = rollLengthHere(pickd.species, pickd.occ, rng, sizeShift(ctx.rig), b);
    // Fish below the hook's window cannot take it; they worry the bait instead.
    if (hook && lengthCm < hook.minCm) {
      tooSmall = pickd.species.id;
      continue;
    }
    const bite = makeFishBite(ctx, pickd.species, lengthCm, weightFor(pickd.species, lengthCm, rng), pickd.occ.rarity);
    // Overmatched fish still bite, at a reduced rate.
    if (bite.outcome === 'overmatched' && !chance(rng, b.bite.overmatchedBiteMult)) {
      tooSmall = null;
      continue;
    }
    return bite;
  }
  return tooSmall ? { kind: 'stolen', speciesId: tooSmall } : { kind: 'nibble' };
}

/** Strikes per second while a lure is worked inside its speed band. */
export function strikeRate(ctx: CatchCtx): number {
  const b = ctx.content.balance.bite;
  const total = candidatePool(ctx).reduce((s, c) => s + c.weight, 0);
  if (total <= 0) return 0;
  return b.lureStrikePerS * clamp(Math.sqrt(total / b.referenceWeight), 0.25, 1.2);
}

export interface WaitPlan {
  waitS: number;
  nibbles: number;
  /** False when nothing in the pool will ever take this rig here and now. */
  active: boolean;
}

/** Busier water bites sooner. */
export function planWait(ctx: CatchCtx, rng: Rng): WaitPlan {
  const b = ctx.content.balance.bite;
  const total = candidatePool(ctx).reduce((s, c) => s + c.weight, 0);
  const activity = clamp(total / b.referenceWeight, 0, 1);
  const base = lerp(b.waitMaxS, b.waitMinS, Math.sqrt(activity));
  return {
    waitS: clamp(base * range(rng, 0.6, 1.3), b.waitMinS, b.waitMaxS),
    nibbles: Math.floor(range(rng, b.nibblesMin, b.nibblesMax + 0.999)),
    active: total > 0,
  };
}

export interface Cruiser {
  speciesId: string;
  lengthCm: number;
  weightG: number;
}

/** A silhouette for a sight zone: who is cruising here now, whatever the rig. */
export function drawCruiser(ctx: Pick<CatchCtx, 'content' | 'locationId' | 'zoneId' | 'phase' | 'month' | 'local' | 'tide'>, rng: Rng, kinds: Array<'sight' | 'sighting'> = ['sight']): Cruiser | null {
  const occs = (ctx.content.occByLocation[ctx.locationId] ?? []).filter((o) => {
    if (!o.zones.includes(ctx.zoneId)) return false;
    const sp = ctx.content.species[o.speciesId];
    if (!sp) return false;
    const isSighting = sp.kind === 'sighting';
    return isSighting ? kinds.includes('sighting') : kinds.includes('sight') && o.methods.includes('sight');
  });
  const occ = weighted(rng, occs, (o) => presenceWeight(o, ctx));
  if (!occ) return null;
  const species = ctx.content.species[occ.speciesId];
  const lengthCm = rollLengthHere(species, occ, rng, 0, ctx.content.balance);
  return { speciesId: species.id, lengthCm, weightG: weightFor(species, lengthCm, rng) };
}

/** Why a sighted fish left the bait: not what it wants, too big a hook, or its kind is closed and not to be taken now. */
export type Refusal = 'bait' | 'small-hook' | 'closed';
export type SightReaction = { kind: 'take'; bite: FishBite } | { kind: 'refuse'; reason: Refusal };

/** A sighted fish has noticed the bait or lure. Does it eat? */
export function sightReaction(ctx: CatchCtx, fish: Cruiser, rng: Rng): SightReaction {
  const species = ctx.content.species[fish.speciesId];
  if (closedHere(ctx.content, ctx.locationId, fish.speciesId, ctx.local)) return { kind: 'refuse', reason: 'closed' };
  const cand = candidatePool({ ...ctx, method: 'sight' }).find((c) => c.species.id === fish.speciesId);
  if (!cand) return { kind: 'refuse', reason: 'bait' };
  // A poor match is sometimes taken; a good match nearly always.
  if (!chance(rng, clamp(cand.affinity, 0, 1) * 0.92 + 0.04)) return { kind: 'refuse', reason: 'bait' };
  const hook = ctx.rig.method === 'lure' ? null : ctx.rig.hook?.hook;
  if (hook && fish.lengthCm < hook.minCm) return { kind: 'refuse', reason: 'small-hook' };
  return { kind: 'take', bite: makeFishBite(ctx, species, fish.lengthCm, fish.weightG, cand.occ.rarity) };
}

/** A creature picked up by hand: same size model, no fight. */
export function resolveHandCatch(ctx: CatchCtx, speciesId: string, rng: Rng): FishBite {
  const species = ctx.content.species[speciesId];
  const lengthCm = rollLength(species, rng, 0, ctx.content.balance);
  const bite = makeFishBite(ctx, species, lengthCm, weightFor(species, lengthCm, rng));
  return { ...bite, outcome: 'auto', ratio: 0 };
}

/** Is what is on the end of the line one of the things he takes? */
export function legendRigMatches(leg: Legendary, rig: Rig): boolean {
  if (!leg.spawn.rig.length) return true;
  const have = new Set([...terminalTags(rig), rig.bait?.id, rig.lure?.id].filter(Boolean) as string[]);
  return leg.spawn.rig.some((r) => have.has(r));
}

/** Does one of a legend's conditions, the one a clue of this dimension tells, hold for this cast? */
export function legendDimensionHolds(leg: Legendary, dim: ClueDimension, ctx: CatchCtx): boolean {
  return dim === 'bait' ? legendRigMatches(leg, ctx.rig) : legendWaterHolds(leg, dim, ctx);
}

/** A legend's conditions that are about the water and the hour, not about what is on the hook. */
export type WaterDimension = Exclude<ClueDimension, 'bait'>;
export const WATER_DIMENSIONS: readonly WaterDimension[] = ['where', 'when', 'season', 'moon', 'tide'];

/** The water and the hour: where a cast goes and when, with no rig. */
export type WaterCtx = Pick<CatchCtx, 'locationId' | 'zoneId' | 'phase' | 'month' | 'moon' | 'tide'>;

/** Does one of his conditions about the water and the hour hold here and now? */
export function legendWaterHolds(leg: Legendary, dim: WaterDimension, ctx: WaterCtx): boolean {
  const s = leg.spawn;
  switch (dim) {
    case 'where':
      return s.locationId === ctx.locationId && s.zone === ctx.zoneId;
    case 'when':
      return !s.phases.length || s.phases.includes(ctx.phase);
    case 'season':
      return !s.months.length || s.months.includes(ctx.month);
    case 'moon':
      return !s.moon || (ctx.moon != null && s.moon.includes(ctx.moon));
    case 'tide':
      return !s.tide || (ctx.tide != null && s.tide.includes(ctx.tide));
  }
}

/**
 * The fish finder's big mark (decisions entry 138): one of these legends could take in this zone right now. His
 * place, his best hour, his best months, his best tide and his moon all hold. His bait is about the rig, not the
 * water, so it doesn't count: the sonar sees him whatever is on the hook. Out of his best months, hours or tide his
 * chance is cut, not nothing, but the finder shows no mark. `legends` are the ones still in the water; the save decides which
 * (`legendsInWater` in `state/legends.ts`). It never says which legend.
 */
export function finderBigMark(legends: Iterable<Legendary>, ctx: WaterCtx): boolean {
  for (const leg of legends) if (WATER_DIMENSIONS.every((d) => legendWaterHolds(leg, d, ctx))) return true;
  return false;
}

/** What must hold for him to take at all: his months, his hour and his tide are only his best (decisions entries 99, 132 and 193). */
const MUST: ClueDimension[] = ['where', 'moon', 'bait'];
/** For one whose moon is only his best (`moonBest`, decisions entry 196). */
const MUST_ANY_MOON = MUST.filter((d) => d !== 'moon');

/** Do all of a legendary's spawn conditions hold for this cast, his best months, hour and tide included? */
export function legendaryActive(leg: Legendary, ctx: CatchCtx): boolean {
  return legendDimensionHolds(leg, 'bait', ctx) && WATER_DIMENSIONS.every((d) => legendDimensionHolds(leg, d, ctx));
}

/**
 * The chance he takes this cast (improvement spec 12.3). Every condition but the season, the time of day and the tide
 * must hold. His months, his hours and his tide are only his best: outside them the chance is cut, never nothing, so
 * no time of day is the only time for him (decisions entry 132), and no tide either (entry 193). His moon must hold too,
 * unless his record says that it is only his best (`moonBest`, entry 196).
 *
 * `casts`: how many casts have been fished for him without him. After the first `climbAfter`, each one raises his
 * chance, more slowly out of his hour, until it is what it would be at his best (decisions entry 146).
 *
 * While his kind is closed he has none at all: nobody may take him, and those casts are not counted for him either.
 */
export function legendChance(leg: Legendary, ctx: CatchCtx, casts = 0): number {
  if (!(leg.spawn.moonBest ? MUST_ANY_MOON : MUST).every((d) => legendDimensionHolds(leg, d, ctx))) return 0;
  if (closedHere(ctx.content, ctx.locationId, leg.speciesId, ctx.local)) return 0;
  const b = ctx.content.balance.legends;
  const best = b.chance[leg.tier === 'named' ? 'named' : ctx.rig.method];
  const hour = legendDimensionHolds(leg, 'when', ctx);
  const season = legendDimensionHolds(leg, 'season', ctx);
  const tide = legendDimensionHolds(leg, 'tide', ctx);
  const moon = legendDimensionHolds(leg, 'moon', ctx);
  const own = best * (season ? 1 : b.offSeasonMult) * (hour ? 1 : b.offPhaseMult) * (tide ? 1 : b.offTideMult) * (moon ? 1 : b.offMoonMult);
  const climbed = b.climb * (hour ? 1 : b.climbOffPhaseMult) * Math.max(0, casts + 1 - b.climbAfter);
  return Math.min(best, own + climbed);
}

export function legendaryBite(leg: Legendary, ctx: CatchCtx): FishBite {
  const species = ctx.content.species[leg.speciesId];
  const bite = makeFishBite(ctx, species, leg.lengthCm, weightFor(species, leg.lengthCm, null), 'epic');
  const ratio = bite.ratio * (leg.fight?.pullMult ?? 1);
  return { ...bite, ratio, outcome: ratio > 1 ? 'overmatched' : 'fight', grade: 'record', percentile: 1, legendaryId: leg.id, hookWindowS: ctx.content.balance.bite.hookWindowMaxS };
}

/** Market price of one fish. */
/** What a fish fetches at market. `fresh`: the share of its price a fresh fish still fetches for its age (`freshMult`); a smoked one keeps its own. */
export function fishValue(species: Species, grade: Grade, balance: Balance, smoked = false, fresh = 1): number {
  return Math.max(1, Math.round(species.baseValue * balance.economy.gradeMult[grade] * (smoked ? balance.economy.smokedMult : fresh)));
}

const HOUR_MS = 3_600_000;

/**
 * How far past fresh a fish is (decisions entry 137): 0 while it fetches full price, `freshHours` after it was
 * caught and `coolerHours` more with a cooler, then 1, 2… for each `stepHours` after, up to the last `stale` step.
 */
export function freshStep(balance: Balance, ageMs: number, cooler: boolean): number {
  const f = balance.economy.freshness;
  const over = ageMs / HOUR_MS - f.freshHours - (cooler ? f.coolerHours : 0);
  if (over < 0) return 0;
  return Math.min(f.stale.length, 1 + Math.floor(over / f.stepHours));
}

/** The share of its full price a fresh fish fetches at this age: 1, then each of `stale` in turn, never nothing. */
export function freshMult(balance: Balance, ageMs: number, cooler: boolean): number {
  const step = freshStep(balance, ageMs, cooler);
  return step === 0 ? 1 : balance.economy.freshness.stale[step - 1];
}

/** How long a fish has left at full price, in ms; 0 once it has gone past fresh. */
export function freshLeftMs(balance: Balance, ageMs: number, cooler: boolean): number {
  const f = balance.economy.freshness;
  return Math.max(0, (f.freshHours + (cooler ? f.coolerHours : 0)) * HOUR_MS - ageMs);
}

/** Vague size words for "one that got away" entries: the player saw a shape, not a tape measure. */
export function sizeClass(lengthCm: number): string {
  if (lengthCm < 25) return 'small';
  if (lengthCm < 50) return 'good-sized';
  if (lengthCm < 90) return 'big';
  if (lengthCm < 140) return 'very big';
  return 'enormous';
}

export function formatWeight(g: number): string {
  if (g <= 0) return '';
  return g < 1000 ? `${Math.round(g)} g` : `${(g / 1000).toFixed(g < 10000 ? 2 : 1)} kg`;
}

export function formatLength(cm: number): string {
  return cm >= 100 ? `${(cm / 100).toFixed(2)} m` : `${cm.toFixed(1)} cm`;
}
