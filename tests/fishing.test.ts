/**
 * The fishing moment (improvement spec section 11): water events, steering a
 * fish out of cover, fights that last by how rare the fish is, predators that
 * take a hooked fish, a companion's lines, and enough variety at the first spots.
 */
import { describe, expect, it } from 'vitest';
import { loadContentNode } from '../src/content/loadNode';
import { type Rarity, sayOf } from '../src/content/schema';
import { type CatchCtx, makeFishBite, weightFor } from '../src/sim/catch';
import { eventRate, eventsFor, rollTaker, takersFor } from '../src/sim/events';
import { type FightSetup, type Structure, botReels, botSteers, inCover, simulateFight, startFight, stepFight } from '../src/sim/fight';
import { makeRng } from '../src/sim/rng';
import { type SimReport, rigFromPreset, runSim } from '../src/sim/simulate';
import { type Ctx, travel } from '../src/state/actions';
import { companionHere, companionLine, landCues } from '../src/state/companions';
import { newGame } from '../src/state/state';

const { content } = loadContentNode();
const b = content.balance;
const TZ = 'America/Belize';

/** The first half-hour of each phase on a day, so each phase is run once. */
function byPhase(locationId: string, rigId: string, day: string, casts: number, seed: number): SimReport[] {
  const seen = new Set<string>();
  const out: SimReport[] = [];
  for (let h = 0; h < 24; h += 0.5) {
    const at = Date.parse(`${day}T00:00Z`) + h * 3600e3;
    const phase = runSim(content, { locationId, rigId, casts: 1, at, seed, deviceTz: TZ }).phase;
    if (seen.has(phase)) continue;
    seen.add(phase);
    out.push(runSim(content, { locationId, rigId, casts, at, seed, deviceTz: TZ }));
  }
  return out;
}

/** Of the fish landed anywhere at the spot, the share that fought. */
function fought(r: SimReport): number {
  let landed = 0;
  let fights = 0;
  for (const z of r.zones) {
    const l = z.rows.reduce((n, x) => n + x.landed, 0);
    landed += l;
    fights += z.fightShare * l;
  }
  return landed ? fights / landed : 0;
}

// The spots a new player first fishes, on the gear they arrive with: each region states its own (Region.arrival).
const FIRST: [string, string][] = Object.values(content.regions).map((r) => [r.arrival.locationId, r.arrival.rig]);
const DAYS = ['2027-01-15', '2027-07-15'];
const first = new Map(FIRST.map(([loc, rig]) => [loc, DAYS.flatMap((d) => byPhase(loc, rig, d, 5000, 5))]));

describe('first-spot variety (11.7)', () => {
  it('at least four kinds each over 5% of bites, and none over 35%, in every phase, counting events', () => {
    for (const [loc, runs] of first) {
      for (const r of runs) {
        for (const z of r.zones.filter((x) => x.reachable)) {
          const shares = z.rows.map((x) => x.bites / Math.max(1, z.fishBites)).sort((p, q) => q - p);
          const at = `${loc}/${z.zoneId} ${r.localTime} ${r.phase}`;
          expect(shares.filter((s) => s > 0.05).length, at).toBeGreaterThanOrEqual(4);
          expect(shares[0], at).toBeLessThanOrEqual(0.35);
        }
      }
    }
  });

  it('at the pier on arrival gear, at least half of the fish landed are fights', () => {
    for (const r of first.get('town-pier')!) expect(fought(r), `${r.localTime} ${r.phase}`).toBeGreaterThanOrEqual(0.5);
  });
});

