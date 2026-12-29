/**
 * Cockles and mussels as bait (decisions entry 191): picked by hand on the Spit, they go in the bait bag, and the
 * bottom fish that eat shellfish like them best. They were kept animals until 29 December 2026, so saves from before
 * may hold some in the basket, the larder, the guide and the museum: all of it stays, and counts as it did.
 */
import { describe, expect, it } from 'vitest';
import { candidatePool } from '../src/sim/catch';
import { rigFromPreset } from '../src/sim/simulate';
import { type GameEvent, addItem, gather, speciesCaught } from '../src/state/actions';
import { donate, donateGoalMet, museumWants, syncWings, trophyWall, wingSpecies, wings } from '../src/state/museum';
import { ensureOrders, sellFish } from '../src/state/port';
import { type GameState, type KeptFish, decodeSave, encodeSave, newGame } from '../src/state/state';
import { checkLetters } from '../src/state/talk';
import { sourceOf } from '../src/state/sources';
import { content, ctxAt, equip } from './helpers';

const COCKLE = 'clinocardium-nuttallii';
const MUSSEL = 'mytilus-trossulus';
const OCTOPUS = 'enteroctopus-dofleini';
const SPIT = 'the-spit';
const ALASKA = 'alaska';
const NOW = Date.parse('2026-12-29T21:00:00Z');
const ctx = ctxAt(NOW);

function onTheSpit(seed = 5): GameState {
  const s = equip(newGame(seed, NOW), 'alaska-arrival', { bait: 5 });
  Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true, hasRod: true });
  s.locationId = SPIT;
  s.visited[SPIT] = true;
  return s;
}

const reveals = (events: GameEvent[]) => events.flatMap((e) => (e.type === 'reveal' ? [e.reveal] : []));

describe('picking them', () => {
  it('fills the bait bag, with a card only for the first of each kind, and does not count as a fish caught', () => {
    const s = onTheSpit();
    const first = gather(s, ctx, 'cockles');
    expect(reveals(first).map((r) => [r.speciesId, r.bagged?.item])).toEqual([[COCKLE, 'shellfish']]);
    expect(reveals(gather(s, ctx, 'cockles'))).toEqual([]);
    expect(s.inventory.shellfish).toBe(4);
    expect([s.creel.length, s.stats.catches, s.guide[COCKLE].count]).toEqual([0, 0, 2]);
    addItem(s, 'bait-basket', 1);
    gather(s, ctx, 'cockles');
    expect(s.inventory.shellfish).toBe(7);
    expect(sourceOf(ctx, 'shellfish')).toEqual({ locationId: SPIT, hotspotId: 'cockles' });
  });

  it('leaves the octopus under the floats an animal to keep', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 60; seed++) {
      const s = onTheSpit(seed);
      const [r] = reveals(gather(s, ctx, 'floats'));
      seen.add(r.speciesId);
      expect(r.bagged?.item, r.speciesId).toBe(r.speciesId === MUSSEL ? 'shellfish' : undefined);
      expect(s.inventory.shellfish ?? 0).toBe(r.speciesId === MUSSEL ? 2 : 0);
    }
    expect([...seen].sort()).toEqual([OCTOPUS, MUSSEL].sort());
  });
});

