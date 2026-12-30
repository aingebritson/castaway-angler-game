/**
 * The four pieces the reef needs (decisions entry 193), played together on places that are not in the game
 * (tests/made-up.ts): a reef whose flat goes dry at low water, with a line on it and a kind that is closed, and a cay
 * where nobody may fish. Through the engine, with a clock that is moved by hand.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../src/scenes/engine';
import { candidatePool } from '../src/sim/catch';
import { makeRng } from '../src/sim/rng';
import { catchCtx, refusal, travel } from '../src/state/actions';
import { closedSeason } from '../src/state/seasons';
import { Store } from '../src/state/store';
import { lookOnly, tideLine, whyNoCast } from '../src/state/travel';
import { CAY, CAY_WHY, CLOSED_KIND, LINE_WHY, REEF, REGION, madeUp, whenTide } from './made-up';
import { audio, cast, fisher, stage } from './stage';

const asked: string[] = [];
vi.mock('../src/platform/assets', () => ({ assetImage: (id: string) => { asked.push(id); return null; }, assetUrl: () => null }));

const { content: c, issues } = madeUp();
const DRAINED = 'scene/drained', FULL = 'scene/patch-reef';
const byDay = (t: number) => { const h = new Date(t).getUTCHours(); return h >= 14 && h <= 22; };

function play(start: number, place = REEF) {
  let now = start;
  const s = fisher(place, 'arrival');
  s.inventory.skiff = 1;
  const store = new Store(s, { content: c, now: () => now, deviceTz: 'America/Belize' });
  const screen = stage();
  const listeners: Record<string, (e: unknown) => void> = {};
  screen.canvas.addEventListener = ((type: string, fn: (e: unknown) => void) => { listeners[type] = fn; }) as never;
  const said: string[] = [];
  const engine = new Engine(screen.canvas, store, audio, { onPhase: () => {}, showReveal: () => {}, toast: (t) => { said.push(t); return 3000; } });
  engine.setLocation(place);
  engine.start();
  screen.run(0.5);
  return {
    engine, screen, store, said,
    get f() { return engine.fishing!; },
    zones: () => engine.fishing?.zones.map((z) => z.id),
    goTo: (t: number) => { now = t; },
    painted: () => { asked.length = 0; screen.run(0.3); return [...new Set(asked)].filter((x) => x === DRAINED || x === FULL); },
    leaveFor: (id: string) => { travel(s, store.ctx(), id); engine.setLocation(id); screen.run(0.5); },
  };
}

describe('a day on a reef that is not in the game', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('passes the content check', () => {
    expect(issues.errors).toEqual([]);
  });

  it('low water shuts the flat, the tide coming in opens it, and the painting goes with it', () => {
    const low = whenTide('low', Date.UTC(2027, 5, 10), byDay);
    const p = play(low);
    expect(p.zones()).toEqual(['gutter']);
    expect(p.painted()).toEqual([DRAINED]);
    expect(tideLine(p.store.ctx(), REEF)).toMatch(/^Nearly all gone out\. Low at \d+:\d\d (am|pm), rising after\.$/);
    p.goTo(whenTide('rising', low));
    p.screen.run(3);
    expect(p.zones()).toEqual(['gutter', 'flat']);
    expect(p.painted()).toEqual([FULL]);
  });

  it('a change of the tide waits until the line is in', () => {
    const falling = whenTide('falling', Date.UTC(2027, 5, 10), byDay);
    const p = play(falling);
    cast(p.f, 400);
    p.screen.run(1);
    expect(p.f.cast.zoneId).toBe('flat');
    p.goTo(whenTide('low', falling));
    p.screen.run(3);
    expect(p.f.phase).not.toBe('idle');
    expect(p.zones()).toEqual(['gutter', 'flat']);
    expect(p.painted()).toEqual([FULL]);
    p.f.reset();
    p.screen.run(3);
    expect(p.zones()).toEqual(['gutter']);
    expect(p.painted()).toEqual([DRAINED]);
  });

  it('every state of the tide has water in reach of the bank, and the line past it', () => {
    for (const state of ['low', 'rising', 'high', 'falling'] as const) {
      const p = play(whenTide(state, Date.UTC(2027, 5, 10), byDay));
      expect(p.f.bands[0].from).toBe(0);
      expect(p.f.line?.zone.id).toBe('nursery');
      expect(whyNoCast(p.store.state, p.store.ctx(), REEF)).toBeNull();
      cast(p.f, 600);
      p.screen.run(1);
      expect(p.f.cast.d).toBeLessThan(0.55);
      expect(p.said.filter((x) => x === LINE_WHY)).toHaveLength(1);
      expect(p.said).not.toContain(CAY_WHY);
    }
  });

  it('a closed kind is there to see and not to catch, and the guide has the date', () => {
    const p = play(whenTide('high', Date.UTC(2027, 11, 10), byDay));
    const ctx = p.store.ctx();
    for (const z of ['gutter', 'flat', 'nursery']) expect(candidatePool(catchCtx(p.store.state, ctx, z, 'bait')!).map((x) => x.species.id)).not.toContain(CLOSED_KIND);
    const [fish] = c.occByLocation[REEF].filter((o) => o.speciesId === CLOSED_KIND);
    expect(fish.zones).toContain('gutter');
    expect(p.store.act(refusal, CLOSED_KIND, 'closed', 'gutter').map((e) => ('text' in e ? e.text : '')).join()).toContain('until the 1st of February');
    expect(closedSeason(ctx, REGION, CLOSED_KIND)!.text).toBe('Closed to fishing until the 1st of February.');
    // The same water in June has it back.
    const june = play(whenTide('high', Date.UTC(2027, 5, 10), byDay));
    expect(candidatePool(catchCtx(june.store.state, june.store.ctx(), 'gutter', 'bait')!).map((x) => x.species.id)).toContain(CLOSED_KIND);
  });

  it('there and on to the cay and back, with something said at the one and a rod again at the other', () => {
    const p = play(whenTide('high', Date.UTC(2027, 5, 10), byDay));
    p.leaveFor(CAY);
    expect(lookOnly(c.locations[CAY])).toBe(true);
    expect(p.said).toContain(CAY_WHY);
    expect(p.f.lookOnly).toBe(true);
    cast(p.f, 300);
    p.screen.run(1);
    expect(p.f.phase).toBe('idle');
    p.leaveFor(REEF);
    cast(p.f, 100);
    p.screen.run(1);
    expect(p.f.phase).toBe('waiting');
  });

  it('a week of casting there at every tide brings fish, never the closed kind, and never from past the line', () => {
    const rng = makeRng(9);
    let bites = 0;
    for (let h = 0; h < 7 * 24; h += 3) {
      const p = play(Date.UTC(2027, 11, 1) + h * 3600e3);
      cast(p.f, 60 + 400 * rng.next());
      p.screen.run(60);
      expect(['gutter', 'flat']).toContain(p.f.cast.zoneId);
      if (p.f.bite) {
        bites++;
        expect(p.f.bite.speciesId).not.toBe(CLOSED_KIND);
      }
    }
    expect(bites).toBeGreaterThan(5);

  }, 30_000);
});
