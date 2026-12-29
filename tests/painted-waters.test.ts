/**
 * Paintings with ground between their waters (decisions entry 152): Anchor Point has a river, a gravel beach and the
 * surf beyond it; the Spit has the Fishing Hole, the harbour and the open bay. A cast lands in water that is open to
 * the player, wherever in the painting that is, and the water that is closed says so while they aim.
 */
import { describe, expect, it } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import type { Location } from '../src/content/schema';
import type { Fishing } from '../src/scenes/fishing';
import { castRange } from '../src/sim/catch';
import { closedWater } from '../src/state/travel';
import { content, ctxAt } from './helpers';
import { fisher, sceneAt } from './stage';

const PLACES = ['anchor-point', 'the-spit'];
/** Midday through the year: ice-cold winter, the river opening, both runs at the Hole and the gap between them. */
const DAYS = ['2026-12-26', '2027-05-15', '2027-07-12', '2027-08-10', '2027-09-30', '2027-11-05'].map((d) => `${d}T21:00:00Z`);
const SCREENS = [{ w: 390, h: 844 }, { w: 320, h: 568 }, { w: 820, h: 1180 }];

/** Pull back this far and this much to the side, let go, and wait for the bait or the lure to come down. */
function cast(f: Fishing, down: number, across: number, screen = SCREENS[0]): void {
  f.pointerDown(190, 300);
  f.pointerMove(190 - across, 300 + down);
  f.pointerUp(190 - across, 300 + down);
  for (let i = 0; i < 60 && f.phase === 'flying'; i++) f.update(1 / 30, screen.w, screen.h);
}

describe('a cast', () => {
  it('lands in water the player can fish, whatever the day, the pull, the rod or the screen', () => {
    let casts = 0;
    for (const place of PLACES) for (const day of DAYS) for (const items of [[], ['bay-skiff']]) for (const rig of ['starter', 'alaska-arrival']) for (const screen of SCREENS) {
      const { f, store } = sceneAt(place, day, fisher(place, rig, items), {}, screen);
      const shut = closedWater(store.state, store.ctx(), place).map((c) => c.zone);
      for (const down of [36, 48, 60, 90, 130, 180, 260]) for (const across of [-90, 0, 90]) {
        f.reset();
        cast(f, (down * screen.h) / 844, across, screen);
        const at = `${place} ${day.slice(0, 10)} ${rig} ${screen.w} pull ${down}`;
        expect(['waiting', 'retrieve'], at).toContain(f.phase);
        const zone = f.zones.find((z) => z.id === f.cast.zoneId)!;
        const { near, far } = f.edgesOf(zone)!;
        expect(f.floatPos.y, at).toBeLessThanOrEqual(near + 0.002);
        expect(f.floatPos.y, at).toBeGreaterThanOrEqual(far - 0.002);
        for (const z of shut) {
          const e = f.edgesOf(z)!;
          expect(f.floatPos.y < e.near - 0.003 && f.floatPos.y > e.far + 0.003, `${at} is in ${z.id}, which is closed`).toBe(false);
        }
        casts++;
      }
    }
    expect(casts).toBeGreaterThan(2000);
  });

  it('is within any rod’s reach in each zone that the rod could fish before', () => {
    const alaska = Object.values(content.locations).filter((l) => l.regionId === 'alaska').flatMap((l) => l.zones.filter((z) => z.cast));
    // The island's bamboo is the least rod anyone sails with; the old rod is left behind on the raft.
    const bamboo = castRange({ rod: content.items['bamboo-rod'] } as never);
    for (const place of PLACES) for (const z of content.locations[place].zones) expect(z.minCastRange, z.id).toBeLessThan(bamboo - 0.15);
    expect(alaska.length).toBeGreaterThan(10);
  });

  it('at the Spit goes over the painting in the painting’s order: the Hole, the floats, the bay', () => {
    const { f } = sceneAt('the-spit', '2027-06-20T20:00:00Z');
    expect(f.bands.map((b) => b.zone.id)).toEqual(['fishing-hole', 'harbour-floats', 'spit-beach']);
    const ys = Array.from({ length: 40 }, (_, i) => f.yOf(0.05 + i * 0.022));
    for (let i = 1; i < ys.length; i++) expect(ys[i]).toBeLessThan(ys[i - 1]);
  });
});

