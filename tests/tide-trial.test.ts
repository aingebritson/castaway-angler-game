/**
 * The tide trial (src/toys/tide/, decisions entries 143 and 145), played in Node on the game's own engine by a thumb with a
 * person's timing: every water can be fished, a cast never lands on dry ground, a tide that turns waits for the line,
 * and nothing the page loads can reach the save.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WATER, type WaterLevel } from '../src/content/schema';
import { Engine } from '../src/scenes/engine';
import { makeRng } from '../src/sim/rng';
import { COOKTOWN_TIDE, tideReader } from '../src/sim/tide';
import { LOOK_IN, POOLS, RIM, castTo, dOf, fishTo, poolAt, waterline, yOf } from '../src/toys/tide/flat';
import { type Look, flatFishing } from '../src/toys/tide/fishing';
import { POOL_IDS } from '../src/toys/tide/animals';
import { PLACE, Trial, VERY_LOW } from '../src/toys/tide/trial';
import { content } from './helpers';
import { H, W, audio, cast, fishingOf, stage, thumb } from './stage';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const MIN = 60e3;
const read = tideReader(COOKTOWN_TIDE);
/** A morning in 2027 when the water is in the middle of this state, and will stay in it for the next `forMin` minutes. */
function moment(state: WaterLevel, seed = 0, forMin = 45): number {
  for (let at = Date.parse('2027-02-01T22:00:00Z') + seed * 3 * 864e5; ; at += 5 * MIN) {
    if (read(at).state === state && read(at + forMin * MIN).state === state) return at;
  }
}

function open(at: number, seed = 1) {
  vi.spyOn(Math, 'random').mockImplementation(makeRng(seed).next);
  let real = at;
  let last = 0;
  const looks: Look[] = [];
  const said: string[] = [];
  const caught: string[] = [];
  const screen = stage();
  let engine: Engine | null = null;
  const trial = new Trial({
    content, now: () => real, seed, phase: () => engine?.fishing?.phase ?? 'idle',
    onEvents: (events) => { for (const e of events) if (e.type === 'toast') said.push(e.text); },
  });
  engine = new Engine(screen.canvas, trial.store, audio, { onPhase: () => {}, showReveal: (r) => caught.push(r.speciesId), toast: (t) => said.push(t) }, {
    Fishing: flatFishing(() => trial, (l) => looks.push(l)),
    paint(p) {
      real += (p.t - last) * 1000;
      trial.tick(p.t - last);
      last = p.t;
      engine!.paused = trial.jumping;
    },
  });
  engine.setLocation(PLACE);
  engine.start();
  screen.run(0.5);
  return { engine, trial, screen, looks, said, caught, fishing: () => fishingOf(engine!), wind: (ms: number) => { real += ms; } };
}

