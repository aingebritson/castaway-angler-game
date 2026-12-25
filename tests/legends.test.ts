import { describe, expect, it } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { loadContentNode, readContentFiles } from '../src/content/loadNode';
import { PHASES } from '../src/content/schema';
import { type CatchCtx, legendChance, legendaryActive, legendaryBite, spoolOf, weightFor } from '../src/sim/catch';
import { LEGEND_HOLD_OFF, botReels, botSteers, simulateFight, startFight, stepFight } from '../src/sim/fight';
import { castsToHook, minutesToSign } from '../src/sim/legends';
import { makeRng } from '../src/sim/rng';
import { rigFromPreset, runSim } from '../src/sim/simulate';
import { type Ctx, addItem, catchCtx, grantClue, holds, keepFish, loseFish, recordCatch, releaseFish, rollBite, travel } from '../src/state/actions';
import {
  hearOf, keepLegend, legendAbroad, legendHooked, legendRec, legendStage, legendTook, legendsLanded, releaseLegend, signOpen, witnessSign,
} from '../src/state/legends';
import { badges, donate, trophyWall, wingSpecies, wings } from '../src/state/museum';
import { acceptQuest, buy, turnIn } from '../src/state/port';
import { checkLetters } from '../src/state/talk';
import { type GameState, migrate, newGame } from '../src/state/state';

const { content } = loadContentNode();
const b = content.balance;
const NOW = Date.parse('2027-03-10T15:00:00Z');
const ctx: Ctx = { content, now: NOW, deviceTz: 'America/Belize' };

function legendCtx(legId: string, rigId: string, over: Partial<CatchCtx> = {}): CatchCtx {
  const l = content.legendaries[legId];
  return {
    content, locationId: l.spawn.locationId, zoneId: l.spawn.zone, phase: l.spawn.phases[0], month: l.spawn.months[0],
    rig: rigFromPreset(content, rigId), method: 'bait', moon: l.spawn.moon?.[0] ?? 0, ...over,
  };
}

function fights(legId: string, rigId: string, n = 300) {
  const c = legendCtx(legId, rigId);
  const leg = content.legendaries[legId];
  const bite = legendaryBite(leg, c);
  const sp = content.species[bite.speciesId];
  const r = makeRng(9);
  let won = 0;
  let secs = 0;
  for (let i = 0; i < n; i++) {
    const res = simulateFight({ species: sp, ratio: bite.ratio, startDist: 0.8, greenBonus: c.rig.reel?.reel?.greenBonus ?? 0, capacity: spoolOf(c.rig), staminaMult: leg.fight?.staminaMult, phases: leg.fight?.phases }, r, b, 400);
    if (res.outcome === 'landed') {
      won++;
      secs += res.seconds;
    }
  }
  return { rate: won / n, seconds: won ? secs / won : 0, ratio: bite.ratio };
}
const winRate = (legId: string, rigId: string) => fights(legId, rigId).rate;

