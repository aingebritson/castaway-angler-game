/**
 * What decisions entry 196 adds to the fishing scene, in the real `Fishing` on content that is not in the game
 * (tests/made-up-wharf.ts): a predator that gives warning before it takes a fish, small fish scattering from a legend,
 * a follow that stops dead at the line, and the wet left on a pile.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Taker } from '../src/content/schema';
import { Engine } from '../src/scenes/engine';
import { Fishing } from '../src/scenes/fishing';
import { showSign, stopLine } from '../src/scenes/fishing/events';
import type { FishingHost } from '../src/scenes/fishing/types';
import { IDENTITY } from '../src/scenes/fit';
import { lightFor } from '../src/scenes/light';
import { drawPiles } from '../src/scenes/piles';
import { type FishBite, makeFishBite } from '../src/sim/catch';
import { rigFromPreset } from '../src/sim/simulate';
import { signOpen } from '../src/state/legends';
import { acceptQuest } from '../src/state/port';
import { Store } from '../src/state/store';
import { zonesNow } from '../src/state/travel';
import { REEF, whenTide } from './made-up';
import { CUDA, YELLOWTAIL, errand, wharf } from './made-up-wharf';
import { H, W, audio, cast, fisher, stage } from './stage';

vi.mock('../src/platform/assets', () => ({ assetImage: () => null, assetUrl: () => null }));

/** Ironjaw, moved to the reef for the tests: he scatters small fish in the gutter, and follows a lure as far as the line. */
const stopping = (raw: any) => {
  const leg = raw['legendaries.json'].find((l: any) => l.id === 'ironjaw');
  const [shadow, jump, swirl, follow] = leg.signs;
  leg.spawn = { ...leg.spawn, locationId: REEF, zone: 'gutter' };
  Object.assign(shadow, { zone: 'gutter' });
  Object.assign(jump, { zone: 'gutter' });
  Object.assign(swirl, { zone: 'gutter', kind: 'scatter' });
  Object.assign(follow, { zone: 'flat', stops: true });
  delete follow.after;
  leg.signs = [shadow, jump, swirl, follow];
};
const plain = wharf([errand({ type: 'escaped' })]);
const signed = wharf([], stopping);
const c = plain.content;
const NOON = whenTide('rising', Date.UTC(2027, 5, 10), (t) => { const h = new Date(t).getUTCHours(); return h >= 15 && h <= 21; });
const LIGHT = lightFor({ elevation: 50, dayFrac: 0.5 } as never);

/** The scene as the engine makes it, off the engine. */
function sceneAt(content = c, rig = 'offshore-live', host: Partial<FishingHost> = {}) {
  const s = fisher(REEF, rig);
  const store = new Store(s, { content, now: () => NOON, deviceTz: 'America/Belize' });
  const f = new Fishing({ ...content.locations[REEF], zones: zonesNow(store.ctx(), REEF, s) }, 0.3, {
    store, audio, onPhase: () => {}, showReveal: () => {}, toast: () => {}, askGuide: () => {}, ...host,
  });
  const lines: string[] = [];
  store.onEvent((e) => { if (e.type === 'toast') lines.push(e.text); });
  f.update(1 / 30, W, H);
  f.swimmers = [];
  f.spawnIn = f.ambientIn = 1e9;
  return { f, store, lines };
}
const run = (f: Fishing, seconds: number, each: () => void = () => {}) => { for (let t = 0; t < seconds; t += 1 / 30) { each(); f.update(1 / 30, W, H); } };

/** A yellowtail hooked on the flat, with a predator about that will come as soon as it can. */
function hooked(warnS: number | undefined, over: Partial<Taker> = {}, lengthCm = 40) {
  const at = sceneAt();
  const { f, store } = at;
  store.run(acceptQuest, 'made-up-errand');
  cast(f, 120);
  run(f, 2);
  const rig = rigFromPreset(c, 'offshore-live');
  const bite: FishBite = { ...makeFishBite({ content: c, rig } as never, c.species[YELLOWTAIL], lengthCm, 700), outcome: 'fight', ratio: 0.2 };
  const inner = f as unknown as { beginFightOrLand(b: FishBite, d: number): void; takers: Taker[] };
  f.bite = bite;
  inner.beginFightOrLand(bite, f.cast.d);
  // One that comes at once, in place of the one in fifty a second of the made-up wharf.
  inner.takers = [{ ...c.locations[REEF].takers[0], perS: 1e6, warnS, ...over } as Taker];
  /** A fight that goes on: the fish neither tires, nor runs, nor throws the hook. */
  const hold = () => { if (f.fight) Object.assign(f.fight, { dist: 0.5, tension: 0.5, slackTime: 0, redTime: 0, energy: 1, cover: null, coverTime: 0 }); };
  return { ...at, inner, fightOn: (seconds: number) => run(f, seconds, hold) };
}

