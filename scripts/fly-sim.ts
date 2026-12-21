/**
 * The fly prototype's check (decisions entry 136, docs/FLY-PROTOTYPE.md): three simulated anglers who cast alike
 * and differ only in their mending fish the toy's pool through the pure drift model, with the hatch on, with it
 * off, and on its cycle. Each strikes every rise as a person does, a moment after the trout starts up. Prints rises
 * per ten casts and the rest per ten casts, the share of rises hooked (and what round one's strike rule made of the
 * same taps), then how the light rig's fights go for the game's fight bot.
 *
 *   npm run fly:sim              (add --casts 20000 or --seed 7)
 */
import { loadContentNode } from '../src/content/loadNode';
import { MENDERS, type DriftCounts, type StrikeRule, hookedTrout, simulateSession } from '../src/sim/drift';
import { simulateFight } from '../src/sim/fight';
import { makeRng } from '../src/sim/rng';

const arg = (name: string, d: number): number => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : d;
};
const casts = arg('casts', 6000);
const seed = arg('seed', 1);

const { content } = loadContentNode();
const f = content.balance.fly;
if (!f) throw new Error('balance.json has no fly block');

const per10 = (n: number, c: DriftCounts) => ((10 * n) / Math.max(1, c.casts)).toFixed(1).padStart(5);
const pct = (n: number, c: DriftCounts) => `${Math.round((100 * n) / Math.max(1, c.drifts))}%`.padStart(5);

const ofRises = (n: number, c: DriftCounts) => `${Math.round((100 * n) / Math.max(1, c.rises))}%`.padStart(5);

console.log(`Fly prototype: ${casts} casts each, seed ${seed}. Per ten casts, except clean drifts and the share of rises hooked.`);
console.log('Every rise is struck by a human striker: a tap 0.2 to 0.6 s after the trout starts up.');
console.log('');
console.log('hatch   mender      rises  refusals  spooks  mends  clean  rises/10min  hooked  of rises');
const row = (label: string, who: string, c: DriftCounts) => {
  const perTen = ((c.rises / c.seconds) * 600).toFixed(1).padStart(6);
  console.log(`${label.padEnd(7)} ${who.padEnd(10)} ${per10(c.rises, c)} ${per10(c.refusals, c).padStart(9)} ${per10(c.spooks, c).padStart(7)} ${per10(c.mends, c).padStart(6)} ${pct(c.clean, c).padStart(6)} ${perTen.padStart(12)} ${per10(c.hooks, c).padStart(7)} ${ofRises(c.hooks, c).padStart(9)}`);
};
for (const hatch of [true, false, 'cycle'] as const) {
  for (const who of MENDERS) row(hatch === 'cycle' ? 'cycle' : hatch ? 'on' : 'off', who, simulateSession(f, who, { casts, hatch, rng: makeRng(seed) }));
}

// The same thumb under round one's rule: a window from half a second after the take, 0.9 s long.
const roundOne: StrikeRule = (_up, held) => (held === null || held < 0.5 ? 'early' : held <= 1.4 ? 'hooked' : 'late');
const old = simulateSession(f, 'sometimes', { casts, hatch: true, rng: makeRng(seed), strike: roundOne });
console.log('');
console.log(`Round one's strike rule, the same human striker (hatch on, mends sometimes): hooked ${ofRises(old.hooks, old).trim()} of rises, too quick ${ofRises(old.early, old).trim()}.`);

// The fight on the light rig, fought by the game's own bot.
const species = content.species[f.speciesId];
const rng = makeRng(seed);
const fights = 2000;
const out: Record<string, number> = {};
let secs = 0;
let over = 0;
for (let i = 0; i < fights; i++) {
  const t = hookedTrout(species, f, content.balance, rng);
  if (t.ratio > 1) over++;
  const r = simulateFight({ species, ratio: t.ratio, startDist: 0.5, capacity: f.rig.capacity }, rng, content.balance);
  out[r.outcome] = (out[r.outcome] ?? 0) + 1;
  secs += r.seconds;
}
console.log('');
console.log(`Light rig (power ${f.rig.power}, spool ${f.rig.capacity}) against ${fights} ${species.commonName.toLowerCase()}s, fought by the game's bot:`);
console.log(`  ${Object.entries(out).map(([k, v]) => `${k} ${Math.round((100 * v) / fights)}%`).join(', ')}; ${Math.round((100 * over) / fights)}% pull harder than the rig; ${(secs / fights).toFixed(1)} s a fight`);