describe('legendaries', () => {
  it('only bite when every condition holds', () => {
    const c = legendCtx('the-bishop', 'master-live');
    const leg = content.legendaries['the-bishop'];
    expect(legendaryActive(leg, c)).toBe(true);
    expect(legendaryActive(leg, { ...c, phase: 'day' })).toBe(false);
    expect(legendaryActive(leg, { ...c, month: 0 })).toBe(false);
    expect(legendaryActive(leg, { ...c, moon: 2 })).toBe(false);
    expect(legendaryActive(leg, { ...c, zoneId: 'channel' })).toBe(false);
    expect(legendaryActive(leg, { ...c, rig: rigFromPreset(content, 'deckhand-spoon') })).toBe(false);
    const iron = content.legendaries.ironjaw;
    expect(legendaryActive(iron, legendCtx('ironjaw', 'master-spoon'))).toBe(true);
    expect(legendaryActive(iron, legendCtx('ironjaw', 'master-live'))).toBe(false);
  });

  it('take best at their hour, and never only then (decisions entry 132)', () => {
    const b = content.balance.legends;
    expect(b.offPhaseMult).toBeGreaterThan(0);
    const bishop = content.legendaries['the-bishop'];
    const c = legendCtx('the-bishop', 'master-live');
    const best = legendChance(bishop, c);
    expect(best).toBeGreaterThan(0);
    expect(legendChance(bishop, { ...c, phase: 'night' })).toBe(best);
    expect(legendChance(bishop, { ...c, phase: 'day' })).toBeCloseTo(best * b.offPhaseMult, 10);
    expect(legendChance(bishop, { ...c, phase: 'day', month: 0 })).toBeCloseTo(best * b.offPhaseMult * b.offSeasonMult, 10);
    // Where, the moon and the bait still must hold.
    expect(legendChance(bishop, { ...c, phase: 'day', moon: 2 })).toBe(0);
    expect(legendChance(bishop, { ...c, phase: 'day', zoneId: 'channel' })).toBe(0);
    // Every legend and named fish has a long time of day among his best, or none at all.
    for (const l of Object.values(content.legendaries)) {
      const ph = l.spawn.phases;
      expect(!ph.length || ph.includes('day') || ph.includes('night'), l.id).toBe(true);
    }
  });

  it('the content check refuses an errand that needs dawn or dusk, and a legend at his best only then', () => {
    const files = readContentFiles();
    const quests = files['quests.json'] as { id: string; goal: Record<string, unknown> }[];
    quests.find((q) => q.id === 'tobias-2')!.goal.phase = 'dusk';
    const legs = files['legendaries.json'] as { id: string; spawn: { phases: string[] } }[];
    legs.find((l) => l.id === 'harbourmaster')!.spawn.phases = ['dawn', 'dusk'];
    const { issues } = assembleContent(files);
    expect(issues.errors.some((e) => e.includes('quest tobias-2') && e.includes('dusk'))).toBe(true);
    expect(issues.errors.some((e) => e.includes('legendary harbourmaster') && e.includes('dawn or dusk'))).toBe(true);
  });

  it('are just above the normal range and plausible against real records', () => {
    for (const l of Object.values(content.legendaries)) {
      const sp = content.species[l.speciesId];
      expect(l.lengthCm).toBeGreaterThan(sp.lengthCm.common * 1.5);
      // spec: fixed just above the normal in-game range (Old Gold is 95 cm over a 90 cm cap)
      expect(l.lengthCm).toBeLessThanOrEqual(sp.lengthCm.max * 1.1);
      expect(weightFor(sp, l.lengthCm, null)).toBeGreaterThan(0);
    }
  });

  it('can be landed on top gear, a real fight, and not below it', () => {
    const bishop = fights('the-bishop', 'master-live');
    const ironTop = fights('ironjaw', 'master-spoon');
    const ironMid = fights('ironjaw', 'skipper-spoon');
    // A legendary is a long fight that the top rig can win (spec: 60 to 120 seconds).
    expect(bishop.ratio).toBeGreaterThan(1);
    expect(bishop.rate).toBeGreaterThan(0.25);
    expect(bishop.seconds).toBeGreaterThan(60);
    expect(bishop.seconds).toBeLessThan(120);
    expect(ironTop.rate).toBeGreaterThan(0.9);
    // Ironjaw can be beaten one tier down, by a good angler.
    expect(ironMid.ratio).toBeGreaterThan(1);
    expect(winRate('the-bishop', 'skipper')).toBeLessThan(0.02);
    expect(winRate('ironjaw', 'deckhand-spoon')).toBeLessThan(0.05);
    console.log(`legends: Bishop ${(bishop.rate * 100).toFixed(0)}% in ${bishop.seconds.toFixed(0)} s on master (ratio ${bishop.ratio.toFixed(2)}); Ironjaw ${(ironTop.rate * 100).toFixed(0)}% in ${ironTop.seconds.toFixed(0)} s on offshore, ${(ironMid.rate * 100).toFixed(0)}% in ${ironMid.seconds.toFixed(0)} s on graphite (ratio ${ironMid.ratio.toFixed(2)})`);
  });

  it('every clue can be earned, and the chain gives them', () => {
    const s = newGame(5, NOW);
    s.flags.launched = true;
    s.flags.hasRod = true;
    travel(s, ctx, 'port-esperanza');
    for (const id of ['tobias-1', 'tobias-2', 'tobias-3']) {
      acceptQuest(s, ctx, id);
      s.quests[id].state = 'ready';
      turnIn(s, ctx, id);
    }
    expect(s.clues).toContain('ironjaw:when');
    expect(s.clues).toContain('the-bishop:when');
    expect(s.journal.some((j) => j.kind === 'clue')).toBe(true);
    acceptQuest(s, ctx, 'tobias-4');
    s.quests['tobias-4'].state = 'ready';
    turnIn(s, ctx, 'tobias-4');
    expect(s.flags.bigGame).toBe(true);
    s.coins = 40000;
    // Big-game tackle waits for the offshore rod (the gear ladder, work package 1).
    buy(s, ctx, 'tackle', 'big-game-rod');
    expect(s.inventory['big-game-rod'] ?? 0).toBe(0);
    buy(s, ctx, 'tackle', 'offshore-rod');
    buy(s, ctx, 'tackle', 'big-game-rod');
    expect(s.rig.rod).toBe('big-game-rod');
  });
});

