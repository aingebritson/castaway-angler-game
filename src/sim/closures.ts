/**
 * Closed seasons (decisions entry 193): on which days nobody may take a kind of fish in a region. The dates are the
 * law's own, in `Region.closures`: the same every year, or published year by year with a rule for the years after.
 * Pure: the date is passed in, as the calendar at the place has it.
 */
import type { Content } from '../content/assemble';
import type { Closure, Days } from '../content/schema';
import { newMoonDate } from './time';

/** A date on the calendar. `month` is 0 for January. */
export interface CalDay {
  year: number;
  month: number;
  day: number;
}

/** One closed stretch: its first day, and the first day the fish may be taken again. */
export interface ClosedTime {
  from: CalDay;
  opens: CalDay;
}

/** Days counted from 1 January 1970: `first` and `last` are both closed. */
interface Stretch {
  first: number;
  last: number;
}

const DAY = 86_400_000;

export const dayNumber = (d: CalDay): number => Math.round(Date.UTC(d.year, d.month, d.day) / DAY);

const calDay = (n: number): CalDay => {
  const d = new Date(n * DAY);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() };
};

const stretch = (year: number, days: Days): Stretch => {
  const on = (y: number, mmdd: string) => {
    const [m, d] = mmdd.split('-').map(Number);
    return dayNumber({ year: y, month: m - 1, day: d });
  };
  return { first: on(year, days.from), last: on(days.to < days.from ? year + 1 : year, days.to) };
};

/** The stretches a closed season starts in one year. */
export function closedIn(c: Closure, year: number): Stretch[] {
  const out = (c.yearly ?? []).map((d) => stretch(year, d));
  if (!c.years) return out;
  const listed = c.years[year];
  if (listed) out.push(...listed.map((d) => stretch(year, d)));
  else if (c.after === 'repeat') {
    const near = Object.keys(c.years).map(Number).sort((a, b) => Math.abs(a - year) - Math.abs(b - year) || b - a)[0];
    out.push(...c.years[near].map((d) => stretch(year, d)));
  } else if (c.after) {
    const { months, before, days, tz } = c.after.newMoon;
    for (const m of months) {
      const moon = newMoonDate(year, m, tz);
      if (moon) out.push({ first: dayNumber(moon) - before, last: dayNumber(moon) - before + days - 1 });
    }
  }
  return out;
}

/** What has been worked out, kept with the records it came from: a cast asks for every kind in the water. */
const kept = new WeakMap<readonly Closure[], Map<string, Stretch[]>>();

/** Every closed stretch of a kind that could matter to a day in this year, in order, with any that touch run together. */
function stretches(closures: readonly Closure[], speciesId: string, year: number): Stretch[] {
  let by = kept.get(closures);
  if (!by) kept.set(closures, (by = new Map()));
  const key = `${speciesId}:${year}`;
  const had = by.get(key);
  if (had) return had;
  const all = closures.filter((c) => c.speciesIds.includes(speciesId)).flatMap((c) => [year - 1, year, year + 1].flatMap((y) => closedIn(c, y))).sort((a, b) => a.first - b.first);
  const out: Stretch[] = [];
  for (const s of all) {
    const last = out[out.length - 1];
    if (last && s.first <= last.last + 1) last.last = Math.max(last.last, s.last);
    else out.push({ ...s });
  }
  by.set(key, out);
  return out;
}

const said = (s: Stretch): ClosedTime => ({ from: calDay(s.first), opens: calDay(s.last + 1) });

/** Is a kind closed in this region on this day? When it closed, and the day it opens again; or null while it is open. */
export function closedNow(content: Content, regionId: string, speciesId: string, date: CalDay | undefined): ClosedTime | null {
  const closures = content.regions[regionId]?.closures;
  if (!closures || !date) return null;
  const n = dayNumber(date);
  const s = stretches(closures, speciesId, date.year).find((x) => x.first <= n && n <= x.last);
  return s ? said(s) : null;
}

/** The next time a kind closes in this region after this day, or null for a kind that never does. */
export function closesNext(content: Content, regionId: string, speciesId: string, date: CalDay): ClosedTime | null {
  const closures = content.regions[regionId]?.closures;
  if (!closures) return null;
  const n = dayNumber(date);
  const s = stretches(closures, speciesId, date.year).find((x) => x.first > n);
  return s ? said(s) : null;
}

/** The same as `closedNow`, asked of a place. */
export function closedHere(content: Content, locationId: string, speciesId: string, date: CalDay | undefined): ClosedTime | null {
  const regionId = content.locations[locationId]?.regionId;
  return regionId ? closedNow(content, regionId, speciesId, date) : null;
}
