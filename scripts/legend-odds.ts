/**
 * How long a legend or a named fish takes to come, measured in the real fishing scene (decisions entry 146). A bot
 * plays `Fishing` in Node, nonstop, from the phone save in tests/fixtures/saves/, with his story there started
 * again. Each time he takes, that hunt is written down and the next begins. `npm run sim` cannot show this: it does
 * not see a lure leave his zone.
 *
 *   npm run legend-odds -- <legend id> <rig id> <ISO time> [--hours 10] [--seed 7] [--reel slow|mid|fast|held] [--power 1] [--miss 0] [--from 0]
 *
 * `--reel` is how a lure is worked: pulsed around that part of its speed band, or the button never let go. `--power`
 * is how full the cast is, `--miss` the share of strikes missed, and `--from` starts every hunt with that many casts
 * already counted. An hour of play takes about two seconds, so run separate cases side by side.
 */
import { readFileSync } from 'node:fs';
import { loadContentNode } from '../src/content/loadNode';
import type { GameAudio } from '../src/platform/audio';
import { Fishing } from '../src/scenes/fishing';
import { castRange, legendChance } from '../src/sim/catch';
import { castsToHook } from '../src/sim/legends';
import { makeRng } from '../src/sim/rng';
import { catchCtx, rigOf, sunAt } from '../src/state/actions';
import { legendRec } from '../src/state/legends';
import { decodeSave } from '../src/state/state';
import { Store } from '../src/state/store';

const args = process.argv.slice(2);
const opt = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const [legendId, rigId, when] = args;
const { content } = loadContentNode();
const leg = content.legendaries[legendId];
const preset = content.rigs[rigId];
if (!leg || !preset || !when) throw new Error('Usage: npm run legend-odds -- <legend id> <rig id> <ISO time> [--hours 10] [--seed 7] [--reel mid] [--power 1] [--miss 0] [--from 0]');
const hours = Number(opt('hours', '10'));
const reel = opt('reel', 'mid');
const from = Number(opt('from', '0'));
const { locationId, zone: zoneId } = leg.spawn;
const DT = 1 / 30;

Math.random = makeRng(Number(opt('seed', '7'))).next;
const t0 = Date.parse(when);
const s = decodeSave(readFileSync(new URL('../tests/fixtures/saves/v7-phone-rio-negro.txt', import.meta.url), 'utf8').trim(), t0);
s.rng = Math.floor(Math.random() * 2 ** 32);
s.settings.sound = false;
s.settings.haptics = false;
s.locationId = locationId;
for (const slot of ['rod', 'line', 'reel', 'hook', 'bait', 'lure', 'float', 'sinker'] as const) {
  const id = preset[slot] ?? null;
  s.rig[slot] = id;
  if (id) s.inventory[id] = 99999;
}
s.rig.method = preset.method === 'sight' ? (preset.lure ? 'lure' : 'bait') : preset.method;
s.legends[legendId] = { signs: {}, hooked: 0, lost: 0, landed: 0, heardAt: t0, casts: from };

// The clock runs with the frames and starts its hour again, so the time of day holds.
let frames = 0;
const store = new Store(s, { content, now: () => t0 + (Math.round(frames * DT * 1000) % 3_600_000), deviceTz: 'America/Belize' });
const hunts: { casts: number; minutes: number }[] = [];
let casts = 0;
let draws = 0;
let since = { casts: 0, frames: 0 };
const act = store.act.bind(store);
store.act = ((fn: (...a: unknown[]) => unknown, ...a: unknown[]) => {
  const before = store.state.legends[legendId];
  const out = (act as (f: unknown, ...x: unknown[]) => unknown)(fn, ...a);
  if (fn.name === 'beginCast') casts++;
  if ((store.state.legends[legendId].casts ?? 0) > (before.casts ?? 0)) draws++;
  return out;
}) as typeof store.act;
const audio = new Proxy({}, { get: () => () => {} }) as GameAudio;
const f = new Fishing(content.locations[locationId], 0.42, { store, audio, onPhase: () => {}, showReveal: () => {}, toast: () => {}, companionSay: () => {} });
const inner = f as unknown as { holding: boolean };

