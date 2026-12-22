/**
 * The schooner's wreck and her bell (decisions entry 139, call 6 of the plan "Making the promises pay"): the wreck
 * is a place to fish on the island's reef, reached by a boat that goes back to the island, and her bell hangs in
 * the museum's Cayes wing, where Old Tobias goes to see it once he has said Papa.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import { runSim } from '../src/sim/simulate';
import { takersFor } from '../src/sim/events';
import { castBands } from '../src/sim/water';
import { type GameEvent, addItem, gather, hotspotVisible, pickup, travel } from '../src/state/actions';
import { badges, exhibitsOnShow, wingSpecies, wings } from '../src/state/museum';
import { type GameState, decodeSave, newGame } from '../src/state/state';
import { checkThoughts } from '../src/state/thoughts';
import { lockReason, locationOpen, onMap } from '../src/state/travel';
import { newsFor, whatsNew } from '../src/state/talk';
import { content, ctxAt } from './helpers';

const WRECK = 'the-wreck';
const ISLAND = 'castaway-island';
const CAYES = 'belize-cayes';
const ctx = ctxAt('2027-03-10T15:00:00Z');
const loc = content.locations[WRECK];
const occs = content.occByLocation[WRECK];
const keys = (events: GameEvent[]) => events.flatMap((e) => (e.type === 'scene' ? [e.scene.key] : []));

/** Off the raft, with whatever boats are given. */
function afterTheRaft(...boats: string[]) {
  const s = newGame(5, ctx.now);
  s.flags.launched = true;
  for (const b of boats) addItem(s, b, 1);
  return s;
}

describe('the wreck is a place on the island, reached by a boat that goes there', () => {
  it('is on the island, on its map, and a fishing spot', () => {
    expect(loc.regionId).toBe(ISLAND);
    expect(loc.kind).toBe('spot');
    expect(loc.map.x).toBeGreaterThan(0);
    expect(loc.map.y).toBeGreaterThan(0);
  });

  it('is shut, and off the map, before the raft', () => {
    const s = newGame(5, ctx.now);
    expect(locationOpen(s, ctx, WRECK)).toBe(false);
    expect(onMap(s, ctx, WRECK)).toBe(false);
  });

  it('after the raft, shows on the map and says a boat would reach it', () => {
    const s = afterTheRaft('raft');
    expect(locationOpen(s, ctx, WRECK)).toBe(false);
    expect(onMap(s, ctx, WRECK)).toBe(true);
    expect(lockReason(s, ctx, WRECK)).toMatch(/boatyard/);
  });

  it('opens to every boat of tier 1 or more that sails the island’s waters, and to no other', () => {
    for (const boat of Object.values(content.items).filter((i) => i.boat)) {
      const reaches = boat.boat!.tier >= 1 && (!boat.boat!.waters || boat.boat!.waters.includes(ISLAND));
      expect(locationOpen(afterTheRaft(boat.id), ctx, WRECK), boat.id).toBe(reaches);
    }
    // The skiff and the sloop do; the raft, the river's boats and Alaska's do not.
    expect(locationOpen(afterTheRaft('skiff'), ctx, WRECK)).toBe(true);
    expect(locationOpen(afterTheRaft('sloop'), ctx, WRECK)).toBe(true);
    for (const b of ['raft', 'canoe', 'riverboat', 'bay-skiff', 'drift-boat']) expect(locationOpen(afterTheRaft(b), ctx, WRECK), b).toBe(false);
  });

  it('the skiff that reaches it says so', () => {
    expect(content.items.skiff.desc).toMatch(/wreck/);
  });
});