describe('biologist', () => {
  it('appears after the skiff and pays for tagged protected releases', () => {
    const s = newGame(6, NOW);
    expect(holds({ type: 'quest', quest: 'alvarez-3', done: true }, s, ctx)).toBe(false);
    s.quests['alvarez-3'] = { state: 'done', progress: 0 };
    expect(holds({ type: 'quest', quest: 'alvarez-3', done: true }, s, ctx)).toBe(true);
    s.locationId = 'the-cut';
    const tarpon = (len: number) => recordCatch(s, ctx, { kind: 'fish', speciesId: 'megalops-atlanticus', lengthCm: len, weightG: 20000, grade: 'average', percentile: 0.5, ratio: 0.5, outcome: 'fight', hookWindowS: 1 }, 'blue-edge', 'rod');
    releaseFish(s, ctx, tarpon(120));
    expect(s.coins).toBe(0);
    acceptQuest(s, ctx, 'reyes-3');
    addItem(s, 'tag-kit', 1);
    releaseFish(s, ctx, tarpon(140));
    expect(s.coins).toBe(Math.round(b.economy.tagPayment * 2.4));
    expect(s.stats.tagged).toBe(1);
    expect(s.quests['reyes-3'].state).toBe('ready');
    turnIn(s, ctx, 'reyes-3');
    expect(s.clues).toContain('the-bishop:bait');
  });
});

