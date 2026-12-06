/**
 * Work package 9, the story spine (improvement spec 13): the Bishop's arc, named fish on the island and in the
 * Cayes, and the other castaway's list. Old Gold waits for package 10 (decisions entry 101).
 */
import { describe, expect, it } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { loadContentNode, readContentFiles } from '../src/content/loadNode';
import { PHASES } from '../src/content/schema';
import { legendChance, legendaryBite, spoolOf } from '../src/sim/catch';
import { LEGEND_HOLD_OFF, botReels, botSteers, simulateFight, startFight, stepFight } from '../src/sim/fight';
import { minutesToSign } from '../src/sim/legends';
import { makeRng } from '../src/sim/rng';
import { rigFromPreset, runSim } from '../src/sim/simulate';
import { type Ctx, addItem, catchCtx, openBottle, recordCatch, rollBite } from '../src/state/actions';
import { companionHere } from '../src/state/companions';
import {
  keepLegend, legendAbroad, legendKeepable, legendRec, legendStage, legendWitnessed, legendsLanded, listLines, releaseLegend,
} from '../src/state/legends';
import { badges } from '../src/state/museum';
import { ask, remarkNow } from '../src/state/talk';
import { type GameState, newGame } from '../src/state/state';

const { content } = loadContentNode();
const b = content.balance;
const BISHOP = content.legendaries['the-bishop'];
/** Dusk at the Cut in July, his best month, on a big tide (moon step 3); and dusk in January, out of season. */
const JUL_DUSK = Date.parse('2027-07-15T23:30:00Z');
const JAN_DUSK = Date.parse('2027-01-15T22:45:00Z');
const at = (now: number): Ctx => ({ content, now, deviceTz: 'America/Belize' });

/** A player at a place with this rig in hand. */
function player(locationId: string, rigId: string, now = JUL_DUSK, seed = 31): GameState {
  const s = newGame(seed, now);
  s.locationId = locationId;
  const p = content.rigs[rigId];
  for (const id of [p.rod, p.line, p.reel, p.hook, p.bait, p.lure, p.float, p.sinker]) if (id) addItem(s, id, 1);
  s.rig = { rod: p.rod, line: p.line, reel: p.reel ?? null, hook: p.hook ?? null, bait: p.bait ?? null, lure: p.lure ?? null, float: p.float ?? null, sinker: p.sinker ?? null, method: p.method === 'sight' ? 'bait' : p.method };
  return s;
}

/** Fights against a legend or named fish on this rig: share landed and mean seconds, steering or not. */
function fights(legId: string, rigId: string, steering = true, n = 200) {
  const leg = content.legendaries[legId];
  const rig = rigFromPreset(content, rigId);
  const c = { content, locationId: leg.spawn.locationId, zoneId: leg.spawn.zone, phase: leg.spawn.phases[0] ?? 'day', month: leg.spawn.months[0] ?? 0, rig, method: 'bait' as const, moon: leg.spawn.moon?.[0] ?? 0 };
  const bite = legendaryBite(leg, c);
  const sp = content.species[bite.speciesId];
  // A named fish fights in its water's cover; a legend brings his own, stage by stage.
  const structure = leg.tier === 'named' ? content.locations[leg.spawn.locationId].zones.find((z) => z.id === leg.spawn.zone)?.structure : undefined;
  const r = makeRng(9);
  let won = 0;
  let secs = 0;
  for (let i = 0; i < n; i++) {
    const res = simulateFight({ species: sp, ratio: bite.ratio, startDist: 0.8, greenBonus: rig.reel?.reel?.greenBonus ?? 0, capacity: spoolOf(rig), staminaMult: leg.fight?.staminaMult, phases: leg.fight?.phases, structure }, r, b, 400, steering);
    if (res.outcome === 'landed') {
      won++;
      secs += res.seconds;
    }
  }
  return { rate: won / n, seconds: won ? secs / won : 0 };
}