describe('water events (11.1)', () => {
  it('something shows on the water at the pier every three minutes or less, in every phase', () => {
    for (const r of first.get('town-pier')!) expect(r.eventsPerHour, `${r.localTime} ${r.phase}`).toBeGreaterThanOrEqual(20);
  });

  it('events keep their hours: the pier light only at night', () => {
    const pier = content.locations['town-pier'];
    const w = { month: 0, water: null, moon: 0 };
    const ids = (phase: 'day' | 'night') => eventsFor(pier, 'harbour', { ...w, phase }).map((e) => e.id);
    expect(ids('night')).toContain('pier-light');
    expect(ids('day')).not.toContain('pier-light');
  });

  it('rates follow the cycle: showings per hour and the share of time on the water', () => {
    const e = content.locations['town-pier'].events.find((x) => x.id === 'pier-birds')!;
    const { perHour, share } = eventRate(e);
    const cycle = (e.every[0] + e.every[1]) / 2 + (e.lasts[0] + e.lasts[1]) / 2;
    expect(perHour).toBeCloseTo(3600 / cycle);
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(1);
  });

  it('a bot that casts into the events catches more of the fish they carry', () => {
    const at = Date.parse('2027-01-15T18:00Z');
    const jacks = (events: boolean) => {
      const z = runSim(content, { locationId: 'town-pier', rigId: 'arrival', zoneId: 'harbour', casts: 4000, at, seed: 4, deviceTz: TZ, events }).zones[0];
      const n = z.rows.filter((x) => content.species[x.speciesId]?.family === 'Carangidae').reduce((s, x) => s + x.bites, 0);
      return n / z.fishBites;
    };
    expect(jacks(true)).toBeGreaterThan(jacks(false) * 1.2);
  });
});

describe('fight lengths by rarity (11.3)', () => {
  // Each spot on the gear a player usually brings there.
  const HOME: Record<string, string[]> = {
    'rocky-point': ['starter', 'toolmaker', 'toolmaker-small'],
    lagoon: ['angler', 'angler-crab', 'angler-lure'],
    'town-pier': ['arrival'],
    'mangrove-creek': ['deckhand', 'deckhand-spoon'],
    'patch-reef': ['deckhand', 'deckhand-spoon', 'skipper'],
    'the-cut': ['skipper', 'skipper-plug', 'offshore-live'],
    'mariua-waterfront': ['river-arrival'],
    'rio-channel': ['river-cut', 'river-jig'],
    'rio-lagoon': ['river-live', 'river-popper', 'river-fruit'],
    igapo: ['river-prop', 'river-fruit'],
    rapids: ['river-live', 'river-giant'],
  };
  const TIMES = ['2027-01-15T12:00Z', '2027-01-15T15:00Z', '2027-01-15T23:30Z'];

  it('common 0–5 s, uncommon 5–15, rare 15–30, epic 30–60, on home gear', () => {
    const tot: Record<Rarity, { f: number; s: number }> = { common: { f: 0, s: 0 }, uncommon: { f: 0, s: 0 }, rare: { f: 0, s: 0 }, epic: { f: 0, s: 0 } };
    for (const [loc, rigs] of Object.entries(HOME)) {
      for (const rigId of rigs) {
        for (const at of TIMES) {
          const r = runSim(content, { locationId: loc, rigId, casts: 2500, at: Date.parse(at), seed: 3, deviceTz: TZ, finder: 1 });
          for (const z of r.zones) {
            for (const [k, v] of Object.entries(z.byRarity) as [Rarity, { fights: number; seconds: number }][]) {
              tot[k].f += v.fights;
              tot[k].s += v.seconds;
            }
          }
        }
      }
    }
    const mean = (k: Rarity) => tot[k].s / tot[k].f;
    expect(mean('common')).toBeLessThanOrEqual(5);
    expect(mean('uncommon')).toBeGreaterThanOrEqual(5);
    expect(mean('uncommon')).toBeLessThanOrEqual(15);
    expect(mean('rare')).toBeGreaterThanOrEqual(15);
    expect(mean('rare')).toBeLessThanOrEqual(30);
    expect(mean('epic')).toBeGreaterThanOrEqual(30);
    expect(mean('epic')).toBeLessThanOrEqual(60);
  }, 20_000);

  it('only the commonest fish come in on their own', () => {
    const rig = rigFromPreset(content, 'arrival');
    const ctx: CatchCtx = { content, locationId: 'town-pier', zoneId: 'pilings', phase: 'day', month: 0, rig, method: rig.method };
    const sp = content.species['haemulon-plumierii'];
    const bite = (rarity: Rarity) => makeFishBite(ctx, sp, 12, weightFor(sp, 12, null), rarity);
    expect(bite('common').ratio).toBeLessThan(b.power.autoLandRatio);
    expect(bite('common').outcome).toBe('auto');
    for (const r of ['uncommon', 'rare', 'epic'] as const) expect(bite(r).outcome, r).toBe('fight');
  });
});

