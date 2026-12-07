import { describe, expect, it } from 'vitest';
import type { Content } from '../src/content/assemble';
import { loadContentNode } from '../src/content/loadNode';
import type { Run } from '../src/content/schema';
import { presenceWeight } from '../src/sim/catch';
import { inDates, inHours, whenWorld } from '../src/sim/events';
import { countsFor, runCount, runLevel, runShape, runStage, runYear, runWeight } from '../src/sim/runs';
import { dayOfYear, localTime, mmddDay } from '../src/sim/time';

const { content } = loadContentNode();

const sockeye: Run = {
  id: 'test-sockeye', name: 'late-run sockeye', speciesId: 'x', locationId: 'x', zones: ['x'],
  start: '07-05', peak: '07-25', end: '08-25', height: 4, count: { peak: 60000, label: 'sockeye', slot: 'reds' }, fishable: true,
  sources: [{ title: 't', url: 'https://example.com', accessed: '2026-12-07', supports: 't' }] as Run['sources'],
};
const pinks: Run = { ...sockeye, id: 'test-pinks', oddYears: 0.25, count: undefined };

describe('the calendar', () => {
  it('days of the year ignore 29 February, so a date is the same day every year', () => {
    expect(mmddDay('01-01')).toBe(1);
    expect(mmddDay('03-01')).toBe(60);
    expect(mmddDay('12-31')).toBe(365);
    expect(dayOfYear(1, 29)).toBe(dayOfYear(1, 28));
  });

  it('local time knows its weekday', () => {
    // 7 December 2026 is a Monday in Alaska.
    const t = localTime(Date.parse('2026-12-07T20:00:00Z'), 'America/Anchorage');
    expect(t.weekday).toBe(1);
    expect(t.dayOfYear).toBe(mmddDay('12-07'));
  });

  it('date windows run over the new year, and hour windows past midnight', () => {
    expect(inDates(mmddDay('01-10'), '12-15', '03-20')).toBe(true);
    expect(inDates(mmddDay('06-10'), '12-15', '03-20')).toBe(false);
    expect(inDates(mmddDay('07-16'), '07-16', '10-31')).toBe(true);
    expect(inHours(1, 0, 3)).toBe(true);
    expect(inHours(3, 0, 3)).toBe(false);
    expect(inHours(23, 22, 2)).toBe(true);
  });

  it('date, weekday and hour conditions need the local clock', () => {
    const local = localTime(Date.parse('2027-06-16T09:30:00Z'), 'America/Anchorage'); // a Wednesday, 01:30
    const w = { phase: 'night' as const, month: 5, water: null, moon: 0, local };
    expect(whenWorld([[{ type: 'weekday', days: [3] }]], w)).toBe(true);
    expect(whenWorld([[{ type: 'hours', from: 0, to: 3 }, { type: 'date', from: '06-01', to: '06-30' }]], w)).toBe(true);
    expect(whenWorld([[{ type: 'weekday', days: [3] }]], { ...w, local: undefined })).toBe(false);
  });
});

describe('a run', () => {
  it('is nothing outside its days, builds to its peak and fades', () => {
    expect(runShape(sockeye, mmddDay('07-04'))).toBe(0);
    expect(runShape(sockeye, mmddDay('08-26'))).toBe(0);
    expect(runShape(sockeye, mmddDay('07-25'))).toBe(1);
    const up = ['07-06', '07-12', '07-18', '07-24'].map((d) => runShape(sockeye, mmddDay(d)));
    for (let i = 1; i < up.length; i++) expect(up[i]).toBeGreaterThan(up[i - 1]);
    expect(runShape(sockeye, mmddDay('08-10'))).toBeGreaterThan(runShape(sockeye, mmddDay('08-20')));
  });

  it('each year draws its own strength and timing, the same for everyone', () => {
    const years = Array.from({ length: 40 }, (_, i) => runYear(sockeye, 2000 + i));
    expect(runYear(sockeye, 2027)).toEqual(runYear(sockeye, 2027));
    for (const y of years) {
      expect(y.strength).toBeGreaterThanOrEqual(0.6);
      expect(y.strength).toBeLessThanOrEqual(1.4);
      expect(Math.abs(y.shift)).toBeLessThanOrEqual(5);
    }
    expect(new Set(years.map((y) => y.shift)).size).toBeGreaterThan(3);
  });

  it('pinks run strong in even years', () => {
    let even = 0;
    let odd = 0;
    for (let y = 2000; y < 2040; y++) (y % 2 ? (odd += runYear(pinks, y).strength) : (even += runYear(pinks, y).strength));
    expect(odd).toBeLessThan(even * 0.4);
  });

  it('the count is the same for everyone on a day, nothing outside the run, and tens of thousands at the peak', () => {
    const day = mmddDay('07-25');
    expect(runCount(sockeye, 2027, day)).toBe(runCount(sockeye, 2027, day));
    expect(runCount(sockeye, 2027, mmddDay('06-01'))).toBe(0);
    expect(runCount(pinks, 2027, day)).toBeNull();
    const peaks = Array.from({ length: 30 }, (_, i) => runCount(sockeye, 2000 + i, day)!);
    const mean = peaks.reduce((a, b) => a + b, 0) / peaks.length;
    expect(mean).toBeGreaterThan(40000);
    expect(mean).toBeLessThan(80000);
  });

  it('says where it stands', () => {
    const y = runYear(sockeye, 2027);
    expect(runStage(sockeye, 2027, mmddDay('07-25') + y.shift)).toBe('peak');
    expect(runStage(sockeye, 2027, mmddDay('07-08') + y.shift)).toBe('building');
    expect(runStage(sockeye, 2027, mmddDay('08-22') + y.shift)).toBe('fading');
    expect(runStage(sockeye, 2027, mmddDay('01-01'))).toBeNull();
  });
});

