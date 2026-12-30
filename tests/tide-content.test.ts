/** Tides as content (decisions entry 193): figures on a region or a place, and the condition that reads them. All of it in memory: no real place has a tide yet. */
import { describe, expect, it } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import { TIDE_WAVES } from '../src/content/schema';
import { eventsFor } from '../src/sim/events';
import { COOKTOWN_TIDE, WAVE_SPEED, tideReader } from '../src/sim/tide';
import { candidatePool, drawCruiser, finderBigMark, finderReadout, legendChance, legendaryActive } from '../src/sim/catch';
import { rigFromPreset, runSim } from '../src/sim/simulate';
import { formatClock, localTime } from '../src/sim/time';
import { backgroundAt, tideAt } from '../src/sim/water';
import { makeRng } from '../src/sim/rng';
import { catchCtx } from '../src/state/actions';
import { holds, worldAt } from '../src/state/conditions';
import { newGame } from '../src/state/state';
import { closedWater, levelNow, tideLine, tideLines, whyNoCast, zoneLock, zonesNow } from '../src/state/travel';
import { content, ctxAt, equip } from './helpers';
import { FLAT_BACK, REEF, REGION, madeUp, whenTide } from './made-up';

const STATES = ['low', 'rising', 'high', 'falling'] as const;
const HOUR = 3600e3;
const START = Date.UTC(2027, 5, 1);
const read = tideReader(COOKTOWN_TIDE);
/** An instant at each state of Cooktown's tide. */
const at = Object.fromEntries(STATES.map((st) => {
  let t = START;
  while (read(t).state !== st) t += HOUR / 4;
  return [st, t];
})) as Record<(typeof STATES)[number], number>;

/** Patch Reef with Cooktown's tide: the reef top is there but at low water, with a painting and a sight of its own. */
function tidalReef() {
  const c = structuredClone(content);
  const loc = c.locations['patch-reef'];
  loc.tide = structuredClone(COOKTOWN_TIDE);
  const [first, second] = [...loc.zones].filter((z) => z.cast).sort((a, b) => a.minCastRange - b.minCastRange);
  second.when = [[{ type: 'tide', states: ['rising', 'high', 'falling'] }]];
  loc.scene.zoneBackgrounds = { [second.id]: 'covered' };
  loc.events = [{ ...loc.events[0], id: 'on-the-turn', zone: first.id, when: [[{ type: 'tide', states: ['falling'] }]] }];
  return { c, loc, first, second };
}

describe('the tide at a place', () => {
  it('has the same waves in content as in the model', () => {
    expect([...TIDE_WAVES].sort()).toEqual(Object.keys(WAVE_SPEED).sort());
  });

  it('is its own, or its region’s, or none', () => {
    const c = structuredClone(content);
    expect(tideAt(c, 'patch-reef', START)).toBeNull();
    c.regions['belize-cayes'].tide = structuredClone(COOKTOWN_TIDE);
    expect(tideAt(c, 'patch-reef', START)?.state).toBe(read(START).state);
    c.locations['patch-reef'].tide = { mean: 1, from: START, waves: [{ wave: 'M2', m: 1, peak: 0 }] };
    expect(tideAt(c, 'patch-reef', START)?.state).toBe('high');
    expect(tideAt(c, 'the-cut', START)?.state).toBe(read(START).state);
  });

  it('swaps by its figures alone: the twice-a-day part on its own reads differently', () => {
    const c = structuredClone(content);
    const waves = COOKTOWN_TIDE.waves.filter((w) => !['K1', 'O1', 'P1'].includes(w.wave));
    c.locations['patch-reef'].tide = { ...COOKTOWN_TIDE, waves };
    const differ = Array.from({ length: 24 * 14 }, (_, h) => START + h * HOUR).filter((t) => tideAt(c, 'patch-reef', t)!.state !== read(t).state);
    expect(differ.length).toBeGreaterThan(0);
  });
});

describe('the tide condition', () => {
  it.each(STATES)('at %s water, opens zones, turns the painting, brings events and holds for the player', (state) => {
    const { c, loc, second } = tidalReef();
    const ctx = ctxAt(at[state], 'America/Belize', c);
    const open = zonesNow(ctx, loc.id).map((z) => z.id);
    expect(open.includes(second.id)).toBe(state !== 'low');
    expect(backgroundAt(loc, null, open)).toBe(state === 'low' ? loc.scene.background : 'covered');
    const w = worldAt(ctx, loc.id);
    expect(w.tide).toBe(state);
    expect(eventsFor(loc, loc.events[0].zone, w).length).toBe(state === 'falling' ? 1 : 0);
    const s = newGame(1, ctx.now);
    s.locationId = loc.id;
    for (const x of STATES) expect(holds({ type: 'tide', states: [x] }, s, ctx)).toBe(x === state);
  });

  it('never holds where there is no tide', () => {
    const s = newGame(1, START);
    expect(holds({ type: 'tide', states: [...STATES] }, s, ctxAt(START))).toBe(false);
  });
});

