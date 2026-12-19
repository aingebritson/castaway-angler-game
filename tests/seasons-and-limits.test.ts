/**
 * The engine pieces Alaska's fishing design needs (research/alaska/fishing.md section 10), tried on the
 * Cayes' own places before Alaska's content exists: seasonal and locked zones, a place behind an item,
 * a predator with months, a size limit, white flesh, and the new errand fields.
 */
import { describe, expect, it } from 'vitest';
import type { Content } from '../src/content/assemble';
import { loadContentNode } from '../src/content/loadNode';
import type { Quest, QuestGoal, Run } from '../src/content/schema';
import type { FishBite } from '../src/sim/catch';
import { takersFor } from '../src/sim/events';
import { localTime, mmddDay } from '../src/sim/time';
import { type Ctx, keepFish, landFish, beginCast } from '../src/state/actions';
import { acceptQuest, questReady } from '../src/state/port';
import { type GameState, newGame } from '../src/state/state';
import { lockReason, locationOpen, zonesNow } from '../src/state/travel';

const { content } = loadContentNode();
const PIER = 'town-pier';
const SNOOK = 'centropomus-undecimalis';
// 16 July 2027, a Friday, midday in Belize.
const JULY = Date.parse('2027-07-16T18:00:00Z');

function bite(speciesId = SNOOK, lengthCm = 60, weightG = 2500, more: Partial<FishBite> = {}): FishBite {
  return { kind: 'fish', speciesId, lengthCm, weightG, grade: 'average', percentile: 0.5, ratio: 0.5, outcome: 'fight', hookWindowS: 1, ...more };
}

/** The Cayes, with the pier's zones and places changed and one test errand. */
function world(over: { goal?: QuestGoal; content?: (c: Content) => Content } = {}): { c: Content; quest?: Quest } {
  let c: Content = { ...content };
  if (over.content) c = over.content(c);
  if (!over.goal) return { c };
  const quest: Quest = { ...content.quests['alvarez-1'], id: 'test-errand', goal: over.goal } as Quest;
  return { c: { ...c, quests: { ...c.quests, [quest.id]: quest } }, quest };
}

function play(c: Content, now = JULY): { s: GameState; ctx: Ctx } {
  const s = newGame(1, now);
  s.locationId = PIER;
  s.flags.launched = true;
  s.stats.catches = 10;
  return { s, ctx: { content: c, now, deviceTz: 'America/Belize' } };
}

const withPier = (c: Content, fn: (l: Content['locations'][string]) => Content['locations'][string]): Content =>
  ({ ...c, locations: { ...c.locations, [PIER]: fn(c.locations[PIER]) } });

describe('zones with seasons and locks', () => {
  const c = withPier(content, (l) => ({
    ...l,
    zones: l.zones.map((z) => z.id === 'harbour' ? { ...z, when: [[{ type: 'date', from: '07-16', to: '10-31' }]] }
      : z.id === 'bait-school' ? { ...z, unlock: [{ type: 'carrying', item: 'drift-test' }] } : z),
  }));

  it('a zone with an open season is there only in it', () => {
    const ids = (now: number) => zonesNow({ content: c, now, deviceTz: 'America/Belize' }, PIER).map((z) => z.id);
    expect(ids(JULY)).toContain('harbour');
    expect(ids(Date.parse('2027-07-10T18:00:00Z'))).not.toContain('harbour');
    expect(ids(Date.parse('2027-12-01T18:00:00Z'))).not.toContain('harbour');
  });

  it('a locked zone needs the item, once the player is asked about', () => {
    const { s, ctx } = play(c);
    expect(zonesNow(ctx, PIER).map((z) => z.id)).toContain('bait-school');
    expect(zonesNow(ctx, PIER, s).map((z) => z.id)).not.toContain('bait-school');
    s.inventory['drift-test'] = 1;
    expect(zonesNow(ctx, PIER, s).map((z) => z.id)).toContain('bait-school');
  });

  it('a place can wait on an item, and says why', () => {
    const why = 'The river is too fast to wade. A drift boat would do it.';
    const c2 = withPier(content, (l) => ({ ...l, unlock: [{ type: 'carrying', item: 'skiff', why }] }));
    const { s, ctx } = play(c2);
    expect(locationOpen(s, ctx, PIER)).toBe(false);
    expect(lockReason(s, ctx, PIER)).toBe(why);
    s.inventory.skiff = 1;
    expect(locationOpen(s, ctx, PIER)).toBe(true);
  });
});