describe('Wreck Beach, now that the wreck is a place (decisions entry 141)', () => {
  const beach = content.locations.beach;
  const showing = (s: GameState) => beach.scene.hotspots.filter((h) => hotspotVisible(s, ctx, h)).map((h) => h.id);

  it('before the raft, she is seen from the beach and out of reach', () => {
    expect(showing(newGame(5, ctx.now))).toContain('wreck');
    expect(beach.scene.hotspots.find((h) => h.id === 'wreck')!.kind).toBe('station');
  });

  it('after the raft, nothing on the beach stands for her: no station, and no salvage', () => {
    const before = showing(newGame(5, ctx.now));
    const s = afterTheRaft('skiff');
    expect(showing(s)).not.toContain('wreck');
    // Leaving on the raft brings no new hotspot to the beach.
    expect(showing(s).filter((id) => !before.includes(id))).toEqual([]);
    // Her coins are found at the wreck, never on the beach.
    const gives = beach.scene.hotspots.flatMap((h) => [h.node?.item, ...(h.node?.table ?? []).map((t) => t.item)]);
    expect(gives).not.toContain('old-coin');
    for (const z of loc.zones) expect(content.junk[z.junkTable].entries.map((e) => e.item), z.id).toEqual(expect.arrayContaining(['old-coin', 'sea-glass']));
  });

  it('her bell still shows in the weed there for Castillo’s errand, until it is found', () => {
    const s = afterTheRaft('skiff');
    travel(s, ctx, 'beach');
    expect(showing(s)).not.toContain('ships-bell');
    s.quests['castillo-4'] = { state: 'active', progress: 0 };
    expect(showing(s)).toContain('ships-bell');
    pickup(s, ctx, 'ships-bell');
    expect(s.inventory['ships-bell']).toBe(1);
    expect(showing(s)).not.toContain('ships-bell');
  });

  it('Mr Alvarez’s errand to go back and see her is done on arriving', () => {
    const s = afterTheRaft('skiff');
    travel(s, ctx, 'port-esperanza');
    s.quests['alvarez-4'] = { state: 'active', progress: 0 };
    travel(s, ctx, 'beach');
    expect(s.quests['alvarez-4'].state).toBe('ready');
  });

  it('a save that salvaged there loads and plays, and its old stock gives nothing', () => {
    const s = decodeSave(readFileSync(new URL('./fixtures/saves/v7-phone-rio-negro.txt', import.meta.url), 'utf8').trim(), ctx.now);
    expect(s.nodes['beach/wreck-salvage']).toBeDefined();
    travel(s, ctx, 'beach');
    expect(s.locationId).toBe('beach');
    const held = structuredClone(s.inventory);
    expect(gather(s, ctx, 'wreck-salvage')).toEqual([]);
    expect(s.inventory).toEqual(held);
    // The beach's own finds still come.
    expect(gather(s, ctx, 'shells').some((e) => e.type === 'gain')).toBe(true);
  });
});

