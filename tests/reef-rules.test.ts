/**
 * The pure rules of decisions entry 196: legal sizes, which way the tide is going and the wet it leaves on a pile, the
 * blackboard's lines and the one the rival takes back, a predator that gives warning, and a moon that is only a best.
 */
import { describe, expect, it } from 'vitest';
import type { Blackboard, Taker } from '../src/content/schema';
import { chalked, lineOpen, linesHeld, longer, rivalCm, takeBack, takeBackChoices } from '../src/sim/board';
import { legendChance } from '../src/sim/catch';
import type { CalDay } from '../src/sim/closures';
import { takenChance } from '../src/sim/events';
import { outOfSize, sizeLimits } from '../src/sim/limits';
import { makeRng } from '../src/sim/rng';
import { COOKTOWN_TIDE, tideNow, tideWay, wetMark } from '../src/sim/tide';
import { moonIndex } from '../src/sim/time';
import { catchCtx } from '../src/state/actions';
import { newGame } from '../src/state/state';
import { content, ctxAt, equip } from './helpers';
import { CLOSED_KIND, REEF, REGION, whenTide } from './made-up';
import { BOARD, CUDA, GRAY, TUNA, YELLOWTAIL, wharf } from './made-up-wharf';

const { content: c, issues } = wharf();
const day = (s: string): CalDay => { const [year, month, d] = s.split('-').map(Number); return { year, month: month - 1, day: d }; };
const MIN = 60_000;

it('the made-up wharf passes the content check', () => {
  expect(issues.errors).toEqual([]);
});

describe('legal sizes', () => {
  it('hold everywhere in the region, for their kind alone', () => {
    expect(sizeLimits(c, REEF, YELLOWTAIL)).toEqual({ minCm: 30 });
    expect(sizeLimits(c, 'town-pier', YELLOWTAIL)).toEqual({ minCm: 30 });
    expect(sizeLimits(c, 'rocky-point', YELLOWTAIL)).toEqual({});
    expect(sizeLimits(c, REEF, CUDA)).toEqual({});
  });

  it('stand beside a place’s own limit, and the shorter one holds', () => {
    const both = wharf([], (raw) => {
      for (const o of raw[`occurrences/${REEF}.json`]) if (o.speciesId === CLOSED_KIND) o.keepMaxCm = 60;
    }).content;
    expect(sizeLimits(both, REEF, CLOSED_KIND)).toEqual({ minCm: 35, maxCm: 60 });
    expect(sizeLimits(both, 'patch-reef', CLOSED_KIND)).toEqual({ minCm: 35, maxCm: 80 });
    // Only over the zones the place's own one covers.
    expect(sizeLimits(both, REEF, CLOSED_KIND, 'channel')).toEqual({ minCm: 35, maxCm: 80 });
  });

  it('let a fish of exactly the length be kept', () => {
    const l = { minCm: 35, maxCm: 80 };
    expect([34.9, 35, 80, 80.1].map((n) => outOfSize(l, n))).toEqual([{ under: 35 }, null, null, { over: 80 }]);
    expect(outOfSize({}, 5)).toBeNull();
  });
});

describe('which way the tide is going', () => {
  const start = Date.UTC(2027, 5, 10);

  it('is its slope, whatever its state is called, and nobody can tell near a turn', () => {
    let turning = 0;
    for (let t = start; t < start + 48 * 3600e3; t += 7 * MIN) {
      const now = tideNow(COOKTOWN_TIDE, t);
      const { way, turning: near } = tideWay(now, t, 20);
      if (!near) expect(way).toBe(tideNow(COOKTOWN_TIDE, t + MIN).m > now.m ? 'rising' : 'falling');
      if (near) turning++;
      expect(near).toBe(t - now.last.at <= 20 * MIN || now.next.at - t <= 20 * MIN);
    }
    // Four turns a day or near it, forty minutes each: about a ninth of the time.
    expect(turning / (48 * 60 / 7)).toBeGreaterThan(0.05);
    expect(turning / (48 * 60 / 7)).toBeLessThan(0.2);
  });

  it('shows on a pile: wet above the water while it falls, dry down to it while it rises', () => {
    for (let t = start; t < start + 48 * 3600e3; t += 11 * MIN) {
      const now = tideNow(COOKTOWN_TIDE, t);
      const { way, turning } = tideWay(now, t, 20);
      const mark = wetMark(now, t, 20);
      expect(mark.wet).toBeGreaterThanOrEqual(0);
      expect(mark.wet).toBeLessThanOrEqual(1);
      expect(mark.up).toBeLessThanOrEqual(1);
      if (turning) continue;
      expect(mark.wet).toBe(way === 'falling' ? 1 : 0);
      // As far up as the water has dropped, and never too little to see.
      if (way === 'falling') expect(mark.up).toBeCloseTo(Math.max(0.14, 1 - now.fill), 5);
    }
  });
});