describe('a lure on its way home', () => {
  /** Cast as far as the rod goes, then work it in with a fish ready to take it the moment it can. */
  function work(place: string, day: string, eager: boolean) {
    const { f } = sceneAt(place, day, fisher(place, 'alaska-spoon'));
    const seen: { y: number; phase: string }[] = [];
    cast(f, 260, 0);
    expect(f.phase).toBe('retrieve');
    for (let i = 0; i < 30 * 40 && f.phase !== 'idle'; i++) {
      if (f.phase === 'retrieve') {
        f.lure.rate = eager ? 6 : 0;
        const [slowest, fastest] = f.rig()!.lure!.lure!.speedBand;
        const slow = f.lure.speed < (slowest + fastest) / 2;
        const held = (f as unknown as { holding: boolean }).holding;
        if (slow && !held) f.pointerDown(100, 300);
        if (!slow && held) f.pointerUp(100, 300);
      } else if (eager && f.phase !== 'reelin') break;
      f.update(1 / 30, 390, 844);
      seen.push({ y: f.floatPos.y, phase: f.phase });
    }
    return { f, seen };
  }
  const wet = (f: Fishing, y: number) => f.zones.some((z) => { const e = f.edgesOf(z)!; return y <= e.near + 0.004 && y >= e.far - 0.004; });

  it('is only ever taken in open water, never over the gravel or in what is closed', () => {
    let taken = 0;
    for (const place of PLACES) for (const day of DAYS) for (let n = 0; n < 6; n++) {
      const { f } = work(place, day, true);
      if (!f.bite) continue;
      taken++;
      expect(wet(f, f.floatPos.y), `${place} ${day} at ${f.floatPos.y}`).toBe(true);
      expect(f.zones.map((z) => z.id)).toContain(f.cast.zoneId);
    }
    expect(taken).toBeGreaterThan(20);
  });

  it('comes in over the gravel in one move, and all the way to hand', () => {
    const { f, seen } = work('anchor-point', '2027-08-10T21:00:00Z', false);
    const over = seen.filter((p) => p.phase === 'retrieve' && !wet(f, p.y));
    expect(over.length).toBeGreaterThan(2);
    expect(over.length).toBeLessThan(15);
    expect(f.phase).toBe('idle');
    // With the river shut, the surf is the nearest water: the end of the line comes in over the closed river as any line does.
    const winter = work('anchor-point', '2026-12-26T21:00:00Z', false).seen;
    expect(winter.some((p) => p.phase === 'reelin')).toBe(true);
    expect(winter.filter((p) => p.phase === 'retrieve').every((p) => p.y <= f.edgesOf(content.locations['anchor-point'].zones.find((z) => z.id === 'anchor-beach'))!.near + 0.004)).toBe(true);
  });
});

describe('a fish on the line', () => {
  it('comes in steadily from where it was hooked: no leap from one water to the next', () => {
    const { f } = sceneAt('anchor-point', '2027-08-10T21:00:00Z', fisher('anchor-point', 'alaska-arrival', ['marlys-skiff']));
    cast(f, 190, 0);
    const from = f.floatPos.y;
    const sp = content.species['oncorhynchus-kisutch'];
    f.bite = { kind: 'fish', speciesId: sp.id, lengthCm: 60, weightKg: 3, ratio: 0.6, outcome: 'fight', hookWindowS: 1, grade: 'common' } as never;
    f.strike();
    expect(f.phase).toBe('fight');
    expect(f.fishPos().y).toBeCloseTo(from, 2);
    let last = f.fishPos().y;
    for (let dist = f.fight!.dist; dist > 0.02; dist -= 0.005) {
      f.fight!.dist = dist;
      const { y } = f.fishPos();
      expect(Math.abs(y - last)).toBeLessThan(0.02);
      expect(y).toBeGreaterThanOrEqual(last - 1e-9);
      last = y;
    }
    expect(last).toBeGreaterThan(0.8);
  });
});

