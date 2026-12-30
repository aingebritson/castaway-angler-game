/**
 * Can it still be done? (decisions entry 193.) A closed season takes a kind out of the water for days or months, the
 * tide opens and shuts water by the hour, and some water nobody may fish at all. This checks that none of them can
 * leave an errand stuck: a closed season may add no more than `balance.closures.errandWaitDays` to the longest wait
 * the errand has without it, and nothing may need one particular tide. Nor can a blackboard (entry 196): on every day
 * of the years to come it has as many lines to win as any errand asks for.
 * Pure: run by the content validator and by the tests.
 */
import { closedIn, closedNow, dayNumber } from '../sim/closures';
import { worldHolds } from '../sim/events';
import { runWeight } from '../sim/runs';
import { type LocalTime, dayOfYear } from '../sim/time';
import { zoneExists } from '../sim/water';
import type { Content } from './assemble';
import { type Location, type Occurrence, type Quest, WATER, type WaterLevel, type WorldCond, type Zone } from './schema';

const DAY = 86_400_000;

/** Noon on a day counted from 1 January 1970. */
function noon(n: number): LocalTime {
  const d = new Date(n * DAY);
  const year = d.getUTCFullYear(), month = d.getUTCMonth(), day = d.getUTCDate();
  return { year, month, day, hour: 12, minute: 0, minutesOfDay: 720, dayKey: d.toISOString().slice(0, 10), weekday: d.getUTCDay(), dayOfYear: dayOfYear(month, day) };
}

/** What a goal wants from the water: this many of these kinds that can be taken. */
interface Ask {
  /** The kinds that count, or any fish at all. */
  kinds: string[] | null;
  need: number;
  /** Where they count. */
  at(loc: Location): boolean;
  zoneId?: string;
  when?: WorldCond[][];
  /** Water he is in whatever the month: a legend is never quite gone. */
  always?: boolean;
}

/**
 * What an errand's goal asks of the water, or null for one that asks for no fish. A goal that names no place is judged
 * in its giver's own region, if the fish are there: that they also live an ocean away is no answer to a closed season.
 */
export function askOf(c: Content, q: Quest): Ask | null {
  const ask = goalAsk(c, q);
  const g = q.goal;
  if (!ask || ('locationId' in g && g.locationId) || ('regionId' in g && g.regionId)) return ask;
  const home = c.locations[c.people[q.personId]?.locationId ?? '']?.regionId;
  const near = { ...ask, at: (loc: Location) => ask.at(loc) && loc.regionId === home };
  return kindsWhere(living(c, near), near, () => true).size >= ask.need ? near : ask;
}

function goalAsk(c: Content, q: Quest): Ask | null {
  const g = q.goal;
  const at = (locationId?: string, regionId?: string) => (loc: Location) => (!locationId || loc.id === locationId) && (!regionId || loc.regionId === regionId);
  switch (g.type) {
    case 'catch': return { kinds: [g.speciesId], need: 1, at: at(g.locationId), zoneId: g.zoneId, when: g.when };
    case 'catchAny': return { kinds: g.speciesIds ?? null, need: g.distinct ? g.count : 1, at: at(g.locationId, g.regionId), zoneId: g.zoneId, when: g.when };
    case 'release': {
      if (!g.undersize) return { kinds: g.speciesId ? [g.speciesId] : null, need: 1, at: at() };
      // Under its legal size, where the law gives one.
      const sized = Object.values(c.regions).flatMap((r) => (r.sizes ?? []).filter((l) => l.minCm != null && (!g.speciesId || l.speciesId === g.speciesId)).map((l) => ({ r: r.id, sp: l.speciesId })));
      return { kinds: [...new Set(sized.map((x) => x.sp))], need: 1, at: (loc) => sized.some((x) => x.r === loc.regionId) };
    }
    case 'deliverFish': return { kinds: g.speciesId ? [g.speciesId] : g.speciesIds ?? null, need: g.kinds ?? 1, at: at() };
    case 'donate': return g.speciesId ? { kinds: [g.speciesId], need: 1, at: at() } : { kinds: null, need: g.regionId ? g.count : 1, at: at(undefined, g.regionId) };
    case 'slam': return { kinds: g.speciesIds, need: g.speciesIds.length, at: at() };
    case 'lose': return { kinds: null, need: 1, at: at(g.locationId) };
    case 'sell': case 'orders': return { kinds: null, need: 1, at: at() };
    case 'legend': {
      const l = c.legendaries[g.id];
      return l ? { kinds: [l.speciesId], need: 1, at: at(l.spawn.locationId), zoneId: l.spawn.zone, always: true } : null;
    }
    default: return null;
  }
}