describe('the blackboard', () => {
  const board = BOARD as unknown as Blackboard;
  const line = (sp: string) => board.lines.find((l) => l.speciesId === sp)!;
  const bests = (b: Record<string, number>) => (sp: string): number | undefined => b[sp];
  const JUNE = day('2027-06-10');

  it('is won by a longer fish, as both would be chalked', () => {
    const l = line(YELLOWTAIL);
    expect(longer(l, undefined)).toBe(false);
    expect(longer(l, 50)).toBe(false);
    // 50.04 is chalked as 50.0: no longer than his.
    expect(chalked(50.04)).toBe(50);
    expect(longer(l, 50.04)).toBe(false);
    expect(longer(l, 50.1)).toBe(true);
    const back = { speciesId: YELLOWTAIL, cm: 54 };
    expect(rivalCm(l, back)).toBe(54);
    expect(rivalCm(line(CUDA), back)).toBe(100);
    expect(longer(l, 53, back)).toBe(false);
    expect(longer(l, 54.1, back)).toBe(true);
  });

  it('never gives up the line that never changes hands, or one rubbed out', () => {
    const best = bests({ [YELLOWTAIL]: 60, [TUNA]: 99, [CUDA]: 120 });
    expect(linesHeld(board, best)).toEqual([YELLOWTAIL, CUDA]);
    expect(linesHeld(board, best, { speciesId: YELLOWTAIL, cm: 62 })).toEqual([CUDA]);
    expect(linesHeld(board, best, null, (sp) => sp === CUDA)).toEqual([YELLOWTAIL]);
  });

  it('has a closed kind’s line shut for the season', () => {
    expect(lineOpen(c, REGION, line(CLOSED_KIND), day('2027-12-01'))).toBe(false);
    expect(lineOpen(c, REGION, line(CLOSED_KIND), JUNE)).toBe(true);
    expect(lineOpen(c, REGION, line(TUNA), JUNE)).toBe(false);
  });

  it('loses one to the rival by one to three centimetres, and never past what he may chalk', () => {
    const choices = (b: Record<string, number>, on = JUNE) => takeBackChoices(c, REGION, board, linesHeld(board, bests(b)), bests(b), on);
    expect(choices({ [YELLOWTAIL]: 60 })).toEqual([{ speciesId: YELLOWTAIL, from: 61, to: 63 }]);
    expect(choices({ [YELLOWTAIL]: 60.4 })).toEqual([{ speciesId: YELLOWTAIL, from: 62, to: 63 }]);
    // At the end of what is left to him: 69 has one centimetre in it, 70 has none.
    expect(choices({ [YELLOWTAIL]: 69 })).toEqual([{ speciesId: YELLOWTAIL, from: 70, to: 70 }]);
    expect(choices({ [YELLOWTAIL]: 70 })).toEqual([]);
    // Not one he still holds, and not the one that never changes hands.
    expect(choices({ [YELLOWTAIL]: 40, [TUNA]: 99 })).toEqual([]);
    for (let seed = 1; seed < 60; seed++) {
      const got = takeBack(choices({ [YELLOWTAIL]: 60, [GRAY]: 58.7 }), makeRng(seed))!;
      const best = got.speciesId === YELLOWTAIL ? 60 : 58.7;
      expect(got.cm).toBeGreaterThanOrEqual(best + 1);
      expect(got.cm).toBeLessThanOrEqual(best + 3);
      expect(got.cm).toBeLessThanOrEqual(line(got.speciesId).backCm!);
      expect(Number.isInteger(got.cm)).toBe(true);
    }
    expect(takeBack([], makeRng(1))).toBeNull();
  });

  it('never loses a kind that is closed, or about to close', () => {
    const on = (s: string) => takeBackChoices(c, REGION, board, [CLOSED_KIND], bests({ [CLOSED_KIND]: 65 }), day(s)).length;
    // Closed from 1 November to 31 January.
    expect(on('2027-10-10')).toBe(1);
    expect(on('2027-10-20')).toBe(0);
    expect(on('2027-11-15')).toBe(0);
    expect(on('2028-02-01')).toBe(1);
  });
});

describe('a predator that gives warning', () => {
  const taker = (warnS?: number) => ({ speciesId: CUDA, zones: ['gutter'], preyCm: [10, 50], perS: 0.02, warnS, sources: [] }) as unknown as Taker;

  it('takes only from what is left of a fight after it', () => {
    expect(takenChance([], 20)).toBe(0);
    expect(takenChance([taker()], 20)).toBeCloseTo(1 - 0.98 ** 20, 10);
    expect(takenChance([taker(6)], 20)).toBeCloseTo(1 - 0.98 ** 14, 10);
    expect(takenChance([taker(6)], 5)).toBe(0);
  });
});

describe('a moon that is only his best', () => {
  // The Bishop's own water, bait and hour, on his moon and off it.
  const LEG = 'the-bishop';
  const ctxOn = (moons: (m: number) => boolean) => {
    for (let t = Date.parse('2027-07-01T01:30:00Z'); ; t += 24 * 3600e3) if (moons(moonIndex(t))) {
      const s = equip(newGame(1, t), 'offshore-live');
      s.locationId = content.legendaries[LEG].spawn.locationId;
      return catchCtx(s, ctxAt(t), content.legendaries[LEG].spawn.zone, 'bait')!;
    }
  };
  const his = content.legendaries[LEG].spawn.moon!;
  const on = ctxOn((m) => his.includes(m));
  const off = ctxOn((m) => !his.includes(m));
  const best = { ...content.legendaries[LEG], spawn: { ...content.legendaries[LEG].spawn, moonBest: true as const } };

  it('leaves him a quarter of the chance off it, and changes nothing on it', () => {
    expect(content.balance.legends.offMoonMult).toBe(0.25);
    const full = legendChance(best, on);
    expect(full).toBeGreaterThan(0);
    expect(full).toBe(legendChance(content.legendaries[LEG], on));
    expect(legendChance(best, off)).toBeCloseTo(full * 0.25, 10);
  });

  it('is still a must for those who do not say so', () => {
    expect(legendChance(content.legendaries[LEG], off)).toBe(0);
    for (const l of Object.values(content.legendaries)) expect(l.spawn.moonBest).toBeUndefined();
  });
});

it('whenTide still finds every state, for the tests that lean on it', () => {
  for (const state of ['low', 'rising', 'high', 'falling'] as const) expect(tideNow(COOKTOWN_TIDE, whenTide(state, Date.UTC(2027, 5, 10))).state).toBe(state);
});