describe('fish and the tide', () => {
  const { content: c } = madeUp();
  const loc = c.locations[REEF];
  const ctx = (tide: (typeof STATES)[number] | undefined, zoneId = 'gutter') =>
    ({ content: c, locationId: REEF, zoneId, phase: 'day' as const, month: 5, rig: rigFromPreset(c, 'arrival'), method: 'bait' as const, tide });
  const weight = (tide: (typeof STATES)[number] | undefined) => candidatePool(ctx(tide)).find((x) => x.species.id === 'ocyurus-chrysurus')!.weight;

  it('a kind can be more or less likely by the state, and is never gone', () => {
    const plain = weight(undefined);
    expect(STATES.map((t) => weight(t) / plain)).toEqual([0.5, 1, 1, 2]);
    // A kind with nothing to say of the tide is the same at all of them.
    const other = STATES.map((t) => candidatePool(ctx(t)).find((x) => x.species.id === 'lutjanus-analis')!.weight);
    expect(new Set(other).size).toBe(1);
  });

  it('counts for a sighted fish and for the finder’s count as well', () => {
    const occ = structuredClone(c.occByLocation[REEF].find((o) => o.speciesId === 'ocyurus-chrysurus')!);
    const only = { ...c, occByLocation: { ...c.occByLocation, [REEF]: [{ ...occ, methods: ['sight' as const] }, ...c.occByLocation[REEF].filter((o) => o.speciesId === 'lutjanus-analis')] } };
    const share = (tide: (typeof STATES)[number]) => {
      const rng = makeRng(4);
      return Array.from({ length: 2000 }, () => drawCruiser({ ...ctx(tide), content: only }, rng)!.speciesId).filter((id) => id === occ.speciesId).length / 2000;
    };
    expect(share('falling')).toBeGreaterThan(share('low') * 1.6);
    expect(finderReadout(ctx('low'), () => false).kinds).toBe(2);
  });

  it('reaches the cast, and the simulator, from the place’s own figures', () => {
    for (const state of STATES) {
      const now = whenTide(state, START);
      const s = equip(newGame(1, now), 'arrival');
      s.locationId = REEF;
      expect(catchCtx(s, ctxAt(now, 'America/Belize', c), 'gutter', 'bait')!.tide).toBe(state);
      const sim = runSim(c, { locationId: REEF, rigId: 'arrival', at: now, casts: 50 });
      expect(sim.zones.map((z) => z.zoneId)).toEqual(state === 'low' ? ['gutter'] : ['gutter', 'flat']);
    }
    expect(loc.zones).toHaveLength(3);
  });
});

describe('a legend and the tide', () => {
  const base = Object.values(content.legendaries).find((l) => l.id === 'the-bishop')!;
  const leg = { ...base, spawn: { locationId: 'test-water', zone: 'deep', phases: ['day' as const], months: [5], rig: [], tide: ['falling' as const] } };
  const on = (tide: (typeof STATES)[number] | null, more: object = {}) =>
    ({ content, locationId: 'test-water', zoneId: 'deep', phase: 'day' as const, month: 5, rig: rigFromPreset(content, 'arrival'), method: 'bait' as const, tide, ...more });
  const b = content.balance.legends;

  it('is at his best on his tide, and never gone on another', () => {
    expect(legendChance(leg, on('falling'))).toBeCloseTo(b.chance.bait);
    for (const t of ['low', 'rising', 'high'] as const) expect(legendChance(leg, on(t))).toBeCloseTo(b.chance.bait * b.offTideMult);
    // It stacks with the season and the hour, as they do with each other.
    expect(legendChance(leg, on('low', { month: 0 }))).toBeCloseTo(b.chance.bait * b.offTideMult * b.offSeasonMult);
    expect(legendChance({ ...leg, spawn: { ...leg.spawn, tide: undefined } }, on('low'))).toBeCloseTo(b.chance.bait);
  });

  it('climbs back to his best with the casts, off his tide as on it', () => {
    const casts = b.climbAfter + Math.ceil(b.chance.bait / b.climb);
    expect(legendChance(leg, on('low'), casts)).toBeCloseTo(b.chance.bait);
  });

  it('shows the finder’s big mark on his tide alone', () => {
    for (const t of STATES) {
      expect(finderBigMark([leg], on(t))).toBe(t === 'falling');
      expect(legendaryActive(leg, on(t))).toBe(t === 'falling');
    }
  });
});

