/**
 * What the player sees of the zones (decisions entry 151): a line on the water where one zone gives way to the next,
 * and none across the nearest, which starts at the feet; names where the water they name is.
 */
import { describe, expect, it } from 'vitest';
import { Fishing } from '../src/scenes/fishing';
import * as events from '../src/scenes/fishing/events';
import * as swim from '../src/scenes/fishing/swimmers';
import { lightFor } from '../src/scenes/light';
import { castBands } from '../src/sim/water';
import { castRange } from '../src/sim/catch';
import { sunAt } from '../src/state/actions';
import { type GameState, newGame } from '../src/state/state';
import { Store } from '../src/state/store';
import { reachFor, zonesNow } from '../src/state/travel';
import { content, ctxAt, equip } from './helpers';
import { audio } from './stage';

const W = 390;
const H = 844;

interface Drawn {
  /** Lines right across the screen, by their height in pixels. */
  lines: number[];
  text: { text: string; x: number; y: number; base: string }[];
  /** Rounded boxes: the zone tags. */
  boxes: { y: number; h: number }[];
}

/** A canvas that notes full-width lines, words and tag boxes. */
function pad(): { g: CanvasRenderingContext2D; drawn: Drawn } {
  const drawn: Drawn = { lines: [], text: [], boxes: [] };
  const props: Record<string, unknown> = {};
  let from: [number, number] | null = null;
  const calls: Record<string, (...a: never[]) => unknown> = {
    moveTo: (x: number, y: number) => { from = [x, y]; },
    lineTo: (x: number, y: number) => { if (from && from[0] === 0 && x === W && from[1] === y) drawn.lines.push(y); },
    fillText: (text: string, x: number, y: number) => { drawn.text.push({ text, x, y, base: String(props.textBaseline) }); },
    roundRect: (_x: number, y: number, _w: number, h: number) => { drawn.boxes.push({ y, h }); },
    measureText: (t: string) => ({ width: t.length * 6.2 }),
  };
  const g = new Proxy({} as CanvasRenderingContext2D, {
    get(_, k: string) {
      if (k in props) return props[k];
      return calls[k] ?? (() => (k.startsWith('create') ? { addColorStop: () => {} } : undefined));
    },
    set(_, k: string, v) { props[k] = v; return true; },
  });
  return { g, drawn };
}

function player(place: string, rigId = 'alaska-arrival', items: string[] = []): GameState {
  const s = equip(newGame(5, Date.parse('2027-01-01T00:00:00Z')), rigId, { bait: 50 });
  Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true, hasRod: true });
  for (const id of ['lantern', ...items]) s.inventory[id] = 1;
  s.locationId = place;
  s.visited[place] = true;
  s.stats.casts = 100;
  return s;
}

/** The scene as the engine makes it: with the zones the player can fish that day. */
function sceneAt(place: string, when: string, s = player(place)) {
  const store = new Store(s, { content, now: () => Date.parse(when), deviceTz: 'America/Belize' });
  const loc = content.locations[place];
  const f = new Fishing({ ...loc, zones: zonesNow(store.ctx(), place, s) }, 0.3, { store, audio, onPhase: () => {}, showReveal: () => {}, toast: () => {}, askGuide: () => {} });
  f.update(1 / 30, W, H);
  const L = lightFor(sunAt(store.ctx(), place), false);
  const draw = (): Drawn => { const p = pad(); f.drawOver(p.g, L); return p.drawn; };
  const aim = (pull = 150): Drawn => {
    f.pointerDown(190, 400);
    f.pointerMove(190, 400 + pull);
    expect(f.phase).toBe('aiming');
    return draw();
  };
  return { f, store, draw, aim };
}

/** Everywhere a line can be cast, in the middle of every month. */
const everywhere = Object.values(content.locations).filter((l) => l.zones.some((z) => z.cast)).flatMap((l) =>
  Array.from({ length: 12 }, (_, m) => [l.id, `2027-${String(m + 1).padStart(2, '0')}-15T20:00:00Z`] as const),
);