describe('where there is water', () => {
  const views = WATER.flatMap((state) => ({ low: [0, 0.08, 0.15], rising: [0.16, 0.3, 0.5, 0.84], high: [0.86, 1], falling: [0.84, 0.5, 0.3, 0.16] })[state]
    .flatMap((fill) => (state === 'low' || state === 'high' ? [true, false] : [state === 'rising']).map((up) => ({ state, fill, up }))));

  it('puts every cast in water, wherever it is aimed', () => {
    for (const v of views) {
      for (let x = 0.05; x <= 0.95; x += 0.05) {
        for (let d = 0.05; d <= 0.8; d += 0.025) {
          const s = castTo({ x, d }, v);
          const inPool = POOLS.some((p) => Math.hypot((s.x - p.x) / p.rx, (yOf(s.d) - p.y) / p.ry) < 0.95);
          const inSea = s.d > RIM.to || s.d >= Math.min(waterline(s.x, v) + 0.02, 1);
          expect(inPool || inSea, `${v.state} ${v.fill} at ${x.toFixed(2)}, ${d.toFixed(2)}`).toBe(true);
          expect(s.x).toBeGreaterThanOrEqual(0.02);
          expect(s.x).toBeLessThanOrEqual(0.98);
        }
      }
    }
  });

  it('keeps a hooked fish in the water it was hooked in', () => {
    for (const v of views) {
      for (const from of [castTo({ x: 0.3, d: 0.12 }, v), castTo({ x: 0.7, d: 0.3 }, v), castTo({ x: 0.5, d: 0.75 }, v)]) {
        for (let x = 0.1; x < 0.95; x += 0.1) {
          for (let d = 0.02; d < 0.95; d += 0.05) {
            const s = fishTo({ x, d }, from, v);
            const inPool = POOLS.some((p) => Math.hypot((s.x - p.x) / p.rx, (yOf(s.d) - p.y) / p.ry) < 0.95);
            expect(inPool || s.d >= waterline(s.x, v) - 1e-6).toBe(true);
          }
        }
      }
    }
  });

  it('covers the flat as the tide comes in and bares it as it goes out', () => {
    for (const up of [true, false]) {
      let was = Infinity;
      for (let fill = 0; fill <= 1; fill += 0.02) {
        const w = waterline(0.5, { fill, up, state: 'high' });
        expect(w).toBeLessThanOrEqual(was + 0.012);
        was = w;
      }
      expect(was).toBeLessThan(0.01);
    }
    expect(dOf(yOf(0.37))).toBeCloseTo(0.37, 6);
  });

  it('finds a pool under a thumb, and the outer one only when it stands bare', () => {
    for (const id of POOL_IDS) {
      const { x, y, rx } = LOOK_IN[id];
      expect(poolAt(x, y, POOL_IDS)).toBe(id);
      // off the side of it, and a little above: a thumb covers what it is aimed at
      expect(poolAt(x + rx, y, POOL_IDS)).toBe(id);
      expect(poolAt(x, y - 0.018, POOL_IDS)).toBe(id);
    }
    expect(poolAt(LOOK_IN.outer.x, LOOK_IN.outer.y, POOL_IDS.slice(0, 3))).toBeNull();
    for (const p of POOLS.slice(3)) expect(poolAt(p.x, p.y, POOL_IDS)).toBe('puddle');
  });
});

describe('fishing the four waters', () => {
  const ZONES: Record<WaterLevel, string[]> = { low: ['pools', 'low-edge'], rising: ['new-water', 'deep-edge'], high: ['over', 'deep-edge'], falling: ['last-water', 'gutter'] };
  const LONG = 185, SHORT = 60;

  for (const state of WATER) {
    it(`lands fish at ${state}, near and far`, () => {
      ZONES[state].forEach((zone, far) => {
        const r = open(moment(state, far, 170), 3 + far);
        expect(r.fishing().zones.map((z) => z.id)).toEqual(ZONES[state]);
        const hand = thumb(() => r.engine.fishing);
        let casts = 0;
        for (let s = 0; s < 9 * 60 && r.caught.length < 6; s += 0.5) {
          const f = r.fishing();
          if (f.phase === 'reveal') f.afterReveal();
          if (f.phase === 'idle') {
            cast(f, far ? LONG : SHORT, (casts++ % 5) * 14 - 28);
            expect(f.cast.zoneId).toBe(zone);
          }
          r.screen.run(0.5, hand);
        }
        // The turtle, the ray and the shark are only to look at.
        for (const id of r.caught) expect(content.species[id].kind).toBe('fish');
        expect(r.caught.length, `${zone}: ${r.said.slice(-3).join(' / ')}`).toBeGreaterThanOrEqual(3);
      });
    });
  }

  it('has different fish at each water, and nobody who only passes by takes a bait', () => {
    const r = open(moment('low'));
    const { occByLocation, species } = r.trial.store.content;
    const takes = (zone: string) => new Set(occByLocation[PLACE].filter((o) => o.zones.includes(zone) && o.methods.includes('bait')).map((o) => o.speciesId));
    for (const o of occByLocation[PLACE]) expect(o.methods.includes('bait'), o.speciesId).toBe(species[o.speciesId].kind === 'fish');
    const near = ['pools', 'new-water', 'over'].map(takes);
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) expect([...near[i]].filter((x) => near[j].has(x)).length).toBeLessThanOrEqual(1);
    // Nothing of the trial reaches the game's own content.
    expect(content.locations[PLACE]).toBeUndefined();
    expect(content.occByLocation[PLACE]).toBeUndefined();
    expect(content.items['tide-rod']).toBeUndefined();
  });

  it('looks into a pool with a tap, even one that slides, and casts nothing', () => {
    const r = open(moment('low'));
    const f = r.fishing();
    for (const [id, slide] of [['sand', 0], ['coral', 12], ['deep', 25]] as const) {
      const { x, y } = LOOK_IN[id];
      r.looks.length = 0;
      f.pointerDown(x * W, y * H);
      r.screen.run(0.25);
      f.pointerMove(x * W + slide / 2, y * H + slide / 2);
      f.pointerMove(x * W, y * H + slide);
      f.pointerUp(x * W, y * H + slide);
      expect(r.looks).toEqual([{ pool: id }]);
      expect(f.phase).toBe('idle');
    }
    // A real cast over the same pool is still a cast.
    cast(f, 60);
    expect(f.phase).not.toBe('idle');
  });
});