describe('a predator with months', () => {
  it('hunts only in them, and only when the world is known', () => {
    const pier = content.locations[PIER];
    const t = { ...pier.takers[0], when: [[{ type: 'month' as const, months: [5, 6, 7, 8, 9] }]] };
    const loc = { ...pier, takers: [t] };
    const at = (month: number) => ({ phase: 'day' as const, month, water: null, moon: 0 });
    const cm = (t.preyCm[0] + t.preyCm[1]) / 2;
    expect(takersFor(loc, t.zones[0], 'day', cm, undefined, at(6))).toHaveLength(t.phases && !t.phases.includes('day') ? 0 : 1);
    expect(takersFor(loc, t.zones[0], 'day', cm, undefined, at(0))).toHaveLength(0);
    expect(takersFor(loc, t.zones[0], 'day', cm)).toHaveLength(0);
  });
});

describe('a size limit, and white flesh', () => {
  it('a fish over the place’s limit goes back, though its kind is not protected', () => {
    const c = { ...content, occByLocation: { ...content.occByLocation, [PIER]: content.occByLocation[PIER].map((o) => o.speciesId === SNOOK ? { ...o, keepMaxCm: 41 } : o) } };
    const { s, ctx } = play(c);
    const small = landFish(s, ctx, bite(SNOOK, 38), 'pilings');
    expect(small.releaseOnly).toBe(false);
    const big = landFish(s, ctx, bite(SNOOK, 60), 'pilings');
    expect(big.releaseOnly).toBe(true);
    expect(big.limitCm).toBe(41);
    keepFish(s, ctx, big);
    expect(s.creel.some((f) => f.lengthCm === 60)).toBe(false);
  });

  it('a kind with white-fleshed fish is found red or white when kept, about as often as its share', () => {
    const c = { ...content, species: { ...content.species, [SNOOK]: { ...content.species[SNOOK], flesh: { white: 0.25 } } } };
    const { s, ctx } = play(c);
    s.creel = [];
    let white = 0;
    for (let i = 0; i < 400; i++) {
      keepFish(s, ctx, landFish(s, ctx, bite(), 'pilings'));
      white += s.creel.pop()!.flesh === 'white' ? 1 : 0;
    }
    expect(white / 400).toBeGreaterThan(0.18);
    expect(white / 400).toBeLessThan(0.32);
  });
});

/** A rod and line in hand, so a cast can be made. */
function armed(s: GameState): void {
  Object.assign(s.inventory, { 'old-rod': 1, 'old-line': 1, 'sand-flea': 20 });
  s.rig = { ...s.rig, rod: 'old-rod', line: 'old-line', bait: 'sand-flea', method: 'bait' };
}

