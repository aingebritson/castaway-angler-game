/**
 * A legend has his chance on every cast fished in his water, and it climbs (decisions entry 146): the arithmetic,
 * the reducers that hold a cast to one draw and count it, the real scene on a lure and on bait, and what an older
 * save is credited with. How long each takes in the real scene is measured by `npm run legend-odds`.
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { content, ctxAt, equip } from './helpers';
import type { Content } from '../src/content/assemble';
import type { Legendary } from '../src/content/schema';
import type { GameAudio } from '../src/platform/audio';
import { Fishing } from '../src/scenes/fishing';
import * as swim from '../src/scenes/fishing/swimmers';
import { type CatchCtx, legendChance, legendRigMatches } from '../src/sim/catch';
import { castsToHook } from '../src/sim/legends';
import { makeRng } from '../src/sim/rng';
import { rigFromPreset } from '../src/sim/simulate';
import { addItem, beginCast, loseFish, rollBite } from '../src/state/actions';
import { castsFor, drawLegend, legendDue, legendHooked, legendRec } from '../src/state/legends';
import { type GameState, SAVE_VERSION, decodeSave, migrate, newGame } from '../src/state/state';
import { Store } from '../src/state/store';

const L = content.balance.legends;
const LEGENDS = Object.values(content.legendaries);
const IRON = content.legendaries.ironjaw;
const GOLD = content.legendaries['old-gold'];
const BISHOP = content.legendaries['the-bishop'];
/** Old Gold's daylight in December, out of his season; and in October, in it. */
const DEC_DAY = '2026-12-20T18:00:00Z';
const OCT_DAY = '2026-10-15T18:00:00Z';

/** The content with these chances for every legend: 1 takes on every cast, and next to nothing never does. */
const withChance = (p: number): Content => ({
  ...content, balance: { ...content.balance, legends: { ...L, chance: { bait: p, lure: p, named: p }, offSeasonMult: 1, offPhaseMult: 1, climb: 1e-12 } },
});
const ALWAYS = withChance(1);
const NEVER = withChance(1e-12);

/** At his place, on a rig, at his best or out of it. */
const ctxOf = (leg: Legendary, rigId: string, best: { season: boolean; hour: boolean }): CatchCtx => {
  const { months, phases, moon } = leg.spawn;
  const month = best.season ? months[0] ?? 0 : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].find((m) => !months.includes(m))!;
  const phase = best.hour ? phases[0] ?? 'day' : (['day', 'night'] as const).find((p) => !phases.includes(p))!;
  const rig = rigFromPreset(content, rigId);
  return { content, locationId: leg.spawn.locationId, zoneId: leg.spawn.zone, phase, month, rig, method: rig.method, moon: moon?.[0] ?? 0 };
};
const HUNTS: [Legendary, string][] = [[GOLD, 'river-master-popper'], [IRON, 'master-spoon'], [BISHOP, 'master-live'], [BISHOP, 'skipper-plug']];