describe('the pools at low water', () => {
  /** A low this deep or shallower, and the instant of it. */
  const lowWhere = (ok: (m: number) => boolean, from = '2027-02-01T00:00:00Z'): number => {
    for (let at = Date.parse(from); ; at = read(at).nextLow.at + 60 * MIN) if (ok(read(at).nextLow.m)) return read(at).nextLow.at;
  };

  it('uncovers the outer pool only on a very low tide', () => {
    const deep = open(lowWhere((m) => m < VERY_LOW)), plain = open(lowWhere((m) => m > VERY_LOW));
    expect(deep.trial.bare).toEqual(['sand', 'coral', 'deep', 'outer']);
    expect(deep.trial.look('outer')?.residents.length).toBeGreaterThan(0);
    expect(plain.trial.bare).toEqual(['sand', 'coral', 'deep']);
    expect(plain.trial.look('outer')).toBeNull();
    expect(plain.trial.lowAhead()).toMatch(/^\d+:\d\d [ap]m/);
  });

  it('has nobody to look at when the pools are covered', () => {
    for (const state of ['rising', 'high', 'falling'] as const) {
      const r = open(moment(state));
      expect(r.trial.low).toBeNull();
      expect(r.trial.look('sand')).toBeNull();
    }
  });

  it('keeps the same animals in each pool for the whole of a low, drawn or not', () => {
    const r = open(lowWhere((m) => m < VERY_LOW) - 30 * MIN);
    const who = () => JSON.stringify(r.trial.bare.map((pool) => {
      const look = r.trial.look(pool)!;
      const at = look.residents.map((q) => [q.a.id, q.at, q.face]);
      if (look.residents[0]) r.trial.draw(look.residents[0].a.id);
      r.trial.stand();
      return at;
    }));
    const first = who();
    for (let i = 0; i < 5; i++) {
      r.wind(8 * MIN);
      r.screen.run(0.5);
      expect(r.trial.tide().state).toBe('low');
      expect(who()).toBe(first);
    }
    expect(r.trial.found).toBe(4);
    for (const pool of r.trial.bare) {
      const alone = r.trial.out.filter((o) => o.pool === pool).length === 1;
      expect(r.trial.unmet(pool)).toBe(!alone && r.trial.out.some((o) => o.pool === pool && !(o.id in r.trial.drawn)));
    }
    r.trial.to(false);
    r.screen.run(4);
    expect(r.trial.low).not.toBeNull();
    expect(JSON.stringify(r.trial.out)).not.toBe(first);
  });

  it('holds the water and the clock while you are crouched, and says so when you stand', () => {
    const r = open(lowWhere(() => true));
    r.trial.look('sand');
    const low = r.trial.low;
    expect(r.trial.to(false)).toBe(false);
    expect(r.trial.hourOn()).toBe(false);
    r.wind(4 * 3600e3);
    r.screen.run(1);
    expect(r.trial.tide().state).not.toBe('low');
    expect(r.trial.view.state).toBe('low');
    expect(r.trial.low).toBe(low);
    expect(r.trial.stand()).toBe(true);
    r.screen.run(1);
    expect(r.trial.view.state).not.toBe('low');
    expect(r.trial.low).toBeNull();
  });

  it('keeps a tap made while the clock runs, and opens that pool when it stops', () => {
    const r = open(moment('high'));
    expect(r.trial.to(false)).toBe(true);
    r.screen.run(1);
    expect(r.trial.look('coral')).toBeNull();
    r.trial.tapWhileRunning(LOOK_IN.coral.x + 0.05, LOOK_IN.coral.y);
    // A second tap on bare sand does not lose the first.
    r.trial.tapWhileRunning(0.95, 0.99);
    expect(r.trial.want).toBe('coral');
    r.screen.run(3);
    expect(r.trial.jumping).toBe(false);
    expect(r.trial.look('coral')).not.toBeNull();
    // With no clock running, it is the scene's own tap.
    r.trial.stand();
    r.trial.want = null;
    r.trial.tapWhileRunning(LOOK_IN.coral.x, LOOK_IN.coral.y);
    expect(r.trial.want).toBeNull();
  });

  it('forgets the notebook with the page', () => {
    const at = lowWhere(() => true), r = open(at);
    r.trial.look('sand');
    expect(r.trial.draw('lollyfish')).toBe(true);
    expect(r.trial.draw('lollyfish')).toBe(false);
    expect(r.trial.found).toBe(1);
    expect(open(at).trial.found).toBe(0);
  });
});

