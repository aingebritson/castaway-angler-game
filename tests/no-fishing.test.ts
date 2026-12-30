/**
 * Water nobody may fish (decisions entry 193), on a reef and a cay that are not in the game (tests/made-up.ts): the
 * line a cast may not cross, and a place where there is only looking to do.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../src/scenes/engine';
import { Fishing } from '../src/scenes/fishing';
import { finderText } from '../src/scenes/fishing/draw';
import { spawn } from '../src/scenes/fishing/swimmers';
import type { FishingHost, Swimmer } from '../src/scenes/fishing/types';
import { candidatePool } from '../src/sim/catch';
import { coverName, simulateFight, startFight } from '../src/sim/fight';
import { makeRng } from '../src/sim/rng';
import { rigFromPreset } from '../src/sim/simulate';
import { castBands, waterBands } from '../src/sim/water';
import { loseFish, travel } from '../src/state/actions';
import { trapZone } from '../src/state/camp';
import { Store } from '../src/state/store';
import { lookOnly, whyNoCast, zonesNow } from '../src/state/travel';
import { ctxAt } from './helpers';
import { CAY, CAY_WHY, CLOSED_KIND, LINE_WHY, REEF, madeUp, whenTide } from './made-up';
import { H, W, audio, cast, fisher, stage } from './stage';

vi.mock('../src/platform/assets', () => ({ assetImage: () => null, assetUrl: () => null }));

const { content: c } = madeUp();
const JUNE = Date.UTC(2027, 5, 10);
/** Midday at the reef, or near it, with the tide coming in. */
const NOON = whenTide('rising', JUNE, (t) => { const h = new Date(t).getUTCHours(); return h >= 15 && h <= 21; });
const nursery = c.locations[REEF].zones.find((z) => z.id === 'nursery')!;

/** The scene as the engine makes it, off the engine. */
function sceneAt(place: string, now = NOON, host: Partial<FishingHost> = {}, content = c) {
  const s = fisher(place, 'offshore-live');
  const store = new Store(s, { content, now: () => now, deviceTz: 'America/Belize' });
  const said: string[] = [];
  const asked: string[] = [];
  const f = new Fishing({ ...content.locations[place], zones: zonesNow(store.ctx(), place, s) }, 0.3, {
    store, audio, onPhase: () => {}, showReveal: () => {}, toast: (t) => { said.push(t); }, askGuide: (z) => { asked.push(z); }, ...host,
  });
  store.onEvent((e) => { if (e.type === 'toast') said.push(e.text); });
  f.update(1 / 30, W, H);
  f.swimmers = [];
  f.spawnIn = f.ambientIn = 1e9;
  return { f, store, said, asked };
}
const tap = (f: Fishing, x: number, y: number) => { f.pointerDown(x * W, y * H); f.pointerUp(x * W, y * H); };
const run = (f: Fishing, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) f.update(1 / 30, W, H); };