describe('his chance, cast by cast', () => {
  it('out of season at his hour, half have him by about 120 casts, nine in ten by about 175, nearly all by about 200', () => {
    for (const [leg, rig] of HUNTS) {
      const c = ctxOf(leg, rig, { season: false, hour: true });
      const [half, nine, nearly] = [0.5, 0.9, 0.98].map((q) => castsToHook(leg, c, q));
      const where = `${leg.id} on ${rig}: ${half}, ${nine}, ${nearly}`;
      expect(half, where).toBeGreaterThanOrEqual(105);
      expect(half, where).toBeLessThanOrEqual(135);
      expect(nine, where).toBeGreaterThanOrEqual(150);
      expect(nine, where).toBeLessThanOrEqual(180);
      expect(nearly, where).toBeLessThanOrEqual(205);
    }
  });

  it('out of season and out of his hour the climb is slower, and still brings him', () => {
    for (const [leg, rig] of HUNTS) {
      const both = ctxOf(leg, rig, { season: false, hour: false });
      expect(castsToHook(leg, both, 0.5), leg.id).toBeGreaterThan(castsToHook(leg, ctxOf(leg, rig, { season: false, hour: true }), 0.5) * 1.3);
      expect(castsToHook(leg, both, 0.9), leg.id).toBeLessThan(300);
    }
  });

  it('his season still matters: at his best he comes at least eight times sooner', () => {
    for (const [leg, rig] of HUNTS) {
      const best = castsToHook(leg, ctxOf(leg, rig, { season: true, hour: true }), 0.5);
      expect(castsToHook(leg, ctxOf(leg, rig, { season: false, hour: true }), 0.5), leg.id).toBeGreaterThan(best * 8);
    }
  });

  it('for the first hundred casts it is his own; then it rises with each, never past his best, and never falls', () => {
    const off = ctxOf(GOLD, 'river-master-popper', { season: false, hour: true });
    const own = L.chance.lure * L.offSeasonMult;
    expect(legendChance(GOLD, off)).toBeCloseTo(own, 10);
    expect(legendChance(GOLD, off, L.climbAfter - 1)).toBeCloseTo(own, 10);
    expect(legendChance(GOLD, off, L.climbAfter)).toBeCloseTo(own + L.climb, 10);
    expect(legendChance(GOLD, off, L.climbAfter + 9)).toBeCloseTo(own + 10 * L.climb, 10);
    for (let n = 0; n < 1000; n++) expect(legendChance(GOLD, off, n + 1)).toBeGreaterThanOrEqual(legendChance(GOLD, off, n));
    expect(legendChance(GOLD, off, 5000)).toBe(L.chance.lure);
    const best = ctxOf(GOLD, 'river-master-popper', { season: true, hour: true });
    expect(legendChance(GOLD, best)).toBe(L.chance.lure);
    expect(legendChance(GOLD, best, 5000)).toBe(L.chance.lure);
  });

  it('no count brings him to the wrong water, the wrong moon or the wrong bait', () => {
    const c = ctxOf(BISHOP, 'master-live', { season: true, hour: true });
    expect(legendChance(BISHOP, { ...c, zoneId: 'channel' }, 5000)).toBe(0);
    expect(legendChance(BISHOP, { ...c, moon: 2 }, 5000)).toBe(0);
    expect(legendChance(BISHOP, { ...c, rig: rigFromPreset(content, 'deckhand-spoon') }, 5000)).toBe(0);
    expect(castsToHook(BISHOP, { ...c, moon: 2 }, 0.5)).toBe(Infinity);
  });

  it('nobody’s is worse than it was: a cast’s draw is worth more than all the bites a cast used to bring', () => {
    // Measured in the scene before entry 146, by a hand that misses one strike in eight: legends drew at 10% and
    // named fish at 5%, up to this many times a cast.
    expect(L.chance.bait).toBeGreaterThanOrEqual(0.1 * 1.104);
    expect(L.chance.lure).toBeGreaterThanOrEqual(0.1 * 0.327);
    expect(L.chance.named).toBeGreaterThanOrEqual(0.05 * 1.297);
    expect(L.offSeasonMult).toBeGreaterThanOrEqual(0.05);
    expect(L.offPhaseMult).toBeGreaterThanOrEqual(0.05);
  });
});

/** A player at his water with a rig. */
function hunter(leg: Legendary, rigId: string, at: string): GameState {
  const s = equip(newGame(5, Date.parse(at)), rigId, { bait: 40 });
  s.locationId = leg.spawn.locationId;
  s.stats.catches = 1;
  addItem(s, 'lantern', 1);
  for (const id of [s.rig.lure, s.rig.hook]) if (id) s.inventory[id] = 40;
  Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true });
  s.settings.sound = false;
  s.settings.haptics = false;
  return s;
}