describe('the tide turning', () => {
  it('waits for a fight to end, and the card, and then changes the place and the picture together', () => {
    for (let seed = 1; seed < 30; seed++) {
      const r = open(moment('falling', seed % 5, 20), seed);
      const hand = thumb(() => r.engine.fishing);
      cast(r.fishing(), 185);
      const f = r.fishing();
      for (let i = 0; i < 80 && f.phase !== 'fight' && f.phase !== 'idle'; i++) r.screen.run(0.5, hand);
      if (f.phase !== 'fight') continue;
      // Five hours go by in the middle of the fight, as they would for a clock set forward.
      r.wind(5 * 3600e3);
      expect(r.trial.tide().state).not.toBe('falling');
      let frames = 0;
      while ((f.phase as string) !== 'idle' && (f.phase as string) !== 'reveal' && frames++ < 4000) {
        r.screen.run(1 / 30, hand);
        expect(r.engine.fishing).toBe(f);
        expect(r.trial.view.state).toBe('falling');
      }
      if (!r.caught.length || frames < 90) continue;
      r.screen.run(3);
      expect(f.phase).toBe('reveal');
      expect(r.engine.fishing).toBe(f);
      f.afterReveal();
      r.screen.run(0.2);
      expect(r.engine.fishing).not.toBe(f);
      expect(r.trial.view.state).toBe(r.trial.tide().state);
      return;
    }
    throw new Error('no fight was landed in thirty tries');
  });

  it('never has the picture at one water and the fishing at another', () => {
    // The clock lands somewhere new at any moment between two of the engine's looks at the water, and the player casts at once.
    for (let k = 0; k < 24; k++) {
      const r = open(moment('falling', 0, 60));
      r.screen.run(k * 0.1);
      const low = moment('low', 0, 60);
      r.wind(low - r.trial.now());
      r.screen.run(1 / 30);
      const f = r.fishing();
      cast(f, 50);
      const pool = POOLS.some((p) => Math.hypot((f.cast.x - p.x) / p.rx, (yOf(f.cast.d) - p.y) / p.ry) < 0.95);
      expect(pool, `${k}: ${f.cast.zoneId}`).toBe(f.cast.zoneId === 'pools');
      f.reset();
      r.screen.run(0.4);
      expect(r.fishing().zones[0].id, `${k}`).toBe('pools');
    }
  });

  it('moves the clock only with the line in', () => {
    const r = open(moment('high'));
    cast(r.fishing(), 120);
    r.screen.run(1.2);
    expect(r.trial.hourOn()).toBe(false);
    r.fishing().reset();
    r.screen.run(0.1);
    const before = r.trial.now();
    expect(r.trial.hourOn()).toBe(true);
    r.screen.run(4);
    expect((r.trial.now() - before) / MIN).toBeCloseTo(60, 0);
    expect(r.trial.backToNow()).toBe(true);
    r.screen.run(4);
    expect(r.trial.atNow).toBe(true);
  });

  it('goes on to the next high or low, and to the same time tomorrow', () => {
    for (const state of WATER) {
      const r = open(moment(state));
      // Six in a row, as someone after the pools would: each a different one, and none skipped.
      for (const high of [false, false, true, true, false, true]) {
        const from = r.trial.now(), next = r.trial.ahead(high);
        expect(next.high).toBe(high);
        expect((next.at - from) / 3600e3).toBeGreaterThan(0);
        expect((next.at - from) / 3600e3).toBeLessThan(19);
        expect(r.trial.to(high)).toBe(true);
        r.screen.run(3);
        expect(r.trial.tide().state).toBe(high ? 'high' : 'low');
        expect(r.trial.water()).toMatch(high ? /^As high as it gets\. Low at \d/ : /^As low as it gets\. High at \d/);
      }
      const day = r.trial.day();
      r.trial.sameTimeTomorrow();
      r.screen.run(3);
      expect(r.trial.day().split(', ')[0]).not.toBe(day.split(', ')[0]);
    }
  });

  it('says what the water is doing in plain words', () => {
    const r = open(moment('low'));
    const lines = new Set<string>();
    for (let i = 0; i < 24 * 12 * 3; i++) {
      r.wind(5 * MIN);
      r.trial.tick(0);
      lines.add(r.trial.water().replace(/\d+:\d\d [ap]m/g, 'TIME'));
    }
    expect([...lines].sort()).toEqual([
      'As high as it gets. Low at TIME.', 'As low as it gets. High at TIME.', 'Coming in. High at TIME, falling after.',
      'Full, and just starting to fall. Low at TIME.', 'Going out. Low at TIME, rising after.', 'Low, and just starting to rise. High at TIME.',
      'Nearly all gone out. Low at TIME, rising after.', 'Nearly full. High at TIME, falling after.',
    ]);
  });
});