describe('museum', () => {
  it('wings hold kept species only, and completing one brings a letter that pays and gives a clue', () => {
    const island = wingSpecies(content, 'castaway-island');
    expect(island).toContain('albula-vulpes');
    expect(island).not.toContain('megalops-atlanticus');
    expect(island).not.toContain('aliger-gigas');
    expect(island).not.toContain('emerita-portoricensis');
    expect(island).not.toContain('chelonia-mydas');

    const s = newGame(7, NOW);
    s.locationId = 'rocky-point';
    for (const id of island) {
      const sp = content.species[id];
      const r = recordCatch(s, ctx, { kind: 'fish', speciesId: id, lengthCm: sp.lengthCm.common, weightG: 100, grade: 'average', percentile: 0.5, ratio: 0.2, outcome: 'auto', hookWindowS: 1 }, 'shallows', 'rod');
      s.creel = [];
      keepFish(s, ctx, r);
      donate(s, ctx, id);
    }
    const w = wings(s, content).find((x) => x.regionId === 'castaway-island')!;
    expect(w.complete).toBe(true);
    expect(s.flags['wing:castaway-island']).toBe(true);
    // Castillo writes: the letter waits for a town.
    expect(s.coins).toBe(0);
    s.locationId = 'port-esperanza';
    checkLetters(s, ctx);
    expect(s.letters['wing-castaway-island']).toBeDefined();
    // What her letter says it encloses: 40 coins a kind when it was written. A wing that later gains a kind
    // (the wreck's goliath, decisions entry 139) keeps the letter as written, as the Cayes did for the Drop.
    expect(s.coins).toBe(content.letters.find((l) => l.id === 'wing-castaway-island')!.reward!.coins);
    expect(s.clues).toContain('ironjaw:season');
    expect(badges(s, content).find((x) => x.id === 'curator')!.got).toBe(true);
    expect(donate(s, ctx, island[0])).toEqual([]);
  });

  it('the trophy wall ranks personal bests by how exceptional they are', () => {
    const s = newGame(8, NOW);
    s.locationId = 'rocky-point';
    const land = (id: string, len: number) => recordCatch(s, ctx, { kind: 'fish', speciesId: id, lengthCm: len, weightG: 100, grade: 'average', percentile: 0.5, ratio: 0.2, outcome: 'auto', hookWindowS: 1 }, 'shallows', 'rod');
    land('abudefduf-saxatilis', 22);
    land('haemulon-flavolineatum', 15);
    const wall = trophyWall(s, content);
    expect(wall[0].speciesId).toBe('abudefduf-saxatilis');
    expect(['trophy', 'record']).toContain(wall[0].grade);
    expect(badges(s, content).find((x) => x.id === 'trophy')!.got).toBe(true);
  });

  it('a grand slam is latched even after the day rolls over', () => {
    const s = newGame(9, NOW);
    s.locationId = 'lagoon';
    for (const id of ['albula-vulpes', 'trachinotus-falcatus', 'megalops-atlanticus']) {
      recordCatch(s, ctx, { kind: 'fish', speciesId: id, lengthCm: 60, weightG: 100, grade: 'average', percentile: 0.5, ratio: 0.5, outcome: 'fight', hookWindowS: 1 }, 'flats', 'rod');
    }
    expect(s.flags['badge:slam']).toBe(true);
    const later = { ...ctx, now: NOW + 3 * 86_400_000 };
    recordCatch(s, later, { kind: 'fish', speciesId: 'gerres-cinereus', lengthCm: 20, weightG: 100, grade: 'average', percentile: 0.5, ratio: 0.1, outcome: 'auto', hookWindowS: 1 }, 'flats', 'rod');
    expect(badges(s, content).find((x) => x.id === 'slam')!.got).toBe(true);
  });
});

// ---------- the legend arc (improvement spec 12) ----------

const IRON = content.legendaries.ironjaw;
/** Noon in January (his best months) and in July (not), and midnight in January, at Rocky Point. */
const JAN_NOON = Date.parse('2027-01-15T18:00:00Z');
const JUL_NOON = Date.parse('2027-07-15T18:00:00Z');
const JAN_NIGHT = Date.parse('2027-01-16T06:00:00Z');
const at = (now: number): Ctx => ({ content, now, deviceTz: 'America/Belize' });

/** A player at Rocky Point with this rig in hand. */
function atThePoint(rigId: string, seed = 21): GameState {
  const s = newGame(seed, JAN_NOON);
  s.locationId = 'rocky-point';
  const p = content.rigs[rigId];
  for (const id of [p.rod, p.line, p.reel, p.hook, p.bait, p.lure, p.float, p.sinker]) if (id) addItem(s, id, 1);
  s.rig = { rod: p.rod, line: p.line, reel: p.reel ?? null, hook: p.hook ?? null, bait: p.bait ?? null, lure: p.lure ?? null, float: p.float ?? null, sinker: p.sinker ?? null, method: p.method === 'sight' ? 'bait' : p.method };
  return s;
}

