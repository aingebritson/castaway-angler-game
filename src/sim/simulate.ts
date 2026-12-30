/**
 * Balance simulator core: casts a rig N times at a place and instant, with a
 * bot at the reel, and reports what came up. Used by `npm run sim` and tests.
 */
import type { Content } from '../content/assemble';
import type { Rarity } from '../content/schema';
import { type CatchCtx, type Rig, RETRIEVE_END, RETRIEVE_PER_S, castRange, spoolOf, drawCruiser, fishValue, planWait, resolveBite, rigPower, sightReaction, strikeRate } from './catch';
import { eventRate, eventsFor, takenChance, takersFor, type World } from './events';
import { simulateFight } from './fight';
import { outOfSize } from './limits';
import { makeRng, weighted } from './rng';
import { moonIndex, sunInfo } from './time';
import { castBands, waterLevel, zonesAt, tideAt } from './water';

export interface SimOptions {
  locationId: string;
  rigId: string;
  casts: number;
  at: number;
  seed?: number;
  zoneId?: string;
  deviceTz?: string;
  method?: 'bait' | 'lure' | 'sight';
  /** Fish finder tier carried, 0 for none. */
  finder?: number;
  /** False: ignore water events, as a player who never casts into them would. */
  events?: boolean;
  /** False: a bot that never steers a fish away from cover. */
  steering?: boolean;
}

export interface RarityRow {
  fights: number;
  seconds: number;
  landed: number;
}

export interface SpeciesRow {
  speciesId: string;
  name: string;
  rarity: Rarity;
  bites: number;
  landed: number;
  lost: number;
  meanCm: number;
  maxCm: number;
  meanFightS: number;
}

/**
 * A lure cast to the far edge of a zone's band and brought straight back at the middle of its speed band, as the
 * scene moves it: seconds in this zone, seconds of the whole retrieve, and strikes an hour taken in this zone, per
 * hour of casting and retrieving there, fights aside (decisions entry 133). A zone a lure cannot fish shows here.
 */
export interface LurePass {
  inZoneS: number;
  retrieveS: number;
  strikesPerHour: number;
}

export interface ZoneReport {
  zoneId: string;
  zoneName: string;
  reachable: boolean;
  lure?: LurePass;
  casts: number;
  rows: SpeciesRow[];
  junk: number;
  none: number;
  nibble: number;
  stolen: number;
  fishBites: number;
  rarityShare: Record<Rarity, number>;
  outcomes: { auto: number; fight: number; overmatched: number };
  landRate: number;
  meanWaitS: number;
  meanFightS: number;
  meanCycleS: number;
  coinsPerHour: number;
  /** What the junk netted here sells for, per hour (decisions entry 137): gear counts for nothing, since the market will not buy it. */
  junkCoinsPerHour: number;
  catchesPerHour: number;
  /** Fights by how rare the fish is here, overmatched fish left out. */
  byRarity: Record<Rarity, RarityRow>;
  /** Of the fish landed, the share that fought rather than came in on their own. */
  fightShare: number;
  /** Water events showing over this zone per hour, and the share of casts the bot put into one. */
  eventsPerHour: number;
  inEvent: number;
  /** Fish taken off the line by a predator, per hour and in all. */
  taken: number;
  takenPerHour: number;
  /** Lines cut in cover. */
  cut: number;
}

export interface SimReport {
  locationName: string;
  rigLabel: string;
  /** Where a river region's water stands at this instant; null elsewhere. */
  water: string | null;
  phase: string;
  month: number;
  localTime: string;
  power: number;
  range: number;
  zones: ZoneReport[];
  /** Water events showing anywhere at the location, per hour: what the player sees, whichever zone they fish. */
  eventsPerHour: number;
}

export function rigFromPreset(content: Content, rigId: string): Rig {
  const p = content.rigs[rigId];
  if (!p) throw new Error(`Unknown rig "${rigId}". Known: ${Object.keys(content.rigs).join(', ')}`);
  const g = (id?: string) => (id ? content.items[id] ?? null : null);
  return {
    rod: content.items[p.rod], line: content.items[p.line], reel: g(p.reel), hook: g(p.hook), bait: g(p.bait), lure: g(p.lure),
    float: g(p.float), sinker: g(p.sinker), method: p.method === 'sight' ? (p.lure ? 'lure' : 'bait') : p.method,
  };
}