describe('the page and the save', () => {
  /** Every module the page runs: what it imports, and what those import, leaving out imports of types alone. */
  function loaded(entry: string): Set<string> {
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/^\s*(?:import|export)\s+(type\s+)?([^'"]*?from\s+)?['"](\.[^'"]+)['"]/gm)) {
        const names = m[2]?.match(/\{([^}]*)\}/)?.[1];
        if (m[1] || (names && names.split(',').every((n) => !n.trim() || n.trim().startsWith('type ')))) continue;
        const base = join(dirname(file), m[3]);
        const hit = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find((p) => existsSync(p) && /\.tsx?$/.test(p));
        if (hit) visit(hit);
      }
    };
    visit(entry);
    return seen;
  }

  it('loads neither the store, the save storage nor the game\'s interface', () => {
    const root = join(import.meta.dirname, '..');
    const files = [...loaded(join(root, 'src/toys/tide/main.ts'))].map((f) => relative(root, f).split('\\').join('/'));
    expect(files).toContain('src/scenes/fishing/scene.ts');
    expect(files).not.toContain('src/state/store.ts');
    expect(files).not.toContain('src/platform/storage.ts');
    expect(files.filter((f) => f.startsWith('src/ui/') || f === 'src/main.tsx')).toEqual([]);
    for (const f of files) expect(readFileSync(join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''), f).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie/);
  });

  it('is linked from nowhere in the game', () => {
    const root = join(import.meta.dirname, '..');
    for (const f of ['index.html', ...[...loaded(join(root, 'src/main.tsx'))].map((x) => relative(root, x))]) {
      expect(readFileSync(join(root, f), 'utf8'), f).not.toMatch(/tide\.html|from '[^']*toys\//);
    }
  });
});
