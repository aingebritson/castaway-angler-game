/**
 * The kinds of errand decisions entry 196 adds, each run through the reducers on places that are not in the game
 * (tests/made-up-wharf.ts): what counts, what starts one over, and what a player who goes about it another way sees.
 */
import { describe, expect, it } from 'vitest';
import {
  type Reveal, beginCast, escapedFish, keepFish, landFish, passTime, releaseFish, sighting, travel, waitingHere,
} from '../src/state/actions';
import { witnessSign } from '../src/state/legends';
import { acceptQuest, goalCount, goalProgress, priceNow, questReady, turnIn } from '../src/state/port';
import { opening } from '../src/state/talk';
import type { FishBite } from '../src/sim/catch';
import { Store } from '../src/state/store';
import { CAY, CLOSED_KIND, REEF, whenTide } from './made-up';
import { CUDA, GRAY, KEEPER, NURSE, YELLOWTAIL, errand, wharf } from './made-up-wharf';
import { fisher } from './stage';

const HOUR = 3600e3;
/** Midday, or near it, with the flat under water. */
const NOON = whenTide('rising', Date.UTC(2027, 5, 10), (t) => { const h = new Date(t).getUTCHours(); return h >= 16 && h <= 20; });
const ID = 'made-up-errand';

function play(goal: object, change?: Parameters<typeof wharf>[1], accept = true) {
  const { content: c, issues } = wharf([errand(goal)], change);
  expect(issues.errors).toEqual([]);
  let now = NOON;
  const s = fisher(REEF, 'arrival');
  s.lastSeen = now;
  const store = new Store(s, { content: c, now: () => now, deviceTz: 'America/Belize' });
  const said: string[] = [];
  store.onEvent((e) => { if (e.type === 'toast') said.push(e.text); });
  if (accept) store.run(acceptQuest, ID);
  const bite = (speciesId: string, lengthCm: number): FishBite => ({ kind: 'fish', speciesId, lengthCm, weightG: 500, grade: 'large', ratio: 0.3, outcome: 'fight', rarity: 'common' }) as unknown as FishBite;
  const land = (speciesId: string, lengthCm: number, zoneId = 'gutter'): Reveal => store.act(landFish, bite(speciesId, lengthCm), zoneId);
  return {
    c, store, said, bite, land,
    get save() { return store.state.quests[ID]; },
    get progress() { return goalProgress(store.state, store.ctx(), c.quests[ID]); },
    count: goalCount(c.quests[ID]),
    ready: () => questReady(store.state, c.quests[ID], store.ctx()),
    wait: (ms: number) => { now += ms; },
    keep: (speciesId: string, lengthCm: number) => { store.run(keepFish, land(speciesId, lengthCm)); },
    look: (speciesId: string, zoneId = 'gutter') => { store.run(sighting, speciesId, zoneId); },
    go: (id: string) => { store.run(travel, id); },
  };
}

describe('two fish with hours between them', () => {
  const goal = { type: 'catchAny', count: 2, distinct: true, apart: 6 };

  it('wants another kind at the same place, six hours on', () => {
    const p = play(goal);
    expect(p.count).toBe(2);
    p.land(YELLOWTAIL, 40);
    expect(p.progress).toBe(1);
    p.wait(5 * HOUR);
    p.land(GRAY, 40);
    expect(p.save.state).toBe('active');
    // The same kind is no second one, however long after.
    p.wait(2 * HOUR);
    p.land(YELLOWTAIL, 45);
    expect(p.save.state).toBe('active');
    p.land(CUDA, 60);
    expect(p.save.state).toBe('ready');
    expect(p.progress).toBe(2);
  });

  it('measures from the first of each, so a fish caught again does not put it off', () => {
    const p = play(goal);
    p.land(YELLOWTAIL, 40);
    p.wait(4 * HOUR);
    p.land(YELLOWTAIL, 40);
    p.wait(2 * HOUR);
    p.land(GRAY, 40);
    expect(p.save.state).toBe('ready');
  });

  it('starts again at another place', () => {
    const p = play(goal);
    p.land(YELLOWTAIL, 40);
    p.go('town-pier');
    p.wait(7 * HOUR);
    p.land(GRAY, 40, 'pilings');
    expect(p.save.state).toBe('active');
    p.go(REEF);
    p.land(CUDA, 60);
    expect(p.save.state).toBe('ready');
  });
});