describe('a run brings its fish to its zones, and only there', () => {
  const occ = content.occByLocation['town-pier'][0];
  const [zone, other] = [occ.zones[0], content.locations['town-pier'].zones.find((z) => !occ.zones.includes(z.id) || z.id !== occ.zones[0])!.id];
  const run: Run = { ...sockeye, id: 'pier-run', speciesId: occ.speciesId, locationId: 'town-pier', zones: [zone], count: undefined };
  const region = content.regions['belize-cayes'];
  const withRun: Content = { ...content, regions: { ...content.regions, 'belize-cayes': { ...region, runs: [run] } } };
  const at = (mmdd: string) => localTime(Date.parse(`2027-${mmdd}T18:00:00Z`), 'America/Belize');
  const ctx = (mmdd: string, zoneId: string) => ({ content: withRun, phase: 'day' as const, month: at(mmdd).month, local: at(mmdd), zoneId });

  it('in its days the run sets the weight, outside them the fish is gone from the zone', () => {
    const peak = presenceWeight(occ, ctx('07-25', zone));
    const base = withRun.balance.rarityWeights[occ.rarity] * occ.phaseMod.day;
    expect(peak).toBeCloseTo(base * run.height * runLevel(run, 2027, mmddDay('07-25')));
    expect(presenceWeight(occ, ctx('03-01', zone))).toBe(0);
    expect(runWeight(withRun, 'town-pier', zone, occ.speciesId, 2027, mmddDay('03-01'))).toBe(0);
  });

  it('other zones, and a world without a date, keep the occurrence’s months', () => {
    const month = at('03-01').month;
    const plain = withRun.balance.rarityWeights[occ.rarity] * occ.phaseMod.day * occ.monthMod[month];
    if (other !== zone) expect(presenceWeight(occ, ctx('03-01', other))).toBeCloseTo(plain);
    expect(presenceWeight(occ, { content: withRun, phase: 'day', month, zoneId: zone })).toBeCloseTo(plain);
  });

  it('a closed run is counted but never bites', () => {
    const closed: Run = { ...run, id: 'closed', fishable: false, count: { peak: 900, label: 'large kings', slot: 'kings' } };
    const c2: Content = { ...content, regions: { ...content.regions, 'belize-cayes': { ...region, runs: [closed] } } };
    expect(runWeight(c2, 'town-pier', zone, occ.speciesId, 2027, mmddDay('07-25'))).toBeNull();
    expect(countsFor(c2, 'belize-cayes', 2027, mmddDay('07-25'))[0].count).toBeGreaterThan(0);
  });
});

describe('the count in the daily word', () => {
  it('reads yesterday’s figure for each counted run, as posted, and leaves out runs not passing', async () => {
    const { countSlots } = await import('../src/state/daily');
    const kings: Run = { ...sockeye, id: 'kings', start: '07-01', peak: '07-22', end: '08-15', count: { peak: 900, label: 'large kings', slot: 'kings' }, fishable: false };
    const region = content.regions['belize-cayes'];
    const c: Content = { ...content, regions: { ...content.regions, 'belize-cayes': { ...region, runs: [sockeye, kings] } } };
    const day = mmddDay('07-26');
    const slots = countSlots(c, 'belize-cayes', 2027, day);
    expect(slots.reds).toBe(runCount(sockeye, 2027, day - 1)!.toLocaleString('en-US'));
    expect(slots.kings).toMatch(/^\d{1,3}(,\d{3})?$/);
    expect(countSlots(c, 'belize-cayes', 2027, mmddDay('01-15'))).toEqual({});
  });
});
