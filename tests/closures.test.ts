/**
 * Closed seasons (decisions entry 193): the dates, the rule for years nobody has published, and everywhere a closed
 * kind has to stop biting while it can still be seen. No kind in the game is closed yet, so one is, in memory.
 */
import { describe, expect, it } from 'vitest';
import type { Closure } from '../src/content/schema';
import { closureIssues } from '../src/content/possible';
import { type CatchCtx, candidatePool, drawCruiser, finderReadout, legendChance, sightReaction } from '../src/sim/catch';
import { type CalDay, closedHere, closedIn, closedNow, closesNext, dayNumber } from '../src/sim/closures';
import { makeRng } from '../src/sim/rng';
import { rigFromPreset } from '../src/sim/simulate';
import { localTime, newMoonDate, sayDay } from '../src/sim/time';
import { catchCtx, refusal } from '../src/state/actions';
import { dailyWord } from '../src/state/daily';
import { castsFor, drawLegend } from '../src/state/legends';
import { ensureOrders } from '../src/state/port';
import { closedSeason, closedSeasons } from '../src/state/seasons';
import { newGame } from '../src/state/state';
import { content, ctxAt, equip } from './helpers';
import { CLOSED, CLOSED_KIND, REEF, REEF_FISH, REGION, madeUp } from './made-up';

const day = (s: string): CalDay => { const [year, month, d] = s.split('-').map(Number); return { year, month: month - 1, day: d }; };
const iso = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
const said = (c: Closure, year: number) => closedIn(c, year).map((s) => `${iso(s.first)} ${iso(s.last)}`);

/** Spanish mackerel's dates to 2029: three weeks from the same new moons as the reef fish. */
const MACKEREL: Closure = {
  ...REEF_FISH, id: 'mackerel', name: 'Spanish mackerel',
  years: {
    2026: [{ from: '10-08', to: '10-29' }, { from: '11-06', to: '11-27' }], 2027: [{ from: '10-26', to: '11-16' }, { from: '11-25', to: '12-16' }],
    2028: [{ from: '10-15', to: '11-05' }, { from: '11-13', to: '12-04' }], 2029: [{ from: '10-05', to: '10-26' }, { from: '11-03', to: '11-24' }],
  },
  after: { newMoon: { months: [9, 10], before: 3, days: 22, tz: 'Australia/Brisbane' } },
};

const { content: c } = madeUp();
const withClosures = (closures: object[]) => madeUp((raw) => { raw['regions.json'].find((r: any) => r.id === REGION).closures = closures; });