/**
 * What a piece of junk fetches at market, on average, as `gain` in state/camp.ts turns it: an empty bottle leaves
 * a piece of sea glass, a waterlogged crate three things off the wrack line. Gear fetches nothing; the market will
 * not buy it. An expectation, so it draws nothing from the random stream and the fish come out the same.
 */
export function junkValue(content: Content, itemId: string): number {
  const sale = (id: string) => {
    const it = content.items[id];
    return it?.value != null && (it.kind === 'goods' || it.kind === 'material') ? it.value : 0;
  };
  if (itemId === 'message-bottle') return sale('sea-glass');
  if (itemId === 'crate') {
    const wrack = (content.junk['beach-wrack']?.entries ?? []).filter((e) => e.item !== 'message-bottle');
    const w = wrack.reduce((n, e) => n + e.weight, 0);
    return w ? (3 * wrack.reduce((n, e) => n + e.weight * sale(e.item), 0)) / w : 0;
  }
  return sale(itemId);
}

/** Seconds spent on casting, the reveal card and re-baiting, per cast. */
const OVERHEAD_S = 9;

export function runSim(content: Content, opts: SimOptions): SimReport {
  const loc = content.locations[opts.locationId];
  if (!loc) throw new Error(`Unknown location "${opts.locationId}". Known: ${Object.keys(content.locations).join(', ')}`);
  const rig = rigFromPreset(content, opts.rigId);
  const preset = content.rigs[opts.rigId];
  const method = opts.method ?? preset.method;
  const sun = sunInfo(opts.at, loc, opts.deviceTz ?? loc.solarTz ?? 'UTC', content.balance);
  const b = content.balance;
  const range = castRange(rig);
  const water = waterLevel(content, loc.regionId, sun.local.month);
  const season: World = { phase: sun.phase, month: sun.local.month, water, moon: moonIndex(opts.at), tide: tideAt(content, loc.id, opts.at)?.state ?? null, local: sun.local };
  const zones = zonesAt(loc, water, season).filter((z) => z.cast && (!opts.zoneId || z.id === opts.zoneId));
  const bands = castBands(zonesAt(loc, water, season));
  const reports: ZoneReport[] = [];

  for (const [zi, zone] of zones.entries()) {
    const rng = makeRng((opts.seed ?? 1) + zi * 7919);
    const band = bands.find((x) => x.zone.id === zone.id);
    const reachable = range >= (band?.from ?? zone.minCastRange);
    const ctx: CatchCtx = {
      content, locationId: loc.id, zoneId: zone.id, phase: sun.phase, month: sun.local.month, local: sun.local, rig,
      method: method === 'sight' ? 'sight' : rig.method, moon: moonIndex(opts.at), tide: season.tide, finder: opts.finder ?? 0,
    };
    const world = season;
    // A bot that reads the water casts into an event whenever one is showing.
    const events = opts.events === false ? [] : eventsFor(loc, zone.id, world);
    const rates = events.map((e) => ({ e, ...eventRate(e) }));
    const anyShare = 1 - rates.reduce((p, r) => p * (1 - r.share), 1);
    let inEvent = 0;
    const byRarity: Record<Rarity, RarityRow> = { common: { fights: 0, seconds: 0, landed: 0 }, uncommon: { fights: 0, seconds: 0, landed: 0 }, rare: { fights: 0, seconds: 0, landed: 0 }, epic: { fights: 0, seconds: 0, landed: 0 } };
    let fightLanded = 0;
    let taken = 0;
    const legal = Object.fromEntries((content.regions[loc.regionId]?.sizes ?? []).map((l) => [l.speciesId, l]));
    let cut = 0;
    const rows = new Map<string, SpeciesRow & { sumCm: number; sumFight: number; fights: number }>();
    const rep: ZoneReport = {
      zoneId: zone.id, zoneName: zone.name, reachable, casts: reachable ? opts.casts : 0, rows: [], junk: 0, none: 0, nibble: 0, stolen: 0,
      fishBites: 0, rarityShare: { common: 0, uncommon: 0, rare: 0, epic: 0 }, outcomes: { auto: 0, fight: 0, overmatched: 0 },
      landRate: 0, meanWaitS: 0, meanFightS: 0, meanCycleS: 0, coinsPerHour: 0, junkCoinsPerHour: 0, catchesPerHour: 0,
      byRarity: { common: { fights: 0, seconds: 0, landed: 0 }, uncommon: { fights: 0, seconds: 0, landed: 0 }, rare: { fights: 0, seconds: 0, landed: 0 }, epic: { fights: 0, seconds: 0, landed: 0 } },
      fightShare: 0, eventsPerHour: 0, inEvent: 0, taken: 0, takenPerHour: 0, cut: 0,
    };
    const lureBand = rig.method === 'lure' ? rig.lure?.lure?.speedBand : undefined;
    if (reachable && band && lureBand) {
      // Down a hole a lure is always let out the same way, however far the rod casts (decisions entry 153).
      const far = zone.hole ? content.balance.hole.depth : Math.min(band.to, range);
      const v = RETRIEVE_PER_S * (lureBand[0] + lureBand[1]) / 2;
      const inZoneS = Math.max(0, far - Math.max(band.from, RETRIEVE_END)) / v;
      const retrieveS = Math.max(0, far - RETRIEVE_END) / v;
      const flightS = 0.5 + 0.35 * far;
      rep.lure = { inZoneS, retrieveS, strikesPerHour: (strikeRate(ctx) * 0.66 * inZoneS * 3600) / Math.max(1, retrieveS + flightS) };
    }
    let waitTotal = 0;
    let fightTotal = 0;
    let fights = 0;
    let landed = 0;
    let coins = 0;
    let junkCoins = 0;
    for (let i = 0; reachable && i < opts.casts; i++) {
      let bite;
      ctx.boost = undefined;
      if (rates.length && rng.next() < anyShare) {
        ctx.boost = weighted(rng, rates, (r) => r.share)!.e.boost;
        inEvent++;
      }
      if (method === 'sight') {
        // Sight casting: a cruiser is spotted, the cast is assumed good, the fish decides.
        waitTotal += 12;
        const fish = drawCruiser(ctx, rng);
        if (!fish) { rep.none++; continue; }
        const r = sightReaction(ctx, fish, rng);
        if (r.kind === 'refuse') { rep.nibble++; continue; }
        bite = r.bite;
      } else if (rig.method === 'lure') {
        // One retrieve, worked inside the lure's speed band about two thirds of the time.
        const retrieveS = 4 + 8 * Math.min(1, zone.minCastRange + 0.25);
        const tStrike = -Math.log(1 - rng.next()) / Math.max(1e-6, strikeRate(ctx) * 0.66);
        waitTotal += Math.min(retrieveS, tStrike);
        if (tStrike > retrieveS) { rep.none++; continue; }
        bite = resolveBite(ctx, rng);
      } else {
        const plan = planWait(ctx, rng);
        waitTotal += plan.waitS;
        bite = resolveBite(ctx, rng);
      }
      if (bite.kind === 'junk') {
        rep.junk++;
        junkCoins += junkValue(content, bite.itemId);
        continue;
      }
      if (bite.kind === 'none') { rep.none++; continue; }
      if (bite.kind === 'nibble') { rep.nibble++; continue; }
      if (bite.kind === 'stolen') { rep.stolen++; continue; }
      const sp = content.species[bite.speciesId];
      const occ = (content.occByLocation[loc.id] ?? []).find((o) => o.speciesId === sp.id && o.zones.includes(zone.id))!;
      rep.fishBites++;
      rep.rarityShare[occ.rarity]++;
      rep.outcomes[bite.outcome]++;
      let row = rows.get(sp.id);
      if (!row) {
        row = { speciesId: sp.id, name: sp.commonName, rarity: occ.rarity, bites: 0, landed: 0, lost: 0, meanCm: 0, maxCm: 0, meanFightS: 0, sumCm: 0, sumFight: 0, fights: 0 };
        rows.set(sp.id, row);
      }
      row.bites++;
      row.sumCm += bite.lengthCm;
      row.maxCm = Math.max(row.maxCm, bite.lengthCm);
      let won = true;
      let secs = b.fight.autoLandS;
      if (bite.outcome !== 'auto') {
        const res = simulateFight({
          species: sp, ratio: bite.ratio, startDist: Math.min(1, zone.minCastRange + 0.2), greenBonus: rig.reel?.reel?.greenBonus ?? 0, capacity: spoolOf(rig),
          structure: zone.structure,
        }, rng, b, 240, opts.steering !== false);
        won = res.outcome === 'landed';
        if (res.outcome === 'cut') cut++;
        secs = res.seconds;
        fights++;
        fightTotal += secs;
        row.fights++;
        row.sumFight += secs;
        if (bite.outcome === 'fight') {
          const r = byRarity[bite.rarity ?? 'common'];
          r.fights++;
          r.seconds += secs;
          if (won) r.landed++;
        }
      }
      // A predator hunting here may take the fish before it is in.
      if (won) {
        const takers = takersFor(loc, zone.id, sun.phase, bite.lengthCm, sp.id, world);
        const p = takenChance(takers, secs);
        if (takers.length && rng.next() < p) {
          won = false;
          taken++;
        }
      }
      if (won && bite.outcome !== 'auto') fightLanded++;
      if (won) {
        row.landed++;
        landed++;
        // One outside the region's legal sizes goes back unpaid. (One over a place's own limit has always been counted here, and is left so.)
        if (!sp.conservation.releaseOnly && !(legal[sp.id] && outOfSize(legal[sp.id], bite.lengthCm))) coins += fishValue(sp, bite.grade, b);
      } else row.lost++;
    }
    const totalS = waitTotal + fightTotal + rep.casts * OVERHEAD_S;
    rep.rows = [...rows.values()]
      .map(({ sumCm, sumFight, fights: f, ...r }) => ({ ...r, meanCm: r.bites ? sumCm / r.bites : 0, meanFightS: f ? sumFight / f : 0 }))
      .sort((a, c) => c.bites - a.bites);
    for (const k of Object.keys(rep.rarityShare) as Rarity[]) rep.rarityShare[k] = rep.fishBites ? rep.rarityShare[k] / rep.fishBites : 0;
    rep.landRate = rep.fishBites ? landed / rep.fishBites : 0;
    rep.meanWaitS = rep.casts ? waitTotal / rep.casts : 0;
    rep.meanFightS = fights ? fightTotal / fights : 0;
    rep.meanCycleS = rep.casts ? totalS / rep.casts : 0;
    rep.coinsPerHour = totalS ? (coins / totalS) * 3600 : 0;
    rep.junkCoinsPerHour = totalS ? (junkCoins / totalS) * 3600 : 0;
    rep.catchesPerHour = totalS ? (landed / totalS) * 3600 : 0;
    rep.byRarity = byRarity;
    rep.fightShare = landed ? fightLanded / landed : 0;
    rep.eventsPerHour = rates.reduce((n, r) => n + r.perHour, 0);
    rep.inEvent = rep.casts ? inEvent / rep.casts : 0;
    rep.taken = taken;
    rep.takenPerHour = totalS ? (taken / totalS) * 3600 : 0;
    rep.cut = cut;
    reports.push(rep);
  }
  const hh = String(sun.local.hour).padStart(2, '0');
  const mm = String(sun.local.minute).padStart(2, '0');
  return {
    locationName: loc.name, rigLabel: preset.label, water, phase: sun.phase, month: sun.local.month, localTime: `${sun.local.dayKey} ${hh}:${mm}`,
    power: rigPower(rig), range, zones: reports,
    eventsPerHour: opts.events === false ? 0 : zonesAt(loc, water, season).reduce((n, z) => n + eventsFor(loc, z.id, season).reduce((m, e) => m + eventRate(e).perHour, 0), 0),
  };
}