describe('the new errand fields', () => {
  const run = (g: QuestGoal, steps: (s: GameState, ctx: Ctx) => void, now = JULY, more?: (c: Content) => Content) => {
    const { c } = world({ goal: g, content: more });
    const { s, ctx } = play(c, now);
    acceptQuest(s, ctx, 'test-errand');
    steps(s, ctx);
    return s.quests['test-errand'];
  };

  it('minKg and kept: only a kept fish that heavy counts', () => {
    const g: QuestGoal = { type: 'catch', speciesId: SNOOK, count: 1, minKg: 10, kept: true };
    expect(run(g, (s, ctx) => landFish(s, ctx, bite(SNOOK, 110, 12000), 'pilings')).state).toBe('active');
    expect(run(g, (s, ctx) => keepFish(s, ctx, landFish(s, ctx, bite(SNOOK, 80, 6000), 'pilings'))).state).toBe('active');
    expect(run(g, (s, ctx) => keepFish(s, ctx, landFish(s, ctx, bite(SNOOK, 110, 12000), 'pilings'))).state).toBe('ready');
  });

  it('kept: held to the same filters as a fish landed (one matcher, decisions entry 125)', () => {
    // Midday in July: a night errand is not met by a fish kept now, nor one in a zone it does not name.
    const night: QuestGoal = { type: 'catch', speciesId: SNOOK, count: 1, kept: true, phase: 'night' };
    expect(run(night, (s, ctx) => keepFish(s, ctx, landFish(s, ctx, bite(), 'pilings'))).state).toBe('active');
    const day: QuestGoal = { type: 'catch', speciesId: SNOOK, count: 1, kept: true, phase: 'day' };
    expect(run(day, (s, ctx) => keepFish(s, ctx, landFish(s, ctx, bite(), 'pilings'))).state).toBe('ready');
    const zoned: QuestGoal = { type: 'catchAny', count: 1, distinct: false, kept: true, zoneId: 'harbour' };
    expect(run(zoned, (s, ctx) => keepFish(s, ctx, landFish(s, ctx, bite(), 'pilings'))).state).toBe('active');
    expect(run(zoned, (s, ctx) => keepFish(s, ctx, landFish(s, ctx, bite(), 'harbour'))).state).toBe('ready');
    // A kept trophy, counted only once it is kept.
    const trophy: QuestGoal = { type: 'catchAny', count: 1, distinct: false, kept: true, grade: 'trophy' };
    expect(run(trophy, (s, ctx) => keepFish(s, ctx, landFish(s, ctx, bite(SNOOK, 60, 2500), 'pilings'))).state).toBe('active');
    expect(run(trophy, (s, ctx) => keepFish(s, ctx, landFish(s, ctx, bite(SNOOK, 120, 15000, { grade: 'trophy' }), 'pilings'))).state).toBe('ready');
  });

  it('inEvent: only a fish taken in a water event', () => {
    const g: QuestGoal = { type: 'catchAny', count: 1, distinct: false, inEvent: true };
    expect(run(g, (s, ctx) => landFish(s, ctx, bite(), 'pilings')).state).toBe('active');
    expect(run(g, (s, ctx) => landFish(s, ctx, bite(SNOOK, 60, 2500, { inEvent: true }), 'pilings')).state).toBe('ready');
  });

  it('withinH: only within so many hours of taking it', () => {
    const g: QuestGoal = { type: 'catchAny', count: 1, distinct: false, withinH: 3 };
    expect(run(g, (s, ctx) => landFish(s, { ...ctx, now: JULY + 2 * 3600_000 }, bite(), 'pilings')).state).toBe('ready');
    expect(run(g, (s, ctx) => landFish(s, { ...ctx, now: JULY + 4 * 3600_000 }, bite(), 'pilings')).state).toBe('active');
  });

  it('when: on a weekday, or in the small hours', () => {
    const friday = localTime(JULY, 'America/Belize').weekday;
    const g = (days: number[]): QuestGoal => ({ type: 'catchAny', count: 1, distinct: false, when: [[{ type: 'weekday', days }]] });
    expect(run(g([friday]), (s, ctx) => landFish(s, ctx, bite(), 'pilings')).state).toBe('ready');
    expect(run(g([(friday + 1) % 7]), (s, ctx) => landFish(s, ctx, bite(), 'pilings')).state).toBe('active');
  });

  it('eachBait: one on each bait settles the bet', () => {
    const g: QuestGoal = { type: 'catch', speciesId: SNOOK, count: 2, eachBait: ['shrimp', 'squid'] };
    const q = run(g, (s, ctx) => {
      s.rig = { ...s.rig, method: 'bait', bait: 'shrimp' };
      s.inventory.shrimp = 5;
      landFish(s, ctx, bite(), 'pilings');
      s.inventory.shrimp = 5;
      landFish(s, ctx, bite(), 'pilings');
    });
    expect(q.state).toBe('active');
    expect(q.progress).toBe(1);
    const done = run(g, (s, ctx) => {
      s.inventory.shrimp = 5;
      s.inventory.squid = 5;
      s.rig = { ...s.rig, method: 'bait', bait: 'shrimp' };
      landFish(s, ctx, bite(), 'pilings');
      s.rig = { ...s.rig, method: 'bait', bait: 'squid' };
      landFish(s, ctx, bite(), 'pilings');
    });
    expect(done.state).toBe('ready');
  });

  it('eachBait: a fish on the last of a bait counts for that bait (decisions entry 128)', () => {
    const g: QuestGoal = { type: 'catch', speciesId: SNOOK, count: 2, eachBait: ['shrimp', 'squid'] };
    const done = run(g, (s, ctx) => {
      s.inventory.shrimp = 1;
      s.inventory.squid = 1;
      s.rig = { ...s.rig, method: 'bait', bait: 'shrimp' };
      landFish(s, ctx, bite(), 'pilings');
      s.rig = { ...s.rig, method: 'bait', bait: 'squid' };
      landFish(s, ctx, bite(), 'pilings');
    });
    expect(done.state).toBe('ready');
  });

  it('zoneId and alone', () => {
    const g: QuestGoal = { type: 'catchAny', count: 1, distinct: false, zoneId: 'harbour', alone: true };
    expect(run(g, (s, ctx) => landFish(s, ctx, bite(), 'pilings')).state).toBe('active');
    // Tobias, once met, rides at the pier by day: not alone. At night he is ashore.
    const met = (s: GameState) => { s.people.tobias = { ...(s.people.tobias ?? {}), heard: ['meet'] } as GameState['people'][string]; };
    expect(run(g, (s, ctx) => { met(s); landFish(s, ctx, bite(), 'harbour'); }).state).toBe('active');
    expect(run(g, (s, ctx) => { met(s); landFish(s, ctx, bite(), 'harbour'); }, Date.parse('2027-07-17T07:00:00Z')).state).toBe('ready');
  });

  it('daysOpen: in the first days of a zone’s season', () => {
    const open = (c: Content) => withPier(c, (l) => ({ ...l, zones: l.zones.map((z) => z.id === 'harbour' ? { ...z, when: [[{ type: 'date' as const, from: '07-16', to: '10-31' }]] } : z) }));
    const g: QuestGoal = { type: 'catchAny', count: 1, distinct: false, zoneId: 'harbour', daysOpen: 7 };
    expect(run(g, (s, ctx) => landFish(s, ctx, bite(), 'harbour'), JULY, open).state).toBe('ready');
    expect(run(g, (s, ctx) => landFish(s, ctx, bite(), 'harbour'), Date.parse('2027-07-25T18:00:00Z'), open).state).toBe('active');
  });

  it('countOver: on a day the posted count is over a figure', () => {
    const reds: Run = {
      id: 'test-reds', name: 'reds', speciesId: SNOOK, locationId: PIER, zones: ['harbour'], start: '07-01', peak: '07-20', end: '08-20',
      height: 1, count: { peak: 60000, label: 'sockeye', slot: 'reds' }, fishable: false,
      sources: [{ title: 't', url: 'https://example.com', accessed: '2026-12-07', supports: 't' }] as Run['sources'],
    };
    const withRun = (c: Content): Content => ({ ...c, regions: { ...c.regions, 'belize-cayes': { ...c.regions['belize-cayes'], runs: [reds] } } });
    const g: QuestGoal = { type: 'catchAny', count: 1, distinct: false, countOver: { run: 'test-reds', over: 1000 } };
    expect(run(g, (s, ctx) => landFish(s, ctx, bite(), 'pilings'), JULY, withRun).state).toBe('ready');
    expect(run(g, (s, ctx) => landFish(s, ctx, bite(), 'pilings'), Date.parse('2027-09-10T18:00:00Z'), withRun).state).toBe('active');
  });

  it('flesh: kept and found white', () => {
    const white = (c: Content): Content => ({ ...c, species: { ...c.species, [SNOOK]: { ...c.species[SNOOK], flesh: { white: 1 } } } });
    const g: QuestGoal = { type: 'catch', speciesId: SNOOK, count: 1, kept: true, flesh: 'white' };
    expect(run(g, (s, ctx) => keepFish(s, ctx, landFish(s, ctx, bite(), 'pilings')), JULY, white).state).toBe('ready');
  });

  it('scan: zones fished with a finder aboard, each once', () => {
    const g: QuestGoal = { type: 'scan', count: 2, locationId: PIER };
    const q = run(g, (s, ctx) => {
      s.inventory['fish-finder'] = 1;
      armed(s);
      beginCast(s, ctx, 'pilings');
      beginCast(s, ctx, 'pilings');
    });
    expect(q.progress).toBe(1);
    const done = run(g, (s, ctx) => {
      s.inventory['fish-finder'] = 1;
      armed(s);
      beginCast(s, ctx, 'pilings');
      beginCast(s, ctx, 'harbour');
    });
    expect(done.state).toBe('ready');
  });

  it('legend: a named fish landed, now or before', () => {
    const g: QuestGoal = { type: 'legend', id: 'customs-man' };
    expect(run(g, (s, ctx) => landFish(s, ctx, bite(SNOOK, 95, 9000, { legendaryId: 'customs-man' }), 'pilings')).state).toBe('ready');
    const { c } = world({ goal: g });
    const { s, ctx } = play(c);
    s.legends = { 'customs-man': { signs: {}, hooked: 1, lost: 0, landed: 1 } };
    acceptQuest(s, ctx, 'test-errand');
    expect(s.quests['test-errand'].state).toBe('ready');
  });

  it('deliverFish by weight: a box of so many kilos of named kinds', () => {
    const g: QuestGoal = { type: 'deliverFish', count: 1, kg: 20, speciesIds: [SNOOK] };
    const { c, quest } = world({ goal: g });
    const { s, ctx } = play(c);
    acceptQuest(s, ctx, 'test-errand');
    s.creel = [];
    const add = (kg: number, sp = SNOOK) => s.creel.push({ uid: s.nextUid++, speciesId: sp, lengthCm: 80, weightG: kg * 1000, grade: 'average', at: JULY, locationId: PIER });
    add(9);
    add(9);
    add(30, 'haemulon-plumierii');
    expect(questReady(s, quest!)).toBe(false);
    add(4);
    expect(questReady(s, quest!)).toBe(true);
  });
});

it('day numbers used by the tests', () => {
  expect(mmddDay('07-16')).toBe(197);
});
