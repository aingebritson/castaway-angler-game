/**
 * Fishing down a hole (`Zone.hole`, decisions entry 153). Alaska's lake under ice is the one built so far: a tap or a
 * pull lets the line straight down, all that happens to it is seen in the hole, and nothing is drawn on the snow.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import type { Location } from '../src/content/schema';
import type { Fishing } from '../src/scenes/fishing';
import type { FishingHost } from '../src/scenes/fishing/types';
import { lightFor } from '../src/scenes/light';
import { sunAt } from '../src/state/core';
import { zonesNow } from '../src/state/travel';
import { content, ctxAt } from './helpers';
import { fisher, sceneAt, thumb } from './stage';

/** Every fish the scene paints, on the water or under it. */
const painted = vi.hoisted(() => [] as unknown[]);
vi.mock('../src/scenes/silhouettes', async (real) => ({ ...(await real<object>()), drawShape: (_g: unknown, shape: unknown) => { painted.push(shape); } }));
beforeEach(() => { painted.length = 0; });

const LAKE = 'the-lake';
const DEEP_WINTER = '2026-12-26T21:00:00Z';
const SCREENS = [{ w: 390, h: 844 }, { w: 375, h: 667 }, { w: 320, h: 568 }, { w: 520, h: 1180 }];
/** The painted rim stands this much above and around the middle of the water, in half-heights and half-widths of it. */
const RIM = 1.7;

function onTheIce(rig = 'alaska-arrival', items: string[] = [], host: Partial<FishingHost> = {}, screen = SCREENS[0]) {
  return sceneAt(LAKE, DEEP_WINTER, fisher(LAKE, rig, ['ice-auger', ...items]), host, screen);
}

/** Press, slide this far, and lift. */
function press(f: Fishing, x: number, y: number, dx = 0, dy = 0): void {
  f.pointerDown(x, y);
  if (dx || dy) f.pointerMove(x + dx, y + dy);
  f.pointerUp(x + dx, y + dy);
}

const run = (f: Fishing, seconds: number, screen = SCREENS[0], each?: () => void) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    each?.();
    f.update(1 / 30, screen.w, screen.h);
  }
};

function inHole(f: Fishing, p: { x: number; y: number }, what: string, tall = 1): void {
  const h = f.hole!;
  expect(Math.abs(p.x - h.x) / h.rx, `${what}: across`).toBeLessThanOrEqual(1);
  expect((h.y - p.y) / h.ry, `${what}: above`).toBeLessThanOrEqual(tall);
  expect((p.y - h.y) / h.ry, `${what}: below`).toBeLessThanOrEqual(1);
}

/** A canvas that only takes note of words and of shapes filled in. */
function pad() {
  const seen = { text: [] as string[], fills: 0 };
  const props: Record<string, unknown> = {};
  const calls: Record<string, (...a: never[]) => unknown> = {
    fillText: (t: string) => { seen.text.push(t); },
    fill: () => { seen.fills++; },
    fillRect: () => { seen.fills++; },
    measureText: (t: string) => ({ width: t.length * 5.4 }),
  };
  const g = new Proxy({} as CanvasRenderingContext2D, {
    get: (_, k: string) => (k in props ? props[k] : calls[k] ?? (() => (k.startsWith('create') ? { addColorStop: () => {} } : undefined))),
    set: (_, k: string, v) => { props[k] = v; return true; },
  });
  return { g, seen };
}