describe('the dates', () => {
  it('runs over the new year, closed on its first day and its last', () => {
    const on = (s: string) => closedNow(c, REGION, CLOSED_KIND, day(s));
    expect(on('2027-10-31')).toBeNull();
    for (const s of ['2027-11-01', '2027-12-31', '2028-01-01', '2028-01-31']) expect(on(s), s).toEqual({ from: { year: 2027, month: 10, day: 1 }, opens: { year: 2028, month: 1, day: 1 } });
    expect(on('2028-02-01')).toBeNull();
    expect(closesNext(c, REGION, CLOSED_KIND, day('2028-02-01'))!.from).toEqual({ year: 2028, month: 10, day: 1 });
  });

  it('is a matter of the kind and the region, and of nothing where the date is not known', () => {
    expect(closedNow(c, REGION, 'ocyurus-chrysurus', day('2027-12-01'))).toBeNull();
    expect(closedNow(c, 'castaway-island', CLOSED_KIND, day('2027-12-01'))).toBeNull();
    expect(closedNow(c, REGION, CLOSED_KIND, undefined)).toBeNull();
    expect(closedHere(c, REEF, CLOSED_KIND, day('2027-12-01'))).not.toBeNull();
    expect(closedHere(c, 'rocky-point', CLOSED_KIND, day('2027-12-01'))).toBeNull();
  });

  it('the new moon rule gives every date that has been published, for both kinds', () => {
    for (const x of [REEF_FISH as unknown as Closure, MACKEREL]) {
      for (const year of [2026, 2027, 2028, 2029]) expect(said({ ...x, years: {} }, year), `${x.id} ${year}`).toEqual(said(x, year));
    }
  });

  it('carries on past the published years, by the rule or by the nearest year', () => {
    expect(said(REEF_FISH as unknown as Closure, 2030)).toEqual(['2030-10-24 2030-10-28', '2030-11-22 2030-11-26']);
    for (let y = 2030; y < 2060; y++) {
      const got = closedIn(MACKEREL, y);
      expect(got, String(y)).toHaveLength(2);
      for (const s of got) expect(s.last - s.first).toBe(21);
    }
    expect(said({ ...MACKEREL, after: 'repeat' }, 2041)).toEqual(['2041-10-05 2041-10-26', '2041-11-03 2041-11-24']);
    expect(said({ ...MACKEREL, after: 'repeat' }, 2020)).toEqual(['2020-10-08 2020-10-29', '2020-11-06 2020-11-27']);
  });

  it('finds the new moon of a month by the calendar of a place, and the later of two', () => {
    expect(newMoonDate(2027, 9, 'Australia/Brisbane')).toMatchObject({ year: 2027, month: 9, day: 29 });
    // October 2035 has one on the 1st and one on the 31st.
    expect(newMoonDate(2035, 9, 'Australia/Brisbane')).toMatchObject({ year: 2035, month: 9, day: 31 });
  });

  it('runs stretches that touch together, so the day it says it opens is a day it is open', () => {
    const { content: two } = withClosures([{ ...CLOSED, yearly: [{ from: '03-01', to: '03-10' }, { from: '03-11', to: '03-20' }] }]);
    expect(closedNow(two, REGION, CLOSED_KIND, day('2027-03-05'))!.opens).toEqual({ year: 2027, month: 2, day: 21 });
  });

  it('every day it says a kind opens, it is open, and closed the day before', () => {
    const { content: m } = withClosures([MACKEREL]);
    for (let n = dayNumber(day('2026-01-01')); n < dayNumber(day('2033-01-01')); n++) {
      const got = closedNow(m, REGION, CLOSED_KIND, day(iso(n)));
      if (!got) continue;
      expect(closedNow(m, REGION, CLOSED_KIND, got.opens)).toBeNull();
      expect(closedNow(m, REGION, CLOSED_KIND, day(iso(dayNumber(got.opens) - 1)))).not.toBeNull();
    }
  });
});