describe('a kind seen past the line and then caught', () => {
  const goal = { type: 'catchAny', count: 1, seenFirst: true };
  /** Yellowtail on both sides of the line, and there to be seen. */
  const both = (raw: any) => {
    const o = raw[`occurrences/${REEF}.json`].find((x: any) => x.speciesId === YELLOWTAIL);
    o.zones.push('nursery');
    o.methods.push('sight');
  };

  it('counts only once it has been seen there, on this visit', () => {
    const p = play(goal, both);
    p.land(YELLOWTAIL, 40);
    expect(p.save.state).toBe('active');
    // On this side of the line is not past it.
    p.look(YELLOWTAIL, 'gutter');
    p.land(YELLOWTAIL, 40);
    expect(p.save.state).toBe('active');
    p.look(YELLOWTAIL, 'nursery');
    p.go('town-pier');
    p.go(REEF);
    p.land(YELLOWTAIL, 40);
    expect(p.save.state).toBe('active');
    p.look(YELLOWTAIL, 'nursery');
    p.land(GRAY, 40);
    expect(p.save.state).toBe('active');
    p.land(YELLOWTAIL, 40);
    expect(p.save.state).toBe('ready');
  });
});

describe('one no longer than so much', () => {
  it('counts the short and not the long', () => {
    const p = play({ type: 'catchAny', count: 1, maxCm: 20 });
    p.land(YELLOWTAIL, 20.1);
    expect(p.save.state).toBe('active');
    p.land(YELLOWTAIL, 20);
    expect(p.save.state).toBe('ready');
  });
});

describe('exactly so many kept in a day', () => {
  const goal = { type: 'catch', speciesId: GRAY, limit: 3 };

  it('is done at the number, whatever is let go', () => {
    const p = play(goal);
    expect(p.count).toBe(3);
    p.store.run(releaseFish, p.land(GRAY, 40));
    expect(p.progress).toBe(0);
    p.keep(GRAY, 40);
    p.keep(YELLOWTAIL, 40);
    p.keep(GRAY, 40);
    expect(p.progress).toBe(2);
    p.keep(GRAY, 40);
    expect(p.save.state).toBe('ready');
    expect(p.ready()).toBe(true);
  });

  it('is undone by one too many before it is handed in, and starts over the next day', () => {
    const p = play(goal);
    for (let i = 0; i < 4; i++) p.keep(GRAY, 40);
    expect(p.save.state).toBe('active');
    expect(p.progress).toBe(0);
    expect(p.said.filter((x) => x.includes('start again tomorrow'))).toHaveLength(1);
    p.keep(GRAY, 40);
    expect(p.save.state).toBe('active');
    expect(p.said.filter((x) => x.includes('start again tomorrow'))).toHaveLength(1);
    p.wait(24 * HOUR);
    for (let i = 0; i < 3; i++) p.keep(GRAY, 40);
    expect(p.save.state).toBe('ready');
    // Done yesterday is done: today's fish are no part of it.
    p.wait(24 * HOUR);
    p.keep(GRAY, 40);
    p.keep(GRAY, 40);
    expect(p.save.state).toBe('ready');
  });

  it('does not add yesterday’s to today’s', () => {
    const p = play(goal);
    p.keep(GRAY, 40);
    p.keep(GRAY, 40);
    p.wait(24 * HOUR);
    expect(p.progress).toBe(0);
    p.keep(GRAY, 40);
    expect(p.progress).toBe(1);
  });

  it('counts what was kept that day before it was taken on', () => {
    const p = play(goal, undefined, false);
    p.keep(GRAY, 40);
    p.keep(GRAY, 40);
    p.store.run(acceptQuest, ID);
    expect(p.progress).toBe(2);
    p.keep(GRAY, 40);
    expect(p.save.state).toBe('ready');
    const over = play(goal, undefined, false);
    for (let i = 0; i < 4; i++) over.keep(GRAY, 40);
    over.store.run(acceptQuest, ID);
    expect(over.save.state).toBe('active');
    expect(over.progress).toBe(0);
  });
});