describe('letting the line down', () => {
  it('takes a tap or any pull, and always ends in the hole, on every screen', () => {
    let drops = 0;
    for (const screen of SCREENS) for (const rig of ['alaska-arrival', 'alaska-spoon', 'starter']) {
      const phases = new Set<string>();
      const { f, store } = onTheIce(rig, [], { onPhase: (p) => phases.add(p) }, screen);
      for (const [dx, dy] of [[0, 0], [3, 5], [0, 40], [-90, 60], [90, 150], [0, 260], [40, -120]]) {
        f.reset();
        run(f, 0.5, screen);
        press(f, screen.w * 0.3, screen.h * 0.5, dx, dy);
        const at = `${rig} ${screen.w} ${dx},${dy}`;
        expect(f.phase, at).toBe('flying');
        run(f, 1, screen);
        expect(['waiting', 'retrieve'], at).toContain(f.phase);
        inHole(f, f.floatPos, at);
        expect(f.cast.zoneId).toBe('through-ice');
        drops++;
      }
      expect(phases.has('aiming')).toBe(false);
      expect(store.state.counts['cast:the-lake/through-ice']).toBe(7);
      expect(store.state.counts.longCast ?? 0).toBe(0);
    }
    expect(drops).toBe(84);
  });

  it('is the same cast every time, so a harder pull is worth nothing', () => {
    const at = (dy: number) => { const { f } = onTheIce(); press(f, 100, 300, 0, dy); run(f, 1); return f.cast.d; };
    expect([0, 60, 260].map(at)).toEqual([0, 0, 0].map(() => content.balance.hole.depth));
  });

  it('opens the guide when the tap is on the zone’s name, and leaves the line where it is', () => {
    const asked: string[] = [];
    const { f, store } = onTheIce('alaska-arrival', [], { askGuide: (z: string) => { asked.push(z); } });
    const p = pad();
    f.drawOver(p.g, lightFor(sunAt(store.ctx(), LAKE), false));
    const [tag] = f.zoneTags;
    press(f, (tag.x + tag.w / 2) * 390, (tag.y + tag.h / 2) * 844);
    expect(asked).toEqual(['through-ice']);
    expect(f.phase).toBe('idle');
  });

  it('is not done by the tap that reels it in, nor by one straight after', () => {
    const { f } = onTheIce();
    press(f, 100, 300);
    run(f, 1);
    f.pointerDown(100, 300);
    expect(f.phase).toBe('reelin');
    while (f.phase !== 'idle') run(f, 1 / 30);
    f.pointerUp(100, 300);
    expect(f.phase).toBe('idle');
    press(f, 100, 300);
    expect(f.phase).toBe('idle');
    run(f, 0.5);
    press(f, 100, 300);
    expect(f.phase).toBe('flying');
  });

  it('says what is missing when there is nothing to fish with', () => {
    const said: string[] = [];
    const s = fisher(LAKE, 'alaska-arrival', ['ice-auger']);
    s.rig.bait = null;
    const { f } = sceneAt(LAKE, DEEP_WINTER, s, { toast: (t: string) => { said.push(t); } });
    press(f, 100, 300);
    expect(f.phase).toBe('idle');
    expect(said).toHaveLength(1);
  });

  it('leaves open water as it was: a pull aims, a tap does not cast', () => {
    const { f } = sceneAt(LAKE, '2027-07-10T21:00:00Z', fisher(LAKE, 'alaska-arrival', ['ice-auger']));
    expect(f.hole).toBeNull();
    press(f, 100, 300);
    expect(f.phase).toBe('idle');
    f.pointerDown(100, 300);
    f.pointerMove(100, 450);
    expect(f.phase).toBe('aiming');
  });
});

