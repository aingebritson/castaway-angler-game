import { describe, expect, it } from 'vitest';
import { WATER } from '../src/content/schema';
import { COOKTOWN_TIDE, longestWaits, tideHeight, tideRate, tideReader, tideTurns } from '../src/sim/tide';

const HOUR = 3600e3, DAY = 24 * HOUR, MIN = 60e3;
/** An instant on Queensland's clock, which is ten hours ahead of UTC all year. */
const qld = (iso: string) => Date.parse(`${iso}:00+10:00`);
const rms = (a: number[]) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);

/**
 * Whole days from "2026 Queensland Tide Predictions, Cairns to Cooktown"
 * (Maritime Safety Queensland and the Bureau of Meteorology, CC BY 4.0):
 * every high and low at Cooktown, metres above its lowest tide. Ordinary days,
 * the biggest tides, and days when the sea moves little. Left out: the few
 * days a year when it stands almost level for half a day (18 August is one)
 * and the fitted turn can be hours from the printed one. The heights still
 * agree then, which the next test checks.
 */
const BOOK: [string, string][] = [
  ['01-01', '01:00 0.33, 07:46 2.91, 14:01 1.07, 19:20 2.14'],
  ['01-09', '02:05 1.61, 07:02 1.40, 14:08 2.15, 21:57 1.22'],
  ['02-09', '06:28 2.06, 13:56 1.60, 16:52 1.65, 23:18 1.25'],
  ['02-17', '02:30 0.52, 09:07 2.90, 15:24 1.04, 20:54 2.30'],
  ['03-19', '02:40 0.65, 08:57 2.92, 15:15 0.72, 21:16 2.63'],
  ['04-25', '05:19 2.77, 12:04 0.97, 17:49 2.06, 23:31 1.01'],
  ['05-17', '03:11 1.07, 08:36 2.32, 15:02 0.32, 21:48 3.03'],
  ['06-22', '03:47 2.27, 10:51 0.99, 17:27 1.96, 22:51 1.45'],
  ['07-14', '03:15 0.89, 08:36 2.13, 14:49 0.13, 21:33 3.17'],
  ['09-09', '01:58 0.68, 07:36 2.28, 13:40 0.27, 20:08 3.04'],
  ['10-26', '02:20 0.38, 08:45 2.64, 14:45 0.92, 20:25 2.35'],
  ['11-25', '02:36 0.22, 09:25 2.90, 15:43 1.08, 20:53 2.04'],
  ['12-24', '02:30 0.14, 09:20 3.11, 15:44 0.99, 20:59 2.10'],
];

describe('the tide at Cooktown against the published tables', () => {
  it('has every high and low of the sampled days, close in time and height', () => {
    const minutes: number[] = [], cm: number[] = [];
    for (const [day, row] of BOOK) {
      const book = row.split(', ').map((e) => ({ at: qld(`2026-${day}T${e.slice(0, 5)}`), m: Number(e.slice(6)) }));
      book.forEach((b, i) => {
        const high = b.m > (book[i - 1] ?? book[i + 1]).m;
        const near = tideTurns(COOKTOWN_TIDE, b.at - 2 * HOUR, b.at + 2 * HOUR).filter((t) => t.high === high);
        expect(near, `${day} ${b.m} m`).toHaveLength(1);
        minutes.push((near[0].at - b.at) / MIN);
        cm.push((near[0].m - b.m) * 100);
      });
    }
    // Over the whole year the fit misses by 7 minutes typically and 8 cm.
    expect(rms(minutes)).toBeLessThan(20);
    expect(rms(cm)).toBeLessThan(10);
  });

  it('has the height right on a day when the sea hardly turns', () => {
    for (const [when, m] of [['06:59', 1.17], ['16:15', 1.78]] as const) {
      expect(Math.abs(tideHeight(COOKTOWN_TIDE, qld(`2026-08-18T${when}`)) - m)).toBeLessThan(0.2);
    }
  });

  it('agrees with Cairns\' king tides, scaled to Cooktown', () => {
    // Cairns Regional Council's notices for 2026: Cooktown's heights are 0.92 of these, about a quarter of an hour sooner.
    const cairns: [string, number][] = [['01-01T08:00', 3.14], ['01-02T08:45', 3.31], ['01-03T09:30', 3.4], ['01-16T08:35', 2.83], ['01-31T08:33', 3.42], ['02-01T09:17', 3.48]];
    const minutes: number[] = [], cm: number[] = [];
    for (const [when, m] of cairns) {
      const at = qld(`2026-${when}`);
      const high = tideTurns(COOKTOWN_TIDE, at - 3 * HOUR, at + 3 * HOUR).find((t) => t.high)!;
      minutes.push((high.at - (at - 14 * MIN)) / MIN);
      cm.push((high.m - m * 0.92) * 100);
    }
    expect(rms(minutes)).toBeLessThan(15);
    expect(rms(cm)).toBeLessThan(10);
  });

  it('gives the published average levels of its big and small tides', () => {
    const size = (w: string) => COOKTOWN_TIDE.waves.find((x) => x.wave === w)!.m;
    const { mean } = COOKTOWN_TIDE;
    const levels = [mean + size('M2') + size('S2'), mean + size('M2') - size('S2'), mean - size('M2') + size('S2'), mean - size('M2') - size('S2')];
    [2.45, 1.82, 1.38, 0.75].forEach((published, i) => expect(Math.abs(levels[i] - published)).toBeLessThan(0.1));
  });
});