describe('steering and cover (11.2)', () => {
  const sp = content.species['lutjanus-griseus'];
  const PILINGS: Structure = { side: 'right', kind: 'pilings', pull: 1.2 };
  const setup = (structure?: Structure): FightSetup => ({ species: sp, ratio: 0.6, startDist: 0.8, structure });

  it('a fish that seeks cover runs for it; one that does not ignores it', () => {
    expect(startFight(setup(PILINGS), makeRng(1)).cover).toMatchObject({ dir: 1, kind: 'pilings' });
    const runner = Object.values(content.species).find((s) => s.fight.archetype === 'runner' && s.fight.seeksCover === undefined)!;
    expect(startFight({ ...setup(PILINGS), species: runner }, makeRng(1)).cover).toBeNull();
  });

  it('left alone it drifts into the pilings; steered, it is held out', () => {
    const into = (steering: boolean) => {
      const rng = makeRng(7);
      let t = 0;
      for (let i = 0; i < 100; i++) {
        const s = startFight(setup(PILINGS), rng);
        for (let k = 0; k < 30 * 8 && s.outcome === 'fighting'; k++) {
          stepFight(s, botReels(s, b), 1 / 30, rng, b, steering ? botSteers(s) : 0);
          if (inCover(s) > b.fight.coverAt) t += 1 / 30;
        }
      }
      return t;
    };
    expect(into(false)).toBeGreaterThan(into(true) * 3);
  });

  it('steering saves most of the fish the cover would cut', () => {
    const cuts = (steering: boolean) => {
      const rng = makeRng(3);
      let n = 0;
      for (let i = 0; i < 400; i++) if (simulateFight(setup(PILINGS), rng, b, 240, steering).outcome === 'cut') n++;
      return n / 400;
    };
    const free = cuts(false);
    const held = cuts(true);
    expect(free).toBeGreaterThan(0.2);
    expect(held).toBeLessThan(free / 4);
    expect(held).toBeLessThan(0.08);
  });

  it('open water never cuts the line', () => {
    const rng = makeRng(5);
    for (let i = 0; i < 200; i++) expect(simulateFight(setup(), rng, b, 240, false).outcome).not.toBe('cut');
  });

  it('the thumb only steers while it holds, and steering strains the line', () => {
    const s = startFight(setup(PILINGS), makeRng(2));
    stepFight(s, false, 1 / 30, makeRng(2), b, 1);
    expect(s.steer).toBe(0);
    const a = startFight(setup(PILINGS), makeRng(4));
    const c = startFight(setup(PILINGS), makeRng(4));
    for (let k = 0; k < 15; k++) {
      stepFight(a, true, 1 / 30, makeRng(k), b, 0);
      stepFight(c, true, 1 / 30, makeRng(k), b, 1);
    }
    expect(c.steer).toBe(1);
    expect(c.tension).toBeGreaterThan(a.tension);
  });
});