describe('a predator that gives warning', () => {
  it('comes up behind the fish, and does not take it until its time is up', () => {
    const { f, store, fightOn } = hooked(6);
    expect(f.phase).toBe('fight');
    fightOn(0.1);
    expect(f.chase?.taker.speciesId).toBe(CUDA);
    expect(f.hint).toContain('A shadow, coming up behind it');
    fightOn(5.6);
    expect(f.phase).toBe('fight');
    fightOn(0.5);
    expect(f.taken).not.toBeNull();
    expect(f.fight).toBeNull();
    expect(f.chase).toBeNull();
    expect(store.state.quests['made-up-errand'].state).toBe('active');
  });

  it('is beaten by a fish got in first, which the errand counts', () => {
    const shown: unknown[] = [];
    const { f, store, lines } = hooked(6);
    (f as unknown as { host: FishingHost }).host.showReveal = (r) => { shown.push(r); };
    run(f, 0.5);
    expect(f.chase).not.toBeNull();
    // Beaten with a second to spare: what is left is bringing it in, which takes longer than that.
    f.chase!.t = 5;
    f.fight!.outcome = 'landed';
    run(f, 3);
    expect(shown).toHaveLength(1);
    expect(f.chase).toBeNull();
    expect(store.state.quests['made-up-errand'].state).toBe('ready');
    expect(store.state.counts.escaped).toBe(1);
    expect(lines.join()).toContain('but I got it in first');
  });

  it('never comes for a fish that is only being brought in', () => {
    const { f, store } = hooked(6);
    f.fight!.outcome = 'landed';
    run(f, 3);
    expect(f.phase).toBe('reveal');
    expect(store.state.counts.escaped ?? 0).toBe(0);
  });

  it('without a warning it takes the fish there and then, as it always has', () => {
    const { f, lines } = hooked(undefined);
    run(f, 0.1);
    expect(f.taken).not.toBeNull();
    expect(f.chase).toBeNull();
    expect(lines.length).toBeGreaterThan(0);
  });

  it('comes alone: nothing else takes the fish while it is behind it', () => {
    const { f, inner, fightOn } = hooked(6);
    fightOn(0.2);
    inner.takers.push({ ...inner.takers[0], warnS: undefined });
    fightOn(4);
    expect(f.phase).toBe('fight');
  });

  it('goes when the fish is lost another way, and is not there for the next', () => {
    const { f, inner, fightOn } = hooked(6);
    fightOn(0.2);
    expect(f.chase).not.toBeNull();
    f.fight!.outcome = 'snapped';
    run(f, 0.2);
    expect(f.chase).toBeNull();
    f.reset();
    expect(inner.takers).toEqual([]);
  });

  it('gives no warning anywhere in the game as it is', async () => {
    const { content } = await import('./helpers');
    expect(Object.values(content.locations).flatMap((l) => l.takers).filter((t) => t.warnS)).toEqual([]);
  });
});