describe('the Bishop', () => {
  it('with his water in view, a sign within ten minutes, at any hour, in any month, on any tide', () => {
    for (const phase of PHASES) {
      for (let month = 0; month < 12; month++) {
        for (let moon = 0; moon < 8; moon++) expect(minutesToSign(BISHOP.signs, { phase, month, water: null, moon }), `${phase}, month ${month}, moon ${moon}`).toBeLessThanOrEqual(10);
      }
    }
    expect(minutesToSign(BISHOP.signs, { phase: 'dusk', month: 6, water: null, moon: 0 })).toBeGreaterThan(2);
  });

  it('every clue has two routes, and his signs teach only what held', () => {
    for (const c of BISHOP.clues) expect(BISHOP.signs.some((g) => g.teaches === c.dimension), c.dimension).toBe(true);
    expect(new Set(BISHOP.signs.map((g) => g.kind)).size).toBeGreaterThanOrEqual(3);
  });

  it('hooked within an hour at dusk in season; within a month of daily dusks out of it', () => {
    const r = runSim(content, { locationId: 'the-cut', rigId: 'master-live', casts: 3000, at: JUL_DUSK, seed: 4, deviceTz: 'America/Belize', finder: 1 });
    const z = r.zones.find((x) => x.zoneId === 'blue-edge')!;
    expect(z.reachable).toBe(true);
    const rolls = (z.casts - z.none) / z.casts;
    const rig = rigFromPreset(content, 'master-live');
    const minutes = (month: number) => z.meanCycleS / (rolls * legendChance(BISHOP, { content, locationId: 'the-cut', zoneId: 'blue-edge', phase: 'dusk', month, rig, method: 'bait', moon: 0 })) / 60;
    expect(minutes(6)).toBeLessThanOrEqual(60);
    for (let m = 0; m < 12; m++) expect(minutes(m), `month ${m}`).toBeLessThanOrEqual(30 * 10);
    console.log(`Bishop: hooked in about ${minutes(6).toFixed(0)} min of dusk fishing in season, ${minutes(0).toFixed(0)} out of it`);
  });

  it('his fight: jumps, a run for the sea, a turn for the reef to steer him off, one last jump', () => {
    const leg = BISHOP;
    const rig = rigFromPreset(content, 'master-live');
    const bite = legendaryBite(leg, { content, locationId: 'the-cut', zoneId: 'blue-edge', phase: 'dusk', month: 6, rig, method: 'bait', moon: 0 });
    const st = startFight({ species: content.species[leg.speciesId], ratio: bite.ratio, startDist: 0.8, greenBonus: rig.reel?.reel?.greenBonus ?? 0, capacity: spoolOf(rig), staminaMult: leg.fight!.staminaMult, phases: leg.fight!.phases }, makeRng(3));
    const rng = makeRng(4);
    const seen: string[] = [];
    let near = 1;
    while (st.outcome === 'fighting' && st.elapsed < 400) {
      stepFight(st, botReels(st, b), 1 / 30, rng, b, botSteers(st));
      if (seen.at(-1) !== `${st.phaseIx}:${st.archetype}`) seen.push(`${st.phaseIx}:${st.archetype}`);
      if (st.phaseIx < leg.fight!.phases!.length - 1) near = Math.min(near, st.dist);
    }
    expect(seen).toEqual(['0:jumper', '1:runner', '2:bulldog', '3:jumper']);
    expect(near).toBeGreaterThanOrEqual(LEGEND_HOLD_OFF);
    const top = fights('the-bishop', 'master-live');
    expect(top.rate).toBeGreaterThan(0.85);
    expect(top.seconds).toBeGreaterThan(60);
    expect(top.seconds).toBeLessThan(130);
    expect(fights('the-bishop', 'master-live', false).rate).toBeLessThan(0.5);
    expect(fights('the-bishop', 'offshore-live').rate).toBeLessThan(0.05);
  });

  it('a tarpon goes back: he can only be let go, and he stays out there', () => {
    const ctx = at(JUL_DUSK);
    const s = player('the-cut', 'master-live');
    expect(legendKeepable(content, 'the-bishop')).toBe(false);
    expect(legendKeepable(content, 'ironjaw')).toBe(true);
    const land = () => recordCatch(s, ctx, legendaryBite(BISHOP, catchCtx(s, ctx, 'blue-edge', 'bait')!), 'blue-edge', 'rod');
    const rv = land();
    expect(rv.releaseOnly).toBe(true);
    expect(keepLegend(s, ctx, rv)).toEqual([]);
    expect(legendRec(s, 'the-bishop').fate).toBeUndefined();
    const ev = releaseLegend(s, ctx, rv);
    expect((ev.find((e) => e.type === 'thought') as { lines: string[] }).lines).toEqual(BISHOP.story!.released);
    expect(legendAbroad(s, 'the-bishop')).toBe(true);
    expect(BISHOP.story!.keep).toBeUndefined();
    expect(BISHOP.story!.landed).toContain('1998');
    const again = releaseLegend(s, ctx, land());
    expect((again.find((e) => e.type === 'thought') as { lines: string[] }).lines).toEqual(BISHOP.story!.again);
  });

  it('Tobias rides at the Cut at dusk once his last errand is done, and what he tells in the boat is not told again', () => {
    const ctx = at(JUL_DUSK);
    const s = player('the-cut', 'master-live');
    s.people.tobias = { heard: ['meet'] } as GameState['people'][string];
    expect(companionHere(s, ctx, 'blue-edge')).toBeNull();
    s.quests['tobias-4'] = { state: 'done', progress: 1 };
    expect(companionHere(s, ctx, 'blue-edge')?.id).toBe('tobias-cut');
    expect(companionHere(s, at(JUL_DUSK + 6 * 3600e3), 'blue-edge')).toBeNull();
    const cut = content.companions.find((c) => c.id === 'tobias-cut')!;
    expect(cut.lines['land:the-bishop']?.length).toBeGreaterThan(0);
    expect(cut.lines['legend:the-bishop']?.length).toBeGreaterThan(0);

    // Landed with nobody aboard: he tells the true story on the pier. Landed with him aboard: he told it in the boat.
    const land = (st: GameState) => releaseLegend(st, ctx, recordCatch(st, ctx, legendaryBite(BISHOP, catchCtx(st, ctx, 'blue-edge', 'bait')!), 'blue-edge', 'rod'));
    const alone = player('the-cut', 'master-live');
    alone.people.tobias = { heard: ['meet'] } as GameState['people'][string];
    land(alone);
    alone.locationId = 'port-esperanza';
    expect(remarkNow(alone, ctx, 'tobias')?.id).toBe('bishop-landed');
    land(s);
    legendWitnessed(s, ctx, 'the-bishop', 'tobias');
    s.locationId = 'port-esperanza';
    expect(remarkNow(s, ctx, 'tobias')?.id).toBe('bishop-told');
  });

  it('every person in the Cayes speaks when he is seen, hooked and landed', () => {
    const files = structuredClone(readContentFiles()) as Record<string, any>;
    expect(assembleContent(files).issues.errors.filter((e) => e.includes('the-bishop'))).toEqual([]);
    const p = (files['people.json'] as any[]).find((x) => x.id === 'marisol');
    p.remarks = p.remarks.filter((r: any) => r.id !== 'bishop-seen');
    expect(assembleContent(files).issues.errors).toContainEqual(expect.stringContaining('marisol has no remark for when he is seen'));
  });

  it('lost once and landed after, nobody in town commiserates over the loss', () => {
    const ctx = at(JUL_DUSK);
    const s = player('port-esperanza', 'master-live');
    for (const id of ['the-bishop', 'ironjaw']) {
      s.counts[`lost:${id}`] = 1;
      s.counts[`landed:${id}`] = 1;
    }
    for (const pid of ['tobias', 'marisol', 'alvarez', 'delphine', 'reyes', 'castillo']) {
      s.people[pid] = { heard: ['meet'] } as GameState['people'][string];
      const heard = s.people[pid].heard;
      // Whatever they have to say about the landing, said; what comes next is not about losing him.
      for (let i = 0; i < 12; i++) {
        const r = remarkNow(s, ctx, pid);
        if (!r) break;
        expect(r.id, pid).not.toMatch(/-lost$/);
        heard.push(`remark:${r.id}`);
      }
    }
    const files = structuredClone(readContentFiles()) as Record<string, any>;
    const p = (files['people.json'] as any[]).find((x) => x.id === 'reyes');
    delete p.remarks.find((r: any) => r.id === 'bishop-lost').unless;
    expect(assembleContent(files).issues.errors).toContainEqual(expect.stringContaining('reyes\'s remark "bishop-lost" speaks of losing him'));
  });
});

