/**
 * Alaska's numbers (research/alaska/fishing.md, the targets for plan step 7): the Hatch Cover's duel,
 * the Spit's events, the bear on the Kenai, the big halibut on the ledge, and the count board's figures.
 */
import { describe, expect, it } from 'vitest';
import { loadContentNode } from '../src/content/loadNode';
import { legendaryBite, rollLength, sizeShift, spoolOf, weightFor } from '../src/sim/catch';
import { simulateFight } from '../src/sim/fight';
import { minutesToSign } from '../src/sim/legends';
import { makeRng } from '../src/sim/rng';
import { countsFor } from '../src/sim/runs';
import { rigFromPreset, runSim } from '../src/sim/simulate';
import { mmddDay } from '../src/sim/time';

const { content } = loadContentNode();
const b = content.balance;
const TZ = 'America/Anchorage';
const HC = content.legendaries['hatch-cover'];
const HALIBUT = content.species['hippoglossus-stenolepis'];

function duel(rigId: string, n = 300) {
  const rig = rigFromPreset(content, rigId);
  const bite = legendaryBite(HC, { content, locationId: 'kachemak-bay', zoneId: 'ledge', phase: 'day', month: 6, rig, method: 'bait', moon: 2 });
  const r = makeRng(9);
  let won = 0;
  let secs = 0;
  for (let i = 0; i < n; i++) {
    const res = simulateFight(
      { species: HALIBUT, ratio: bite.ratio, startDist: 0.8, greenBonus: rig.reel?.reel?.greenBonus ?? 0, capacity: spoolOf(rig), staminaMult: HC.fight?.staminaMult, phases: HC.fight?.phases },
      r, b, 400,
    );
    if (res.outcome === 'landed') {
      won++;
      secs += res.seconds;
    }
  }
  return { rate: won / n, seconds: won ? secs / won : 0, ratio: bite.ratio };
}

describe('the Hatch Cover', () => {
  it('is a real duel on the big-game rig and cannot be landed on the offshore rod', () => {
    const big = duel('alaska-big');
    expect(big.ratio).toBeGreaterThan(1.05);
    expect(big.ratio).toBeLessThan(1.2);
    expect(big.rate).toBeGreaterThan(0.25);
    expect(big.rate).toBeLessThan(0.95);
    expect(big.seconds).toBeGreaterThan(80);
    expect(big.seconds).toBeLessThan(130);
    const offshore = duel('alaska-halibut');
    expect(offshore.rate).toBeLessThan(0.02);
    console.log(`Hatch Cover: ${(big.rate * 100).toFixed(0)}% in ${big.seconds.toFixed(0)} s on big game (ratio ${big.ratio.toFixed(2)}); ${(offshore.rate * 100).toFixed(0)}% on offshore (ratio ${offshore.ratio.toFixed(2)})`);
  });

  it('shows a sign within ten minutes at the ledge in daylight in her season', () => {
    for (const phase of HC.spawn.phases) {
      for (const month of HC.spawn.months) {
        const m = minutesToSign(HC.signs, { phase, month, water: null, moon: HC.spawn.moon?.[0] ?? 0 });
        expect(m, `${phase}, month ${month}`).toBeLessThanOrEqual(10);
      }
    }
  });
});

describe('the ledge halibut', () => {
  it('about one in forty is over 100 kg on the large hook with a big bait', () => {
    const share = (rigId: string) => {
      const rig = rigFromPreset(content, rigId);
      const r = makeRng(3);
      let big = 0;
      const n = 40000;
      for (let i = 0; i < n; i++) if (weightFor(HALIBUT, rollLength(HALIBUT, r, sizeShift(rig), b), null) >= 100_000) big++;
      return big / n;
    };
    const big = share('alaska-big');
    expect(big).toBeGreaterThan(1 / 70);
    expect(big).toBeLessThan(1 / 25);
    expect(share('alaska-arrival')).toBeLessThan(big);
    console.log(`halibut over 100 kg: 1 in ${(1 / big).toFixed(0)} on the big bait, 1 in ${(1 / share('alaska-arrival')).toFixed(0)} on herring`);
  });
});

describe('the Spit and the river', () => {
  it('the Spit shows 20 or more events an hour in summer, in every phase', () => {
    const july = Date.parse('2027-07-25T00:00Z');
    const seen = new Set<string>();
    for (let h = 0; h < 24; h += 0.5) {
      const at = july + h * 3600e3;
      const r = runSim(content, { locationId: 'the-spit', rigId: 'alaska-arrival', casts: 1, at, seed: 2, deviceTz: TZ });
      if (seen.has(r.phase)) continue;
      seen.add(r.phase);
      expect(r.eventsPerHour, `${r.phase}`).toBeGreaterThanOrEqual(20);
    }
    const jan = runSim(content, { locationId: 'the-spit', rigId: 'alaska-arrival', casts: 1, at: Date.parse('2027-01-15T21:00Z'), seed: 2, deviceTz: TZ });
    console.log(`the Spit: ${jan.eventsPerHour.toFixed(1)} events an hour in January (target 8)`);
  });

  it('the bear takes about one fight in fifty on the middle river in summer', () => {
    const z = runSim(content, { locationId: 'kenai-river', rigId: 'alaska-bead', zoneId: 'middle-river', casts: 8000, at: Date.parse('2027-07-25T20:00Z'), seed: 6, deviceTz: TZ }).zones[0];
    const rate = z.taken / z.outcomes.fight;
    expect(rate).toBeGreaterThan(1 / 90);
    expect(rate).toBeLessThan(1 / 30);
    // Bears sleep in winter.
    const winter = runSim(content, { locationId: 'kenai-river', rigId: 'alaska-bead', zoneId: 'middle-river', casts: 2000, at: Date.parse('2027-01-15T21:00Z'), seed: 6, deviceTz: TZ }).zones[0];
    expect(winter.taken).toBe(0);
    console.log(`the bear: 1 fight in ${(1 / rate).toFixed(0)} in July`);
  });

  it('the count board has figures through the summer and none in winter', () => {
    const on = (mmdd: string) => countsFor(content, 'alaska', 2027, mmddDay(mmdd)).filter((x) => x.count > 0).map((x) => x.run.id);
    expect(on('06-15')).toContain('kenai-kings-early');
    expect(on('07-20')).toEqual(expect.arrayContaining(['kenai-kings-late', 'kenai-sockeye']));
    expect(on('01-15')).toEqual([]);
  });
});