describe('water that is closed', () => {
  const said = (place: string, day: string, items: string[] = []) =>
    Object.fromEntries(closedWater(fisher(place, 'alaska-arrival', items), ctxAt(`${day}T21:00:00Z`), place).map((c) => [c.zone.id, c.why]));

  it('says why, and the day it opens', () => {
    expect(said('anchor-point', '2026-12-26')).toEqual({
      'river-mouth': expect.stringContaining('the 16th of July'),
      nearshore: expect.stringContaining('skiff'),
    });
    expect(said('anchor-point', '2027-08-10')).toEqual({ nearshore: expect.stringContaining('skiff') });
    for (const skiff of ['bay-skiff', 'marlys-skiff']) expect(said('anchor-point', '2027-08-10', [skiff])).toEqual({});
    expect(said('the-spit', '2026-12-26')).toEqual({ 'fishing-hole': expect.stringContaining('the 10th of May') });
    expect(said('the-spit', '2027-07-12')).toEqual({ 'fishing-hole': expect.stringContaining('the 20th of July') });
    expect(said('the-spit', '2027-06-20')).toEqual({});
  });

  it('is drawn while aiming, in its place, with its name and its reason, and nothing is greyed when all is open', () => {
    const words = (place: string, day: string, items: string[] = []) => {
      const { f } = sceneAt(place, `${day}T21:00:00Z`, fisher(place, 'alaska-arrival', items));
      const text: { t: string; y: number }[] = [];
      const props: Record<string, unknown> = {};
      const g = new Proxy({} as CanvasRenderingContext2D, {
        get: (_, k: string) => props[k] ?? (k === 'fillText' ? (t: string, _x: number, y: number) => { text.push({ t, y: y / 844 }); } : k === 'measureText' ? (t: string) => ({ width: t.length * 6 }) : () => (k.startsWith('create') ? { addColorStop: () => {} } : undefined)),
        set: (_, k: string, v) => { props[k] = v; return true; },
      });
      f.pointerDown(190, 300);
      f.pointerMove(190, 420);
      f.drawOver(g, { shade: (c: string) => c, night: 0 } as never);
      return { f, text };
    };
    const { f, text } = words('anchor-point', '2026-12-26');
    const river = f.edgesOf(content.locations['anchor-point'].zones[0])!;
    const name = text.find((l) => l.t === 'Anchor River mouth')!;
    expect(name.y).toBeGreaterThan(river.far);
    expect(name.y).toBeLessThan(river.near);
    expect(text.map((l) => l.t).join(' ')).toContain('16th of July');
    expect(words('anchor-point', '2027-08-10', ['marlys-skiff']).text.filter((l) => /shut|skiff/.test(l.t))).toEqual([]);
  });

  it('leaves every word readable while aiming: no name, label or message over another, at any pull or angle', () => {
    type Box = { t: string; l: number; r: number; top: number; foot: number };
    // About as wide as the phone's font, and as tall as its letters with their tails.
    const size = (font: string) => Number(/(\d+)px/.exec(font)![1]);
    const cases: [string, string, string[]][] = [
      ['anchor-point', '2026-12-26', []], ['anchor-point', '2026-12-26', ['marlys-skiff']],
      ['anchor-point', '2027-08-10', []], ['anchor-point', '2027-08-10', ['marlys-skiff']],
      ['the-spit', '2026-12-26', []], ['the-spit', '2027-06-20', []],
    ];
    const clashes = new Map<string, string>();
    let looks = 0;
    for (const [place, day, items] of cases) for (const finder of [[], ['fish-finder']]) for (const screen of [{ w: 390, h: 844 }, { w: 375, h: 667 }]) {
      const { f } = sceneAt(place, `${day}T21:00:00Z`, fisher(place, 'alaska-arrival', [...items, ...finder]), {}, screen);
      let boxes: Box[] = [];
      let props: Record<string, unknown> = {};
      const kept: Record<string, unknown>[] = [];
      const wide = (t: string) => t.length * size(String(props.font)) * 0.55;
      const g = new Proxy({} as CanvasRenderingContext2D, {
        get: (_, k: string) => props[k] ?? (k === 'fillText' ? (t: string, x: number, y: number) => {
          const [w, fs] = [wide(t), size(String(props.font))];
          const l = props.textAlign === 'center' ? x - w / 2 : x;
          const foot = props.textBaseline === 'middle' ? y + fs * 0.55 : y;
          boxes.push({ t, l, r: l + w, top: foot - fs * 1.1, foot });
        } : k === 'measureText' ? (t: string) => ({ width: wide(t) })
          : k === 'save' ? () => { kept.push({ ...props }); } : k === 'restore' ? () => { props = kept.pop()!; }
          : () => (k.startsWith('create') ? { addColorStop: () => {} } : undefined)),
        set: (_, k: string, v) => { props[k] = v; return true; },
      });
      f.pointerDown(190, 300);
      for (let down = 36; down <= 300; down += 6) for (let across = -160; across <= 160; across += 32) {
        f.pointerMove(190 - across, 300 + down);
        expect(f.phase).toBe('aiming');
        boxes = [];
        f.drawOver(g, { shade: (c: string) => c, night: 0 } as never);
        looks++;
        const at = `${place} ${day} ${[...items, ...finder].join('+')} ${screen.w}x${screen.h}`;
        boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
          if (a.l < b.r - 1 && b.l < a.r - 1 && a.top < b.foot - 1 && b.top < a.foot - 1) clashes.set(`${at}: "${a.t}" and "${b.t}"`, `pull ${down}, ${across} across`);
        }));
        for (const b of boxes) if (b.l < 0 || b.r > screen.w) clashes.set(`${at}: "${b.t}" runs off the screen`, `pull ${down}, ${across} across`);
        // What is said of closed water is said on it, and in a thin band in one row, clear of the breakers at its foot.
        for (const { zone, why } of f.closed()) {
          const e = f.edgesOf(zone)!;
          const rows = boxes.filter((b) => b.t !== zone.name && why.includes(b.t));
          expect(rows.map((b) => b.t).join(' ')).toBe(why);
          if ((e.near - e.far) * screen.h < 60 && rows.length > 1) clashes.set(`${at}: "${why}" takes ${rows.length} rows`, `pull ${down}`);
          for (const b of rows) if (b.top < e.far * screen.h - 2 || b.foot > e.near * screen.h + 2) clashes.set(`${at}: "${b.t}" is outside ${zone.name}`, `pull ${down}`);
        }
      }
    }
    expect([...clashes].map(([what, when]) => `${what} (${when})`)).toEqual([]);
    expect(looks).toBeGreaterThan(10_000);
  });

  it('is nothing at places whose zones simply follow on from one another', () => {
    for (const l of Object.values(content.locations)) if (!PLACES.includes(l.id)) expect(closedWater(fisher(l.id), ctxAt(DAYS[0]), l.id), l.id).toEqual([]);
  });
});

