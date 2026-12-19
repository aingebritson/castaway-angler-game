/**
 * "What do I know?" (improvement spec, work package 2): the guide records
 * whole observations, and the view matches them without claiming more than
 * the save holds.
 */
import { describe, expect, it } from 'vitest';
import { loadContentNode } from '../src/content/loadNode';
import type { FishBite } from '../src/sim/catch';
import { type Ctx, addItem, applyRumour, landFish, loseFish, recordCatch, refusal, sighting } from '../src/state/actions';
import { type KnowFilter, inferObs, obsKey, whatDoIKnow } from '../src/state/known';
import { type GameState, type GuideEntry, migrate, newGame } from '../src/state/state';

const { content } = loadContentNode();
// 22:00 on 10 March in Belize: night, month 2.
const NIGHT = Date.parse('2027-03-11T04:00:00Z');
const ctx: Ctx = { content, now: NIGHT, deviceTz: 'America/Belize' };

const TARPON = 'megalops-atlanticus';
const PERMIT = 'trachinotus-falcatus';
const BONEFISH = 'albula-vulpes';
const CUBERA = 'lutjanus-cyanopterus';
const BARRACUDA = 'sphyraena-barracuda';
const SNOOK = 'centropomus-undecimalis';
const JACK = 'caranx-hippos';

const CAYES = 'belize-cayes';
const cutAtNight: KnowFilter = { regionId: CAYES, locationId: 'the-cut', phase: 'night' };
const plugAnywhere: KnowFilter = { regionId: CAYES, bait: 'plug' };

function bite(speciesId: string, lengthCm: number): FishBite {
  return { kind: 'fish', speciesId, lengthCm, weightG: 1000, grade: 'average', percentile: 0.5, ratio: 0.5, outcome: 'fight', hookWindowS: 2 };
}

function entry(over: Partial<GuideEntry>): GuideEntry {
  return { state: 'caught', count: 0, released: 0, cells: {}, rumours: [], obs: {}, ...over };
}

/** A save at the Cut at night, fishing a plug. */
function atTheCut(): GameState {
  const s = newGame(5, NIGHT);
  s.flags.launched = true;
  for (const id of ['graphite-rod', 'heavy-mono', 'plug', 'shrimp']) addItem(s, id, 3);
  s.rig = { ...s.rig, rod: 'graphite-rod', line: 'heavy-mono', lure: 'plug', bait: 'shrimp', method: 'lure' };
  s.locationId = 'the-cut';
  return s;
}

/**
 * The save the matching tests read: tarpon caught twice at the Cut at night on a plug; bonefish caught
 * at the Cut by day and at the creek at night, never both; a cubera lost at the Cut at night on live
 * bait; a barracuda's shape seen there at night; the permit and the tarpon told of by Old Tobias.
 */
function knownSave(): GameState {
  const s = newGame(5, NIGHT);
  s.guide[TARPON] = entry({
    count: 2,
    obs: { [obsKey('caught', 'the-cut/blue-edge', 'night', 2, 'plug')]: [2, 140] },
  });
  s.guide[BONEFISH] = entry({
    count: 2,
    obs: {
      [obsKey('caught', 'the-cut/channel', 'day', 2, 'shrimp')]: [1, 50],
      [obsKey('caught', 'mangrove-creek/creek', 'night', 2, 'shrimp')]: [1, 55],
    },
  });
  s.guide[CUBERA] = entry({ state: 'sighted', obs: { [obsKey('seen', 'the-cut/blue-edge', 'night', 2, 'livefish')]: [1, 0] } });
  s.guide[BARRACUDA] = entry({ obs: { [obsKey('seen', 'the-cut/channel', 'night', 2, null)]: [1, 0] } });
  s.guide[PERMIT] = entry({ state: 'rumoured' });
  for (const id of ['tarpon-cut', 'permit-cut']) applyRumour(s, ctx, id);
  return s;
}

const ids = (list: { speciesId: string }[]) => list.map((k) => k.speciesId).sort();