describe('the lines on the water while aiming', () => {
  it('are one fewer than the zones, everywhere and all year: none for the nearest', () => {
    let nearestAboveZero = 0;
    for (const [place, when] of everywhere) {
      const s = player(place, 'alaska-arrival', ['marlys-skiff', 'ice-auger']);
      if (!zonesNow(ctxAt(when), place, s).some((z) => z.cast)) continue;
      const { f, aim } = sceneAt(place, when, s);
      const { lines } = aim();
      const at = `${place} ${when.slice(0, 10)}`;
      expect(lines, at).toHaveLength(f.zones.length - 1);
      expect(lines.map(Math.round), at).toEqual(f.bands.slice(1).map((b) => Math.round(f.yOf(b.from) * H)));
      if (f.zones[0].minCastRange > 0) nearestAboveZero++;
    }
    // The case this is about does come up: the Bay and the Kenai all year, the lake in summer.
    expect(nearestAboveZero).toBeGreaterThan(24);
  });

  it('and the nearest zone’s name stands at the foot of the water, where one that starts at nothing has it', () => {
    const y = (place: string, name: string) => sceneAt(place, '2027-08-10T20:00:00Z').aim().text.find((t) => t.text.startsWith(name))!.y;
    const foot = y('town-pier', content.locations['town-pier'].zones.find((z) => z.minCastRange === 0)!.name);
    expect(y('kachemak-bay', 'South shore')).toBeCloseTo(foot, 0);
    expect(y('kenai-river', 'Lower river')).toBeCloseTo(foot, 0);
    expect(y('the-lake', 'Open water')).toBeCloseTo(foot, 0);
  });
});

describe('the tags between casts', () => {
  it('stand in the middle of the water each zone really covers', () => {
    for (const place of ['kachemak-bay', 'kenai-river', 'the-lake', 'town-pier']) {
      const { f, draw } = sceneAt(place, '2027-08-10T20:00:00Z');
      const mids = draw().boxes.map((b) => Math.round(b.y + b.h / 2));
      expect(mids, place).toEqual(f.bands.map((b) => Math.round(f.yOf((b.from + b.to) / 2) * H)));
      expect(f.zoneTags.map((t) => t.zoneId), place).toEqual(f.zones.map((z) => z.id));
    }
  });
});

describe('what else asks where the nearest zone starts', () => {
  it('a water event in it shows anywhere from the feet out, not only past its own distance', () => {
    const { f } = sceneAt('kenai-river', '2027-07-25T20:00:00Z');
    const def = f.loc.events.find((e) => e.id === 'reds-push')!;
    const [band] = castBands(f.loc.zones);
    expect(def.zone).toBe(band.zone.id);
    const at: number[] = [];
    for (let i = 0; i < 80; i++) {
      f.events = [];
      f.eventNext = { [def.id]: 0 };
      events.updateEvents(f, 0.01);
      at.push(f.events.find((e) => e.def.id === def.id)!.d);
    }
    expect(Math.min(...at)).toBeLessThan(band.zone.minCastRange);
    expect(Math.max(...at)).toBeLessThan(band.to);
  });

  it('but an animal passing keeps its distance: no beluga at the bank', () => {
    const { f } = sceneAt('kenai-river', '2027-05-10T20:00:00Z');
    for (let i = 0; i < 80; i++) swim.spawn(f, ['sighting'], f.zones[0], true);
    const whales = f.swimmers.filter((s) => s.sightingOnly && s.zoneId === f.zones[0].id);
    expect(whales.length).toBeGreaterThan(0);
    for (const w of whales) expect(w.y).toBeLessThan(f.yOf(f.zones[0].minCastRange));
  });

  it('the Rig sheet: the nearest water is in reach of any rod, and the rest by its own distance', () => {
    const ctx = ctxAt('2027-12-26T20:00:00Z');
    const old = player('anchor-point', 'starter');
    expect(old.rig.rod).toBe('old-rod');
    const range = castRange({ rod: content.items['old-rod'] } as never);
    const zones = Object.fromEntries(content.locations['anchor-point'].zones.map((z) => [z.id, z]));
    expect(reachFor(old, ctx, 'anchor-point', zones['anchor-beach'])).toBe(0);
    expect(reachFor(old, ctx, 'anchor-point', zones.nearshore)).toBe(zones.nearshore.minCastRange);
    expect(range).toBeLessThan(zones.nearshore.minCastRange);
    // With the river open, the river is the nearest and the beach is as far as it says.
    const august = ctxAt('2027-08-10T20:00:00Z');
    expect(reachFor(old, august, 'anchor-point', zones['river-mouth'])).toBe(0);
    expect(reachFor(old, august, 'anchor-point', zones['anchor-beach'])).toBe(zones['anchor-beach'].minCastRange);
  });
});