describe('one draw a cast', () => {
  const zone = GOLD.spawn.zone;

  it('a cast that has given him his chance gives him no other, however many bites come', () => {
    const s = hunter(GOLD, 'river-popper', OCT_DAY);
    const ctx = ctxAt(OCT_DAY, 'America/Belize', NEVER);
    beginCast(s, ctx, zone);
    for (let i = 0; i < 5; i++) rollBite(s, ctx, zone);
    expect(castsFor(s, NEVER, GOLD)).toBe(1);
    // Even now that he would take anything, he waits for the next cast.
    const sure = ctxAt(OCT_DAY, 'America/Belize', ALWAYS);
    expect(legendDue(s, sure, zone)).toBe(false);
    expect(drawLegend(s, sure, zone)).toBeNull();
    for (let i = 0; i < 20; i++) expect(rollBite(s, sure, zone)).not.toMatchObject({ legendaryId: GOLD.id });
    beginCast(s, sure, zone);
    expect(rollBite(s, sure, zone)).toMatchObject({ kind: 'fish', legendaryId: GOLD.id });
  });

  it('a cast that never comes to a bite is not counted', () => {
    const s = hunter(GOLD, 'river-popper', OCT_DAY);
    const ctx = ctxAt(OCT_DAY, 'America/Belize', NEVER);
    for (let i = 0; i < 10; i++) beginCast(s, ctx, zone);
    expect(castsFor(s, NEVER, GOLD)).toBe(0);
  });

  it('no dice are thrown, and nothing is counted, where no legend could take', () => {
    const ctx = ctxAt(OCT_DAY, 'America/Belize', ALWAYS);
    for (const [rig, z] of [['river-popper', 'open-lagoon'], ['river-jig', zone]] as const) {
      const s = hunter(GOLD, rig, OCT_DAY);
      beginCast(s, ctx, z);
      const before = structuredClone(s);
      expect(legendDue(s, ctx, z)).toBe(false);
      expect(drawLegend(s, ctx, z)).toBeNull();
      expect(s).toEqual(before);
    }
  });

  it('each legend in the water has a count of his own', () => {
    const s = hunter(content.legendaries.deacon, 'arrival', '2027-03-10T17:00:00Z');
    const ctx = ctxAt('2027-03-10T17:00:00Z', 'America/Belize', NEVER);
    // Neither has been heard of: a named fish waits for that, and no cast counts until it can be for him.
    beginCast(s, ctx, 'shallows');
    rollBite(s, ctx, 'shallows');
    expect(s.legends).toEqual({});
    legendRec(s, 'deacon').heardAt = ctx.now;
    beginCast(s, ctx, 'shallows');
    rollBite(s, ctx, 'shallows');
    legendRec(s, 'landlord').heardAt = ctx.now;
    beginCast(s, ctx, 'shallows');
    rollBite(s, ctx, 'shallows');
    expect(castsFor(s, NEVER, content.legendaries.deacon)).toBe(2);
    expect(castsFor(s, NEVER, content.legendaries.landlord)).toBe(1);
  });

  it('hooked, the count starts again; a strike missed leaves it as it was', () => {
    const s = hunter(BISHOP, 'master-live', '2027-07-20T04:00:00Z');
    const ctx = ctxAt('2027-07-20T04:00:00Z', 'America/Belize', ALWAYS);
    legendRec(s, BISHOP.id).casts = 140;
    beginCast(s, ctx, BISHOP.spawn.zone);
    const bite = rollBite(s, ctx, BISHOP.spawn.zone);
    expect(bite).toMatchObject({ kind: 'fish', legendaryId: BISHOP.id });
    if (bite.kind !== 'fish') return;
    loseFish(s, ctx, bite, BISHOP.spawn.zone, 'missed');
    expect(castsFor(s, ALWAYS, BISHOP)).toBe(141);
    legendHooked(s, ctx, BISHOP.id);
    expect(castsFor(s, ALWAYS, BISHOP)).toBe(0);
  });
});

const audio = new Proxy({}, { get: () => () => {} }) as GameAudio;

/** The real scene at his water, and a thumb. */
function scene(leg: Legendary, rigId: string, at: string, c: Content, ready: (s: GameState) => void = () => {}) {
  const t0 = Date.parse(at);
  let frames = 0;
  const s = hunter(leg, rigId, at);
  ready(s);
  const store = new Store(s, { content: c, now: () => t0 + Math.round((frames * 1000) / 30), deviceTz: 'America/Belize' });
  const f = new Fishing(c.locations[leg.spawn.locationId], 0.42, { store, audio, onPhase: () => {}, showReveal: () => {}, toast: () => {} });
  const inner = f as unknown as { holding: boolean };
  const frame = () => {
    frames++;
    f.update(1 / 30, 390, 844);
  };
  frame();
  const cast = (drag = 300) => {
    f.pointerDown(195, 400);
    f.pointerMove(195, 400 + drag);
    f.pointerUp(195, 400 + drag);
  };
  const reelAt = (speed: number) => {
    const want = f.lure.speed < speed;
    if (want && !inner.holding) f.pointerDown(100, 400);
    if (!want && inner.holding) f.pointerUp(100, 400);
  };
  /** Cast and fish it out, until the line is in again or he takes. */
  const fishOut = (speed: number, drag?: number) => {
    cast(drag);
    for (let i = 0; i < 6000; i++) {
      if (f.phase === 'retrieve') reelAt(speed);
      if (f.bite?.legendaryId) return { taken: true, zone: f.zoneAt(f.lure.d).id, d: f.lure.d };
      if (f.phase === 'bite') {
        f.pointerDown(100, 400);
        f.pointerUp(100, 400);
      }
      if (f.phase === 'fight' && f.fight) {
        const want = !f.fight.jumping && f.fight.tension < 0.75;
        if (want && !inner.holding) f.pointerDown(100, 400);
        if (!want && inner.holding) f.pointerUp(100, 400);
      }
      if (f.phase === 'reveal') f.afterReveal();
      frame();
      if (f.phase === 'idle') break;
    }
    if (inner.holding) f.pointerUp(100, 400);
    return { taken: false, zone: '', d: 0 };
  };
  const count = () => castsFor(store.state, c, leg);
  return { f, store, frame, cast, reelAt, fishOut, count };
}