describe('fish put back for their size', () => {
  it('counts those under it, and says on the card what the size is', () => {
    const p = play({ type: 'release', count: 2, undersize: true });
    const small = p.land(YELLOWTAIL, 25);
    expect(small).toMatchObject({ releaseOnly: true, underCm: 30 });
    p.store.run(releaseFish, small);
    p.store.run(releaseFish, p.land(YELLOWTAIL, 40));
    p.store.run(releaseFish, p.land(GRAY, 15));
    const big = p.land(CLOSED_KIND, 85);
    expect(big).toMatchObject({ releaseOnly: true, limitCm: 80 });
    p.store.run(releaseFish, big);
    expect(p.progress).toBe(1);
    p.store.run(releaseFish, p.land(CLOSED_KIND, 30));
    expect(p.save.state).toBe('ready');
  });

  it('keeps an undersized fish out of the basket, and in the field guide', () => {
    const p = play({ type: 'release', count: 1, undersize: true });
    const small = p.land(YELLOWTAIL, 25);
    p.store.run(keepFish, small);
    expect(p.store.state.creel).toEqual([]);
    expect(p.store.state.guide[YELLOWTAIL].pb?.lengthCm).toBe(25);
  });
});

describe('fish taken to someone', () => {
  it('worth no more than so many coins', () => {
    const p = play({ type: 'deliverFish', count: 1, maxCoins: 9 });
    p.keep(CUDA, 90);
    expect(p.ready()).toBe(false);
    p.keep(GRAY, 40);
    const gray = p.store.state.creel.find((f) => f.speciesId === GRAY)!;
    // A large one is over it, until it is no longer fresh.
    const worth = priceNow(p.store.state, p.store.ctx(), gray);
    expect(p.ready()).toBe(worth <= 9);
    p.store.state.creel.push({ ...gray, uid: 991, grade: 'small' });
    expect(priceNow(p.store.state, p.store.ctx(), p.store.state.creel.at(-1)!)).toBeLessThanOrEqual(9);
    expect(p.ready()).toBe(true);
    p.store.run(turnIn, ID);
    expect(p.store.state.creel.map((f) => f.speciesId)).toEqual([CUDA, GRAY]);
  });

  it('only to be shown, and given back', () => {
    const p = play({ type: 'deliverFish', count: 1, minCm: 100, giveBack: true });
    p.keep(CUDA, 90);
    expect(p.ready()).toBe(false);
    p.keep(CUDA, 110);
    expect(p.ready()).toBe(true);
    p.store.run(turnIn, ID);
    expect(p.save.state).toBe('done');
    expect(p.store.state.creel).toHaveLength(2);
  });
});

describe('time spent somewhere', () => {
  const stay = { type: 'visit', locationId: CAY, stay: 3 };

  it('counts minutes with the game open, a few seconds at a time', () => {
    const p = play(stay);
    expect(waitingHere(p.store.state, p.store.ctx())).toBe(false);
    p.go(CAY);
    expect(waitingHere(p.store.state, p.store.ctx())).toBe(true);
    const tick = (n: number) => { for (let i = 0; i < n; i++) { p.wait(5000); p.store.run(passTime); } };
    tick(12);
    expect(p.progress).toBe(1);
    // The phone in a pocket for an hour is not an hour here.
    p.wait(HOUR);
    p.store.run(passTime);
    expect(p.progress).toBe(1);
    tick(23);
    expect(p.save.state).toBe('active');
    tick(1);
    expect(p.save.state).toBe('ready');
    expect(waitingHere(p.store.state, p.store.ctx())).toBe(false);
  });

  it('starts over on leaving', () => {
    const p = play(stay);
    p.go(CAY);
    for (let i = 0; i < 24; i++) { p.wait(5000); p.store.run(passTime); }
    expect(p.progress).toBe(2);
    p.go(REEF);
    expect(p.progress).toBe(0);
    p.go(CAY);
    for (let i = 0; i < 12; i++) { p.wait(5000); p.store.run(passTime); }
    expect(p.progress).toBe(1);
  });

  it('or somewhere with someone aboard', () => {
    // Aboard by day only, which is the wait.
    const p = play({ type: 'visit', locationId: CAY, with: KEEPER }, (raw) => {
      raw['companions.json'].push({ id: 'made-up-company', personId: KEEPER, locationId: CAY, phases: ['day'], lines: { arrive: ['Here we are.'] } });
    });
    p.store.run(opening, KEEPER);
    p.wait(12 * HOUR);
    p.go(CAY);
    expect(p.save.state).toBe('active');
    expect(waitingHere(p.store.state, p.store.ctx())).toBe(true);
    p.wait(12 * HOUR);
    p.store.run(passTime);
    expect(p.save.state).toBe('ready');
  });

  it('a plain visit is still done on arriving', () => {
    const p = play({ type: 'visit', locationId: CAY });
    p.go(CAY);
    expect(p.save.state).toBe('ready');
  });
});

