/**
 * Work package 10, the Rio Negro rewritten (improvement spec 14): errands of the river's own shapes, Raimundo's
 * daily word and his canoe, letters both ways, Old Gold's arc and the river's two named fish.
 */
import { describe, expect, it } from 'vitest';
import { loadContentNode } from '../src/content/loadNode';
import { dailyTemplates } from '../src/content/schema';
import { type FishBite, legendChance, legendaryBite, spoolOf, weightFor } from '../src/sim/catch';
import { LEGEND_HOLD_OFF, botReels, botSteers, simulateFight, startFight, stepFight } from '../src/sim/fight';
import { minutesToSign } from '../src/sim/legends';
import { makeRng } from '../src/sim/rng';
import { rigFromPreset, runSim } from '../src/sim/simulate';
import { waterLevel } from '../src/sim/water';
import { type Ctx, addItem, keepFish, landJunk, recordCatch, rollBite, sunAt, takenFish, waterEventNoted, waterEventSeen, waterEventSighted } from '../src/state/actions';
import { companionHere } from '../src/state/companions';
import { dailyWord } from '../src/state/daily';
import { legendStage } from '../src/state/legends';
import { acceptQuest, questReady, turnIn } from '../src/state/port';
import { type GameState, SAVE_VERSION, migrate, newGame } from '../src/state/state';
import { ask, checkLetters } from '../src/state/talk';

const { content } = loadContentNode();
const b = content.balance;
const OLD_GOLD = content.legendaries['old-gold'];
/** 11:00 at Porto Mariuá on 20 November: low water, in Old Gold's months. And noon in July, at high water. */
const LOW = Date.parse('2026-11-20T15:00:00Z');
const HIGH = Date.parse('2027-07-12T16:00:00Z');
const DAY = 86400e3;
const at = (now: number): Ctx => ({ content, now, deviceTz: 'America/Manaus' });

/** A player at a place with this rig in hand. */
function player(locationId: string, rigId = 'river-arrival', now = LOW, seed = 23): GameState {
  const s = newGame(seed, now);
  s.locationId = locationId;
  const p = content.rigs[rigId];
  for (const id of [p.rod, p.line, p.reel, p.hook, p.bait, p.lure, p.float, p.sinker]) if (id) addItem(s, id, 1);
  rig(s, rigId);
  return s;
}
function rig(s: GameState, rigId: string) {
  const p = content.rigs[rigId];
  for (const id of [p.rod, p.line, p.reel, p.hook, p.bait, p.lure]) if (id && !s.inventory[id]) addItem(s, id, 1);
  s.rig = { rod: p.rod, line: p.line, reel: p.reel ?? null, hook: p.hook ?? null, bait: p.bait ?? null, lure: p.lure ?? null, float: p.float ?? null, sinker: p.sinker ?? null, method: p.method === 'sight' ? 'bait' : p.method };
}
const met = (s: GameState, ...ids: string[]) => ids.forEach((id) => (s.people[id] = { heard: ['meet'] } as GameState['people'][string]));
function fish(speciesId: string, lengthCm: number, grade: FishBite['grade'] = 'average'): FishBite {
  const sp = content.species[speciesId];
  return { kind: 'fish', speciesId, lengthCm, weightG: weightFor(sp, lengthCm, null), grade, percentile: 0.5, ratio: 0.5, outcome: 'fight', hookWindowS: 1 };
}
/** Land a fish here, in this zone, on the rod; kept in the creel. */
function land(s: GameState, ctx: Ctx, zoneId: string, speciesId: string, lengthCm = 30, grade: FishBite['grade'] = 'average') {
  keepFish(s, ctx, recordCatch(s, ctx, fish(speciesId, lengthCm, grade), zoneId, 'rod'));
}
const progress = (s: GameState, id: string) => s.quests[id]?.progress ?? 0;
const ready = (s: GameState, id: string) => questReady(s, content.quests[id]);