/** Would a zone's season let it be fished on this day? What the hour, the moon, the weekday or the tide decide comes round, so it does not count against it. */
const inSeason = (when: WorldCond[][] | undefined, day: LocalTime): boolean =>
  !when || when.some((g) => g.every((c) => (c.type !== 'month' && c.type !== 'date') || worldHolds(c, { phase: 'day', month: day.month, water: null, moon: 0, local: day })));

/** Is a zone there at this state of the tide, whatever the date? */
const atTide = (when: WorldCond[][] | undefined, tide: WaterLevel): boolean => !when || when.some((g) => g.every((c) => c.type !== 'tide' || c.states.includes(tide)));

/** One kind in one zone that counts for an ask. */
interface Home {
  o: Pick<Occurrence, 'speciesId' | 'monthMod'>;
  loc: Location;
  z: Zone;
}

/** Everywhere the kinds that count for an ask live, whatever the date, the tide and the law. */
function living(c: Content, ask: Ask): Home[] {
  // A legend is in his own water, whether or not the rest of his kind are.
  if (ask.always) return Object.values(c.locations).filter(ask.at).flatMap((loc) => loc.zones.filter((z) => z.id === ask.zoneId).map((z) => ({ o: { speciesId: ask.kinds![0], monthMod: [] }, loc, z })));
  return c.occurrences.filter((o) => (!ask.kinds || ask.kinds.includes(o.speciesId)) && c.species[o.speciesId]?.kind !== 'sighting').flatMap((o) => {
    const loc = c.locations[o.locationId];
    return loc && ask.at(loc) ? loc.zones.filter((z) => o.zones.includes(z.id) && (!ask.zoneId || z.id === ask.zoneId)).map((z) => ({ o, loc, z })) : [];
  });
}

/** The kinds with a home that passes, up to the number asked for. */
function kindsWhere(homes: readonly Home[], ask: Ask, pass: (h: Home) => boolean): Set<string> {
  const out = new Set<string>();
  for (const h of homes) {
    if (out.has(h.o.speciesId) || !pass(h)) continue;
    out.add(h.o.speciesId);
    if (out.size >= ask.need) break;
  }
  return out;
}

/** Is a kind in this zone on this day, closed or not? */
function present(c: Content, ask: Ask, { o, loc, z }: Home, day: LocalTime): boolean {
  if (z.noFishing || !inSeason(z.when, day)) return false;
  if (!zoneExists(z, c.regions[loc.regionId]?.water?.[day.month] ?? null)) return false;
  return !!ask.always || (runWeight(c, loc.id, z.id, o.speciesId, day.year, day.dayOfYear) ?? o.monthMod[day.month]) > 0;
}

/** Every day the closed seasons of the content could differ: from the first year they list (or this one) to three past the last, for the rule that follows. */
function daysToCheck(c: Content): [number, number] {
  const years = Object.values(c.regions).flatMap((r) => (r.closures ?? []).flatMap((x) => Object.keys(x.years ?? {}).map(Number)));
  const from = years.length ? Math.min(...years) : 2027;
  const to = years.length ? Math.max(...years) + 3 : 2029;
  return [dayNumber({ year: from, month: 0, day: 1 }), dayNumber({ year: to, month: 11, day: 31 })];
}

/**
 * How many days a closed season adds to the longest wait an ask can have, and the day that wait starts; or null where
 * no closed kind counts for it. A fish that is only there in summer has a long wait anyway: that is its season, not this.
 */
export function closedWait(c: Content, ask: Ask): { days: number; from: string } | null {
  const homes = living(c, ask);
  if (!homes.some((h) => c.regions[h.loc.regionId]?.closures?.some((x) => x.speciesIds.includes(h.o.speciesId)))) return null;
  const [first, last] = daysToCheck(c);
  let shut = 0, away = 0, longestShut = 0, longestAway = 0, from = first;
  for (let n = first; n <= last; n++) {
    const day = noon(n);
    const due = inSeason(ask.when, day);
    const there = due ? kindsWhere(homes, ask, (h) => present(c, ask, h, day)).size : 0;
    const open = there ? kindsWhere(homes, ask, (h) => !closedNow(c, h.loc.regionId, h.o.speciesId, day) && present(c, ask, h, day)).size : 0;
    away = there >= ask.need ? 0 : away + 1;
    shut = open >= ask.need ? 0 : shut + 1;
    longestAway = Math.max(longestAway, away);
    if (shut > longestShut) {
      longestShut = shut;
      from = n - shut + 1;
    }
  }
  return { days: longestShut - longestAway, from: noon(from).dayKey };
}