describe('recording whole observations', () => {
  it('a catch records place, time, month and bait together, with its count and length', () => {
    const s = atTheCut();
    recordCatch(s, ctx, bite(TARPON, 120), 'blue-edge', 'rod');
    recordCatch(s, ctx, bite(TARPON, 140), 'blue-edge', 'rod');
    expect(s.guide[TARPON].obs).toEqual({ [obsKey('caught', 'the-cut/blue-edge', 'night', 2, 'plug')]: [2, 140] });
  });

  it('a trap haul records the trap and the hour it fished, not the hour it was pulled', () => {
    const s = atTheCut();
    recordCatch(s, ctx, bite('panulirus-argus', 25), 'channel', 'trap', { phase: 'dawn' });
    expect(Object.keys(s.guide['panulirus-argus'].obs!)).toEqual([obsKey('caught', 'the-cut/channel', 'dawn', 2, 'trap')]);
  });

  it('a fish landed on the last of a bait is on record with that bait, though the bag is now empty (decisions entry 128)', () => {
    const s = atTheCut();
    s.inventory.shrimp = 1;
    addItem(s, 'squid', 3);
    s.rig = { ...s.rig, hook: 'steel-hook', bait: 'shrimp', method: 'bait' };
    addItem(s, 'steel-hook', 1);
    const r = landFish(s, ctx, bite(JACK, 60), 'channel');
    expect(s.inventory.shrimp ?? 0).toBe(0);
    expect(s.rig.bait).not.toBe('shrimp');
    expect(s.guide[JACK].cells['bait:shrimp']).toBe('c');
    expect(Object.keys(s.guide[JACK].obs!)).toEqual([obsKey('caught', 'the-cut/channel', 'night', 2, 'shrimp')]);
    expect(s.guide[JACK].pb!.rig).toMatch(/shrimp/);
    expect(r.bait).toBe('shrimp');
  });

  it('one that got away is seen, with what it took', () => {
    const s = atTheCut();
    loseFish(s, ctx, bite(CUBERA, 90), 'blue-edge', 'snapped');
    expect(s.guide[CUBERA].obs).toEqual({ [obsKey('seen', 'the-cut/blue-edge', 'night', 2, 'plug')]: [1, 0] });
    expect(s.guide[CUBERA].state).toBe('sighted');
  });

  it('a missed strike records nothing: nobody saw what it was', () => {
    const s = atTheCut();
    loseFish(s, ctx, bite(CUBERA, 90), 'blue-edge', 'missed');
    expect(s.guide[CUBERA]).toBeUndefined();
  });

  it('a shape tapped on, or one that refused, is seen in its water with no bait on record', () => {
    const s = atTheCut();
    sighting(s, ctx, BONEFISH, 'channel');
    refusal(s, ctx, PERMIT, 'bait', 'channel');
    expect(s.guide[BONEFISH].obs).toEqual({ [obsKey('seen', 'the-cut/channel', 'night', 2, null)]: [1, 0] });
    expect(s.guide[PERMIT].obs).toEqual({ [obsKey('seen', 'the-cut/channel', 'night', 2, null)]: [1, 0] });
  });
});