/** Fights against a legend or named fish on this rig: share landed and mean seconds, steering or not. */
function fights(legId: string, rigId: string, steering = true, n = 200) {
  const leg = content.legendaries[legId];
  const r = rigFromPreset(content, rigId);
  const bite = legendaryBite(leg, { content, locationId: leg.spawn.locationId, zoneId: leg.spawn.zone, phase: leg.spawn.phases[0] ?? 'day', month: leg.spawn.months[0] ?? 0, rig: r, method: r.method, moon: 0 });
  const structure = leg.tier === 'named' ? content.locations[leg.spawn.locationId].zones.find((z) => z.id === leg.spawn.zone)?.structure : undefined;
  const rng = makeRng(9);
  let won = 0;
  let secs = 0;
  for (let i = 0; i < n; i++) {
    const res = simulateFight({ species: content.species[bite.speciesId], ratio: bite.ratio, startDist: 0.8, greenBonus: r.reel?.reel?.greenBonus ?? 0, capacity: spoolOf(r), staminaMult: leg.fight?.staminaMult, phases: leg.fight?.phases, structure }, rng, b, 400, steering);
    if (res.outcome === 'landed') {
      won++;
      secs += res.seconds;
    }
  }
  return { rate: won / n, seconds: won ? secs / won : 0 };
}