const band = s.rig.lure ? content.items[s.rig.lure].lure!.speedBand : [0, 1];
const pace = { slow: 0.2, mid: 0.5, fast: 0.85 }[reel];
const target = pace == null ? 9 : band[0] + (band[1] - band[0]) * pace;
// A lure is cast as far as it goes and fished home, unless told; bait is dropped in the middle of his zone.
const zones = f.zones;
const near = zones.find((z) => z.id === zoneId)!.minCastRange;
const far = Math.min(zones[zones.findIndex((z) => z.id === zoneId) + 1]?.minCastRange ?? 1, castRange(rigOf(s, content)!));
const reach = castRange(rigOf(s, content)!);
const power = Number(opt('power', s.rig.method === 'lure' ? '1' : String((near + far) / 2 / reach)));
const drag = 14 + power * 844 * 0.24 + (power >= 1 ? 50 : 0);
const missRate = Number(opt('miss', '0'));
let missing = false;
let landsAt = 0;
let worked = 0;
let biteAge = 0;
for (let i = 0; i < hours * 3600 * 30; i++) {
  biteAge = f.phase === 'bite' ? biteAge + 1 : 0;
  if (biteAge === 1) missing = Math.random() < missRate;
  if (f.bite?.legendaryId === legendId) {
    // He has taken: that hunt is over. Wind in, and start again with him as he was.
    hunts.push({ casts: casts - since.casts, minutes: ((frames - since.frames) * DT) / 60 });
    since = { casts, frames };
    f.reset();
    act((st) => {
      st.legends[legendId] = { signs: {}, hooked: 0, lost: 0, landed: 0, heardAt: t0, casts: from };
    });
  } else if (f.phase === 'idle') {
    f.pointerDown(195, 450);
    f.pointerMove(195, 450 + drag);
    f.pointerUp(195, 450 + drag);
  } else if (f.phase === 'bite' && biteAge > 10 && !missing) {
    f.pointerDown(100, 400);
    f.pointerUp(100, 400);
  } else if (f.phase === 'fight' && f.fight) {
    const want = !f.fight.jumping && f.fight.tension < 0.75;
    if (want && !inner.holding) f.pointerDown(100, 400);
    if (!want && inner.holding) f.pointerUp(100, 400);
  } else if (f.phase === 'retrieve') {
    landsAt = Math.max(landsAt, f.lure.d);
    if (f.zoneAt(f.lure.d).id === zoneId && f.lure.speed >= band[0] && f.lure.speed <= band[1]) worked += DT;
    const want = f.lure.speed < target;
    if (want && !inner.holding) f.pointerDown(100, 400);
    if (!want && inner.holding) f.pointerUp(100, 400);
  } else if (f.phase === 'reveal') f.afterReveal();
  frames++;
  f.update(DT, 390, 844);
}

const sun = sunAt(store.ctx(), locationId);
const c = catchCtx(store.state, store.ctx(), zoneId, s.rig.method)!;
const share = draws / casts;
const perCast = (hours * 60) / casts;
const at = (xs: number[], q: number): number => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))] ?? NaN;
/** Casts, and minutes of them, until this share of players have him, by his chance at each draw. */
const line = (part: number): string => {
  const n = castsToHook(leg, c, part, from) / share;
  return `${Math.round(n)} casts, ${(n * perCast).toFixed(0)} min`;
};
console.log(
  `${leg.name}, ${rigId}${s.rig.method === 'lure' ? `, ${reel}` : ''}, ${sun.phase} in month ${sun.local.month + 1}${from ? `, ${from} casts already counted` : ''}\n` +
    `  ${casts} casts in ${hours} h, ${(perCast * 60).toFixed(0)} s each${s.rig.method === 'lure' ? `; lands at ${landsAt.toFixed(2)}, worked ${(worked / casts).toFixed(1)} s a cast in his zone` : ''}\n` +
    `  his draws: ${(share * 100).toFixed(1)}% of casts, at ${(legendChance(leg, c, from) * 100).toFixed(3)}% for the first\n` +
    `  so half have him by ${line(0.5)}; nine in ten by ${line(0.9)}; 99 in 100 by ${line(0.99)}\n` +
    `  played out: ${hunts.length} hunts, half by ${at(hunts.map((h) => h.casts), 0.5)} casts and ${at(hunts.map((h) => h.minutes), 0.5).toFixed(1)} min, nine in ten by ${at(hunts.map((h) => h.casts), 0.9)} casts and ${at(hunts.map((h) => h.minutes), 0.9).toFixed(1)} min`,
);