describe('while a kind is closed', () => {
  const OPEN = Date.parse('2027-06-15T18:00:00Z');
  const SHUT = Date.parse('2027-12-15T18:00:00Z');
  const ctx = (now: number, more: Partial<CatchCtx> = {}): CatchCtx => {
    const local = localTime(now, 'America/Belize');
    return { content: c, locationId: REEF, zoneId: 'gutter', phase: 'day', month: local.month, local, rig: rigFromPreset(c, 'arrival'), method: 'bait', ...more };
  };
  const kinds = (x: CatchCtx) => candidatePool(x).map((e) => e.species.id);

  it('it never bites, and the rest go on as they were', () => {
    expect(kinds(ctx(OPEN))).toContain(CLOSED_KIND);
    expect(kinds(ctx(SHUT))).not.toContain(CLOSED_KIND);
    const rest = (now: number) => candidatePool({ ...ctx(now), month: 5 }).filter((e) => e.species.id !== CLOSED_KIND).map((e) => [e.species.id, e.weight]);
    expect(rest(SHUT)).toEqual(rest(OPEN));
    // The real places in the region are closed to it as well.
    expect(kinds(ctx(SHUT, { locationId: 'patch-reef', zoneId: 'reef-edge' }))).not.toContain(CLOSED_KIND);
    expect(kinds(ctx(OPEN, { locationId: 'patch-reef', zoneId: 'reef-edge' }))).toContain(CLOSED_KIND);
  });

  it('it still swims by and is counted by the finder, and refuses the bait', () => {
    const only = { ...c, occByLocation: { ...c.occByLocation, [REEF]: c.occByLocation[REEF].filter((o) => o.speciesId === CLOSED_KIND) } };
    expect(drawCruiser(ctx(SHUT, { content: only }), makeRng(1))!.speciesId).toBe(CLOSED_KIND);
    expect(finderReadout(ctx(SHUT), () => false).kinds).toBe(finderReadout(ctx(OPEN), () => false).kinds);
    const cruiser = drawCruiser(ctx(SHUT, { content: only }), makeRng(1))!;
    for (let i = 0; i < 50; i++) expect(sightReaction(ctx(SHUT), cruiser, makeRng(i))).toEqual({ kind: 'refuse', reason: 'closed' });
  });

  it('a look at the bait says when it opens, by name once it is known', () => {
    const s = equip(newGame(1, SHUT), 'arrival');
    s.locationId = REEF;
    const words = () => refusal(s, ctxAt(SHUT, 'America/Belize', c), CLOSED_KIND, 'closed').map((e) => ('text' in e ? e.text : '')).join();
    expect(words()).toBe('That kind of fish is closed to fishing until the 1st of February. I pulled the bait away from it.');
    s.guide[CLOSED_KIND] = { ...(s.guide[CLOSED_KIND] ?? {}), state: 'caught' } as never;
    expect(words()).toBe(`${c.species[CLOSED_KIND].commonName} is closed to fishing until the 1st of February. I pulled the bait away from it.`);
  });

  it('a named fish of that kind cannot be hooked, however many casts, and is himself again the day it opens', () => {
    const base = c.legendaries['the-bishop'];
    const leg = { ...base, speciesId: CLOSED_KIND, spawn: { locationId: REEF, zone: 'gutter', phases: [], months: [], rig: [] } };
    for (const casts of [0, 50, 5000]) {
      expect(legendChance(leg, ctx(SHUT), casts)).toBe(0);
      expect(legendChance(leg, ctx(OPEN), casts)).toBeGreaterThan(0);
    }
    const last = Date.parse('2028-01-31T18:00:00Z');
    expect(legendChance(leg, ctx(last))).toBe(0);
    expect(legendChance(leg, ctx(last + 86_400_000))).toBeGreaterThan(0);
  });

  it('casts made while he is closed are not counted towards him, and count again once he is open', () => {
    const base = c.legendaries['the-bishop'];
    const leg = { ...base, speciesId: CLOSED_KIND, spawn: { locationId: REEF, zone: 'gutter', phases: [], months: [], rig: [] } };
    const his = { ...c, legendaries: { [leg.id]: leg } };
    const s = equip(newGame(1, SHUT), 'arrival');
    s.locationId = REEF;
    const fish = (now: number) => { s.stats.casts++; drawLegend(s, ctxAt(now, 'America/Belize', his), 'gutter'); };
    for (let i = 0; i < 5; i++) fish(SHUT);
    expect(castsFor(s, his, leg)).toBe(0);
    fish(OPEN);
    expect(castsFor(s, his, leg)).toBe(1);
  });

  it('reaches the cast by the place’s own calendar', () => {
    const s = equip(newGame(1, OPEN), 'arrival');
    s.locationId = REEF;
    // Nine at night on 31 October in Belize is already November by the world's clock.
    const eve = Date.parse('2027-11-01T03:00:00Z');
    const at = (now: number) => kinds(catchCtx(s, ctxAt(now, 'America/Belize', c), 'gutter', 'bait')!);
    expect(at(eve)).toContain(CLOSED_KIND);
    expect(at(eve + 4 * 3600e3)).not.toContain(CLOSED_KIND);
  });

  it('nobody orders one, and no daily word speaks of it as in season', () => {
    const s = newGame(1, OPEN);
    for (const o of c.occurrences) if (c.locations[o.locationId]?.regionId === REGION) s.guide[o.speciesId] = { ...(s.guide[o.speciesId] ?? {}), state: 'caught' } as never;
    s.locationId = 'port-esperanza';
    const over = (start: number) => {
      let ordered = 0, spoken = 0;
      for (let d = 0; d < 90; d++) {
        const at = ctxAt(start + d * 86_400_000, 'America/Belize', c);
        s.orders = null;
        ordered += ensureOrders(s, at, 'port-esperanza').filter((o) => o.speciesId === CLOSED_KIND).length;
        const w = dailyWord(s, at, 'reyes', { big: ['{Fish} at {place}.'], small: ['{Fish} at {place}.'], rumour: [], rumourEvery: 1e9 } as never);
        if (JSON.stringify(w ?? '').toLowerCase().includes(c.species[CLOSED_KIND].commonName.toLowerCase())) spoken++;
      }
      return { ordered, spoken };
    };
    const open = over(Date.parse('2027-05-01T18:00:00Z'));
    expect(open.ordered).toBeGreaterThan(0);
    expect(open.spoken).toBeGreaterThan(0);
    expect(over(Date.parse('2027-11-01T18:00:00Z'))).toEqual({ ordered: 0, spoken: 0 });
  });
});