describe('what do I know?', () => {
  it('"the Cut at night" lists exactly what is on record there at night', () => {
    const r = whatDoIKnow(knownSave(), content, cutAtNight);
    expect(ids(r.together)).toEqual([BARRACUDA, CUBERA, TARPON].sort());
    const tarpon = r.together.find((k) => k.speciesId === TARPON)!;
    expect(tarpon).toMatchObject({ kind: 'caught', count: 2, bestCm: 140 });
    expect(r.together.find((k) => k.speciesId === CUBERA)!.kind).toBe('seen');
    // Caught at the Cut by day and at night at the creek: both on record, never at once.
    expect(ids(r.apart)).toEqual([BONEFISH]);
    expect(r.apart[0].parts).toEqual([{ dim: 'place', kind: 'caught' }, { dim: 'phase', kind: 'caught' }]);
  });

  it('"a plug, anywhere" lists exactly what is on record with a plug', () => {
    const r = whatDoIKnow(knownSave(), content, plugAnywhere);
    expect(ids(r.together)).toEqual([TARPON]);
    expect(r.together[0].kind).toBe('caught');
    expect(r.together[0].told).toEqual(['tarpon-cut']);
    // The barracuda's shape names no bait; with nothing else chosen it is not listed.
    expect(r.apart).toEqual([]);
  });

  it('a rumour that names no time matches only a time left on "any"', () => {
    const s = knownSave();
    expect(ids(whatDoIKnow(s, content, { regionId: CAYES, locationId: 'the-cut' }).together)).toContain(PERMIT);
    expect(ids(whatDoIKnow(s, content, { regionId: CAYES, locationId: 'the-cut', month: 2 }).together)).not.toContain(PERMIT);
    const atNight = whatDoIKnow(s, content, cutAtNight);
    expect([...ids(atNight.together), ...ids(atNight.apart)]).not.toContain(PERMIT);
  });

  it('a rumour counts as told, and says who told it', () => {
    const r = whatDoIKnow(knownSave(), content, { regionId: CAYES, locationId: 'the-cut', zoneId: 'channel', bait: 'crab' });
    expect(r.together).toEqual([expect.objectContaining({ speciesId: PERMIT, kind: 'told', told: ['permit-cut'] })]);
    expect(content.rumours['permit-cut'].source).toBeTruthy();
  });

  it('with a bait chosen, a shape seen there and then is listed apart, its bait not on record', () => {
    const r = whatDoIKnow(knownSave(), content, { ...cutAtNight, bait: 'plug' });
    expect(ids(r.together)).toEqual([TARPON]);
    expect(r.apart).toEqual([expect.objectContaining({ speciesId: BARRACUDA, kind: 'seen', baitOpen: true })]);
  });

  it('a rumour that names no place holds wherever the animal lives, and nowhere else', () => {
    const s = newGame(5, NIGHT);
    applyRumour(s, ctx, 'barracuda-flash');
    expect(ids(whatDoIKnow(s, content, { regionId: CAYES, bait: 'feather' }).together)).toEqual([BARRACUDA]);
    expect(ids(whatDoIKnow(s, content, { regionId: 'castaway-island', bait: 'feather' }).together)).toEqual([BARRACUDA]);
    expect(whatDoIKnow(s, content, { regionId: 'rio-negro', bait: 'feather' }).together).toEqual([]);
    // It does not put the animal at any one place.
    expect(whatDoIKnow(s, content, { regionId: CAYES, locationId: 'the-cut', bait: 'feather' }).together).toEqual([]);
  });

  it('nothing appears with nothing on record', () => {
    const r = whatDoIKnow(knownSave(), content, { regionId: 'rio-negro' });
    expect(r).toEqual({ together: [], apart: [] });
  });
});

describe('saves from before observations were kept', () => {
  it('an animal caught under one set of conditions gets the whole observation back', () => {
    const e = entry({
      count: 3, obs: undefined, pb: { lengthCm: 61.4, weightG: 2000, at: 0, locationId: 'town-pier', rig: '' },
      cells: { 'zone:town-pier/pilings': 'c', 'phase:night': 'c', 'month:2': 'c', 'bait:shrimp': 'c', 'phase:dusk': 'r' },
    });
    inferObs(e);
    expect(e.obs).toEqual({ [obsKey('caught', 'town-pier/pilings', 'night', 2, 'shrimp')]: [3, 61] });
  });

  it('a strip with several values cannot be tied to any one catch, and is left open', () => {
    const e = entry({
      count: 4, obs: undefined,
      cells: { 'zone:town-pier/harbour': 'c', 'zone:the-cut/channel': 'c', 'phase:dawn': 'c', 'phase:day': 'c', 'month:2': 'c', 'bait:spoon': 'c' },
    });
    inferObs(e);
    expect(e.obs).toEqual({
      [obsKey('caught', 'town-pier/harbour', null, 2, 'spoon')]: [0, 0],
      [obsKey('caught', 'the-cut/channel', null, 2, 'spoon')]: [0, 0],
    });
  });

  it('loading an old save rebuilds them, and the view reads them', () => {
    const old = newGame(5, NIGHT) as unknown as Record<string, unknown>;
    const guide: Record<string, GuideEntry> = {
      [SNOOK]: entry({ count: 1, cells: { 'zone:town-pier/pilings': 'c', 'phase:night': 'c', 'month:2': 'c', 'bait:shrimp': 'c' } }),
      [JACK]: entry({ count: 2, cells: { 'zone:town-pier/harbour': 'c', 'zone:the-cut/channel': 'c', 'phase:dawn': 'c', 'phase:night': 'c', 'month:2': 'c', 'bait:spoon': 'c' } }),
    };
    for (const e of Object.values(guide)) delete e.obs;
    old.guide = guide;
    old.v = 4;
    const s = migrate(JSON.parse(JSON.stringify(old)), NIGHT);
    expect(s.guide[SNOOK].obs).toBeDefined();

    const pierAtNight = whatDoIKnow(s, content, { regionId: CAYES, locationId: 'town-pier', phase: 'night' });
    expect(ids(pierAtNight.together)).toEqual([SNOOK]);
    expect(pierAtNight.together[0].count).toBe(1);
    // The jack was caught at the pier and at night, but the old strips cannot say it was both at once.
    expect(ids(pierAtNight.apart)).toEqual([JACK]);
  });

  it('loading twice changes nothing', () => {
    const s = knownSave();
    const once = migrate(JSON.parse(JSON.stringify(s)), NIGHT);
    const twice = migrate(JSON.parse(JSON.stringify(once)), NIGHT);
    expect(twice.guide).toEqual(once.guide);
  });
});