describe('Raimundo in the canoe', () => {
  it('rides by day once met, goes home at dark, and an errand with him counts only with him aboard', () => {
    const ctx = at(LOW);
    const s = player('mariua-waterfront');
    expect(sunAt(ctx, 'mariua-waterfront').phase).toBe('day');
    acceptQuest(s, ctx, 'raimundo-1');
    land(s, ctx, 'moorings', 'semaprochilodus-insignis');
    expect(progress(s, 'raimundo-1')).toBe(0);
    met(s, 'raimundo');
    expect(companionHere(s, ctx, 'moorings')?.personId).toBe('raimundo');
    land(s, ctx, 'moorings', 'semaprochilodus-insignis');
    expect(progress(s, 'raimundo-1')).toBe(1);
    const night = at(LOW + 12 * 3600e3);
    expect(sunAt(night, 'mariua-waterfront').phase).toBe('night');
    expect(companionHere(s, night, 'moorings')).toBeNull();
  });

  it('Rádio Raimundo: two fish on the main river with him aboard, at any hour he rides; progress counted at dawn still counts (decisions entry 132)', () => {
    const ctx = at(LOW);
    const s = player('rio-channel');
    expect(sunAt(ctx, 'rio-channel').phase).toBe('day');
    met(s, 'raimundo');
    acceptQuest(s, ctx, 'raimundo-2');
    expect(content.quests['raimundo-2'].goal).not.toHaveProperty('phase');
    // A save that counted one fish at first light, under the old errand.
    s.quests['raimundo-2'].progress = 1;
    land(s, ctx, 'channel-edge', 'semaprochilodus-insignis');
    expect(progress(s, 'raimundo-2')).toBe(2);
    expect(ready(s, 'raimundo-2')).toBe(true);
  });

  it('the boto’s share: a fish the boto takes, with him aboard, and no other thief', () => {
    const ctx = at(LOW);
    const s = player('mariua-waterfront');
    met(s, 'raimundo');
    acceptQuest(s, ctx, 'raimundo-4');
    takenFish(s, ctx, fish('semaprochilodus-insignis', 30), 'river-edge', 'serrasalmus-rhombeus');
    expect(progress(s, 'raimundo-4')).toBe(0);
    takenFish(s, ctx, fish('semaprochilodus-insignis', 30), 'river-edge', 'inia-geoffrensis');
    expect(s.quests['raimundo-4'].state).toBe('ready');
  });

  it('says only the water events that happen at each spot, by kind or by the event’s own id', () => {
    const rides = content.companions.filter((c) => c.personId === 'raimundo');
    expect(rides.map((c) => c.locationId).sort()).toEqual(['igapo', 'mariua-waterfront', 'rapids', 'rio-channel', 'rio-lagoon']);
    for (const c of rides) {
      const events = content.locations[c.locationId].events;
      for (const cue of Object.keys(c.lines).filter((k) => k.startsWith('event:'))) {
        const id = cue.slice('event:'.length);
        expect(events.some((e) => e.kind === id || e.id === id), `${c.id} ${cue}`).toBe(true);
      }
      // Old Gold's cues only where he lives.
      expect(!!c.lines['legend:old-gold'], c.id).toBe(c.locationId === 'rio-lagoon');
    }
    expect(rides.find((c) => c.locationId === 'igapo')!.lines['event:igapo-fruit']).toBeDefined();
  });

  it('his daily word follows the water, not the moon', () => {
    const daily = content.people.raimundo.daily!;
    expect(daily.water).toBeDefined();
    for (const [now, level] of [[LOW, 'low'], [HIGH, 'high']] as const) {
      const ctx = at(now);
      expect(waterLevel(content, 'rio-negro', sunAt(ctx, 'porto-mariua').local.month)).toBe(level);
      const s = player('porto-mariua', 'river-arrival', now);
      const said = dailyWord(s, ctx, 'raimundo', daily)!.beats[0].say!;
      const shapes = daily.water![level]!.map((t) => new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{[a-z]+\}/g, '.+')}$`));
      expect(shapes.some((r) => r.test(said)), said).toBe(true);
    }
    // Every line, in every water, is a line the lint and the validator read.
    expect(dailyTemplates(daily).length).toBeGreaterThanOrEqual(4);
  });
});

describe('errands of the river’s own shapes', () => {
  it('Joelma’s: her own lure, and all three peacock bass in one local day', () => {
    const ctx = at(LOW);
    const s = player('rio-lagoon', 'river-jig');
    acceptQuest(s, ctx, 'joelma-1');
    land(s, ctx, 'margin', 'cichla-orinocensis');
    expect(progress(s, 'joelma-1')).toBe(0);
    rig(s, 'river-prop');
    land(s, ctx, 'margin', 'cichla-orinocensis');
    expect(s.quests['joelma-1'].state).toBe('ready');

    acceptQuest(s, ctx, 'joelma-2');
    land(s, ctx, 'margin', 'cichla-temensis');
    land(s, ctx, 'margin', 'cichla-orinocensis');
    land(s, ctx, 'margin', 'cichla-orinocensis');
    expect(progress(s, 'joelma-2')).toBe(2);
    // The next day the count starts again from the first of the three.
    const next = at(LOW + DAY);
    land(s, next, 'margin', 'cichla-monoculus');
    expect(progress(s, 'joelma-2')).toBe(1);
    land(s, next, 'margin', 'cichla-temensis');
    land(s, next, 'margin', 'cichla-orinocensis');
    expect(s.quests['joelma-2'].state).toBe('ready');
  });

  it('Bené’s table: four fish of three kinds, one of each kind given first', () => {
    const ctx = at(LOW);
    const s = player('mariua-waterfront');
    acceptQuest(s, ctx, 'bene-2');
    for (let i = 0; i < 4; i++) land(s, ctx, 'moorings', 'semaprochilodus-insignis');
    expect(ready(s, 'bene-2')).toBe(false);
    land(s, ctx, 'moorings', 'serrasalmus-rhombeus');
    expect(ready(s, 'bene-2')).toBe(false);
    land(s, ctx, 'river-edge', 'cichla-orinocensis');
    expect(ready(s, 'bene-2')).toBe(true);
    s.locationId = 'porto-mariua';
    turnIn(s, ctx, 'bene-2');
    expect(s.quests['bene-2'].state).toBe('done');
    // Two jaraqui went, and one each of the others; three jaraqui are left.
    expect(s.creel.map((f) => f.speciesId)).toEqual(['semaprochilodus-insignis', 'semaprochilodus-insignis']);
  });

  it('a sighting counts at once, and the first words on it come when the scene lets them, once (decisions entry 130)', () => {
    const ctx = at(LOW);
    const s = player('rio-lagoon');
    acceptQuest(s, ctx, 'prado-1');
    s.locationId = 'rio-lagoon';
    const key = 'event:rio-lagoon/pirarucu-rollers';
    expect(waterEventSighted(s, ctx, 'pirarucu-rollers')).toEqual([]);
    expect(progress(s, 'prado-1')).toBe(1);
    expect(s.flags[key]).toBeUndefined();
    const words = waterEventNoted(s, ctx, 'pirarucu-rollers');
    expect(words.map((e) => e.type)).toEqual(['toast']);
    expect(s.flags[key]).toBe(true);
    expect(waterEventNoted(s, ctx, 'pirarucu-rollers')).toEqual([]);
    expect(progress(s, 'prado-1')).toBe(1);
  });

  it('Luísa’s: the count by sightings at the lagoon, the census in three waters, the ice machine paid for', () => {
    const ctx = at(LOW);
    const s = player('rio-lagoon');
    acceptQuest(s, ctx, 'prado-1');
    s.locationId = 'rio-channel';
    waterEventSeen(s, ctx, 'pirarucu-rollers');
    expect(progress(s, 'prado-1')).toBe(0);
    s.locationId = 'rio-lagoon';
    for (let i = 0; i < 4; i++) waterEventSeen(s, ctx, 'pirarucu-rollers');
    expect(s.quests['prado-1'].state).toBe('ready');

    acceptQuest(s, ctx, 'prado-2');
    land(s, ctx, 'margin', 'cichla-temensis');
    land(s, ctx, 'margin', 'cichla-temensis');
    expect(progress(s, 'prado-2')).toBe(1);
    land(s, ctx, 'open-lagoon', 'cichla-temensis');
    s.locationId = 'rio-channel';
    land(s, ctx, 'channel-edge', 'cichla-temensis');
    expect(s.quests['prado-2'].state).toBe('ready');

    s.locationId = 'porto-mariua';
    s.coins = 300;
    acceptQuest(s, ctx, 'prado-3');
    expect(ready(s, 'prado-3')).toBe(false);
    s.coins = 520;
    turnIn(s, ctx, 'prado-3');
    expect(s.coins).toBe(120);
    expect(s.flags['ice-machine']).toBe(true);
  });

  it('Socorro’s: rubbish out of her river, ordinary fish, and the bamboo rod', () => {
    const ctx = at(LOW);
    const s = player('port-esperanza');
    acceptQuest(s, ctx, 'socorro-1');
    landJunk(s, ctx, 'driftwood');
    expect(progress(s, 'socorro-1')).toBe(0);
    s.locationId = 'rio-channel';
    for (let i = 0; i < 3; i++) landJunk(s, ctx, 'driftwood');
    expect(s.quests['socorro-1'].state).toBe('ready');

    acceptQuest(s, ctx, 'socorro-2');
    land(s, ctx, 'channel-edge', 'semaprochilodus-insignis', 40, 'large');
    expect(progress(s, 'socorro-2')).toBe(0);
    land(s, ctx, 'channel-edge', 'semaprochilodus-insignis', 25, 'small');
    land(s, ctx, 'channel-edge', 'semaprochilodus-insignis', 30, 'average');
    expect(progress(s, 'socorro-2')).toBe(2);

    acceptQuest(s, ctx, 'socorro-3');
    land(s, ctx, 'channel-edge', 'semaprochilodus-insignis');
    expect(progress(s, 'socorro-3')).toBe(0);
    rig(s, 'angler');
    land(s, ctx, 'channel-edge', 'semaprochilodus-insignis');
    land(s, ctx, 'channel-edge', 'semaprochilodus-insignis');
    expect(s.quests['socorro-3'].state).toBe('ready');
  });

  it('every river errand has a shape of its own', () => {
    const river = Object.values(content.quests).filter((q) => ['raimundo', 'joelma', 'bene', 'prado', 'socorro'].includes(q.personId));
    expect(river.length).toBe(22);
    const shape = (q: (typeof river)[number]) => {
      const g = q.goal as Record<string, unknown>;
      return [g.type, ...Object.keys(g).filter((k) => !['type', 'count', 'qty', 'distinct', 'speciesId', 'item'].includes(k)).sort()].join(' ');
    };
    // No one asks for the same kind of thing twice, and no two people share a way of asking.
    const by = new Map<string, string[]>();
    for (const q of river) by.set(q.personId, [...(by.get(q.personId) ?? []), shape(q)]);
    const owner = new Map<string, string>();
    for (const [person, shapes] of by) {
      for (const sh of new Set(shapes)) {
        if (sh.startsWith('catchAny') && sh.includes('with')) continue; // Raimundo's six are all fished with him, at six places
        expect(owner.get(sh) ?? person, `${sh}: ${person} and ${owner.get(sh)}`).toBe(person);
        owner.set(sh, person);
      }
    }
  });
});

describe('letters, both ways', () => {
  it('a reply is posted when the news holds and comes days later, at a town', () => {
    const ctx = at(LOW);
    const s = player('porto-mariua');
    // Delphine writes Tobias's letters for him: they wait until the player has met her (decisions entry 129).
    met(s, 'bene', 'delphine');
    s.quests['bene-1'] = { state: 'done', progress: 3 };
    s.clues.push('old-gold:where');
    expect(legendStage(s, content, 'old-gold')).not.toBeNull();
    ask(s, ctx, 'bene', 'the-cook');
    expect(s.flags['the-cook']).toBe(true);
    const got = (now: number) => {
      const ids: string[] = [];
      for (let i = 0; i < 8; i++) for (const e of checkLetters(s, at(now))) if (e.type === 'scene') ids.push(e.scene.key);
      return ids;
    };
    expect(got(LOW)).not.toContain('letter:tobias-cook');
    expect(got(LOW + DAY)).not.toContain('letter:tobias-cook');
    expect(got(LOW + 2.1 * DAY)).toContain('letter:tobias-cook');
    // Out on the water, the post waits.
    s.locationId = 'rio-lagoon';
    s.flags['sold:rio-negro'] = true;
    expect(checkLetters(s, at(LOW + 9 * DAY))).toEqual([]);
  });

  it('each of the Cayes writes, and Tobias answers the cook and the gold one', () => {
    const from = new Set(content.letters.filter((l) => l.after).map((l) => l.from));
    for (const id of ['alvarez', 'tobias', 'marisol', 'reyes', 'delphine']) expect(from.has(id), id).toBe(true);
    const delphine = { type: 'met', person: 'delphine' };
    expect(content.letters.find((l) => l.id === 'tobias-cook')!.when).toEqual([[{ type: 'flag', flag: 'the-cook' }, delphine]]);
    expect(content.letters.find((l) => l.id === 'tobias-gold')!.when).toEqual([[{ type: 'legend', id: 'old-gold', stage: 'landed' }, delphine]]);
    // The castaway writes the other half, in thoughts.
    const said = content.thoughts.filter((t) => t.regionId === 'rio-negro').flatMap((t) => t.lines).join(' ');
    for (const name of ['Alvarez', 'Tobias', 'Marisol', 'Dr Reyes', 'Delphine']) expect(said, name).toContain(name);
  });
});

describe('Old Gold', () => {
  it('a sign within ten minutes at any daylight hour, in any month; none at night, when a peacock bass sleeps', () => {
    for (let month = 0; month < 12; month++) {
      const water = waterLevel(content, 'rio-negro', month);
      for (const phase of ['dawn', 'day', 'dusk'] as const) expect(minutesToSign(OLD_GOLD.signs, { phase, month, water, moon: 0 }), `${phase} ${month}`).toBeLessThanOrEqual(10);
      expect(minutesToSign(OLD_GOLD.signs, { phase: 'night', month, water, moon: 0 })).toBe(Infinity);
    }
    expect(minutesToSign(OLD_GOLD.signs, { phase: 'day', month: 9, water: 'low', moon: 0 })).toBeGreaterThan(2);
    for (const c of OLD_GOLD.clues) expect(OLD_GOLD.signs.some((g) => g.teaches === c.dimension), c.dimension).toBe(true);
    expect(new Set(OLD_GOLD.signs.map((g) => g.kind)).size).toBeGreaterThanOrEqual(3);
  });

  it('hooked within an hour of daytime fishing in season; within a month of daily days out of it', () => {
    const r = runSim(content, { locationId: 'rio-lagoon', rigId: 'river-popper', casts: 3000, at: Date.parse('2026-09-15T15:00:00Z'), seed: 4, deviceTz: 'America/Manaus', finder: 1 });
    const z = r.zones.find((x) => x.zoneId === 'lagoon-mouth')!;
    expect(z.reachable).toBe(true);
    const rolls = (z.casts - z.none) / z.casts;
    const rig = rigFromPreset(content, 'river-popper');
    const minutes = (month: number) => z.meanCycleS / (rolls * legendChance(OLD_GOLD, { content, locationId: 'rio-lagoon', zoneId: 'lagoon-mouth', phase: 'day', month, rig, method: 'lure', moon: 0 })) / 60;
    expect(minutes(9)).toBeLessThanOrEqual(60);
    for (let m = 0; m < 12; m++) expect(minutes(m), `month ${m}`).toBeLessThanOrEqual(30 * 10);
    expect(minutes(4)).toBeGreaterThan(minutes(9) * 5);
    console.log(`Old Gold: hooked in about ${minutes(9).toFixed(0)} min of daytime fishing in season, ${minutes(4).toFixed(0)} out of it`);
  });

  it('his fight: a run, jumps, a dive into the fallen tree to steer him out of, and a last dive', () => {
    const rig = rigFromPreset(content, 'river-master-popper');
    const bite = legendaryBite(OLD_GOLD, { content, locationId: 'rio-lagoon', zoneId: 'lagoon-mouth', phase: 'day', month: 9, rig, method: 'lure', moon: 0 });
    const st = startFight({ species: content.species[OLD_GOLD.speciesId], ratio: bite.ratio, startDist: 0.8, greenBonus: rig.reel?.reel?.greenBonus ?? 0, capacity: spoolOf(rig), staminaMult: OLD_GOLD.fight!.staminaMult, phases: OLD_GOLD.fight!.phases }, makeRng(3));
    const rng = makeRng(4);
    const seen: string[] = [];
    let near = 1;
    while (st.outcome === 'fighting' && st.elapsed < 400) {
      stepFight(st, botReels(st, b), 1 / 30, rng, b, botSteers(st));
      if (seen.at(-1) !== `${st.phaseIx}:${st.archetype}`) seen.push(`${st.phaseIx}:${st.archetype}`);
      if (st.phaseIx < OLD_GOLD.fight!.phases!.length - 1) near = Math.min(near, st.dist);
    }
    expect(seen).toEqual(['0:runner', '1:jumper', '2:bulldog', '3:bulldog']);
    expect(near).toBeGreaterThanOrEqual(LEGEND_HOLD_OFF);
    const top = fights('old-gold', 'river-master-popper');
    expect(top.rate).toBeGreaterThan(0.85);
    expect(top.seconds).toBeGreaterThan(60);
    expect(top.seconds).toBeLessThan(130);
    expect(fights('old-gold', 'river-master-popper', false).rate).toBeLessThan(0.5);
    expect(fights('old-gold', 'river-jig').rate).toBe(0);
  });

  it('the cook comes from Bené once the list has told of the gold one', () => {
    const ctx = at(LOW);
    const s = player('porto-mariua');
    met(s, 'bene');
    s.quests['bene-1'] = { state: 'done', progress: 3 };
    const cook = content.people.bene.topics.find((t) => t.id === 'the-cook')!;
    expect(cook.when).toBeDefined();
    expect(ask(s, ctx, 'bene', 'the-cook')).toEqual([]);
    expect(s.flags['the-cook']).toBeUndefined();
    s.clues.push('old-gold:where');
    expect(ask(s, ctx, 'bene', 'the-cook').length).toBeGreaterThan(0);
    expect(s.flags['the-cook']).toBe(true);
  });
});

describe('the river’s named fish', () => {
  const NAMED = Object.values(content.legendaries).filter((l) => l.tier === 'named' && content.locations[l.spawn.locationId].regionId === 'rio-negro');

  it('two, of one or two conditions, from one teller each, with an ordinary fight on the river’s gear', () => {
    expect(NAMED.map((l) => l.id).sort()).toEqual(['the-dentist', 'the-neighbour']);
    for (const l of NAMED) {
      expect(l.clues.length, l.id).toBeGreaterThanOrEqual(1);
      expect(l.clues.length, l.id).toBeLessThanOrEqual(2);
      expect(new Set(l.clues.map((c) => c.sourceQuestId)).size, l.id).toBe(1);
      expect(l.fight?.phases, l.id).toBeUndefined();
    }
    for (const [id, rigId] of [['the-neighbour', 'river-fruit'], ['the-dentist', 'river-live']] as const) {
      const f = fights(id, rigId);
      expect(f.rate, id).toBeGreaterThan(0.9);
      expect(f.seconds, id).toBeLessThan(60);
    }
  });

  it('the Neighbour waits under Bené’s palm until Bené has told of him; then he takes the fruit', () => {
    const ctx = at(HIGH);
    const s = player('igapo', 'river-fruit', HIGH);
    const neighbours = () => {
      let n = 0;
      for (let i = 0; i < 2000; i++) {
        const bite = rollBite(s, ctx, 'forest-edge');
        if (bite.kind === 'fish' && bite.legendaryId === 'the-neighbour') n++;
      }
      return n / 2000;
    };
    expect(neighbours()).toBe(0);
    met(s, 'bene');
    s.quests['bene-5'] = { state: 'active', progress: 0 };
    addItem(s, 'jauari-fruit', 4);
    s.locationId = 'porto-mariua';
    turnIn(s, ctx, 'bene-5');
    s.locationId = 'igapo';
    expect(legendStage(s, content, 'the-neighbour')).toBe('known');
    expect(neighbours()).toBeGreaterThan(0.02);
  });
});

describe('saves from before the river was rewritten', () => {
  it('start the river’s errands again, and keep what they earned', () => {
    const s = player('porto-mariua') as unknown as Record<string, any>;
    s.v = 5;
    s.quests = { 'raimundo-1': { state: 'done', progress: 3 }, 'prado-4': { state: 'active', progress: 1 }, 'alvarez-2': { state: 'done', progress: 1 } };
    s.people = { raimundo: { heard: ['meet', 'offer:raimundo-1', 'done:raimundo-1', 'remark:canoe'] } };
    s.clues = ['old-gold:where'];
    s.coins = 777;
    s.inventory.canoe = 1;
    const m = migrate(JSON.parse(JSON.stringify(s)), LOW);
    expect(m.v).toBe(SAVE_VERSION);
    expect(Object.keys(m.quests)).toEqual(['alvarez-2']);
    expect(m.people.raimundo.heard).toEqual(['meet', 'remark:canoe']);
    expect(m.clues).toEqual(['old-gold:where']);
    expect(m.coins).toBe(777);
    expect(m.inventory.canoe).toBe(1);
  });
});