describe('what the guide says', () => {
  const at = (when: string) => ctxAt(`${when}T18:00:00Z`, 'America/Belize', c);

  it('says when it opens while it is closed, and when it closes while it is open', () => {
    expect(closedSeason(at('2027-12-15'), REGION, CLOSED_KIND)).toMatchObject({ now: true, text: 'Closed to fishing until the 1st of February.' });
    expect(closedSeason(at('2027-06-15'), REGION, CLOSED_KIND)).toMatchObject({ now: false, text: 'Closed to fishing from the 1st of November, and open again on the 1st of February.' });
    expect(closedSeason(at('2027-06-15'), REGION, 'ocyurus-chrysurus')).toBeNull();
    expect(sayDay({ month: 1, day: 2 })).toBe('the 2nd of February');
  });

  it('speaks only of regions the player has been to', () => {
    const s = newGame(1, Date.parse('2027-06-15T18:00:00Z'));
    expect(closedSeasons(s, at('2027-06-15'), CLOSED_KIND)).toEqual([]);
    s.visited[REEF] = 1 as never;
    expect(closedSeasons(s, at('2027-06-15'), CLOSED_KIND)).toHaveLength(1);
  });
});

describe('the content check', () => {
  const errors = (closures: object[], goal?: object) => madeUp((raw) => {
    raw['regions.json'].find((r: any) => r.id === REGION).closures = closures;
    if (goal) raw['quests.json'].find((q: any) => q.id === 'reyes-1').goal = goal;
  }).issues;
  const catchIt = { type: 'catch', speciesId: CLOSED_KIND };

  it('refuses an errand a closed season stops for months, and lets one wait out three weeks', () => {
    const [stuck] = errors([CLOSED], catchIt).errors;
    expect(stuck).toContain('quest reyes-1: a closed season keeps it from being done for 92 days');
    expect(errors([MACKEREL], catchIt).errors).toEqual([]);
    expect(errors([REEF_FISH], catchIt).errors).toEqual([]);
    expect(errors([CLOSED], { type: 'catch', speciesId: 'ocyurus-chrysurus' }).errors).toEqual([]);
  });

  it('adds up closed seasons that follow on from each other', () => {
    const half = (id: string, from: string, to: string) => ({ ...CLOSED, id, yearly: [{ from, to }] });
    expect(errors([half('a', '03-01', '03-20'), half('b', '03-21', '04-10')], catchIt).errors.join()).toContain('for 41 days');
    expect(errors([half('a', '03-01', '03-20')], catchIt).errors).toEqual([]);
  });

  it('is met by any other kind that counts, but not where the errand wants that many', () => {
    const two = [CLOSED_KIND, 'ocyurus-chrysurus'];
    expect(errors([CLOSED], { type: 'catchAny', count: 2, speciesIds: two }).errors).toEqual([]);
    expect(errors([CLOSED], { type: 'catchAny', count: 2, distinct: true, speciesIds: two }).errors.join()).toContain('92 days');
    expect(errors([CLOSED], { type: 'slam', speciesIds: two }).errors.join()).toContain('92 days');
    expect(errors([CLOSED], { type: 'deliverFish', count: 1, speciesIds: two }).errors).toEqual([]);
    expect(errors([CLOSED], { type: 'donate', count: 1, speciesId: CLOSED_KIND }).errors.join()).toContain('92 days');
  });

  it('holds an errand for a named fish to it too, whether or not the rest of his kind live there', () => {
    const his = (closures: object[], zone: string) => madeUp((raw) => {
      raw['regions.json'].find((r: any) => r.id === REGION).closures = closures;
      Object.assign(raw['legendaries.json'].find((l: any) => l.id === 'harbourmaster'), { speciesId: CLOSED_KIND });
      raw['legendaries.json'].find((l: any) => l.id === 'harbourmaster').spawn.zone = zone;
      raw['quests.json'].find((q: any) => q.id === 'reyes-1').goal = { type: 'legend', id: 'harbourmaster' };
    }).issues.errors.join();
    for (const zone of ['reef-edge', 'deep']) {
      expect(his([CLOSED], zone)).toContain('for 92 days');
      expect(his([MACKEREL], zone)).not.toContain('closed season');
    }
  });

  it('counts only what the closure adds: a fish that is away then anyway loses nothing by it', () => {
    const away = madeUp((raw) => {
      for (const [f, list] of Object.entries(raw)) if (f.startsWith('occurrences/')) for (const o of list as any[]) if (o.speciesId === CLOSED_KIND) o.monthMod = [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0];
      raw['quests.json'].find((q: any) => q.id === 'reyes-1').goal = catchIt;
    });
    expect(away.issues.errors.filter((e) => e.includes('closed season'))).toEqual([]);
  });

  it('holds the records to real kinds, real days and the dates that were published', () => {
    const of = (closures: object[]) => closureIssues({ ...c, regions: { ...c.regions, [REGION]: { ...c.regions[REGION], closures: closures as Closure[] } } });
    expect(of([CLOSED, REEF_FISH, MACKEREL])).toEqual({ errors: [], warnings: [] });
    expect(of([{ ...CLOSED, speciesIds: ['no-such-fish'] }]).errors.join()).toContain('missing species "no-such-fish"');
    expect(of([{ ...CLOSED, speciesIds: ['hippoglossus-stenolepis'] }]).errors.join()).toContain('does not live in this region');
    expect(of([{ ...CLOSED, yearly: [{ from: '02-30', to: '03-05' }] }]).errors.join()).toContain('there is no 02-30');
    expect(of([{ ...CLOSED, yearly: [{ from: '01-05', to: '12-20' }] }]).errors.join()).toContain('closed nearly all year');
    expect(of([CLOSED, CLOSED]).errors.join()).toContain('duplicate id');
    expect(of([{ ...REEF_FISH, after: { newMoon: { ...REEF_FISH.after.newMoon, tz: 'Reef/Nowhere' } } }]).errors.join()).toContain('is not a time zone');
    expect(of([{ ...REEF_FISH, after: { newMoon: { ...REEF_FISH.after.newMoon, before: 4 } } }]).warnings).toHaveLength(4);
    expect(errors([{ ...CLOSED, sources: [] }]).errors.join()).toContain('made-up-season');
    expect(errors([{ id: 'x', name: 'x', speciesIds: [CLOSED_KIND], sources: CLOSED.sources }]).errors).not.toEqual([]);
    expect(errors([{ ...REEF_FISH, after: undefined }]).errors).not.toEqual([]);
  });

  it('warns of a day when every kind at a place is closed', () => {
    expect(errors([{ ...CLOSED, speciesIds: [CLOSED_KIND, 'ocyurus-chrysurus'] }]).warnings.join()).toContain(`location ${REEF}: on`);
    expect(errors([CLOSED]).warnings.join()).not.toContain(REEF);
  });

  it('is quiet about the game as it is', () => {
    for (const r of Object.values(content.regions)) expect(r.closures ?? []).toEqual([]);
  });
});