describe('fishing with them', () => {
  const baits = Object.values(content.items).flatMap((i) => i.bait?.tags ?? []);
  const takes = content.occurrences.filter((o) => (o.affinity.shellfish ?? 0) > 0);

  it('is the best bait for the four that eat shellfish most, wherever they are fished', () => {
    for (const id of ['platichthys-stellatus', 'lepidopsetta-bilineata', 'hexagrammos-decagrammus', 'hemilepidotus-hemilepidotus']) {
      const here = content.occurrences.filter((o) => o.speciesId === id && o.methods.includes('bait'));
      expect(here.length, id).toBeGreaterThan(0);
      for (const o of here) for (const t of baits) if (t !== 'shellfish') expect(o.affinity.shellfish, `${id} at ${o.locationId}: ${t}`).toBeGreaterThan(o.affinity[t] ?? 0);
    }
  });

  it('is no better than herring for cod, the big sculpin and halibut, and nothing to a salmon', () => {
    for (const id of ['gadus-macrocephalus', 'myoxocephalus-polyacanthocephalus', 'hippoglossus-stenolepis']) {
      for (const o of takes.filter((x) => x.speciesId === id)) expect(o.affinity.shellfish, `${id} at ${o.locationId}`).toBeLessThan(o.affinity.herring);
    }
    expect(takes.filter((o) => content.species[o.speciesId].family === 'Salmonidae')).toEqual([]);
  });

  it('finds something to bite in every season on the Spit’s beach, at the floats and on Anchor Point’s beach', () => {
    const rig = rigFromPreset(content, 'alaska-shellfish');
    for (const [locationId, zoneId] of [[SPIT, 'spit-beach'], [SPIT, 'harbour-floats'], ['anchor-point', 'anchor-beach']]) {
      for (let month = 0; month < 12; month++) {
        const pool = candidatePool({ content, locationId, zoneId, phase: 'day', month, rig, method: 'bait' });
        expect(pool.length, `${zoneId}, month ${month}`).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe('a save from when they were kept animals', () => {
  const kept = (uid: number, speciesId: string): KeptFish => ({ uid, speciesId, lengthCm: content.species[speciesId].lengthCm.common, weightG: 0, grade: 'average', at: NOW - 3_600_000, locationId: SPIT } as KeptFish);

  /** Cockles and mussels everywhere a save can hold them. `given`: the ones on the museum's shelf. */
  function before(given: string[]): GameState {
    const s = onTheSpit();
    s.stats.catches = 12;
    s.creel = [kept(1, COCKLE), kept(2, MUSSEL), kept(3, 'platichthys-stellatus')];
    s.larder = [kept(4, COCKLE)];
    for (const id of [COCKLE, MUSSEL, 'platichthys-stellatus']) {
      s.guide[id] = {
        state: 'caught', count: 4, released: 1, firstAt: NOW - 86_400_000, rumours: [], obs: {}, cells: { [`zone:${SPIT}/spit-beach`]: 'c', 'month:11': 'c', 'bait:hand': 'c' },
        pb: { lengthCm: 9, weightG: 0, at: NOW - 86_400_000, locationId: SPIT, rig: 'by hand' }, ...(given.includes(id) ? { donated: true } : {}),
      };
    }
    return s;
  }
  const load = (s: GameState) => {
    const out = decodeSave(encodeSave(s), NOW);
    syncWings(out, ctx);
    return out;
  };
  const wing = (s: GameState) => wings(s, content).find((w) => w.regionId === ALASKA)!;

  it('keeps the basket, the larder, the guide and every count', () => {
    const old = before([]);
    const s = load(old);
    expect(s.creel).toEqual(old.creel);
    expect(s.larder).toEqual(old.larder);
    expect(s.guide).toEqual(old.guide);
    expect(s.stats).toEqual(old.stats);
    expect(speciesCaught(s, content)).toBe(3);
    expect(trophyWall(s, content).map((t) => t.speciesId)).toEqual(['platichthys-stellatus']);
    ensureOrders(s, ctx, SPIT);
    expect(s.orders!.list.some((o) => [COCKLE, MUSSEL].includes(o.speciesId))).toBe(false);
  });

  it('still sells the ones in the basket for what they fetched', () => {
    const s = load(before([]));
    for (const uid of [1, 2]) {
      const coins = s.coins;
      sellFish(s, ctx, uid);
      expect(s.coins).toBeGreaterThan(coins);
    }
    expect(s.creel.map((f) => f.uid)).toEqual([3]);
  });

  it('keeps a jar already given on its shelf, and in the wing’s count', () => {
    const s = load(before([COCKLE, 'platichthys-stellatus']));
    const w = wing(s);
    expect(w.species).toContain(COCKLE);
    expect(w.donated).toBe(2);
    expect(donateGoalMet(s, content, { type: 'donate', count: 2, regionId: ALASKA } as never)).toBe(true);
    // The other is not asked for any more, and nor is either from someone starting now.
    expect(w.species).not.toContain(MUSSEL);
    expect(museumWants(s, content, MUSSEL)).toBe(false);
    expect(wingSpecies(content, ALASKA).filter((id) => [COCKLE, MUSSEL].includes(id))).toEqual([]);
  });

  it('finishes a wing that lacked only these two, once, and the curator writes', () => {
    const all = wingSpecies(content, ALASKA);
    const old = before(all);
    for (const id of all) old.guide[id] = { state: 'caught', count: 1, released: 0, rumours: [], obs: {}, cells: {}, donated: true };
    old.flags.donated = true;
    const s = load(old);
    expect(wing(s).complete).toBe(true);
    expect(s.flags[`wing:${ALASKA}`]).toBe(true);
    s.locationId = 'port-esperanza';
    checkLetters(s, ctx);
    expect(s.letters[`wing-${ALASKA}`]).toBeDefined();
    const lines = s.journal.length;
    syncWings(s, ctx);
    expect(s.journal.length).toBe(lines);
  });

  it('does not touch a wing with a real gap in it', () => {
    const s = load(before([COCKLE]));
    expect(s.flags[`wing:${ALASKA}`]).toBeUndefined();
    donate(s, ctx, 'platichthys-stellatus');
    expect(wing(s).donated).toBe(2);
    expect(s.flags[`wing:${ALASKA}`]).toBeUndefined();
  });
});