describe('what the player is told', () => {
  const { content: c } = madeUp();
  const ctx = (state: (typeof STATES)[number]) => ctxAt(whenTide(state, START, (t) => c.locations[REEF] && new Date(t).getUTCHours() === 18), 'America/Belize', c);
  const s = newGame(1, START);

  it('the map line says the tide in the trial’s words, by the place’s own clock', () => {
    for (const state of STATES) {
      const line = tideLine(ctx(state), REEF)!;
      expect(line).toMatch(/^(As high as it gets|As low as it gets|Low, and just|Nearly all gone|Coming in|Nearly full|Full, and just|Going out)/);
      expect(line).toMatch(/\d+:\d\d (am|pm)/);
      expect(line).not.toMatch(/ebb|flood|neap|spring/i);
    }
    expect(tideLine(ctx('low'), 'the-cut')).toBeNull();
  });

  it('is one line for places on one tide, and names the places where they differ', () => {
    const { content: two } = madeUp((raw) => { raw['regions.json'].find((r: any) => r.id === REGION).tide = { ...raw['locations/belize-cayes.json'].at(-2).tide, mean: 3 }; });
    const now = ctxAt(START, 'America/Belize', two);
    expect(tideLines(now, ['the-cut', 'patch-reef'])).toHaveLength(1);
    expect(tideLines(now, ['the-cut', 'patch-reef'])[0].names).toEqual([]);
    two.locations[REEF].tide = { mean: 1, from: START, waves: [{ wave: 'M2', m: 1, peak: 90 }], sources: [] };
    expect(tideLines(now, ['the-cut', 'patch-reef', REEF]).map((x) => x.names.length)).toEqual([2, 1]);
    expect(tideLines(ctxAt(START), ['the-cut', 'patch-reef'])).toEqual([]);
    // One place with a tide among others with none is named, or the line would seem to be about them all.
    expect(tideLines(ctxAt(START, 'America/Belize', c), ['the-cut', REEF]).map((x) => x.names)).toEqual([['Made-up Reef']]);
  });

  it('a painting for each state of the tide is the place’s own `backgrounds`', () => {
    const loc = c.locations[REEF];
    for (const state of STATES) expect(backgroundAt(loc, levelNow(ctx(state), REEF))).toBe(state === 'low' ? 'scene/drained' : loc.scene.background);
  });

  it('water the tide has shut says the time it is back, and water a season has shut the day', () => {
    const { content: shut, issues } = madeUp((_, reef) => {
      delete reef.scene.backgrounds;
      const [gutter, flat, nursery] = reef.zones;
      gutter.painted = { near: 0.9, far: 0.6 };
      nursery.painted = { near: 0.4, far: 0.3 };
      Object.assign(flat, {
        painted: { near: 0.6, far: 0.4 }, closed: [FLAT_BACK, 'The flat is shut for the season, until {date}.'],
        when: [[{ type: 'tide', states: ['rising', 'high', 'falling'] }, { type: 'month', months: [5, 6, 7] }]],
      });
    });
    expect(issues.errors).toEqual([]);
    const low = ctxAt(whenTide('low', START + 72 * HOUR), 'America/Belize', shut);
    const [zone] = closedWater(s, low, REEF);
    expect(zone.zone.id).toBe('flat');
    expect(zone.why).toMatch(/^The flat has drained\. There'll be water on it again by \d+:\d\d (am|pm)\.$/);
    // It is as good as its word: the first ten minutes on the clock with water back on it.
    let at = low.now;
    while (!zonesNow({ ...low, now: at }, REEF).some((z) => z.id === 'flat')) at += 60e3;
    expect(zone.why).toContain(`by ${formatClock(localTime(Math.ceil(at / 600e3) * 600e3, 'America/Belize'))}.`);
    const winter = ctxAt(whenTide('low', Date.UTC(2027, 0, 10)), 'America/Belize', shut);
    expect(closedWater(s, winter, REEF)[0].why).toBe('The flat is shut for the season, until the 1st of June.');
    expect(whyNoCast(s, winter, REEF)).toBeNull();
    expect(zoneLock(s, low, REEF, c.locations[REEF].zones[0])).toBeNull();
  });
});

describe('the validator', () => {
  const TIDE = { mean: 1.6, from: '2026-01-01T00:00:00Z', waves: [{ wave: 'M2', m: 0.5, peak: 280 }], sources: [{ title: 'A tide book', url: 'https://example.org/', accessed: '2026-12-29', supports: 'the figures' }] };
  const errorsOf = (change: (raw: { loc: any; files: Record<string, any> }) => void) => {
    const files = structuredClone(readContentFiles()) as Record<string, any>;
    const loc = Object.keys(files).filter((f) => f.startsWith('locations/')).flatMap((f) => files[f]).find((l: any) => l.id === 'patch-reef');
    change({ loc, files });
    return assembleContent(files).issues.errors.filter((e) => e.includes('tide'));
  };
  const low = { type: 'tide', states: ['low'] };

  it('takes a place with a tide, its instant written as a date', () => {
    expect(errorsOf(({ loc }) => { loc.tide = TIDE; })).toEqual([]);
  });

  it('refuses a tide with no source, and a tide condition with no tide to read', () => {
    expect(errorsOf(({ loc }) => { loc.tide = { ...TIDE, sources: [] }; }).join()).toContain('every tide needs a source');
    expect(errorsOf(({ loc }) => { loc.events[0].when = [[low]]; }).join()).toContain('neither the place nor its region has tide figures');
  });

  it('refuses anything that would need one particular tide', () => {
    const needs = 'nothing may need one particular tide';
    expect(errorsOf(({ loc }) => { loc.tide = TIDE; loc.unlock = [low]; }).join()).toContain(needs);
    expect(errorsOf(({ files }) => { files['quests.json'][0].when = [[low]]; }).join()).toContain(needs);
    expect(errorsOf(({ files }) => { files['quests.json'].find((q: any) => q.goal.type === 'catch').goal.when = [[low]]; }).join()).toContain(needs);
    expect(errorsOf(({ loc }) => { loc.tide = TIDE; for (const z of loc.zones) z.when = [[low]]; }).join()).toContain('at high tide no castable zone starts at the bank');
  });

  it('refuses a legend whose water comes and goes with the tide', () => {
    expect(errorsOf(({ files }) => {
      const loc = Object.keys(files).filter((f) => f.startsWith('locations/')).flatMap((f) => files[f]).find((l: any) => l.id === 'the-cut');
      loc.tide = TIDE;
      loc.zones.find((z: any) => z.id === 'blue-edge').when = [[low]];
    }).join()).toContain('the-bishop: his water comes and goes with the tide');
  });

  /** What the validator says of the made-up reef after a change. */
  const reefErrors = (change: Parameters<typeof madeUp>[0]) => madeUp(change).issues.errors.join();
  const yellowtail = (raw: any) => raw[`occurrences/${REEF}.json`][0];

  it('refuses a best tide where there is none, and a kind that would be gone at a state', () => {
    expect(reefErrors((_, reef) => { delete reef.tide; for (const z of reef.zones) delete z.when; delete reef.events; })).toContain(`${REEF}: changes with the tide, but neither the place`);
    expect(reefErrors((raw) => { yellowtail(raw).tideMod.low = 0; })).toContain('tideMod.low');
    expect(errorsOf(({ files }) => { files['legendaries.json'][1].spawn.tide = ['falling']; }).join()).toContain('has a best tide, but neither the place nor its region has tide figures');
  });

  it('holds a named fish’s best tide to being told, like his other conditions', () => {
    const said = errorsOf(({ loc, files }) => { loc.tide = TIDE; files['legendaries.json'].find((l: any) => l.id === 'harbourmaster').spawn.tide = ['high']; });
    expect(said.join()).toContain('named fish harbourmaster: "tide" is a condition nobody tells');
  });

  it('refuses an errand that only one tide allows, by its water or by its sight', () => {
    const asks = (goal: object) => (raw: any, reef: any) => {
      raw['quests.json'].find((q: any) => q.goal.type === 'catch').goal = goal;
      reef.zones[1].when = [[low]];
    };
    const only = (state: string) => `can only be done at ${state} tide`;
    expect(reefErrors(asks({ type: 'catch', speciesId: 'ocyurus-chrysurus', locationId: REEF, zoneId: 'flat' }))).toContain(only('low'));
    expect(reefErrors(asks({ type: 'catch', speciesId: 'ocyurus-chrysurus', locationId: REEF }))).toBe('');
    expect(reefErrors(asks({ type: 'sight', count: 1, eventId: 'gutter-school', locationId: REEF }))).toContain(only('falling'));
    expect(reefErrors(asks({ type: 'sight', count: 1, locationId: REEF }))).toBe('');
  });

  it('wants a time in what closed water says when the tide shut it, and a date when the season did', () => {
    const closed = (when: object, lines: string[]) => (_: any, reef: any) => {
      delete reef.scene.backgrounds;
      reef.zones[0].painted = { near: 0.9, far: 0.6 };
      reef.zones[2].painted = { near: 0.4, far: 0.3 };
      Object.assign(reef.zones[1], { painted: { near: 0.6, far: 0.4 }, when: [[when]], closed: lines });
    };
    const tide = { type: 'tide', states: ['high', 'falling'] };
    expect(reefErrors(closed(tide, ['It has gone dry until {date}, or so.']))).toContain('put {time} in it');
    expect(reefErrors(closed(tide, [FLAT_BACK]))).toBe('');
    expect(reefErrors(closed({ type: 'month', months: [5] }, [FLAT_BACK]))).toContain('put {date} in it');
  });
});