describe('reading the water', () => {
  const read = tideReader(COOKTOWN_TIDE);

  it('goes low, rising, high, falling, in that order, all year', () => {
    let was = read(qld('2027-01-01T00:00')).state;
    let changes = 0;
    for (let at = qld('2027-01-01T00:00'); at < qld('2028-01-01T00:00'); at += 10 * MIN) {
      const { state } = read(at);
      if (state === was) continue;
      expect(state, new Date(at).toISOString()).toBe(WATER[(WATER.indexOf(was) + 1) % 4]);
      was = state;
      changes++;
    }
    expect(changes).toBeGreaterThan(365 * 7);
  });

  it('shows every water on every day, for a fair share of it', () => {
    const share = { low: 0, rising: 0, high: 0, falling: 0 };
    let looks = 0;
    for (let d = 0; d < 365; d++) {
      const seen = new Set<string>();
      for (let t = 0; t < 25 * HOUR; t += 15 * MIN) {
        const { state } = read(qld('2027-01-01T00:00') + d * DAY + t);
        seen.add(state);
        share[state]++;
        looks++;
      }
      expect(seen.size, `day ${d}`).toBe(4);
    }
    for (const s of WATER) expect(share[s] / looks).toBeGreaterThan(0.2);
  });

  it('knows the turns around it', () => {
    // 14 July 2026: low about 14:49, high about 21:33.
    const t = read(qld('2026-07-14T18:00'));
    expect(t.state).toBe('rising');
    expect(t.last.high).toBe(false);
    expect(t.next).toBe(t.nextHigh);
    expect(Math.abs(t.nextHigh.at - qld('2026-07-14T21:33'))).toBeLessThan(15 * MIN);
    expect(t.nextLow.at).toBeGreaterThan(t.nextHigh.at);
    expect(tideRate(COOKTOWN_TIDE, t.next.at)).toBeCloseTo(0, 3);
    expect(t.m).toBe(tideHeight(COOKTOWN_TIDE, qld('2026-07-14T18:00')));
  });

  it('answers the same whatever was asked before', () => {
    const jumpy = tideReader(COOKTOWN_TIDE);
    for (const iso of ['2027-03-01T10:00', '2026-02-09T15:00', '2030-08-08T03:00', '2027-03-01T10:20', '2027-02-27T01:00', '2027-03-12T22:00']) {
      expect(jumpy(qld(iso))).toEqual(tideReader(COOKTOWN_TIDE)(qld(iso)));
    }
  });
});

describe('how long someone who plays an hour a day waits for a water', () => {
  const from = qld('2027-01-01T00:00');
  const read = tideReader(COOKTOWN_TIDE);
  const waits = longestWaits((at) => read(at).state, from, 365);
  const worst = (w: typeof waits, s: (typeof WATER)[number]) => Math.max(...w.map((x) => x.days[s]));
  const typical = (w: typeof waits, s: (typeof WATER)[number]) => w.map((x) => x.days[s]).sort((a, b) => a - b)[12];

  it('is about a fortnight at most hours, and never more than a season', () => {
    for (const s of WATER) {
      expect(typical(waits, s), s).toBeLessThanOrEqual(17);
      expect(worst(waits, s), s).toBeLessThanOrEqual(105);
      expect(waits.filter((x) => x.days[s] > 31).length, s).toBeLessThanOrEqual(4);
    }
  });

  it('would be most of a year, or for ever, against a fixed depth', () => {
    const fixed = longestWaits((at) => {
      const m = tideHeight(COOKTOWN_TIDE, at);
      return m < 0.75 ? 'low' : m > 2.45 ? 'high' : tideRate(COOKTOWN_TIDE, at) > 0 ? 'rising' : 'falling';
    }, from, 365);
    expect(worst(fixed, 'low')).toBeGreaterThan(365);
    expect(typical(fixed, 'low')).toBeGreaterThan(150);
  });
});