describe('the wreck’s zones and fish', () => {
  it('has the sand, the hold and the bow, each a third of a cast and more than 0.15 wide', () => {
    const bands = castBands(loc.zones);
    expect(bands.map((b) => b.zone.id)).toEqual(['sand', 'hold', 'bow']);
    for (const b of bands) expect(b.to - b.from, b.zone.id).toBeGreaterThanOrEqual(0.3);
    // Her timbers in the hold, the reef under her bow; permit cruise the sand to be sight-cast.
    expect(loc.zones.find((z) => z.id === 'hold')!.structure?.kind).toBe('timber');
    expect(loc.zones.find((z) => z.id === 'bow')!.structure?.kind).toBe('reef');
    expect(loc.sightZones).toEqual(['sand']);
  });

  it('every zone has fish, and each occurrence cites its sources', () => {
    for (const z of loc.zones) expect(occs.filter((o) => o.zones.includes(z.id) && content.species[o.speciesId].kind !== 'sighting').length, z.id).toBeGreaterThanOrEqual(3);
    for (const o of occs) expect(o.sources?.length, o.speciesId).toBeGreaterThan(0);
  });

  it('holds the wreck fish, all of them kinds the game already had', () => {
    const at = (zone: string) => occs.filter((o) => o.zones.includes(zone)).map((o) => o.speciesId);
    expect(at('hold')).toEqual(expect.arrayContaining(['epinephelus-itajara', 'epinephelus-striatus', 'lutjanus-jocu', 'lutjanus-cyanopterus']));
    expect(at('bow')).toEqual(expect.arrayContaining(['lutjanus-cyanopterus', 'sphyraena-barracuda']));
    expect(at('sand')).toEqual(expect.arrayContaining(['trachinotus-falcatus', 'lutjanus-analis']));
    for (const o of occs) expect(content.occurrences.some((x) => x.speciesId === o.speciesId && x.locationId !== WRECK), o.speciesId).toBe(true);
  });

  it('the goliath takes hooked fish in the hold, but never one of its own', () => {
    expect(takersFor(loc, 'hold', 'day', 40).map((t) => t.speciesId)).toEqual(['epinephelus-itajara']);
    expect(takersFor(loc, 'hold', 'day', 40, 'epinephelus-itajara')).toEqual([]);
    expect(takersFor(loc, 'bow', 'day', 40)).toEqual([]);
  });

  it('nets finds, never the island’s crafting materials, though the island is crafting’s home', () => {
    const MATERIALS = new Set(Object.values(content.items).filter((i) => i.kind === 'material').map((i) => i.id));
    for (const z of loc.zones) {
      for (const e of content.junk[z.junkTable].entries) expect(MATERIALS.has(e.item), `${z.id}: ${e.item}`).toBe(false);
    }
  });

  it('fishes in the simulator: a goliath in the hold on big gear, permit only to a sighted cast', () => {
    const at = Date.parse('2027-01-15T16:00:00Z');
    const big = runSim(content, { locationId: WRECK, rigId: 'master-live', casts: 1500, at, seed: 3, zoneId: 'hold', deviceTz: 'America/Belize' });
    const hold = big.zones.find((z) => z.zoneId === 'hold')!;
    expect(hold.rows.some((r) => r.speciesId === 'epinephelus-itajara' && r.landed > 0)).toBe(true);
    expect(hold.coinsPerHour).toBeGreaterThan(0);
    const blind = runSim(content, { locationId: WRECK, rigId: 'angler-crab', casts: 1500, at, seed: 3, zoneId: 'sand', deviceTz: 'America/Belize' });
    expect(blind.zones.find((z) => z.zoneId === 'sand')!.rows.some((r) => r.speciesId === 'trachinotus-falcatus')).toBe(false);
  });

  it('the goliath joins the island wing, since it lives on the island now', () => {
    expect(wingSpecies(content, ISLAND)).toContain('epinephelus-itajara');
  });

  it('the castaway has a word the first time there, and only once', () => {
    const s = afterTheRaft('skiff');
    travel(s, ctx, WRECK);
    const first = checkThoughts(s, ctx);
    expect(first.some((e) => e.type === 'thought' && e.thoughtId === 'the-wreck')).toBe(true);
    travel(s, ctx, 'beach');
    travel(s, ctx, WRECK);
    expect(checkThoughts(s, ctx).some((e) => e.type === 'thought' && e.thoughtId === 'the-wreck')).toBe(false);
  });
});

describe('her bell hangs in the Cayes wing', () => {
  it('is not on show until Castillo has it, and then is, in the Cayes wing only', () => {
    const s = afterTheRaft('skiff');
    expect(exhibitsOnShow(s, ctx, CAYES)).toEqual([]);
    s.quests['castillo-4'] = { state: 'done', progress: 1 };
    expect(exhibitsOnShow(s, ctx, CAYES).map((x) => x.item)).toEqual(['ships-bell']);
    for (const r of Object.keys(content.regions).filter((id) => id !== CAYES)) expect(exhibitsOnShow(s, ctx, r), r).toEqual([]);
    // An exhibit is not a specimen: the wing's count is its jars alone.
    const w = wings(s, content).find((x) => x.regionId === CAYES)!;
    expect(w.species).not.toContain('ships-bell');
  });

  it('the validator wants a real item, and a time to show it', () => {
    const files = readContentFiles();
    const regions = files['regions.json'] as { id: string; exhibits?: unknown[] }[];
    regions.find((r) => r.id === CAYES)!.exhibits =[{ item: 'no-such-bell', when: [], about: 'A bell that is not in the game.' }];
    const { issues } = assembleContent(files);
    expect(issues.errors.some((e) => e.includes('missing item "no-such-bell"'))).toBe(true);
    expect(issues.errors.some((e) => e.includes('needs a "when"'))).toBe(true);
  });
});