describe('the line', () => {
  it('ends the water a cast can land in, and the water past it still has its band to be seen in', () => {
    const { zones } = c.locations[REEF];
    expect(castBands(zones).map((b) => [b.zone.id, b.from, b.to])).toEqual([['gutter', 0, 0.25], ['flat', 0.25, 0.55]]);
    expect(waterBands(zones).map((b) => [b.zone.id, b.from, b.to])).toEqual([['gutter', 0, 0.25], ['flat', 0.25, 0.55], ['nursery', 0.55, 1]]);
  });

  it('stops every cast short of it, from any angle, however long the rod', () => {
    for (let i = 0; i < 40; i++) {
      const { f } = sceneAt(REEF);
      cast(f, 400, (i - 20) * 8);
      expect(f.phase).toBe('flying');
      expect(f.cast.d).toBeLessThan(0.55);
      expect(f.cast.zoneId).toBe('flat');
      expect(f.cast.y).toBeGreaterThan(f.yOf(0.55));
    }
  });

  it('leaves a cast that stays inside it alone', () => {
    const { f, said } = sceneAt(REEF);
    cast(f, 60);
    run(f, 2);
    expect(f.cast.d).toBeLessThan(0.3);
    expect(said).not.toContain(LINE_WHY);
  });

  it('says why the first time one stops, once it is in the water, and not again at every cast', () => {
    const { f, said } = sceneAt(REEF);
    for (let i = 0; i < 4; i++) {
      cast(f, 400);
      expect(said.filter((x) => x === LINE_WHY)).toHaveLength(i ? 1 : 0);
      run(f, 1);
      expect(said.filter((x) => x === LINE_WHY)).toHaveLength(1);
      f.reset();
    }
  });

  it('is drawn with the water’s name while aiming, and says so plainly when the aim is past it', () => {
    const { f } = sceneAt(REEF);
    const words: string[] = [];
    const g = new Proxy({} as CanvasRenderingContext2D, {
      get: (_, k: string) => k === 'measureText' ? (t: string) => ({ width: t.length * 6 }) : k === 'fillText' ? (t: string) => { words.push(t); } : () => (k.startsWith('create') ? { addColorStop: () => {} } : undefined),
      set: () => true,
    });
    const L = { night: 0, shade: (x: string) => x } as never;
    const aim = (down: number) => {
      words.length = 0;
      f.pointerDown(W / 2, 400);
      f.pointerMove(W / 2, 400 + down);
      f.drawOver(g, L);
      f.cancelPointer();
      return words.join(' | ');
    };
    expect(aim(50)).toContain('Nursery · no fishing');
    expect(aim(50)).not.toContain('past this line');
    expect(aim(400)).toContain('Nursery · no fishing past this line');
    // Close under the line the ring has no label of its own, which would lie on the line's words: the name at the left is lit.
    const names = (down: number) => { aim(down); return words.filter((w) => w.startsWith('Flat')).length; };
    expect(names(400)).toBe(1);
    expect(names(100)).toBe(2);
    words.length = 0;
    f.drawOver(g, L);
    expect(words.join()).toContain('Nursery · no fishing ›');
  });

  it('moves in and out with the tide where the water in front of it does', () => {
    const { f } = sceneAt(REEF, whenTide('low', JUNE));
    expect(f.zones.map((z) => z.id)).toEqual(['gutter']);
    cast(f, 400);
    expect(f.cast.zoneId).toBe('gutter');
    expect(f.cast.d).toBeLessThan(0.55);
  });

  it('nothing takes past it: no bite, no trap, and a fish seen there comes to no bait', () => {
    const ctx = { content: c, locationId: REEF, zoneId: 'nursery', phase: 'day' as const, month: 5, rig: rigFromPreset(c, 'arrival'), method: 'bait' as const };
    expect(candidatePool(ctx)).toEqual([]);
    expect(candidatePool({ ...ctx, zoneId: 'flat' }).length).toBeGreaterThan(0);
    const potted = structuredClone(c);
    for (const o of potted.occByLocation[REEF]) o.methods.push('trap');
    expect(trapZone(potted, REEF)).toBe('gutter');
    potted.occByLocation[REEF].forEach((o) => { o.zones = ['nursery']; });
    expect(trapZone(potted, REEF)).toBeNull();

    const { f } = sceneAt(REEF);
    spawn(f, ['sight'], nursery);
    const [sw] = f.swimmers as Swimmer[];
    expect(sw.closed).toBe(true);
    cast(f, 400);
    run(f, 1);
    for (let i = 0; i < 300; i++) {
      Object.assign(sw, { x: f.floatPos.x - 0.06, y: f.floatPos.y, dir: 0, t: 1, noticed: false });
      f.update(1 / 30, W, H);
      expect(sw.state).toBe('cruise');
    }
  });

  it('a tap finds what swims past it, and says why on empty water there, and nowhere else', () => {
    const { f, said, asked, store } = sceneAt(REEF);
    spawn(f, ['sighting'], nursery);
    Object.assign(f.swimmers[0], { x: 0.5, y: f.yOf(0.75) });
    tap(f, 0.5, f.yOf(0.75));
    expect(store.state.guide['ginglymostoma-cirratum'].state).toBe('caught');
    expect(said).not.toContain(LINE_WHY);
    f.swimmers = [];
    tap(f, 0.5, f.yOf(0.75));
    expect(said.at(-1)).toBe(LINE_WHY);
    said.length = 0;
    tap(f, 0.5, f.yOf(0.4));
    expect(said).toEqual([]);
    // Its name tag says why too; the others still open the guide.
    f.zoneTags = [{ zoneId: 'nursery', x: 0, y: 0.5, w: 0.2, h: 0.02 }, { zoneId: 'flat', x: 0, y: 0.6, w: 0.2, h: 0.02 }];
    tap(f, 0.1, 0.51);
    tap(f, 0.1, 0.61);
    expect(said).toEqual([LINE_WHY]);
    expect(asked).toEqual(['flat']);
  });

  it('shows its water events and is left off the finder', () => {
    const { f, store } = sceneAt(REEF);
    run(f, 60);
    expect(store.state.flags[`event:${REEF}/nursery-boil`]).toBe(true);
    store.state.inventory['fish-finder'] = 1;
    expect(Object.keys(finderText(f))).not.toContain('nursery');
  });
});