describe('saves from before the Drop (decisions entry 127)', () => {
  const WAHOO = 'acanthocybium-solandri';
  const KING = 'scomberomorus-cavalla';

  /** A version 6 save that fished the Cut's blue water: a wahoo told of and a king caught there, the birds seen. */
  function blueWaterSave(): Record<string, unknown> {
    const old = newGame(5, NIGHT) as unknown as Record<string, unknown>;
    old.v = 6;
    old.guide = {
      [WAHOO]: entry({ state: 'rumoured', cells: { 'zone:the-cut/blue-water': 'r', 'month:0': 'r' }, rumours: ['wahoo-winter'], obs: {} }),
      [KING]: entry({
        count: 3,
        cells: { 'zone:the-cut/blue-water': 'c', 'zone:the-drop/open-blue': 'r', 'zone:the-cut/blue-edge': 'c', 'phase:day': 'c', 'month:5': 'c', 'bait:livefish': 'c' },
        obs: {
          [obsKey('caught', 'the-cut/blue-water', 'day', 5, 'livefish')]: [2, 120],
          [obsKey('caught', 'the-drop/open-blue', 'day', 5, 'livefish')]: [1, 130],
          [obsKey('caught', 'the-cut/blue-edge', 'day', 5, 'livefish')]: [1, 90],
        },
      }),
    };
    old.zonesSeen = { 'the-cut/channel': true, 'the-cut/blue-water': true };
    (old.flags as Record<string, boolean>)['event:the-cut/cut-birds'] = true;
    return JSON.parse(JSON.stringify(old));
  }

  it('what the guide knew of the blue water moves to the open blue, with the fish', () => {
    const s = migrate(blueWaterSave(), NIGHT);
    expect(s.guide[WAHOO].cells).toEqual({ 'zone:the-drop/open-blue': 'r', 'month:0': 'r' });
    expect(s.guide[KING].cells['zone:the-drop/open-blue']).toBe('c');
    expect(s.guide[KING].cells['zone:the-cut/blue-edge']).toBe('c');
    expect(s.guide[KING].obs).toEqual({
      [obsKey('caught', 'the-drop/open-blue', 'day', 5, 'livefish')]: [3, 130],
      [obsKey('caught', 'the-cut/blue-edge', 'day', 5, 'livefish')]: [1, 90],
    });
    // Every zone the guide names is one that exists, and the fish live there now.
    for (const id of [WAHOO, KING]) {
      for (const k of Object.keys(s.guide[id].cells).filter((c) => c.startsWith('zone:'))) {
        const [loc, zone] = k.slice(5).split('/');
        expect(content.locations[loc].zones.some((z) => z.id === zone), k).toBe(true);
      }
      expect(content.occurrences.some((o) => o.speciesId === id && o.locationId === 'the-drop' && o.zones.includes('open-blue')), id).toBe(true);
    }
    expect(s.zonesSeen).toEqual({ 'the-cut/channel': true });
    expect(s.flags['event:the-cut/cut-birds']).toBeUndefined();
    expect(s.flags['event:the-drop/drop-birds']).toBe(true);
    expect(content.locations['the-drop'].events.some((e) => e.id === 'drop-birds')).toBe(true);
  });

  it('the wahoo told of in the blue water is still known at a place', () => {
    const s = migrate(blueWaterSave(), NIGHT);
    expect(whatDoIKnow(s, content, { regionId: CAYES, locationId: 'the-drop' }).together.map((r) => r.speciesId)).toContain(WAHOO);
  });

  it('loading twice changes nothing', () => {
    const once = migrate(blueWaterSave(), NIGHT);
    const twice = migrate(JSON.parse(JSON.stringify(once)), NIGHT);
    expect(twice.guide).toEqual(once.guide);
    expect(twice.flags).toEqual(once.flags);
  });
});
