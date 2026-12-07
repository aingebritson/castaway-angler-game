/**
 * The runs (Alaska's signature, research/alaska/fishing.md section 1). A run is
 * a curve over the real calendar: it builds from its start to its peak, fades
 * to its end, and outside those days its fish are not in its zones. Each year
 * draws its own strength and timing from the year alone, so every player has
 * the same year, and a run the sonar counts has a figure for every day.
 * Pure: the date is passed in.
 */
import type { Content } from '../content/assemble';
import type { Region, Run } from '../content/schema';
import { hashSeed, makeRng } from './rng';
import { mmddDay } from './time';

/** Fixed, so the year's runs are the world's and not the save's. */
const WORLD_SALT = 0x52554e53;

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** The year's draw for a run: its strength (×0.6 to ×1.4, times the odd-year factor) and its shift in days (−5 to +5). */
export function runYear(run: Run, year: number): { strength: number; shift: number } {
  const r = makeRng(hashSeed(`${run.id}:${year}`, WORLD_SALT));
  const strength = 0.6 + 0.8 * r.next();
  const shift = Math.round(-5 + 10 * r.next());
  const parity = year % 2 === 1 && run.oddYears != null ? run.oddYears : 1;
  return { strength: strength * parity, shift };
}

/** The run's shape on a day of the year, 0 outside it and 1 at the peak, before the year's strength. */
export function runShape(run: Run, day: number, shift = 0): number {
  const t = day - shift;
  const a = mmddDay(run.start);
  const p = mmddDay(run.peak);
  const e = mmddDay(run.end);
  if (t < a || t > e) return 0;
  return t <= p ? smooth((t - a + 1) / (p - a + 1)) : smooth((e - t + 1) / (e - p + 1));
}

/** How strong the run is on this day of this year: 0 outside it, about 1 at an ordinary peak. */
export function runLevel(run: Run, year: number, day: number): number {
  const y = runYear(run, year);
  return runShape(run, day, y.shift) * y.strength;
}

/** The sonar's figure for a day, or null for a run nobody counts. Seeded by the date, so everyone reads the same number. */
export function runCount(run: Run, year: number, day: number): number | null {
  if (!run.count) return null;
  const level = runLevel(run, year, day);
  if (level <= 0) return 0;
  const wobble = 0.7 + 0.6 * makeRng(hashSeed(`${run.id}:${year}:${day}`, WORLD_SALT)).next();
  return Math.round(run.count.peak * level * wobble);
}

/** Where a run is, as building, peak or fading, or null outside it. */
export function runStage(run: Run, year: number, day: number): 'building' | 'peak' | 'fading' | null {
  const y = runYear(run, year);
  const shape = runShape(run, day, y.shift);
  if (shape <= 0) return null;
  if (shape >= 0.8) return 'peak';
  return day - y.shift < mmddDay(run.peak) ? 'building' : 'fading';
}

const index = new WeakMap<Content, Map<string, Run[]>>();

/** The runs that bring this species to this zone, if any. */
export function runsAt(content: Content, locationId: string, zoneId: string, speciesId: string): Run[] {
  let m = index.get(content);
  if (!m) {
    m = new Map();
    for (const r of Object.values(content.regions) as Region[]) {
      for (const run of r.runs ?? []) {
        for (const z of run.zones) {
          const k = `${run.locationId}/${z}/${run.speciesId}`;
          m.set(k, [...(m.get(k) ?? []), run]);
        }
      }
    }
    index.set(content, m);
  }
  return m.get(`${locationId}/${zoneId}/${speciesId}`) ?? [];
}

/**
 * The runs' weight for this species in this zone today, in place of its occurrence's month weight,
 * or null where no run brings it. Two runs of one fish in one zone (a stocked one and a wild one) add.
 */
export function runWeight(content: Content, locationId: string, zoneId: string, speciesId: string, year: number, day: number): number | null {
  const runs = runsAt(content, locationId, zoneId, speciesId).filter((r) => r.fishable);
  if (!runs.length) return null;
  return runs.reduce((w, r) => w + r.height * runLevel(r, year, day), 0);
}

/** Every counted run in a region with its figure for a day: the count board, and the daily word. */
export function countsFor(content: Content, regionId: string, year: number, day: number): Array<{ run: Run; count: number }> {
  return (content.regions[regionId]?.runs ?? [])
    .filter((r) => r.count)
    .map((run) => ({ run, count: runCount(run, year, day) ?? 0 }));
}
