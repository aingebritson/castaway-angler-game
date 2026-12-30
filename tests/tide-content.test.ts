/** Tides as content (decisions entry 193): figures on a region or a place, and the condition that reads them. All of it in memory: no real place has a tide yet. */
import { describe, expect, it } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import { TIDE_WAVES } from '../src/content/schema';
import { eventsFor } from '../src/sim/events';
import { COOKTOWN_TIDE, WAVE_SPEED, tideReader } from '../src/sim/tide';
import { backgroundAt, tideAt } from '../src/sim/water';
import { holds, worldAt } from '../src/state/conditions';
import { newGame } from '../src/state/state';
import { zonesNow } from '../src/state/travel';
import { content, ctxAt } from './helpers';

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
});