beforeEach(() => {
  // The scene seeds its own dice from Math.random when it is made.
  vi.spyOn(Math, 'random').mockImplementation(makeRng(7).next);
});
afterEach(() => vi.restoreAllMocks());

describe('in the scene, on a lure', () => {
  it('every cast worked through his water is one draw, whether or not anything else strikes', () => {
    for (const [leg, rig, at] of [[GOLD, 'river-master-popper', DEC_DAY], [IRON, 'master-spoon', '2027-07-16T18:00:00Z']] as const) {
      const sc = scene(leg, rig, at, NEVER);
      const band = content.items[content.rigs[rig].lure!].lure!.speedBand;
      for (let i = 1; i <= 25; i++) {
        sc.fishOut((band[0] + band[1]) / 2);
        expect(sc.count(), `${leg.id}, cast ${i}`).toBe(i);
        expect(sc.store.state.stats.casts).toBe(i);
      }
      // Some of those casts caught something else, and some caught nothing.
      expect(sc.store.state.stats.catches).toBeGreaterThan(3);
    }
  });

  it('he takes in his own water, while it is worked, and not always at the same moment', () => {
    const at: number[] = [];
    for (let i = 0; i < 12; i++) {
      const sc = scene(GOLD, 'river-master-popper', OCT_DAY, ALWAYS);
      const r = sc.fishOut(0.78);
      expect(r.taken).toBe(true);
      expect(r.zone).toBe('lagoon-mouth');
      expect(sc.f.cast.zoneId).toBe('lagoon-mouth');
      expect(sc.f.lure.speed).toBeGreaterThanOrEqual(content.items.popper.lure!.speedBand[0]);
      expect(sc.store.state.legends[GOLD.id]).toMatchObject({ hooked: 1, casts: 0 });
      at.push(r.d);
    }
    expect(Math.max(...at) - Math.min(...at)).toBeGreaterThan(0.05);
  });

  it('if he is coming he takes before it leaves his water, even wound in too fast for a popper', () => {
    for (let i = 0; i < 12; i++) expect(scene(GOLD, 'river-master-popper', OCT_DAY, ALWAYS).fishOut(9)).toMatchObject({ taken: true, zone: 'lagoon-mouth' });
  });

  it('a lure that lies where it fell, or falls short of his water, is no cast of his', () => {
    const still = scene(GOLD, 'river-master-popper', OCT_DAY, ALWAYS);
    still.cast();
    for (let i = 0; i < 600; i++) still.frame();
    expect(still.f.phase).toBe('retrieve');
    expect(still.count()).toBe(0);
    const short = scene(GOLD, 'river-master-popper', OCT_DAY, ALWAYS);
    for (let i = 0; i < 5; i++) expect(short.fishOut(0.78, 120).taken).toBe(false);
    expect(short.count()).toBe(0);
  });

  it('winding in with him on the way loses nothing but the cast', () => {
    const sc = scene(GOLD, 'river-master-popper', OCT_DAY, ALWAYS);
    sc.cast();
    for (let i = 0; i < 600 && !sc.f.coming; i++) {
      if (sc.f.phase === 'retrieve') sc.reelAt(0.78);
      sc.frame();
    }
    expect(sc.f.coming).not.toBeNull();
    sc.f.reset();
    expect(sc.f.coming).toBeNull();
    expect(sc.count()).toBe(1);
    expect(sc.fishOut(0.78).taken).toBe(true);
  });
});