describe('named fish', () => {
  const NAMED = Object.values(content.legendaries).filter((l) => l.tier === 'named');

  it('the island and the Cayes have two each, of one or two conditions, from one teller', () => {
    const by = (r: string) => NAMED.filter((l) => content.locations[l.spawn.locationId].regionId === r).length;
    expect(by('castaway-island')).toBeGreaterThanOrEqual(2);
    expect(by('belize-cayes')).toBeGreaterThanOrEqual(2);
    for (const l of NAMED) {
      expect(l.clues.length, l.id).toBeGreaterThanOrEqual(1);
      expect(l.clues.length, l.id).toBeLessThanOrEqual(2);
      expect(new Set(l.clues.map((c) => c.sourceQuestId)).size, l.id).toBe(1);
      expect(l.fight?.phases, l.id).toBeUndefined();
    }
  });

  it('a named fish waits to be told before he bites; then he bites at his chance', () => {
    const ctx = at(Date.parse('2027-03-10T17:00:00Z'));
    const s = player('rocky-point', 'starter', ctx.now);
    const deacons = (st: GameState) => {
      let n = 0;
      for (let i = 0; i < 2000; i++) {
        const bite = rollBite(st, ctx, 'shallows');
        if (bite.kind === 'fish' && bite.legendaryId === 'deacon') n++;
      }
      return n / 2000;
    };
    expect(deacons(s)).toBe(0);
    // Page 2 comes in a bottle with the float lesson, and names him.
    s.stage = { lesson: 'float', seen: '' } as GameState['stage'];
    openBottle(s, ctx);
    expect(legendStage(s, content, 'deacon')).toBe('known');
    expect(s.clues).toEqual(expect.arrayContaining(['deacon:where', 'deacon:when']));
    const p = deacons(s);
    expect(p).toBeGreaterThan(0.03);
    expect(p).toBeLessThan(0.07);
  });

  it('Delphine and Alvarez tell theirs', () => {
    const ctx = at(JUL_DUSK);
    const s = player('port-esperanza', 'deckhand');
    for (const id of ['delphine', 'alvarez']) s.people[id] = { heard: ['meet'] } as GameState['people'][string];
    s.quests['delphine-1'] = { state: 'done', progress: 1 };
    s.quests['alvarez-3'] = { state: 'done', progress: 1 };
    ask(s, ctx, 'delphine', 'customs-man');
    ask(s, ctx, 'alvarez', 'harbourmaster');
    expect(legendStage(s, content, 'customs-man')).toBe('known');
    expect(legendStage(s, content, 'harbourmaster')).toBe('known');
  });

  it('an ordinary fight, on the gear of their place', () => {
    for (const [id, rig] of [['deacon', 'starter'], ['landlord', 'angler'], ['customs-man', 'deckhand'], ['harbourmaster', 'offshore-live']] as const) {
      const f = fights(id, rig);
      expect(f.rate, id).toBeGreaterThan(0.9);
      expect(f.seconds, id).toBeLessThan(60);
    }
    // Not on the gear below: the Customs Man wants the glass rod, the Harbourmaster the offshore.
    expect(fights('customs-man', 'arrival').rate).toBeLessThan(0.05);
    expect(fights('harbourmaster', 'skipper').rate).toBeLessThan(0.05);
  });

  it('kept, a named fish goes on the wall; it is no legend for the badge or the museum', () => {
    const ctx = at(Date.parse('2027-03-10T17:00:00Z'));
    const s = player('rocky-point', 'starter', ctx.now);
    s.clues.push('deacon:where', 'deacon:when');
    const rv = recordCatch(s, ctx, legendaryBite(content.legendaries.deacon, catchCtx(s, ctx, 'shallows', 'bait')!), 'shallows', 'rod');
    keepLegend(s, ctx, rv);
    expect(legendRec(s, 'deacon').fate).toBe('kept');
    expect(legendsLanded(s, content).map((x) => x.leg.id)).toEqual(['deacon']);
    expect(s.legendariesCaught).toEqual([]);
    expect(badges(s, content).find((x) => x.id === 'legend')!.got).toBe(false);
  });

  it('the validator holds them to one teller, and their conditions to their clues', () => {
    const errors = (edit: (f: Record<string, any>) => void) => {
      const files = structuredClone(readContentFiles()) as Record<string, any>;
      edit(files);
      return assembleContent(files).issues.errors.filter((e) => e.includes('named fish'));
    };
    const fish = (f: Record<string, any>, id: string) => (f['legendaries.json'] as any[]).find((l) => l.id === id);
    expect(errors(() => {})).toEqual([]);
    expect(errors((f) => { fish(f, 'customs-man').spawn.rig = ['plug']; })).toContainEqual(expect.stringContaining('"bait" is a condition nobody tells'));
    expect(errors((f) => { fish(f, 'harbourmaster').clues[1].sourceQuestId = 'person:delphine'; })).toContainEqual(expect.stringContaining('one person\'s story'));
    expect(errors((f) => {
      const p = (f['people.json'] as any[]).find((x) => x.id === 'alvarez');
      p.remarks = p.remarks.filter((r: any) => r.id !== 'harbourmaster-landed');
    })).toContainEqual(expect.stringContaining('alvarez tells his story, and has no remark for when he is landed'));
  });
});