describe('Old Tobias goes to see it', () => {
  /** Tobias met, and Castillo's chain done up to the bell, or the tin. */
  function withTobias(doneTo: number) {
    const s = afterTheRaft('skiff');
    s.people.tobias = { lastTalkAt: 0, heard: ['meet'], talkHeld: [] };
    s.people.castillo = { lastTalkAt: 0, heard: ['meet'], talkHeld: [] };
    for (let i = 1; i <= doneTo; i++) s.quests[`castillo-${i}`] = { state: 'done', progress: 1 };
    return s;
  }

  it('says nothing of it while the tin is still his, so Papa is said first with the tin', () => {
    const s = withTobias(4);
    const said: string[] = [];
    for (let e = whatsNew(s, ctx, 'tobias'); e.length; e = whatsNew(s, ctx, 'tobias')) said.push(...keys(e));
    expect(said).not.toContain('remark:the-bell');
  });

  it('once the tin is opened, tells of the bell, calling him Papa, and only once', () => {
    const s = withTobias(5);
    const said: string[] = [];
    for (let e = whatsNew(s, ctx, 'tobias'); e.length; e = whatsNew(s, ctx, 'tobias')) said.push(...keys(e));
    expect(said.filter((k) => k === 'remark:the-bell')).toHaveLength(1);
    const line = content.people.tobias.remarks.find((r) => r.id === 'the-bell')!;
    expect(JSON.stringify(line.scene)).toContain('Papa');
    expect(newsFor(s, ctx, 'tobias').remark).toBe(false);
    // The next day too: it is said once, not every day.
    const later = ctxAt('2027-03-12T15:00:00Z');
    expect(keys(whatsNew(s, later, 'tobias'))).not.toContain('remark:the-bell');
  });
});

describe('a finished island wing that gains the goliath', () => {
  it('Castillo remarks on the new jar once the wing is whole again', () => {
    const s = afterTheRaft('skiff');
    s.people.castillo = { lastTalkAt: 0, heard: ['meet', 'remark:party-castaway-island'], talkHeld: [] };
    s.quests['alvarez-4'] = { state: 'done', progress: 1 };
    s.flags['wing:castaway-island'] = true;
    expect(keys(whatsNew(s, ctx, 'castillo'))).not.toContain('remark:wing-again-castaway-island');
    s.flags['wing-again:castaway-island'] = true;
    const said: string[] = [];
    for (let e = whatsNew(s, ctx, 'castillo'); e.length; e = whatsNew(s, ctx, 'castillo')) said.push(...keys(e));
    expect(said.filter((k) => k === 'remark:wing-again-castaway-island')).toHaveLength(1);
  });
});

describe('Andy’s phone save (tests/fixtures/saves/v7-phone-rio-negro.txt)', () => {
  const s = decodeSave(readFileSync(new URL('./fixtures/saves/v7-phone-rio-negro.txt', import.meta.url), 'utf8').trim(), ctx.now);

  it('has the skiff, so the wreck is open to him', () => {
    expect(locationOpen(s, ctx, WRECK)).toBe(true);
  });

  it('keeps the island wing whole and its badge, as his goliath is already donated and caught', () => {
    expect(wings(s, content).find((w) => w.regionId === ISLAND)!.complete).toBe(true);
    expect(badges(s, content).find((b) => b.id === 'island')!.got).toBe(true);
  });

  it('shows him the bell, and Tobias has the line waiting', () => {
    expect(exhibitsOnShow(s, ctx, CAYES).map((x) => x.item)).toEqual(['ships-bell']);
    const said: string[] = [];
    for (let e = whatsNew(s, ctx, 'tobias'); e.length; e = whatsNew(s, ctx, 'tobias')) said.push(...keys(e));
    expect(said).toContain('remark:the-bell');
  });
});