describe('the validator', () => {
  const errors = (change: (l: (id: string) => Location) => void): string[] => {
    const files = structuredClone(readContentFiles());
    change((id) => (files['locations/alaska.json'] as Location[]).find((l) => l.id === id)!);
    return assembleContent(files).issues.errors;
  };
  const zone = (l: Location, id: string) => l.zones.find((z) => z.id === id)!;

  it('wants every zone of such a place put in its painting, in order, none over another', () => {
    expect(errors((l) => { delete zone(l('the-spit'), 'spit-beach').painted; })).toEqual([expect.stringContaining('spit-beach does not')]);
    expect(errors((l) => { zone(l('the-spit'), 'harbour-floats').painted!.near = 0.6; })).toEqual([expect.stringContaining('it overlaps fishing-hole')]);
    expect(errors((l) => { zone(l('anchor-point'), 'nearshore').painted!.far = 0.4; })).toEqual([expect.stringContaining('the near edge is not below the far one')]);
  });

  it('wants it wherever water can close beside water that stays open, with the words for it', () => {
    expect(errors((l) => { for (const z of l('anchor-point').zones) delete z.painted; })).toEqual([expect.stringContaining('none says where in the painting it is')]);
    expect(errors((l) => { delete zone(l('anchor-point'), 'river-mouth').closed; })).toEqual([expect.stringContaining('no "closed" line')]);
  });
});