describe('the list', () => {
  it('three lines in his hand, two that beat him and one he only heard of; holding it, the castaway has heard of each', () => {
    const ctx = at(JUL_DUSK);
    const s = newGame(40, JUL_DUSK);
    expect(legendStage(s, content, 'old-gold')).toBeNull();
    s.everHeld['tobacco-tin'] = true;
    const lines = listLines(s, content);
    expect(lines.map((x) => x.leg.id)).toEqual(['ironjaw', 'the-bishop', 'old-gold']);
    expect(lines.map((x) => x.leg.list!.heard)).toEqual([false, false, true]);
    expect(legendStage(s, content, 'old-gold')).toBe('heard');
    // Tobias hears the second line read to him.
    addItem(s, 'tobacco-tin', 1);
    s.people.tobias = { heard: ['meet'] } as GameState['people'][string];
    s.locationId = 'port-esperanza';
    expect(remarkNow(s, ctx, 'tobias')?.id).toBe('tin-read');
  });

  it('is for legends only, one line each', () => {
    const files = structuredClone(readContentFiles()) as Record<string, any>;
    (files['legendaries.json'] as any[]).find((l) => l.id === 'deacon').list = { order: 4, line: 'Deacon, the thief in the rocks.' };
    (files['legendaries.json'] as any[]).find((l) => l.id === 'old-gold').list.order = 2;
    const e = assembleContent(files).issues.errors;
    expect(e).toContainEqual(expect.stringContaining('named fish deacon: has a line on the list'));
    expect(e).toContainEqual(expect.stringContaining('two legends share a line number'));
  });
});