describe('the legend arc', () => {
  it('with his water in view, a sign within ten minutes, at any hour and in any month', () => {
    for (const phase of PHASES) {
      for (let month = 0; month < 12; month++) {
        const m = minutesToSign(IRON.signs, { phase, month, water: null, moon: 0 });
        expect(m, `${phase}, month ${month}`).toBeLessThanOrEqual(10);
      }
    }
    // A sign is a moment, not wallpaper.
    expect(minutesToSign(IRON.signs, { phase: 'day', month: 0, water: null, moon: 0 })).toBeGreaterThan(2);
  });

  it('his signs wait for the bamboo rod, and stop once he is kept', () => {
    const s = atThePoint('angler-lure');
    const ctx = at(JAN_NOON);
    expect(signOpen(s, ctx, 'ironjaw', 'shadow')).toBe(false);
    s.lessons.push('rod');
    expect(IRON.signs.every((g) => signOpen(s, ctx, 'ironjaw', g.id))).toBe(true);
    legendRec(s, 'ironjaw').fate = 'kept';
    expect(signOpen(s, ctx, 'ironjaw', 'shadow')).toBe(false);
  });

  it('hooked within an hour when everything holds; within a month of daily play from any start date', () => {
    // Seconds per cast at the drop-off, on the spoon rig most players bring him; half of players have him by then.
    const r = runSim(content, { locationId: 'rocky-point', rigId: 'skipper-spoon', casts: 3000, at: JAN_NOON, seed: 4, deviceTz: 'America/Belize', finder: 1 });
    const z = r.zones.find((x) => x.zoneId === 'drop-off')!;
    expect(z.reachable).toBe(true);
    const rig = rigFromPreset(content, 'skipper-spoon');
    const minutes = (month: number) =>
      (z.meanCycleS * castsToHook(IRON, { content, locationId: 'rocky-point', zoneId: 'drop-off', phase: 'day', month, rig, method: 'lure', moon: 0 }, 0.5)) / 60;
    const peak = minutes(0);
    expect(peak).toBeLessThanOrEqual(60);
    // Ten minutes a day at his water, at the right hour, finds him within thirty days, whatever the month.
    for (let m = 0; m < 12; m++) expect(minutes(m), `month ${m}`).toBeLessThanOrEqual(30 * 10);
    // Best in his season, never only then.
    expect(minutes(6)).toBeGreaterThan(peak * 5);
    console.log(`Ironjaw: hooked in about ${peak.toFixed(0)} min of fishing in season, ${minutes(6).toFixed(0)} min out of it (cast every ${z.meanCycleS.toFixed(0)} s)`);
  });

  it('the bite roll gives him at his chance, and never once he is kept', () => {
    const s = atThePoint('skipper-spoon');
    const ctx = at(JAN_NOON);
    const count = (st: GameState) => {
      let hits = 0;
      for (let i = 0; i < 3000; i++) {
        st.stats.casts++;
        const b = rollBite(st, ctx, 'drop-off');
        if (b.kind === 'fish' && b.legendaryId === 'ironjaw') hits++;
      }
      return hits / 3000;
    };
    const p = b.legends.chance.lure;
    const rate = count(s);
    expect(rate).toBeGreaterThan(p * 0.7);
    expect(rate).toBeLessThan(p * 1.3);
    legendRec(s, 'ironjaw').fate = 'released';
    expect(count(s)).toBeGreaterThan(p * 0.7);
    legendRec(s, 'ironjaw').fate = 'kept';
    expect(count(s)).toBe(0);
  });

  it('stages: heard of, seen, known, hooked, landed, and conditions wait on them', () => {
    const s = atThePoint('skipper-spoon');
    const ctx = at(JAN_NOON);
    const stage = (st: 'heard' | 'seen' | 'known' | 'hooked' | 'landed', fate?: 'kept' | 'released') => holds({ type: 'legend', id: 'ironjaw', stage: st, fate }, s, ctx);
    expect(legendStage(s, content, 'ironjaw')).toBeNull();
    // Page 6 names him: its lesson learned, he is heard of.
    s.lessons.push('rod', 'lure');
    expect(legendStage(s, content, 'ironjaw')).toBe('heard');
    expect(stage('seen')).toBe(false);
    witnessSign(s, ctx, 'ironjaw', 'shadow');
    expect(stage('seen')).toBe(true);
    expect(legendStage(s, content, 'ironjaw')).toBe('seen');
    for (const c of IRON.clues) grantClue(s, ctx, `ironjaw:${c.dimension}`);
    expect(legendStage(s, content, 'ironjaw')).toBe('known');
    legendHooked(s, ctx, 'ironjaw');
    expect(stage('hooked')).toBe(true);
    expect(s.counts['hooked:ironjaw']).toBe(1);
    expect(stage('landed')).toBe(false);
    const bite = legendaryBite(IRON, catchCtx(s, ctx, 'drop-off', 'lure')!);
    const rv = recordCatch(s, ctx, bite, 'drop-off', 'rod');
    expect(legendStage(s, content, 'ironjaw')).toBe('landed');
    expect(stage('landed', 'released')).toBe(false);
    releaseLegend(s, ctx, rv);
    expect(stage('landed', 'released')).toBe(true);
    expect(stage('landed', 'kept')).toBe(false);
  });

  it('a sign teaches only once he is named, and only what held as it happened', () => {
    const s = atThePoint('angler-lure');
    s.lessons.push('rod');
    const noon = at(JAN_NOON);
    // Not yet named: the castaway says what they saw, and learns nothing from it.
    const first = witnessSign(s, noon, 'ironjaw', 'jump');
    expect(first[0]).toMatchObject({ type: 'thought' });
    expect(s.clues).toEqual([]);
    // Seen again, nothing more to say.
    expect(witnessSign(s, noon, 'ironjaw', 'jump')).toEqual([]);
    hearOf(s, noon, 'ironjaw');
    expect(witnessSign(s, noon, 'ironjaw', 'jump')[0]).toMatchObject({ type: 'thought' });
    expect(s.clues).toContain('ironjaw:when');
    // His season shows only in it.
    witnessSign(s, at(JUL_NOON), 'ironjaw', 'swirl');
    expect(s.clues).not.toContain('ironjaw:season');
    witnessSign(s, at(JAN_NIGHT), 'ironjaw', 'swirl');
    expect(s.clues).toContain('ironjaw:season');
    // A follow behind the feather teaches nothing about bait; behind the spoon it does.
    witnessSign(s, noon, 'ironjaw', 'follow');
    expect(s.clues).not.toContain('ironjaw:bait');
    const spoon = atThePoint('skipper-spoon');
    hearOf(spoon, noon, 'ironjaw');
    witnessSign(spoon, noon, 'ironjaw', 'follow');
    expect(spoon.clues).toContain('ironjaw:bait');
    // The shadow off the drop-off says where he lives.
    witnessSign(spoon, noon, 'ironjaw', 'shadow');
    expect(spoon.clues).toContain('ironjaw:where');
  });

  it('every clue has two routes: someone who tells it, and a sign that shows it', () => {
    for (const c of IRON.clues) {
      expect(c.sourceQuestId).toBeTruthy();
      expect(IRON.signs.some((g) => g.teaches === c.dimension), c.dimension).toBe(true);
    }
  });

  it('his take: half the fish comes back, and it is a sign of him, not a stranger', () => {
    const s = atThePoint('angler-lure');
    s.lessons.push('rod');
    const ctx = at(JAN_NOON);
    const bite = { kind: 'fish' as const, speciesId: 'caranx-ruber', lengthCm: 30, weightG: 400, grade: 'average' as const, percentile: 0.5, ratio: 0.4, outcome: 'fight' as const, hookWindowS: 1 };
    const ev = legendTook(s, ctx, bite, 'reef-edge', 'ironjaw', 'takes');
    const thought = ev.find((e) => e.type === 'thought') as { lines: string[] };
    expect(thought.lines[0]).toBe(`Half a ${content.species['caranx-ruber'].commonName.toLowerCase()} came back.`);
    expect(s.counts['taken:castaway-island']).toBeUndefined();
    expect(s.counts['sign:ironjaw']).toBe(1);
    expect(s.journal.some((j) => j.text.startsWith('A great barracuda'))).toBe(false);
  });

  it('losing him always gives something, and never lowers the chance', () => {
    const s = atThePoint('skipper-spoon');
    const ctx = at(JAN_NOON);
    const c = catchCtx(s, ctx, 'drop-off', 'lure')!;
    const before = legendChance(IRON, c);
    const bite = legendaryBite(IRON, c);
    const first = loseFish(s, ctx, bite, 'drop-off', 'snapped').find((e) => e.type === 'thought') as { lines: string[] };
    expect(first.lines).toEqual(IRON.story!.lost[0]);
    const second = loseFish(s, ctx, bite, 'drop-off', 'cut').find((e) => e.type === 'thought') as { lines: string[] };
    expect(second.lines).toEqual(IRON.story!.lost[1]);
    expect(legendRec(s, 'ironjaw').lost).toBe(2);
    expect(s.counts['lost:ironjaw']).toBe(2);
    expect(s.journal.filter((j) => j.kind === 'clue').length).toBeGreaterThanOrEqual(2);
    // A snapped line takes the spoon with it; tied on again, he is as likely as ever.
    addItem(s, 'spoon', 1);
    s.rig.lure = 'spoon';
    s.rig.method = 'lure';
    expect(legendChance(IRON, catchCtx(s, ctx, 'drop-off', 'lure')!)).toBe(before);
  });

  it('kept, his story ends; let go, he can be met again, and the first rewards come once', () => {
    const ctx = at(JAN_NOON);
    const land = (s: GameState) => recordCatch(s, ctx, legendaryBite(IRON, catchCtx(s, ctx, 'drop-off', 'lure')!), 'drop-off', 'rod');
    const kept = atThePoint('skipper-spoon');
    keepLegend(kept, ctx, land(kept));
    expect(legendAbroad(kept, 'ironjaw')).toBe(false);
    expect(kept.legendariesCaught).toEqual(['ironjaw']);
    expect(legendsLanded(kept, content).map((x) => x.rec.fate)).toEqual(['kept']);

    const freed = atThePoint('skipper-spoon');
    const ev = releaseLegend(freed, ctx, land(freed));
    expect((ev.find((e) => e.type === 'thought') as { lines: string[] }).lines).toEqual(IRON.story!.released);
    expect(legendAbroad(freed, 'ironjaw')).toBe(true);
    const again = releaseLegend(freed, ctx, land(freed));
    expect((again.find((e) => e.type === 'thought') as { lines: string[] }).lines).toEqual(IRON.story!.again);
    expect(freed.legendariesCaught).toEqual(['ironjaw']);
    expect(legendRec(freed, 'ironjaw').landed).toBe(2);
    expect(freed.journal.some((j) => j.text.includes('again'))).toBe(true);
    expect(badges(freed, content).find((b) => b.id === 'legend')!.got).toBe(true);
  });

  it('his fight comes in stages: a run, jumps, a sulk along the reef to steer him off, a second wind', () => {
    const c = legendCtx('ironjaw', 'master-spoon');
    const bite = legendaryBite(IRON, c);
    const sp = content.species[bite.speciesId];
    const st = startFight({ species: sp, ratio: bite.ratio, startDist: 0.8, greenBonus: c.rig.reel?.reel?.greenBonus ?? 0, capacity: spoolOf(c.rig), staminaMult: IRON.fight!.staminaMult, phases: IRON.fight!.phases }, makeRng(3));
    const rng = makeRng(4);
    const seen: string[] = [];
    let near = 1;
    while (st.outcome === 'fighting' && st.elapsed < 400) {
      stepFight(st, botReels(st, b), 1 / 30, rng, b, botSteers(st));
      if (seen.at(-1) !== `${st.phaseIx}:${st.archetype}`) seen.push(`${st.phaseIx}:${st.archetype}`);
      if (st.phaseIx < IRON.fight!.phases!.length - 1) near = Math.min(near, st.dist);
      if (st.phaseIx === 2) expect(st.cover).toMatchObject({ kind: 'reef' });
    }
    expect(seen).toEqual(['0:runner', '1:jumper', '2:bulldog', '3:runner']);
    // He will not come in before his last stand.
    expect(near).toBeGreaterThanOrEqual(LEGEND_HOLD_OFF);
    expect(st.outcome).toBe('landed');
    expect(st.elapsed).toBeGreaterThan(60);
    expect(st.elapsed).toBeLessThan(130);
    // The sulk must be steered off: left alone, he mostly cuts the line on the reef.
    const tries = (steering: boolean) => {
      const r = makeRng(11);
      let won = 0;
      for (let i = 0; i < 150; i++) if (simulateFight({ species: sp, ratio: bite.ratio, startDist: 0.8, greenBonus: c.rig.reel?.reel?.greenBonus ?? 0, capacity: spoolOf(c.rig), staminaMult: IRON.fight!.staminaMult, phases: IRON.fight!.phases }, r, b, 400, steering).outcome === 'landed') won++;
      return won / 150;
    };
    expect(tries(true)).toBeGreaterThan(0.85);
    expect(tries(false)).toBeLessThan(0.5);
  });

  it('an old save that landed a legend keeps him landed and kept', () => {
    const old = JSON.parse(JSON.stringify(newGame(30, NOW))) as Record<string, unknown>;
    delete old.legends;
    old.legendariesCaught = ['ironjaw'];
    const s = migrate(old, NOW);
    expect(s.legends.ironjaw).toMatchObject({ landed: 1, fate: 'kept' });
    expect(legendStage(s, content, 'ironjaw')).toBe('landed');
    expect(legendAbroad(s, 'ironjaw')).toBe(false);
  });
});