/** What would leave an errand stuck, and places a closed season would empty. */
export function possibleIssues(c: Content): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const tidal = (loc: Location) => !!(loc.tide ?? c.regions[loc.regionId]?.tide);
  const limit = c.balance.closures.errandWaitDays;

  for (const q of Object.values(c.quests)) {
    const where = `quest ${q.id}`;
    const g = q.goal;
    const ask = askOf(c, q);
    if (ask) {
      // Only what these rules take away counts here: a goal that asks for a fish that is nowhere is for other checks.
      const homes = living(c, ask);
      if (kindsWhere(homes, ask, () => true).size >= ask.need) {
        if (kindsWhere(homes, ask, ({ z }) => !z.noFishing).size < ask.need) errors.push(`${where}: asks for fish from water nobody may fish`);
        else {
          const states = WATER.filter((t) => kindsWhere(homes, ask, ({ loc, z }) => !z.noFishing && (!tidal(loc) || atTide(z.when, t))).size >= ask.need);
          if (states.length < 2) errors.push(`${where}: can only be done at ${states[0] ?? 'no'} tide, and nothing may need one particular tide (spec section 14)`);
        }
      }
      const wait = closedWait(c, ask);
      if (wait && wait.days > limit) {
        errors.push(`${where}: a closed season keeps it from being done for ${wait.days} days more than it would wait anyway (from ${wait.from}), and an errand waits no more than ${limit}: let another kind count as well`);
      }
    }
    // Sights and takers go by their own times.
    const shows = (list: { loc: Location; when?: WorldCond[][] }[]) => WATER.filter((t) => list.some((x) => !tidal(x.loc) || atTide(x.when, t)));
    const locs = Object.values(c.locations);
    const oneTide = (states: WaterLevel[]) => {
      if (states.length < 2) errors.push(`${where}: can only be done at ${states[0] ?? 'no'} tide, and nothing may need one particular tide (spec section 14)`);
    };
    if (g.type === 'seen') {
      const states = seenAt(c, g);
      if (!states) errors.push(`${where}: nothing it counts can ever be seen there`);
      else oneTide(states);
    }
    if ((g.type === 'catch' || g.type === 'catchAny') && (g.apart || g.seenFirst)) {
      // Both have to happen at one place: some place where it can be done at two tides or more.
      const by = locs.map((l) => onePlace(c, ask!, g, l)).filter((x) => x.length);
      if (!by.length) errors.push(`${where}: no one place has ${g.seenFirst ? 'a kind to see past the line and catch on this side of it' : 'what it asks for'}`);
      else oneTide(by.sort((a, b) => b.length - a.length)[0]);
    }
    if (g.type === 'visit' && g.with) oneTide(WATER.filter((t) => c.companions.some((x) => x.personId === g.with && x.locationId === g.locationId && (!tidal(c.locations[x.locationId]) || atTide(x.when as WorldCond[][] | undefined, t)))));
    const from = g.type === 'sight' ? locs.filter((l) => !g.locationId || l.id === g.locationId).flatMap((loc) => loc.events.filter((e) => (!g.eventId || e.id === g.eventId) && (!g.kind || e.kind === g.kind)).map((e) => ({ loc, when: e.when })))
      : g.type === 'taken' ? locs.flatMap((loc) => loc.takers.filter((t) => !g.takerId || t.speciesId === g.takerId).map((t) => ({ loc, when: t.when })))
      : g.type === 'escaped' ? locs.filter((l) => !g.locationId || l.id === g.locationId).flatMap((loc) => loc.takers.filter((t) => t.warnS && (!g.takerId || t.speciesId === g.takerId)).map((t) => ({ loc, when: t.when }))) : [];
    if (g.type === 'escaped' && !from.length) errors.push(`${where}: no predator there gives any warning (warnS), so nothing can be landed ahead of one`);
    if (from.length) oneTide(shows(from));
  }

  // A place where every kind that bites is closed at once has nothing to fish for, and no sign of why.
  const [first, last] = daysToCheck(c);
  for (const loc of Object.values(c.locations)) {
    if (!c.regions[loc.regionId]?.closures || !loc.zones.some((z) => z.cast)) continue;
    const ask: Ask = { kinds: null, need: 1, at: (l) => l === loc };
    const homes = living(c, ask).filter(({ z }) => z.cast);
    for (let n = first; n <= last; n++) {
      const day = noon(n);
      const open = kindsWhere(homes, ask, (h) => !closedNow(c, loc.regionId, h.o.speciesId, day) && present(c, ask, h, day)).size;
      if (open || !kindsWhere(homes, ask, (h) => present(c, ask, h, day)).size) continue;
      warnings.push(`location ${loc.id}: on ${day.dayKey} every kind that bites here is closed`);
      break;
    }
  }
  errors.push(...boardIssues(c));
  return { errors, warnings };
}