describe('a fish running for the line', () => {
  const b = c.balance;
  const LINE = { side: 'right', kind: 'line', pull: 1.2 } as const;
  // A snapper makes for cover by nature. A barracuda does not, so his line is a stage of his own, as a legend's cover is.
  const zoned = { species: c.species['lutjanus-griseus'], ratio: 0.6, startDist: 0.8, structure: LINE };
  const staged = { species: c.species['sphyraena-barracuda'], ratio: 0.6, startDist: 0.8, phases: [{ archetype: 'runner' as const, until: 0, cover: LINE }] };

  it('is the cover steering there already was: it runs to that side, and the thumb turns it', () => {
    for (const setup of [zoned, staged]) {
      expect(startFight(setup, makeRng(1)).cover).toMatchObject({ dir: 1, kind: 'line' });
      const over = (steering: boolean) => {
        const rng = makeRng(3);
        return Array.from({ length: 200 }, () => simulateFight(setup, rng, b, 240, steering).outcome).filter((o) => o === 'cut').length;
      };
      expect(over(false)).toBeGreaterThan(20);
      expect(over(true)).toBeLessThan(over(false) / 4);
    }
  });

  it('has its own words, since it is not a thing to break off in', () => {
    expect(coverName('line')).toBe('no-fishing line');
    expect(coverName('reef')).toBe('reef');
    const { store } = sceneAt(REEF);
    const bite = { kind: 'fish', speciesId: CLOSED_KIND, lengthCm: 60, weightG: 3000, grade: 'average', percentile: 0.5, ratio: 0.6, outcome: 'fight', hookWindowS: 1 } as never;
    const toast = (into?: 'line' | 'reef') => { store.state.inventory['steel-hook-large'] = 5; store.state.rig.hook = 'steel-hook-large'; return store.act(loseFish, bite, 'flat', 'cut', into).map((e) => ('text' in e ? e.text : '')).join(); };
    expect(toast('line')).toMatch(/^It got over the no-fishing line, so I cut it free\. Lost the /);
    expect(store.state.journal.at(-1)?.text ?? '').toContain('got over the no-fishing line, where I had to cut it free');
    expect(toast('reef')).toMatch(/^Broke off in the reef\. Lost the /);
    expect(toast()).toMatch(/^Broke off in the cover\. /);
  });
});

describe('a place with no fishing', () => {
  it('is one with only water nobody may fish', () => {
    expect(lookOnly(c.locations[CAY])).toBe(true);
    for (const id of [REEF, 'port-esperanza', 'town-pier']) expect(lookOnly(c.locations[id])).toBe(false);
    const s = fisher(CAY);
    expect(whyNoCast(s, ctxAt(NOON, 'America/Belize', c), CAY)).toBe(CAY_WHY);
    expect(whyNoCast(s, ctxAt(NOON, 'America/Belize', c), REEF)).toBeNull();
    expect(whyNoCast(s, ctxAt(NOON, 'America/Belize', c), 'port-esperanza')).toBeNull();
  });

  it('has things to see and sketch, no rod, and a word of why on a drag or an empty tap', () => {
    const { f, said, store } = sceneAt(CAY);
    expect(f.lookOnly).toBe(true);
    cast(f, 300);
    expect(f.phase).toBe('idle');
    expect(said).toEqual([CAY_WHY]);
    tap(f, 0.5, 0.6);
    expect(said).toEqual([CAY_WHY, CAY_WHY]);
    f.spawnIn = f.ambientIn = 0;
    run(f, 1);
    expect(f.swimmers.map((x) => x.speciesId).sort()).toEqual(['ginglymostoma-cirratum', CLOSED_KIND].sort());
    for (const sw of f.swimmers) {
      sw.x = 0.5;
      const others = f.swimmers.filter((x) => x !== sw);
      others.forEach((x) => { x.x = 0.05; });
      tap(f, sw.x, sw.y);
    }
    expect(store.state.guide['ginglymostoma-cirratum'].state).toBe('caught');
    expect(store.state.guide[CLOSED_KIND].state).toBe('sighted');
    expect(store.state.stats.casts).toBe(100);
  });
});