describe('takers (11.4)', () => {
  it('about one fight in fifty is taken at the pier by day', () => {
    const z = runSim(content, { locationId: 'town-pier', rigId: 'arrival', zoneId: 'harbour', casts: 8000, at: Date.parse('2027-01-15T18:00Z'), seed: 6, deviceTz: TZ }).zones[0];
    const rate = z.taken / z.outcomes.fight;
    expect(rate).toBeGreaterThan(1 / 80);
    expect(rate).toBeLessThan(1 / 30);
  });

  it('a predator hunts its own hours and prey, and never takes its own kind', () => {
    const pier = content.locations['town-pier'];
    const ids = (phase: 'day' | 'night', cm: number, onLine?: string) => takersFor(pier, 'harbour', phase, cm, onLine).map((t) => t.speciesId);
    expect(ids('day', 30)).toContain('sphyraena-barracuda');
    expect(ids('day', 30)).not.toContain('carcharhinus-leucas');
    expect(ids('night', 30)).toContain('carcharhinus-leucas');
    expect(ids('day', 5)).toEqual([]);
    expect(ids('day', 30, 'sphyraena-barracuda')).not.toContain('sphyraena-barracuda');
  });

  it('the chance of a take grows with the time the fish is on the line', () => {
    const takers = takersFor(content.locations['town-pier'], 'harbour', 'day', 30);
    const rate = (secs: number) => {
      const rng = makeRng(9);
      let n = 0;
      for (let i = 0; i < 20000; i++) {
        for (let t = 0; t < secs; t += 1) {
          if (rollTaker(takers, 1, rng)) {
            n++;
            break;
          }
        }
      }
      return n / 20000;
    };
    expect(rate(20)).toBeGreaterThan(rate(4) * 3);
  });

  it('every region has a first-time thought for it', () => {
    for (const region of ['castaway-island', 'belize-cayes', 'rio-negro']) {
      expect(content.thoughts.some((t) => t.when.some((g) => g.some((c) => c.type === 'count' && c.key === `taken:${region}`))), region).toBe(true);
    }
  });
});

describe('companions (11.5)', () => {
  const NOW = Date.parse('2027-03-10T15:00:00Z'); // 09:00 in Belize
  const ctx: Ctx = { content, now: NOW, deviceTz: TZ };
  const atPier = (met: boolean, now = NOW) => {
    const s = newGame(3, now);
    s.flags.launched = true;
    travel(s, { ...ctx, now }, 'port-esperanza');
    s.locationId = 'town-pier';
    if (met) s.people.tobias = { lastTalkAt: now, heard: ['meet'], talkHeld: [] };
    return s;
  };

  it('Tobias keeps the player company at the pier only once they have met, and goes home at night', () => {
    expect(companionHere(atPier(false), ctx)).toBeNull();
    expect(companionHere(atPier(true), ctx)?.personId).toBe('tobias');
    const night = Date.parse('2027-03-10T06:00:00Z'); // midnight in Belize
    expect(companionHere(atPier(true, night), { ...ctx, now: night })).toBeNull();
  });

  it('a line about the fish itself beats a general one, and a fresh line beats one just said', () => {
    expect(landCues('lutjanus-griseus', 'large', true)).toEqual(['land:lutjanus-griseus', 'land:new', 'land:large', 'land']);
    expect(landCues('lutjanus-griseus', 'trophy', false)[0]).toBe('land:trophy');
    const c = content.companions.find((x) => x.id === 'tobias-pier')!;
    const lines = c.lines.land.map(sayOf);
    expect(lines.length).toBeGreaterThan(1);
    const rng = makeRng(1);
    for (let i = 0; i < 20; i++) expect(companionLine(c, ['land'], lines.slice(1), rng)).toBe(lines[0]);
    expect(companionLine(c, ['no-such-cue', 'land'], [], rng)).not.toBeNull();
    expect(companionLine(c, ['no-such-cue'], [], rng)).toBeNull();
  });

  it('companion lines are short: two sentences at most', () => {
    for (const c of content.companions) {
      for (const [cue, lines] of Object.entries(c.lines)) {
        for (const l of lines.map(sayOf)) expect((l.match(/[.!?…](\s|$)/g) ?? []).length, `${c.id} ${cue}: ${l}`).toBeLessThanOrEqual(2);
      }
    }
  });
});
