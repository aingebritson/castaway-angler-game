/**
 * Saves written by earlier builds still load and play (CLAUDE.md, code rule 6). Every file in
 * tests/fixtures/saves/ is a save as a build once wrote it: JSON as kept in IndexedDB, or a save code
 * ("CA1.…") copied from a phone. Each must migrate to the current version, name only content that exists,
 * survive a round trip through a save code, and take an action. A failure here is a broken save for a real
 * player: fix it with a migration, never by changing the fixture.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Content } from '../src/content/assemble';
import { loadContentNode } from '../src/content/loadNode';
import { travel } from '../src/state/actions';
import { nextGoal } from '../src/state/goals';
import { badges } from '../src/state/museum';
import { currentQuest } from '../src/state/port';
import { type GameState, SAVE_VERSION, decodeSave, encodeSave, migrate } from '../src/state/state';
import { Store } from '../src/state/store';

const { content } = loadContentNode();
const DIR = new URL('./fixtures/saves/', import.meta.url);
const NOW = Date.parse('2027-07-15T18:00:00Z');
const FILES = readdirSync(DIR).filter((f) => f.endsWith('.json') || f.endsWith('.txt')).sort();

/** The save as it was written, before any migration. */
function raw(file: string): unknown {
  const text = readFileSync(new URL(file, DIR), 'utf8').trim();
  return file.endsWith('.txt') ? text : JSON.parse(text);
}

function load(file: string): GameState {
  const r = raw(file);
  return typeof r === 'string' ? decodeSave(r, NOW) : migrate(structuredClone(r), NOW);
}

/**
 * Gather spots since removed. A save may still hold the stock it last had there; nothing reads a node but its own
 * hotspot, so the key is left where it is.
 */
const RETIRED_NODES = new Set([
  'beach/wreck-salvage', // the wreck became a place of its own (decisions entry 141)
]);

/** Every content id a save can hold that no longer exists, as "field: id". */
function danglingIds(s: GameState, c: Content): string[] {
  const out: string[] = [];
  const need = (field: string, id: string | null | undefined, ok: (id: string) => boolean) => {
    if (id != null && !ok(id)) out.push(`${field}: ${id}`);
  };
  const item = (id: string) => !!c.items[id];
  const species = (id: string) => !!c.species[id];
  const location = (id: string) => !!c.locations[id];
  const zone = (key: string) => {
    const [loc, z] = key.split('/');
    return !!c.locations[loc]?.zones.some((x) => x.id === z);
  };
  const hotspot = (key: string) => {
    const [loc, h] = key.split('/');
    return !!c.locations[loc]?.scene.hotspots.some((x) => x.id === h);
  };
  const legend = (id: string) => !!c.legendaries[id];
  const clue = (key: string) => {
    const [leg, dim] = key.split(':');
    return !!c.legendaries[leg]?.clues.some((x) => x.dimension === dim);
  };
  const letterIds = new Set(c.letters.map((l) => l.id));
  const lessonIds = new Set(c.lessons.map((l) => l.id));
  const thoughtIds = new Set(c.thoughts.map((t) => t.id));

  need('locationId', s.locationId, location);
  for (const id of Object.keys(s.inventory)) need('inventory', id, item);
  for (const id of Object.keys(s.everHeld)) need('everHeld', id, item);
  for (const [slot, id] of Object.entries(s.rig)) if (slot !== 'method') need(`rig.${slot}`, id as string | null, item);
  for (const f of [...s.creel, ...s.larder, ...s.rack.map((r) => r.fish)]) {
    need('kept fish species', f.speciesId, species);
    need('kept fish location', f.locationId, location);
  }
  for (const id of Object.keys(s.guide)) need('guide', id, species);
  for (const id of Object.keys(s.nodes)) need('nodes', id, (k) => hotspot(k) || RETIRED_NODES.has(k));
  for (const id of Object.keys(s.visited)) need('visited', id, location);
  for (const id of Object.keys(s.zonesSeen)) need('zonesSeen', id, (k) => zone(k) || hotspot(k));
  for (const t of s.traps) {
    need('trap location', t.locationId, location);
    need('trap item', t.itemId, item);
    need('trap bait', t.baitId, item);
  }
  for (const id of s.recipesKnown) need('recipesKnown', id, (x) => !!c.recipes[x]);
  for (const id of s.lessons) need('lessons', id, (x) => lessonIds.has(x));
  for (const id of s.thoughts) need('thoughts', id, (x) => thoughtIds.has(x));
  for (const id of Object.keys(s.quests)) need('quests', id, (x) => !!c.quests[x]);
  for (const id of Object.keys(s.people)) need('people', id, (x) => !!c.people[x]);
  for (const id of Object.keys(s.letters)) need('letters', id, (x) => letterIds.has(x));
  for (const id of Object.keys(s.legends)) need('legends', id, legend);
  for (const id of s.legendariesCaught) need('legendariesCaught', id, legend);
  for (const id of s.clues) need('clues', id, clue);
  if (s.orders) {
    need('orders port', s.orders.portId, location);
    for (const o of s.orders.list) need('order species', o.speciesId, species);
  }
  return out;
}

it('there are save fixtures, from more than one save version', () => {
  expect(FILES.length).toBeGreaterThan(0);
  const versions = new Set(FILES.map((f) => (raw(f) as { v?: number }).v ?? 'code'));
  expect(versions.size).toBeGreaterThan(1);
});

describe.each(FILES)('save fixture %s', (file) => {
  it('migrates to the current version, and migrating again changes nothing', () => {
    const s = load(file);
    expect(s.v).toBe(SAVE_VERSION);
    expect(migrate(structuredClone(s), NOW)).toEqual(s);
  });

  it('names only content that exists', () => {
    expect(danglingIds(load(file), content)).toEqual([]);
  });

  it('survives a round trip through a save code', () => {
    const s = load(file);
    expect(decodeSave(encodeSave(s), NOW)).toEqual(s);
  });

  it('can still be played: a goal, the badges, an action, and a trip', () => {
    const s = load(file);
    expect(() => nextGoal(s, { content, now: NOW, deviceTz: 'America/Belize' })).not.toThrow();
    expect(badges(s, content).length).toBeGreaterThan(0);
    const store = new Store(s, { content, now: () => NOW, deviceTz: 'America/Belize' });
    // Every action runs the lesson, thought and letter checks over the whole save.
    expect(() => store.act(() => {})).not.toThrow();
    // Back to where the save says the player is, through the travel reducer.
    expect(() => store.run(travel, store.state.locationId)).not.toThrow();
    expect(store.state.v).toBe(SAVE_VERSION);
  });

  it('keeps every errand it holds: one that has since come to wait on something is still its person’s (decisions entry 134)', () => {
    const s = load(file);
    const ctx = { content, now: NOW, deviceTz: 'America/Belize' };
    for (const [id, q] of Object.entries(s.quests)) {
      if (q.state === 'done') continue;
      const personId = content.quests[id].personId;
      expect(currentQuest(s, content, personId, ctx)?.quest.id, id).toBe(id);
    }
  });
});
