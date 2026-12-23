/**
 * How long someone who plays an hour a day, always at the same time, can go
 * without seeing each of the four waters at Cooktown:
 *
 *   npx tsx scripts/tide-waits.ts [year]
 *
 * It compares three ways of reading the water: the real tide against its own
 * high and low (what the trial does), the same with only the twice-a-day part
 * of the tide, and the real tide against fixed depths.
 */
import { WATER, type WaterLevel } from '../src/content/schema';
import { COOKTOWN_TIDE, longestWaits, tideHeight, tideRate, tideReader, tideTurns, type TideFigures, type Waits } from '../src/sim/tide';

const HOUR = 3600e3, DAY = 24 * HOUR;
const year = Number(process.argv[2] ?? 2027);
/** Midnight on 1 January in Queensland, which keeps one clock all year. */
const from = Date.UTC(year, 0, 1) - 10 * HOUR;

const twice: TideFigures = { ...COOKTOWN_TIDE, waves: COOKTOWN_TIDE.waves.filter((w) => w.wave.endsWith('2')) };
const fixed = (low: number, high: number) => (at: number): WaterLevel => {
  const m = tideHeight(COOKTOWN_TIDE, at);
  return m <= low ? 'low' : m >= high ? 'high' : tideRate(COOKTOWN_TIDE, at) > 0 ? 'rising' : 'falling';
};
const reader = (f: TideFigures) => { const read = tideReader(f); return (at: number) => read(at).state; };

function print(name: string, all: Waits[], days: number): void {
  console.log(`\n${name}`);
  for (const s of WATER) {
    const d = all.map((w) => w.days[s]);
    const sorted = [...d].sort((a, b) => a - b);
    const top = sorted[23];
    console.log(`  ${s.padEnd(8)} typical hour ${String(sorted[12]).padStart(3)} days, worst ${top >= days ? 'never' : `${top} days`} (at ${d.indexOf(top)}:00), hours over 31 days: ${d.filter((x) => x > 31).length}`);
    console.log(`           by start hour: ${d.join(' ')}`);
  }
}

const days = 365;
print(`The real tide, against its own high and low (${year})`, longestWaits(reader(COOKTOWN_TIDE), from, days), days);
print('Only its twice-a-day part, against its own high and low', longestWaits(reader(twice), from, days), days);
print('The real tide, dry below 0.75 m and covered above 2.45 m', longestWaits(fixed(0.75, 2.45), from, days), days);

const real = tideTurns(COOKTOWN_TIDE, from, from + days * DAY);
const off = tideTurns(twice, from, from + days * DAY).map((t) => Math.min(...real.filter((r) => r.high === t.high).map((r) => Math.abs(r.at - t.at))) / 60e3).sort((a, b) => a - b);
console.log(`\nWith only the twice-a-day part, highs and lows are typically ${off[off.length >> 1].toFixed(0)} minutes from the real ones, and one in ten is over ${off[Math.floor(off.length * 0.9)].toFixed(0)}.`);
