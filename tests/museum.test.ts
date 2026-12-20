/**
 * The museum from anywhere (improvement spec, work package 4): Castillo's
 * first errand gives the specimen kit, a fish can be preserved where it is
 * caught, and her letters carry a finished wing's payment and clue.
 */
import { describe, expect, it } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { loadContentNode, readContentFiles } from '../src/content/loadNode';
import { weightFor } from '../src/sim/catch';
import { type Ctx, type GameEvent, type Reveal, addItem, has, keepFish, recordCatch, travel } from '../src/state/actions';
import { KIT, canPreserve, donate, museumWants, preserve, preserveKept, wingSpecies, wings } from '../src/state/museum';
import { acceptQuest, currentQuest, questReady, turnIn } from '../src/state/port';
import { type GameState, migrate, newGame } from '../src/state/state';
import { checkLetters, opening, whatsNew } from '../src/state/talk';

const { content } = loadContentNode();
const NOW = Date.parse('2027-03-10T15:00:00Z');
const ctx: Ctx = { content, now: NOW, deviceTz: 'America/Belize' };
const RIO = 'rio-negro';

function arrive(): GameState {
  const s = newGame(11, NOW);
  s.flags.launched = true;
  s.flags.hasRod = true;
  for (const id of ['bamboo-rod', 'braided-line', 'bone-hook', 'raft']) addItem(s, id, 1);
  travel(s, ctx, 'port-esperanza');
  return s;
}

/** Land a fish of this kind at the current location, in some zone it lives in there or anywhere. */
function land(s: GameState, speciesId: string): Reveal {
  const sp = content.species[speciesId];
  const occ = content.occurrences.find((o) => o.speciesId === speciesId && o.locationId === s.locationId) ?? content.occurrences.find((o) => o.speciesId === speciesId)!;
  const len = sp.lengthCm.common;
  return recordCatch(s, ctx, { kind: 'fish', speciesId, lengthCm: len, weightG: sp.lengthWeight ? weightFor(sp, len, null) : 100, grade: 'average', percentile: 0.5, ratio: 0.3, outcome: 'auto', hookWindowS: 1 }, occ.zones[0], 'rod');
}

const toasts = (events: GameEvent[]) => events.flatMap((e) => (e.type === 'toast' ? [e.text] : []));

describe('the specimen kit', () => {
  it("comes from Castillo's first errand: one fish donated in person", () => {
    const s = arrive();
    opening(s, ctx, 'castillo');
    expect(currentQuest(s, content, 'castillo')!.quest.id).toBe('castillo-1');
    acceptQuest(s, ctx, 'castillo-1');
    const grunt = 'haemulon-plumierii';
    s.locationId = 'town-pier';
    keepFish(s, ctx, land(s, grunt));
    s.locationId = 'port-esperanza';
    expect(questReady(s, content.quests['castillo-1'])).toBe(false);
    donate(s, ctx, grunt);
    expect(s.guide[grunt].donated).toBe(true);
    expect(questReady(s, content.quests['castillo-1'])).toBe(true);
    turnIn(s, ctx, 'castillo-1');
    expect(has(s, KIT)).toBe(true);
  });

  it('preserves a wanted kind as it is landed, and only a wanted kind', () => {
    const s = arrive();
    s.locationId = 'town-pier';
    const grunt = 'haemulon-plumierii';
    const r = land(s, grunt);
    expect(museumWants(s, content, grunt)).toBe(true);
    expect(canPreserve(s, content, grunt)).toBe(false);
    expect(preserve(s, ctx, r)).toEqual([]);
    addItem(s, KIT, 1);
    expect(canPreserve(s, content, grunt)).toBe(true);
    const creel = s.creel.length;
    expect(toasts(preserve(s, ctx, r))).toContain(`${content.species[grunt].commonName} preserved for the museum.`);
    expect(s.guide[grunt].donated).toBe(true);
    expect(s.creel.length).toBe(creel);
    expect(s.flags.preserved).toBe(true);
    // Once given, the museum has one.
    expect(canPreserve(s, content, grunt)).toBe(false);
    expect(preserve(s, ctx, land(s, grunt))).toEqual([]);
  });

  it('preserves a fish already in the basket', () => {
    const s = arrive();
    addItem(s, KIT, 1);
    s.locationId = 'town-pier';
    const grunt = 'haemulon-plumierii';
    keepFish(s, ctx, land(s, grunt));
    const uid = s.creel[0].uid;
    preserveKept(s, ctx, uid);
    expect(s.creel.some((f) => f.uid === uid)).toBe(false);
    expect(s.guide[grunt].donated).toBe(true);
  });

  it('never preserves a protected animal or a bait creature', () => {
    const protectedOrBait = Object.values(content.species).filter((sp) => sp.conservation.releaseOnly || sp.gathersAs || sp.kind === 'sighting');
    expect(protectedOrBait.length).toBeGreaterThan(0);
    const s = arrive();
    addItem(s, KIT, 1);
    for (const sp of protectedOrBait) expect(canPreserve(s, content, sp.id), sp.id).toBe(false);
  });
});