describe('the legend rules in the validator', () => {
  const errors = (edit: (files: Record<string, any>) => void) => {
    const files = structuredClone(readContentFiles()) as Record<string, any>;
    edit(files);
    return assembleContent(files).issues.errors.filter((e) => e.includes('legendary ironjaw'));
  };
  const iron = (files: Record<string, any>) => (files['legendaries.json'] as any[]).find((l) => l.id === 'ironjaw');

  it('passes as written, and the other legends wait for their arcs', () => {
    expect(errors(() => {})).toEqual([]);
    const { issues } = loadContentNode();
    // Named fish need no signs; a legend with none yet is only warned.
    expect(issues.warnings.filter((w) => w.includes('wait for his arc')).length).toBe(Object.values(content.legendaries).filter((l) => l.tier === 'legend' && !l.signs.length).length);
  });

  it('wants a sign for every clue, and three kinds of sign', () => {
    expect(errors((f) => { iron(f).signs = iron(f).signs.filter((g: any) => g.teaches !== 'when'); })).toContainEqual(expect.stringContaining('no sign teaches "when"'));
    expect(errors((f) => { iron(f).signs = iron(f).signs.filter((g: any) => g.kind === 'shadow' || g.kind === 'swirl'); })).toContainEqual(expect.stringContaining('signs of 2 kinds'));
  });

  it('wants every person in his regions to speak when he is seen, hooked and landed', () => {
    const drop = (id: string, remark: string) => (f: Record<string, any>) => {
      const p = (f['people.json'] as any[]).find((x) => x.id === id);
      p.remarks = p.remarks.filter((r: any) => r.id !== remark);
    };
    expect(errors(drop('delphine', 'ironjaw-seen'))).toContainEqual(expect.stringContaining('delphine has no remark for when he is seen'));
    expect(errors(drop('tobias', 'ironjaw-lost'))).toContainEqual(expect.stringContaining('tobias has no remark for when he is hooked'));
    expect(errors(drop('reyes', 'ironjaw-landed'))).toContainEqual(expect.stringContaining('reyes has no remark for when he is landed'));
  });

  it('wants no clue of his from another region', () => {
    const river = Object.values(content.quests).find((q) => content.locations[content.people[q.personId]?.locationId]?.regionId === 'rio-negro')!;
    expect(errors((f) => { iron(f).clues.find((c: any) => c.dimension === 'when').sourceQuestId = river.id; })).toContainEqual(expect.stringContaining('outside his regions'));
  });
});