describe('animals seen', () => {
  it('so many kinds in one visit, with the rod left alone', () => {
    const p = play({ type: 'seen', kinds: 2, locationId: REEF, noCast: true });
    expect(p.count).toBe(2);
    p.look(NURSE, 'nursery');
    p.look(NURSE, 'nursery');
    expect(p.progress).toBe(1);
    p.store.act(beginCast, 'gutter', 0.5);
    expect(p.progress).toBe(0);
    p.look(NURSE, 'nursery');
    p.go('town-pier');
    p.go(REEF);
    expect(p.progress).toBe(0);
    p.look(NURSE, 'nursery');
    p.look(CLOSED_KIND, 'nursery');
    expect(p.save.state).toBe('ready');
    // Done is done: a cast after it takes nothing away.
    p.store.act(beginCast, 'gutter', 0.5);
    expect(p.save.state).toBe('ready');
  });

  it('on so many different days', () => {
    const p = play({ type: 'seen', speciesIds: [NURSE], days: 3 });
    for (const [i, n] of [1, 2, 2].entries()) {
      p.look(NURSE, 'nursery');
      p.look(NURSE, 'nursery');
      expect(p.progress, `look ${i}`).toBe(Math.min(n, i + 1));
      if (i === 1) p.wait(HOUR);
      else p.wait(24 * HOUR);
    }
    p.look(NURSE, 'nursery');
    expect(p.save.state).toBe('ready');
  });

  it('only the kinds asked for, and only in the water asked for', () => {
    const p = play({ type: 'seen', speciesIds: [CLOSED_KIND], locationId: REEF, zoneId: 'nursery' });
    p.look(NURSE, 'nursery');
    p.look(CLOSED_KIND, 'gutter');
    expect(p.save.state).toBe('active');
    p.look(CLOSED_KIND, 'nursery');
    expect(p.save.state).toBe('ready');
  });

  it('a named legend, by any sign of him', () => {
    const p = play({ type: 'seen', legend: 'the-bishop' });
    const leg = p.c.legendaries['the-bishop'];
    p.go(leg.spawn.locationId);
    p.store.run(witnessSign, leg.id, leg.signs[0].id);
    expect(p.save.state).toBe('ready');
  });
});

describe('a fish got in ahead of what came for it', () => {
  it('counts, and is remembered', () => {
    const p = play({ type: 'escaped' });
    p.store.run(escapedFish, p.bite(YELLOWTAIL, 40), 'gutter', CUDA);
    expect(p.save.state).toBe('ready');
    expect(p.store.state.counts.escaped).toBe(1);
    expect(p.said.join()).toContain('but I got it in first');
  });

  it('by the right one, at the right place', () => {
    const p = play({ type: 'escaped', takerId: CUDA, locationId: REEF });
    p.go('town-pier');
    p.store.run(escapedFish, p.bite(YELLOWTAIL, 40), 'pilings', CUDA);
    expect(p.save.state).toBe('active');
    p.go(REEF);
    p.store.run(escapedFish, p.bite(YELLOWTAIL, 40), 'gutter', NURSE);
    expect(p.save.state).toBe('active');
    p.store.run(escapedFish, p.bite(YELLOWTAIL, 40), 'gutter', CUDA);
    expect(p.save.state).toBe('ready');
  });
});