type SeenGoal = Extract<Quest['goal'], { type: 'seen' }>;

/** Can this kind be seen in this zone? An animal that is only ever seen shows in any water it is in; a fish, where there are fish to cast to. */
const showsIn = (c: Content, o: Occurrence, loc: Location, z: Zone): boolean =>
  o.zones.includes(z.id) && (z.cast || !!z.noFishing) && (c.species[o.speciesId]?.kind === 'sighting' || (o.methods.includes('sight') && loc.sightZones.includes(z.id)));

/** The states of the tide at which a `seen` goal can be met, at the best place for it; or null where nothing it counts is ever seen. */
function seenAt(c: Content, g: SeenGoal): WaterLevel[] | null {
  const tidal = (loc: Location) => !!(loc.tide ?? c.regions[loc.regionId]?.tide);
  const locs = Object.values(c.locations).filter((l) => !g.locationId || l.id === g.locationId);
  if (g.legend) {
    const leg = c.legendaries[g.legend];
    const loc = locs.find((l) => l.id === leg.spawn.locationId);
    const signs = leg.signs.filter((x) => !g.zoneId || x.zone === g.zoneId);
    return loc && signs.length ? WATER.filter((t) => !tidal(loc) || signs.some((x) => atTide(x.when, t) && atTide(loc.zones.find((z) => z.id === x.zone)?.when, t))) : null;
  }
  const need = g.kinds ?? 1;
  const at = (l: Location, tide: WaterLevel | null) => new Set(c.occurrences.filter((o) => o.locationId === l.id && (!g.speciesIds || g.speciesIds.includes(o.speciesId))
    && l.zones.some((z) => (!g.zoneId || z.id === g.zoneId) && showsIn(c, o, l, z) && (tide == null || !tidal(l) || atTide(z.when, tide)))).map((o) => o.speciesId));
  // In one visit, all at one place; otherwise anywhere it counts.
  const groups = g.oneVisit || g.noCast ? locs.map((l) => [l]) : [locs];
  const enough = (tide: WaterLevel | null) => groups.filter((ls) => new Set(ls.flatMap((l) => [...at(l, tide)])).size >= need);
  if (!enough(null).length) return null;
  return WATER.filter((t) => enough(t).length);
}

/** The states of the tide at which a goal that has to happen at one place can happen at this one. */
function onePlace(c: Content, ask: Ask, g: Extract<Quest['goal'], { type: 'catch' | 'catchAny' }>, loc: Location): WaterLevel[] {
  if (!ask.at(loc)) return [];
  const tidal = !!(loc.tide ?? c.regions[loc.regionId]?.tide);
  const homes = living(c, { ...ask, at: (l) => l === loc }).filter(({ z }) => z.cast);
  const open = (z: Zone, t: WaterLevel) => !tidal || atTide(z.when, t);
  const need = g.apart && g.type === 'catchAny' && g.distinct ? 2 : 1;
  return WATER.filter((t) => new Set(homes.filter(({ o, z }) => open(z, t) && (!g.seenFirst || c.occurrences.some((x) => x.locationId === loc.id && x.speciesId === o.speciesId
    && loc.zones.some((past) => past.noFishing && showsIn(c, x, loc, past) && open(past, t))))).map(({ o }) => o.speciesId)).size >= need);
}