describe('through the engine', () => {
  afterEach(() => vi.unstubAllGlobals());
  const UP = 5;

  function at(place: string, start = NOON) {
    let now = start;
    const s = fisher(place, 'offshore-live');
    const store = new Store(s, { content: c, now: () => now, deviceTz: 'America/Belize' });
    const screen = stage();
    const listeners: Record<string, (e: unknown) => void> = {};
    screen.canvas.addEventListener = ((type: string, fn: (e: unknown) => void) => { listeners[type] = fn; }) as never;
    const said: string[] = [];
    const engine = new Engine(screen.canvas, store, audio, { onPhase: () => {}, showReveal: () => {}, toast: (t) => { said.push(t); return UP * 1000; } });
    engine.setLocation(place);
    engine.start();
    const touch = (type: string, x: number, y: number) => listeners[type]({ preventDefault: () => {}, clientX: x, clientY: y, pointerId: 1 });
    return { engine, screen, said, store, setTime: (t: number) => { now = t; }, touch, tap: (x: number, y: number) => { touch('pointerdown', x, y); touch('pointerup', x, y); } };
  }

  it('says why on arriving where nobody may fish, once, and again on a tap when the words have gone', () => {
    const p = at(CAY);
    p.screen.run(0.5);
    expect(p.engine.fishing?.lookOnly).toBe(true);
    for (let i = 0; i < 4; i++) p.tap(20, H * 0.5);
    expect(p.said.filter((x) => x === CAY_WHY)).toHaveLength(1);
    p.screen.run(UP + 1);
    p.engine.fishing!.swimmers = [];
    p.tap(20, H * 0.5);
    p.touch('pointerdown', 200, 400);
    for (const y of [450, 500, 600]) p.touch('pointermove', 200, y);
    p.touch('pointerup', 200, 600);
    expect(p.said.filter((x) => x === CAY_WHY)).toHaveLength(2);
    expect(p.store.state.stats.casts).toBe(100);
  });

  it('can be travelled to and left again', () => {
    const ctx = ctxAt(NOON, 'America/Belize', c);
    const s = fisher('town-pier');
    s.inventory.skiff = 1;
    travel(s, ctx, CAY);
    expect(s.locationId).toBe(CAY);
    travel(s, ctx, 'town-pier');
    expect(s.locationId).toBe('town-pier');
  });

  it('says nothing on arriving where there is water to fish, line or no line', () => {
    const p = at(REEF);
    p.screen.run(3);
    expect(p.engine.fishing?.line?.zone.id).toBe('nursery');
    expect(p.said).not.toContain(LINE_WHY);
  });
});

describe('the content check', () => {
  const errors = (change: Parameters<typeof madeUp>[0]) => madeUp(change).issues.errors.join('\n');

  it('passes both places as they are', () => {
    expect(errors(() => {})).toBe('');
  });

  it('keeps everything that takes a fish out of water nobody may fish', () => {
    const inside = (more: object) => (_: any, reef: any) => { Object.assign(reef.zones[2], more); };
    expect(errors(inside({ cast: true }))).toContain('"cast" is false');
    expect(errors(inside({ structure: { side: 'left', kind: 'reef', pull: 1 } }))).toContain('it has no cover');
    expect(errors((_, reef) => { reef.zones[1].minCastRange = 0.8; })).toContain('flat beyond it can never be reached');
    expect(errors((_, reef) => { reef.events[0].boost.mult = 3; })).toContain('it is only a sight');
    expect(errors((_, reef) => { reef.takers = [{ speciesId: 'sphyraena-barracuda', zones: ['nursery'], phases: ['day'], preyCm: [10, 40], perS: 0.01, sources: reef.events[0].sources }]; })).toContain('not a zone a cast can reach');
    expect(errors((raw) => { Object.assign(raw['legendaries.json'][1].spawn, { locationId: REEF, zone: 'nursery' }); })).toContain('so he could never be hooked');
  });

  it('lets a legend’s sign show across the line, but not one that has to come to the lure', () => {
    const sign = (kind: string) => (raw: any) => {
      const l = raw['legendaries.json'].find((x: any) => x.id === 'the-bishop');
      Object.assign(l.spawn, { locationId: REEF, zone: 'flat' });
      l.signs = l.signs.map((g: any) => ({ ...g, zone: g.kind === kind ? 'nursery' : 'gutter' }));
    };
    expect(errors(sign('shadow'))).not.toContain('not a fishing zone');
    expect(errors(sign('follow'))).toMatch(/sign .*: "nursery" is not a fishing zone/);
  });

  it('refuses a fish that lives nowhere else, an arrival with nothing to cast into, and an errand for a fish from there', () => {
    expect(errors((raw) => {
      raw['species/castaway-island.json'].push({ ...raw['species/castaway-island.json'].find((x: any) => x.id === CLOSED_KIND), id: 'only-in-there' });
      raw[`occurrences/${CAY}.json`].push({ ...raw[`occurrences/${CAY}.json`][1], speciesId: 'only-in-there' });
    })).toContain('only-in-there: lives only in water nobody may fish');
    expect(errors((raw) => { raw['regions.json'].find((r: any) => r.id === 'belize-cayes').arrival.locationId = CAY; })).toContain('where nothing can be cast into');
    expect(errors((raw) => { raw['quests.json'].find((q: any) => q.goal.type === 'catch').goal = { type: 'catch', speciesId: CLOSED_KIND, locationId: CAY }; })).toContain('asks for fish from water nobody may fish');
  });
});