describe("Castillo's letters", () => {
  it('thank you for the first jar, in the next town', () => {
    const s = arrive();
    addItem(s, KIT, 1);
    s.locationId = 'town-pier';
    preserve(s, ctx, land(s, 'haemulon-plumierii'));
    expect(checkLetters(s, ctx)).toEqual([]);
    s.locationId = 'port-esperanza';
    checkLetters(s, ctx);
    expect(s.letters['first-specimen']).toBeDefined();
  });

  it("the Rio Negro wing is finished and paid without leaving the river, and carries no clue", () => {
    const s = arrive();
    addItem(s, KIT, 1);
    travel(s, ctx, 'porto-mariua');
    const coins = s.coins;
    const wing = wingSpecies(content, RIO);
    const rioSpots = Object.values(content.locations).filter((l) => l.regionId === RIO).map((l) => l.id);
    for (const id of wing) {
      const spot = rioSpots.find((l) => content.occurrences.some((o) => o.speciesId === id && o.locationId === l))!;
      expect(spot, id).toBeDefined();
      travel(s, ctx, spot);
      preserve(s, ctx, land(s, id));
      expect(s.guide[id].donated, id).toBe(true);
    }
    expect(wings(s, content).find((w) => w.regionId === RIO)!.complete).toBe(true);
    expect(s.flags[`wing:${RIO}`]).toBe(true);
    expect(s.clues).not.toContain('old-gold:season');
    travel(s, ctx, 'porto-mariua');
    // The first jar's thanks comes first, then the wing.
    checkLetters(s, ctx);
    const events = checkLetters(s, ctx);
    expect(events.some((e) => e.type === 'scene' && e.scene.key === `letter:wing-${RIO}`)).toBe(true);
    // The river's season is Luísa Prado's census now (spec 13.3), so no clue has to come from the museum.
    expect(s.clues).not.toContain('old-gold:season');
    expect(s.coins).toBe(coins + content.letters.find((l) => l.id === `wing-${RIO}`)!.reward!.coins!);
    // Once on the river, the player never left it.
    expect(s.trips[RIO].backAt).toBe(NOW);
    expect(s.trips[RIO].leftAt).toBeUndefined();
  });

  it('the party is a remark, for "What\'s new?" once she has been met', () => {
    const s = arrive();
    s.flags[`wing:${RIO}`] = true;
    // She tells of Delphine at the party, so the remark waits until the player has met her (decisions entry 129).
    s.people.delphine = { lastTalkAt: 0, heard: ['meet'], talkHeld: [] };
    expect(opening(s, ctx, 'castillo').some((e) => e.type === 'scene' && e.scene.key.startsWith('remark:'))).toBe(false);
    const events = whatsNew(s, ctx, 'castillo');
    expect(events.some((e) => e.type === 'scene' && e.scene.key === `remark:party-${RIO}`)).toBe(true);
  });
});