/** The years a blackboard is looked at: long enough for the published dates of its closed seasons and the rule after them. */
const BOARD_YEARS = [2026, 2032] as const;

/** How many of a board's lines can be won on its worst day: ones that change hands, of a kind that is open and in the water. */
export function linesOnWorstDay(c: Content, regionId: string): { lines: number; day: string } {
  const lines = (c.regions[regionId].blackboard?.lines ?? []).filter((l) => !l.never && !l.gone);
  const homes = new Map(lines.map((l) => [l.speciesId, living(c, { kinds: [l.speciesId], need: 1, at: (loc) => loc.regionId === regionId }).filter(({ z }) => z.cast)]));
  let worst = { lines: Infinity, day: '' };
  for (let n = dayNumber({ year: BOARD_YEARS[0], month: 0, day: 1 }); n <= dayNumber({ year: BOARD_YEARS[1], month: 11, day: 31 }); n++) {
    const day = noon(n);
    const open = lines.filter((l) => !closedNow(c, regionId, l.speciesId, day) && homes.get(l.speciesId)!.some((h) => present(c, { kinds: [l.speciesId], need: 1, at: () => true }, h, day))).length;
    if (open < worst.lines) worst = { lines: open, day: day.dayKey };
  }
  return worst;
}

/** A blackboard asks for no more lines than there are to win on any day (decisions entry 196). */
function boardIssues(c: Content): string[] {
  const errors: string[] = [];
  for (const r of Object.values(c.regions)) {
    const asked = Object.values(c.quests).flatMap((q) => (q.goal.type === 'board' && q.goal.regionId === r.id ? [{ q, g: q.goal }] : []));
    if (!asked.length || !r.blackboard) continue;
    const worst = linesOnWorstDay(c, r.id);
    for (const { q, g } of asked) if (g.count > worst.lines) errors.push(`quest ${q.id}: asks for ${g.count} lines of the blackboard, and on ${worst.day} only ${worst.lines} can be won`);
  }
  return errors;
}

/** What is wrong with the closed seasons as records: kinds that are not there, days that do not exist, a rule that does not give the published dates. */
export function closureIssues(c: Pick<Content, 'regions' | 'locations' | 'species' | 'occurrences'>): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  for (const r of Object.values(c.regions)) {
    const ids = new Set<string>();
    for (const x of r.closures ?? []) {
      const where = `region ${r.id} closure ${x.id}`;
      if (ids.has(x.id)) errors.push(`${where}: duplicate id`);
      ids.add(x.id);
      for (const sp of x.speciesIds) {
        if (!c.species[sp]) errors.push(`${where}: missing species "${sp}"`);
        else if (!c.occurrences.some((o) => o.speciesId === sp && c.locations[o.locationId]?.regionId === r.id)) errors.push(`${where}: ${sp} does not live in this region`);
      }
      const days = [...(x.yearly ?? []).map((d) => ({ d, year: 2027 })), ...Object.entries(x.years ?? {}).flatMap(([y, list]) => list.map((d) => ({ d, year: Number(y) })))];
      for (const { d, year } of days) for (const mmdd of [d.from, d.to]) {
        const [m, day] = mmdd.split('-').map(Number);
        if (new Date(Date.UTC(year, m - 1, day)).getUTCMonth() !== m - 1) errors.push(`${where}: there is no ${mmdd} in ${year}`);
      }
      if (typeof x.after === 'object') {
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: x.after.newMoon.tz });
        } catch {
          errors.push(`${where}: "${x.after.newMoon.tz}" is not a time zone`);
          continue;
        }
        // The rule stands in for dates nobody has published, so it should give the ones somebody has.
        for (const year of Object.keys(x.years ?? {}).map(Number)) {
          const bare = { ...x, yearly: undefined };
          const listed = closedIn(bare, year), ruled = closedIn({ ...bare, years: {} }, year);
          if (JSON.stringify(listed) !== JSON.stringify(ruled)) warnings.push(`${where}: the rule for later years does not give the published dates of ${year}`);
        }
      }
      for (let y = 2027; y <= 2030; y++) if (closedIn(x, y).some((s) => s.last - s.first > 300)) {
        errors.push(`${where}: closed nearly all year. A kind nobody may keep is releaseOnly, and water nobody may fish is noFishing`);
        break;
      }
    }
  }
  return { errors, warnings };
}