describe('in the scene, on bait', () => {
  const NIGHT = '2027-07-20T04:00:00Z';

  it('the bite is the draw: one a cast, and none for a bait wound in before anything takes it', () => {
    const sc = scene(BISHOP, 'master-live', NIGHT, NEVER);
    for (let i = 1; i <= 6; i++) {
      sc.fishOut(0);
      expect(sc.count(), `cast ${i}`).toBe(i);
    }
    const dropped = scene(BISHOP, 'master-live', NIGHT, ALWAYS);
    for (let i = 0; i < 4; i++) {
      dropped.cast();
      for (let k = 0; k < 90 && dropped.f.phase !== 'waiting'; k++) dropped.frame();
      dropped.f.pointerDown(100, 400);
      dropped.f.pointerUp(100, 400);
      for (let k = 0; k < 90 && dropped.f.phase !== 'idle'; k++) dropped.frame();
    }
    expect(dropped.store.state.stats.casts).toBe(4);
    expect(dropped.count()).toBe(0);
    expect(dropped.fishOut(0).taken).toBe(true);
  });

  it('a strike missed and the bait taken again is still the same cast', () => {
    const sc = scene(content.legendaries.deacon, 'arrival', '2027-03-10T17:00:00Z', NEVER, (s) => {
      legendRec(s, 'deacon').heardAt = 1;
    });
    sc.cast(130);
    let bites = 0;
    let was = '';
    for (let i = 0; i < 30 * 240 && bites < 3 && sc.f.phase !== 'idle'; i++) {
      if (sc.f.phase === 'bite' && was !== 'bite') bites++;
      was = sc.f.phase;
      sc.frame();
    }
    expect(bites).toBeGreaterThan(1);
    expect(sc.store.state.stats.casts).toBe(1);
    expect(sc.count()).toBe(1);
  });
});

describe('a fish cast to by sight', () => {
  /** A legend of our own on the lagoon flat, where fish are cast to by sight: no water in the game has both yet. */
  const FLAT: Legendary = { ...GOLD, id: 'test-giant', spawn: { locationId: 'lagoon', zone: 'flats', phases: [], months: [], rig: [] } };
  /** A bait out on the flat, and a fish coming to it. */
  const sighted = (c: Content) => {
    const sc = scene(FLAT, 'starter', '2027-02-01T17:00:00Z', { ...c, legendaries: { [FLAT.id]: FLAT } });
    const { f } = sc;
    sc.store.act(beginCast, 'flats');
    f.cast.zoneId = 'flats';
    f.swimmers = [];
    swim.spawn(f, ['sight'], f.zones.find((z) => z.id === 'flats')!);
    f.setPhase('waiting');
    return { ...sc, sw: f.swimmers[0] };
  };

  it('its take is the cast’s bite: he has his chance on it, and if he comes the other bolts', () => {
    const none = sighted(NEVER);
    for (let i = 0; i < 40 && !none.f.bite; i++) swim.arrive(none.f, none.sw);
    expect(none.f.bite?.speciesId).toBe(none.sw.speciesId);
    expect(none.f.bite?.legendaryId).toBeUndefined();
    expect(none.count()).toBe(1);
    const sure = sighted(ALWAYS);
    for (let i = 0; i < 40 && !sure.f.bite; i++) swim.arrive(sure.f, sure.sw);
    expect(sure.f.phase).toBe('bite');
    expect(sure.f.bite?.legendaryId).toBe(FLAT.id);
    expect(sure.f.hooked).toBeNull();
    expect(sure.sw.state).toBe('flee');
  });

  it('with him already on the way, it leaves the lure to him', () => {
    const { f, sw, store } = sighted(ALWAYS);
    f.coming = { bite: drawLegend(store.state, store.ctx(), 'flats')!, zone: f.zones.find((z) => z.id === 'flats')!, at: 0 };
    swim.arrive(f, sw);
    expect(sw.state).toBe('flee');
    expect(f.bite).toBeNull();
    expect(f.coming).not.toBeNull();
  });
});