describe('what is seen of it', () => {
  /** Fish for some minutes with a person's thumb, looking at every frame. */
  function watch(rig: string, minutes: number) {
    const seen = { fights: 0, thrashes: 0, landed: 0, swims: new Set<number>(), tips: new Set<number>() };
    const { f, store } = onTheIce(rig, [], { showReveal: () => { seen.landed++; } });
    const L = lightFor(sunAt(store.ctx(), LAKE), false);
    const hand = thumb(() => f);
    let was = '';
    let thrashing = false;
    for (let t = 0; t < minutes * 60; t += 1 / 30) {
      if (f.phase === 'idle') press(f, 100, 300);
      else if (f.phase === 'reveal') f.afterReveal();
      else if (f.phase === 'retrieve') {
        const { holding } = f as unknown as { holding: boolean };
        const want = f.lure.speed < 0.72;
        if (want && !holding) f.pointerDown(100, 400);
        if (!want && holding) f.pointerUp(100, 400);
      } else hand();
      f.update(1 / 30, 390, 844);
      if (f.phase === 'fight' && was !== 'fight') seen.fights++;
      if (f.jumpT > 0 && !thrashing) seen.thrashes++;
      thrashing = f.jumpT > 0;
      was = f.phase;
      const at = `${rig} ${f.phase} ${t.toFixed(1)}`;
      if (f.phase === 'waiting' || f.phase === 'bite') inHole(f, f.floatPos, at);
      if (f.phase === 'fight') {
        inHole(f, f.fishPos(), at);
        seen.swims.add(Math.round(f.fishPos().x * 100));
      }
      if (f.phase === 'landing') inHole(f, f.floatPos, at);
      if (f.phase === 'retrieve') {
        inHole(f, f.lurePos(), at);
        seen.tips.add(Math.round(f.rodTip().y * 300));
      }
      for (const d of f.drops) inHole(f, d, `${at} drop`, RIM);
      for (const r of f.ripples) inHole(f, r, `${at} ripple`);
      expect(f.swimmers, at).toEqual([]);
      // The water has nothing in it but rings: a fish under the surface is a filled shape.
      const p = pad();
      f.drawWater(p.g, L);
      expect(p.seen.fills, at).toBe(0);
      f.drawOver(p.g, L);
    }
    return seen;
  }

  it('on bait: the line moves about in the hole, a jump is a thrash, and the fish shows only once it is landed', () => {
    const seen = watch('alaska-arrival', 12);
    expect(seen.fights).toBeGreaterThan(5);
    expect(seen.thrashes).toBeGreaterThan(3);
    expect(seen.landed).toBeGreaterThan(5);
    expect(seen.swims.size).toBeGreaterThan(5);
    expect(painted).toEqual([]);
  });

  it('on a lure: the rod works it up and down, and it is never dragged over the snow', () => {
    const seen = watch('alaska-spoon', 6);
    expect(seen.fights).toBeGreaterThan(3);
    expect(seen.tips.size).toBeGreaterThan(3);
    expect(painted).toEqual([]);
  });

  it('shows what the fish finder reads by the hole, with no aiming to show it', () => {
    const words = (items: string[]) => {
      const { f, store } = onTheIce('alaska-arrival', items);
      const p = pad();
      f.drawOver(p.g, lightFor(sunAt(store.ctx(), LAKE), false));
      return p.seen.text.join(' ');
    };
    expect(words([])).toContain('Through the ice');
    expect(words([])).not.toContain('below');
    expect(words(['fish-finder'])).toMatch(/Through the ice · finder: \d kinds? below/);
  });
});

describe('a hole in the content', () => {
  it('is never open on a day when other water at the place is, for nothing could then be aimed at', () => {
    const holes = Object.values(content.locations).filter((l) => l.zones.some((z) => z.hole));
    expect(holes.map((l) => l.id)).toEqual([LAKE]);
    for (const l of holes) for (let day = 0; day < 366; day++) {
      const open = zonesNow(ctxAt(Date.parse('2026-12-01T21:00:00Z') + day * 86_400_000), l.id, fisher(l.id, 'alaska-arrival', ['ice-auger'])).filter((z) => z.cast);
      if (open.some((z) => z.hole)) expect(open.map((z) => z.id), `day ${day}`).toHaveLength(1);
    }
  });

  const errors = (change: (lake: Location) => void): string[] => {
    const files = structuredClone(readContentFiles());
    change((files['locations/alaska.json'] as Location[]).find((l) => l.id === LAKE)!);
    return assembleContent(files).issues.errors;
  };
  const ice = (l: Location) => l.zones.find((z) => z.id === 'through-ice')!;

  it('is checked: one to a place, inside the painting, and with nothing in it that needs open water', () => {
    expect(errors(() => {})).toEqual([]);
    expect(errors((l) => { ice(l).hole!.x = 0.95; })).toEqual([expect.stringContaining('runs off the painting')]);
    expect(errors((l) => { l.zones.find((z) => z.id === 'open-water')!.hole = { ...ice(l).hole! }; })).toEqual([expect.stringContaining('more than one zone is a hole')]);
    expect(errors((l) => { ice(l).structure = { kind: 'timber', side: 'left', pull: 0.5 }; }).join()).toContain('has no cover in it');
    expect(errors((l) => { l.sightZones = ['through-ice']; }).join()).toContain('no fish can be seen to cast to');
  });
});