describe('a finished wing that gains new kinds (decisions entry 127)', () => {
  const CAYES = 'belize-cayes';
  const NEW = ['coryphaena-hippurus', 'thunnus-atlanticus', 'lobotes-surinamensis'];

  it('the Drop\'s kept fish join the Cayes wing, and its billfish and sharks do not', () => {
    const wing = wingSpecies(content, CAYES);
    for (const id of NEW) expect(wing, id).toContain(id);
    for (const id of ['istiophorus-platypterus', 'makaira-nigricans', 'carcharhinus-falciformis']) expect(wing, id).not.toContain(id);
  });

  it('reopens with jars to fill, and filling them again pays nothing twice', () => {
    const s = arrive();
    addItem(s, KIT, 1);
    const old = wingSpecies(content, CAYES).filter((id) => !NEW.includes(id));
    for (const id of old) s.guide[id] = { state: 'caught', count: 1, released: 0, cells: {}, rumours: [], obs: {}, donated: true };
    // Finished and paid before the Drop was there.
    s.flags.donated = true;
    s.flags[`wing:${CAYES}`] = true;
    s.letters[`wing-${CAYES}`] = { at: NOW };
    const before = wings(s, content).find((w) => w.regionId === CAYES)!;
    expect(before.complete).toBe(false);
    expect(before.donated).toBe(before.species.length - NEW.length);

    const coins = s.coins;
    const journal = s.journal.length;
    travel(s, ctx, 'the-drop');
    const said: string[] = [];
    for (const id of NEW) said.push(...toasts(preserve(s, ctx, land(s, id))));
    expect(wings(s, content).find((w) => w.regionId === CAYES)!.complete).toBe(true);
    expect(said.filter((t) => /wing complete/.test(t))).toEqual(['The Cayes wing complete again.']);
    expect(s.flags[`wing-again:${CAYES}`]).toBe(true);
    expect(s.journal.slice(journal).some((j) => /wing of the museum is complete/.test(j.text))).toBe(false);
    travel(s, ctx, 'port-esperanza');
    checkLetters(s, ctx);
    checkLetters(s, ctx);
    expect(s.coins).toBe(coins);
    // The curator says so the next time she is seen, and that is all.
    s.quests['castillo-1'] = { state: 'done', progress: 1 };
    s.people.castillo = { lastTalkAt: NOW, heard: ['meet', 'offer:castillo-1', 'done:castillo-1', 'remark:party-belize-cayes'], talkHeld: [] };
    expect(opening(s, ctx, 'castillo')).toEqual([]);
    const scenes = whatsNew(s, ctx, 'castillo').flatMap((e) => (e.type === 'scene' ? [e.scene.key] : []));
    expect(scenes).toContain(`remark:wing-again-${CAYES}`);
    expect(s.coins).toBe(coins);
  });

  it('a wing finished for the first time is not "complete again"', () => {
    const s = arrive();
    addItem(s, KIT, 1);
    const all = wingSpecies(content, CAYES);
    for (const id of all.slice(1)) s.guide[id] = { state: 'caught', count: 1, released: 0, cells: {}, rumours: [], obs: {}, donated: true };
    const last = all[0];
    const spot = content.occurrences.find((o) => o.speciesId === last && content.locations[o.locationId].regionId === CAYES)!.locationId;
    travel(s, ctx, spot);
    const said = toasts(preserve(s, ctx, land(s, last)));
    expect(said).toContain('The Cayes wing complete.');
    expect(s.flags[`wing:${CAYES}`]).toBe(true);
    expect(s.flags[`wing-again:${CAYES}`]).toBeUndefined();
  });
});

describe('saves from before the kit', () => {
  it('a save that has donated gets the kit by post, and is not paid twice for a finished wing', () => {
    const s = arrive() as unknown as Record<string, any>;
    s.v = 4;
    delete s.people;
    s.guide['haemulon-plumierii'] = { state: 'caught', count: 1, released: 0, cells: {}, rumours: [], obs: {}, donated: true };
    s.flags.donated = true;
    s.flags['wing:castaway-island'] = true;
    const m = migrate(JSON.parse(JSON.stringify(s)), NOW);
    expect(m.quests['castillo-1'].state).toBe('done');
    expect(m.letters['wing-castaway-island']).toBeDefined();
    const coins = m.coins;
    checkLetters(m, ctx);
    expect(m.letters['kit-by-post']).toBeDefined();
    expect(has(m, KIT)).toBe(true);
    expect(checkLetters(m, ctx)).toEqual([]);
    expect(m.coins).toBe(coins);
    // She has met the player, and the party was then.
    const keys = [...opening(m, ctx, 'castillo'), ...whatsNew(m, ctx, 'castillo')].flatMap((e) => (e.type === 'scene' ? [e.scene.key] : []));
    expect(keys.filter((k) => k === 'meet' || k.startsWith('remark:party'))).toEqual([]);
  });

  it('a save that never donated is left alone', () => {
    const s = arrive() as unknown as Record<string, any>;
    s.v = 4;
    const m = migrate(JSON.parse(JSON.stringify(s)), NOW);
    expect(m.quests['castillo-1']).toBeUndefined();
    expect(m.flags['kit-by-post']).toBeUndefined();
  });
});

describe('the validator', () => {
  it("refuses a wing with no letter, and a wing's clue the letter does not say", () => {
    const files = readContentFiles() as Record<string, any>;
    files['letters.json'] = files['letters.json'].filter((l: { id: string }) => l.id !== 'wing-belize-cayes');
    const island = files['letters.json'].find((l: { id: string }) => l.id === 'wing-castaway-island');
    island.scene = island.scene.filter((b: { clue?: string }) => !b.clue);
    const errs = assembleContent(files).issues.errors;
    expect(errs.some((e) => e.includes('no letter "wing-belize-cayes"'))).toBe(true);
    expect(errs.some((e) => e.includes('ironjaw') && e.includes('season'))).toBe(true);
  });
});
