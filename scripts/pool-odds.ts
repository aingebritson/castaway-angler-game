/**
 * How long the trial's twelve pool animals take to find, on Cooktown's real tide (decisions entry 145).
 * `npx tsx scripts/pool-odds.ts`
 */
import { readFileSync } from 'node:fs';
import type { Balance } from '../src/content/schema';
import { type LowWater, POOL_ODDS, whoIsOut } from '../src/sim/pools';
import { COOKTOWN_TIDE, tideReader, tideTurns } from '../src/sim/tide';
import { sunInfo } from '../src/sim/time';
import { ANIMALS, POOL_IDS, type PoolId } from '../src/toys/tide/animals';
import { AFTER_DARK, VERY_LOW } from '../src/toys/tide/trial';

const balance = JSON.parse(readFileSync(new URL('../content/balance.json', import.meta.url), 'utf8')) as Balance;
const PLACE = { lat: -15.47, lon: 145.25, tz: 'Australia/Brisbane' };
const DAY = 864e5, HOUR = 3600e3, YEARS = 3;
const FROM = Date.UTC(2026, 11, 31, 14);
const LOWS = tideTurns(COOKTOWN_TIDE, FROM - DAY, FROM + YEARS * 365 * DAY).filter((t) => !t.high).map((t): LowWater<PoolId> => ({
  at: t.at, night: sunInfo(t.at, PLACE, PLACE.tz, balance).elevation < AFTER_DARK, pools: t.m < VERY_LOW ? POOL_IDS : POOL_IDS.slice(0, 3),
}));
const read = tideReader(COOKTOWN_TIDE);
const byAt = new Map(LOWS.map((l) => [l.at, l]));
const mid = (list: number[]): number => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
const RUNS = 200;

/** Lows seen in order, and what each player had drawn after each. Everyone draws all they see. */
function fill(seen: (LowWater<PoolId> & { day: number })[], seed: number): number[] {
  const drawn: Record<string, number> = {};
  const when: number[] = [];
  for (const low of seen) {
    for (const o of whoIsOut(ANIMALS, low, drawn, seed)) if (!(o.id in drawn)) { drawn[o.id] = low.at; when.push(low.day); }
    if (when.length === ANIMALS.length) break;
  }
  return when;
}
function row(name: string, seen: (seed: number) => (LowWater<PoolId> & { day: number })[], unit: string): void {
  const all = Array.from({ length: RUNS }, (_, i) => fill(seen(i), i + 1));
  const at = (n: number) => { const v = all.map((w) => w[n - 1] ?? Infinity); return Number.isFinite(mid(v)) ? String(mid(v)) : 'never'; };
  console.log(`${name.padEnd(44)} half ${at(6).padStart(5)}  nine ${at(9).padStart(5)}  all ${at(12).padStart(5)}  ${unit}`);
}

console.log(`${LOWS.length} lows, ${(100 * LOWS.filter((l) => l.pools.length > 3).length / LOWS.length).toFixed(0)}% with the outer pool, ${(100 * LOWS.filter((l) => l.night).length / LOWS.length).toFixed(0)}% after dark. The middle one of ${RUNS} players.\n`);
row('Every low, one after another (the page)', (i) => LOWS.slice(i * 3, i * 3 + 400).map((l, n) => ({ ...l, day: n + 1 })), 'lows');
row('  the same, starting 26 December 2026', () => LOWS.map((l, n) => ({ ...l, day: n + 1 })), 'lows');
/** Someone who looks at the same hours every day, for whatever low is standing then. */
const daily = (hours: number[]) => (i: number) => Array.from({ length: (YEARS - 1) * 365 }, (_, d) => hours.map((h) => {
  const t = read(FROM + (d + i) * DAY + h * HOUR);
  const low = t.state === 'low' ? byAt.get((t.next.high ? t.last : t.next).at) : undefined;
  return low ? [{ ...low, day: d + 1 }] : [];
}).flat()).flat();
for (const h of [8, 12, 16, 20]) row(`One look a day, always at ${h}:00`, daily([h]), 'days');
row('Three looks a day, at 8, 12 and 20', daily([8, 12, 20]), 'days');

console.log('\nHow often each is out, with nothing drawn yet');
const kinds = { 'ordinary, day': (l: LowWater) => l.pools.length < 4 && !l.night, 'ordinary, dark': (l: LowWater) => l.pools.length < 4 && l.night, 'very low, day': (l: LowWater) => l.pools.length > 3 && !l.night, 'very low, dark': (l: LowWater) => l.pools.length > 3 && l.night };
for (const a of ANIMALS) {
  console.log(a.id.padEnd(12), Object.entries(kinds).map(([k, f]) => {
    const lows = LOWS.filter(f);
    let n = 0;
    for (let s = 1; s <= 10; s++) for (const l of lows) if (whoIsOut(ANIMALS, l, {}, s, POOL_ODDS).some((o) => o.id === a.id)) n++;
    return `${k} ${((100 * n) / lows.length / 10).toFixed(0).padStart(3)}%`;
  }).join('   '));
}