describe('casts already made', () => {
  const older = (counts: Record<string, number>, legends: GameState['legends'] = {}): GameState => {
    const raw = { ...newGame(1, 0), v: 8, counts, legends } as Partial<GameState>;
    delete raw.castsBefore;
    return migrate(raw, 0);
  };
  const water = `${GOLD.spawn.locationId}/${GOLD.spawn.zone}`;

  it('an older save starts from the casts made in his water, up to the cap; a new game from none', () => {
    expect(castsFor(older({ [`cast:${water}`]: 60, longCast: 9 }), content, GOLD)).toBe(60);
    expect(castsFor(older({ [`cast:${water}`]: 900 }), content, GOLD)).toBe(L.creditMax);
    expect(castsFor(older({ 'cast:rio-lagoon/margin': 900 }), content, GOLD)).toBe(0);
    expect(older({ [`cast:${water}`]: 60, longCast: 9 }).castsBefore).toEqual({ [water]: 60 });
    // In a new game a cast counts for him only when it is fished for him.
    const s = newGame(1, 0);
    s.counts[`cast:${water}`] = 900;
    expect(castsFor(s, content, GOLD)).toBe(0);
  });

  it('one hooked before starts from none, and the credit is given once', () => {
    const hooked = older({ [`cast:${water}`]: 900 }, { [GOLD.id]: { signs: {}, hooked: 1, lost: 1, landed: 0 } });
    expect(castsFor(hooked, content, GOLD)).toBe(0);
    const s = older({ [`cast:${water}`]: 900 });
    legendHooked(s, ctxAt(DEC_DAY), GOLD.id);
    expect(castsFor(s, content, GOLD)).toBe(0);
  });

  it('it hands nobody a legend: at the cap his first cast is still no better than one in twenty, out of season', () => {
    const p = legendChance(GOLD, ctxOf(GOLD, 'river-master-popper', { season: false, hour: true }), L.creditMax);
    expect(p).toBeLessThanOrEqual(0.05);
    expect(p).toBeGreaterThan(L.chance.lure * L.offSeasonMult * 5);
    for (const leg of LEGENDS) {
      const rig = Object.keys(content.rigs).find((id) => legendRigMatches(leg, rigFromPreset(content, id)))!;
      if (!leg.spawn.phases.length) continue;
      expect(legendChance(leg, ctxOf(leg, rig, { season: true, hour: false }), L.creditMax), leg.id).toBeLessThanOrEqual(0.02);
    }
  });
});

describe('the phone save', () => {
  const code = readFileSync(new URL('./fixtures/saves/v7-phone-rio-negro.txt', import.meta.url), 'utf8').trim();
  const now = Date.parse(DEC_DAY);

  it('is credited with the casts made for the legends it has never hooked, and nothing else in it changes', () => {
    const s = decodeSave(code, now);
    const as = (raw: string) => JSON.parse(Buffer.from(raw.slice(4), 'base64').toString('utf8')) as GameState;
    const was = as(code);
    expect(was.counts['cast:rio-lagoon/lagoon-mouth']).toBe(257);
    // Old Gold and the Bishop are still being chased, and so is the Landlord.
    const credited = Object.fromEntries(LEGENDS.map((l) => [l.id, castsFor(s, content, l)]).filter(([, n]) => (n as number) > 0));
    expect(credited).toMatchObject({ 'old-gold': L.creditMax, 'the-bishop': 112, landlord: 55 });
    for (const id of Object.keys(was.legends)) if (was.legends[id].hooked > 0) expect(credited[id], id).toBeUndefined();
    // The migration sets the old counts aside, and touches nothing it held: the version, and freshness (entry 137), are all that move.
    const { v, castsBefore, creel, larder, rack, ...rest } = s;
    expect(v).toBe(SAVE_VERSION);
    expect(Object.keys(castsBefore)).toHaveLength(Object.keys(was.counts).filter((k) => k.startsWith('cast:')).length);
    const { v: _v, castsBefore: _none, creel: _c, larder: _l, rack: _r, ...held } = migrate({ ...structuredClone(was), v: 8 }, now);
    expect(rest).toEqual(held);
    expect(rest.legends).toEqual(was.legends);
    expect(rest.counts).toEqual(was.counts);
    expect([creel.length, larder.length, rack.length]).toEqual([was.creel.length, was.larder.length, was.rack.length]);
  });

  it('its next cast for Old Gold has the climbed chance, and counts one more', () => {
    const s = decodeSave(code, now);
    const ctx = ctxAt(DEC_DAY, 'America/Belize', content);
    addItem(s, 'popper', 1);
    const zone = GOLD.spawn.zone;
    const c = { ...ctxOf(GOLD, 'river-master-popper', { season: false, hour: true }), month: 11 };
    expect(legendChance(GOLD, c, castsFor(s, content, GOLD))).toBeCloseTo(L.chance.lure * L.offSeasonMult + (L.creditMax + 1 - L.climbAfter) * L.climb, 10);
    beginCast(s, ctx, zone);
    if (!drawLegend(s, ctx, zone)) expect(s.legends[GOLD.id].casts).toBe(L.creditMax + 1);
    expect(s.legends[GOLD.id].signs).toEqual(decodeSave(code, now).legends[GOLD.id].signs);
  });
});