/** A canvas that writes down what is called on it. */
function pad() {
  const calls: { name: string; args: number[] }[] = [];
  const g = new Proxy({} as Record<string, unknown>, {
    get: (o, k: string) => o[k] ?? ((...args: number[]) => { calls.push({ name: k, args }); return { addColorStop: () => {} }; }),
    set: (o, k: string, v) => { o[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { g, calls, count: (name: string) => calls.filter((x) => x.name === name).length };
}

describe('small fish scattering', () => {
  it('is a sign of him that is seen from the shore, and drawn', () => {
    expect(signed.issues.errors).toEqual([]);
    const content = signed.content;
    const { f, store } = sceneAt(content);
    const leg = content.legendaries.ironjaw;
    const sign = leg.signs.find((g) => g.kind === 'scatter')!;
    f.shownSigns = [];
    const before = pad();
    f.drawWater(before.g, LIGHT);
    showSign(f, leg, sign);
    expect(f.shownSigns[0]).toMatchObject({ seen: false });
    run(f, 0.6);
    const during = pad();
    f.drawWater(during.g, LIGHT);
    expect(during.count('ellipse') - before.count('ellipse')).toBeGreaterThanOrEqual(26);
    run(f, 1);
    expect(f.shownSigns[0].seen).toBe(true);
    expect(store.state.legends.ironjaw.signs[sign.id]).toBeDefined();
    run(f, 1.5);
    expect(f.shownSigns).toHaveLength(0);
  });
});

describe('a follow that stops at the line', () => {
  it('stays at the line while the lure comes home, and is seen all the same', () => {
    const content = signed.content;
    const { f, store } = sceneAt(content, 'skipper-plug');
    const leg = content.legendaries.ironjaw;
    const sign = leg.signs.find((g) => g.stops)!;
    expect(signOpen(store.state, store.ctx(), leg.id, sign.id)).toBe(true);
    // A cast to the end of the open water, worked home.
    cast(f, 400);
    run(f, 2);
    expect(f.phase).toBe('retrieve');
    f.follow = { leg, sign, t: 0, dir: 1, x: f.lurePos().x };
    expect(stopLine(f)).toBe(f.line!.from);
    const p = pad();
    run(f, 0.5);
    f.drawWater(p.g, LIGHT);
    // Drawn with his nose at the line, however near the lure is by now.
    const y = f.yOf(f.line!.from);
    expect(p.calls.some((x) => x.name === 'translate' && Math.abs(x.args[1] - y * H) < 0.12 * H && Math.abs(x.args[0] - f.follow!.x * W) < 1)).toBe(true);
    run(f, 3);
    expect(f.follow).toBeNull();
    expect(store.state.legends.ironjaw.signs[sign.id]).toBeDefined();
  });

  it('any other follow has no line to stop at', () => {
    const { f } = sceneAt(signed.content, 'skipper-plug');
    const leg = signed.content.legendaries.ironjaw;
    f.follow = { leg, sign: { ...leg.signs.find((g) => g.stops)!, stops: undefined }, t: 0, dir: 1, x: 0.5 };
    expect(stopLine(f)).toBeNull();
  });
});

describe('the wet mark on a pile', () => {
  const piles = c.locations[REEF].scene.piles!;
  it('is drawn above the water while the tide falls, and not at all while it rises', () => {
    const wet = pad();
    drawPiles(wet.g, W, H, IDENTITY, piles, { up: 0.5, wet: 1 }, LIGHT);
    const ys = wet.calls.filter((x) => x.name === 'lineTo').map((x) => x.args[1]);
    const water = piles[0].y * H;
    expect(Math.min(...ys)).toBeCloseTo(water - 0.5 * piles[0].range * H, 0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(water + 0.01);
    const dry = pad();
    drawPiles(dry.g, W, H, IDENTITY, piles, { up: 0.5, wet: 0 }, LIGHT);
    expect(dry.calls).toEqual([]);
  });

  afterEach(() => { vi.unstubAllGlobals(); });

  it('reaches the engine at a place that has piles, by the tide there', () => {
    const wetAt = (t: number) => {
      const scr = stage();
      const store = new Store(fisher(REEF, 'arrival'), { content: c, now: () => t, deviceTz: 'America/Belize' });
      const engine = new Engine(scr.canvas, store, audio, { onPhase: () => {}, showReveal: () => {}, toast: () => {}, askGuide: () => {} } as never);
      engine.setLocation(REEF);
      engine.start();
      scr.run(0.5);
      engine.stop();
      return (engine as unknown as { wet: { wet: number } | null }).wet;
    };
    expect(wetAt(whenTide('falling', Date.UTC(2027, 5, 10)))?.wet).toBe(1);
    expect(wetAt(whenTide('rising', Date.UTC(2027, 5, 10)))?.wet).toBe(0);
  });
});
