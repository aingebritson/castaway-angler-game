/**
 * How often a predator takes the fish, with a warning and without, measured in the real fishing scene (decisions
 * entry 196). A bot plays `Fishing` in Node and writes down how long every fish is on the line; what a predator would
 * take of them then follows from its `perS`, so one run answers for any warning. A second, shorter run turns the
 * predators up tenfold and plays the warning out, to check the sum against the scene.
 *
 *   npm run thief-odds -- <place id> <rig id> [--warn 6] [--mult 2] [--target 58] [--hours 6] [--seed 7] [--hold 0.75]
 *
 * `--mult` is how many times as often a predator comes when it gives warning, `--target` the loss to aim for (one catch
 * in so many, or what no warning costs), and `--hold` how hard the line is worked: the strain at which the bot lets go. An hour of play takes about two seconds, so run places side by side.
 *
 * The reef's places are not in content yet. Until they are, they are put together here, in memory, from the drafts in
 * research/great-barrier-reef/: delete `withDrafts` along with those.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { type Content, assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import type { Taker } from '../src/content/schema';
import type { GameAudio } from '../src/platform/audio';
import { Fishing } from '../src/scenes/fishing';
import { castRange } from '../src/sim/catch';
import { makeRng } from '../src/sim/rng';
import { COOKTOWN_TIDE } from '../src/sim/tide';
import { rigOf } from '../src/state/actions';
import { newGame } from '../src/state/state';
import { Store } from '../src/state/store';
import { zonesNow } from '../src/state/travel';

/* eslint-disable @typescript-eslint/no-explicit-any */
function withDrafts(): Content {
  const raw = structuredClone(readContentFiles()) as Record<string, any>;
  const dir = new URL('../research/great-barrier-reef/', import.meta.url);
  const read = (f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  if (existsSync(new URL('fishing-numbers.json', dir)) && !raw['regions.json'].some((r: any) => r.id === 'great-barrier-reef')) {
    const n = read('fishing-numbers.json');
    const sources = [{ title: 'Draft', url: 'https://example.org/', accessed: '2026-12-30', supports: 'see research/' }];
    const model = raw['locations/belize-cayes.json'].find((l: any) => l.id === 'patch-reef');
    raw['regions.json'].push({ ...raw['regions.json'].find((r: any) => r.id === 'rio-negro'), id: 'great-barrier-reef', order: 4, water: undefined, waterNotes: undefined, tide: { ...COOKTOWN_TIDE, from: new Date(COOKTOWN_TIDE.from).toISOString(), sources } });
    raw['species/draft.json'] = read('records/species/great-barrier-reef.json').map((s: any) => (n.stamina[s.id] ? { ...s, fight: { ...s.fight, stamina: n.stamina[s.id] } } : s));
    raw['rumours.json'].push(...read('records/rumours.json'));
    raw['locations/draft.json'] = n.places.map((p: any) => ({
      ...model, id: p.id, name: p.id, regionId: 'great-barrier-reef', kind: 'spot', lat: -15.46, lon: 145.25, tz: 'Australia/Brisbane', unlock: [], tide: undefined,
      zones: p.zones.map((z: any) => ({ junkRate: 0, junkTable: model.zones[0].junkTable, name: z.id, blurb: 'Draft.', ...z })),
      sightZones: p.sightZones, events: p.events.map((e: any) => ({ ...e, first: 'A draft of something on the water.', sources })), takers: p.takers.map((t: any) => ({ ...t, sources })),
      scene: { ...model.scene, hotspots: [], zoneBackgrounds: undefined, backgrounds: undefined, openWater: undefined },
    }));
    for (const f of readdirSync(new URL('records/occurrences/', dir))) {
      raw[`occurrences/draft-${f}`] = read(`records/occurrences/${f}`).flatMap((o: any) => {
        const change = n.bites[o.locationId]?.[o.speciesId];
        return (Array.isArray(change) ? change : [change ?? {}]).map((c: any) => ({ ...o, ...c }));
      });
    }
  }
  const { content, issues } = assembleContent(raw as never);
  const real = issues.errors.filter((e) => !/draft|sources|region great-barrier-reef|art|remark/.test(e));
  if (real.length) console.warn(`${real.length} complaints about the drafts, the first: ${real[0]}`);
  return content;
}

const args = process.argv.slice(2);
const opt = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const [placeId, rigId] = args;
const content = withDrafts();
const loc = content.locations[placeId];
const preset = content.rigs[rigId];
if (!loc?.takers.length || !preset) throw new Error(`Usage: npm run thief-odds -- <place id> <rig id> [--warn 6] [--mult 2] [--target 58] [--hours 6]\nPlaces: ${Object.values(content.locations).filter((l) => l.takers.length).map((l) => l.id).join(', ')}`);
const warn = Number(opt('warn', '6'));
const mult = Number(opt('mult', '2'));
const hours = Number(opt('hours', '6'));
const holdTo = Number(opt('hold', '0.75'));
const DT = 1 / 30;
const YEAR = Date.UTC(2027, 0, 1);

interface Caught { fight: number; landing: number; takers: Taker[] }
interface Played { landed: Caught[]; lost: number; taken: number; escaped: number }

/** Play this many hours, moving to another hour of another day every twenty minutes. */
function play(hoursOf: number, takers: (t: Taker) => Taker, seed: number): Played {
  const dice = makeRng(seed);
  Math.random = dice.next;
  const s = newGame(seed, YEAR);
  Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true, hasRod: true });
  Object.assign(s.settings, { sound: false, haptics: false });
  s.inventory.lantern = 1;
  s.stats.casts = 100;
  s.locationId = placeId;
  s.visited[placeId] = true;
  for (const slot of ['rod', 'line', 'reel', 'hook', 'bait', 'lure', 'float', 'sinker'] as const) {
    const id = preset[slot] ?? null;
    s.rig[slot] = id;
    if (id) s.inventory[id] = 99999;
  }
  s.rig.method = preset.method === 'sight' ? (preset.lure ? 'lure' : 'bait') : preset.method;
  let t0 = YEAR;
  let frames = 0;
  const store = new Store(s, { content, now: () => t0 + frames * DT * 1000, deviceTz: 'Australia/Brisbane' });
  const hunts = new Set(loc.takers.flatMap((t) => t.zones));
  const here = { ...loc, takers: loc.takers.map(takers) };
  const out: Played = { landed: [], lost: 0, taken: 0, escaped: 0 };
  const audio = new Proxy({}, { get: () => () => {} }) as GameAudio;
  const reach = castRange(rigOf(s, content)!);
  for (let chunk = 0; chunk < hoursOf * 3; chunk++) {
    t0 = YEAR + dice.next() * 365 * 24 * 3600e3;
    frames = 0;
    const zones = zonesNow(store.ctx(), placeId, store.state);
    // Bait goes where the predators are: that is the water they are counted in.
    const fair = zones.filter((z) => z.cast && hunts.has(z.id) && z.minCastRange < reach);
    if (!fair.length) continue;
    let shown = false;
    const f = new Fishing({ ...here, zones }, 0.3, { store, audio, onPhase: () => {}, showReveal: () => { shown = true; }, toast: () => {}, companionSay: () => {} });
    const inner = f as unknown as { holding: boolean; takers: Taker[] };
    f.update(DT, 390, 844);
    let on: Caught | null = null;
    let biteAge = 0;
    let was = '';
    let chased = false;
    for (; frames < 1200 * 30; frames++) {
      biteAge = f.phase === 'bite' ? biteAge + 1 : 0;
      if (f.phase === 'idle') {
        const z = fair[Math.floor(dice.next() * fair.length)];
        const end = Math.min(reach, zones.find((x) => x.minCastRange > z.minCastRange)?.minCastRange ?? 1);
        const power = (z.minCastRange + (end - z.minCastRange) * (0.1 + 0.8 * dice.next())) / reach;
        const drag = 14 + power * 844 * 0.24;
        f.pointerDown(195, 450);
        f.pointerMove(195, 450 + drag);
        f.pointerUp(195, 450 + drag);
      } else if (f.phase === 'bite' && biteAge > 10) {
        f.pointerDown(100, 400);
        f.pointerUp(100, 400);
      } else if (f.phase === 'fight' && f.fight) {
        const want = !f.fight.jumping && f.fight.tension < holdTo;
        if (want && !inner.holding) f.pointerDown(100, 400);
        if (!want && inner.holding) f.pointerUp(100, 400);
      } else if (f.phase === 'reveal') f.afterReveal();
      f.update(DT, 390, 844);
      if ((f.phase === 'fight' || f.phase === 'landing') && was !== f.phase && !on) on = { fight: 0, landing: 0, takers: [...inner.takers] };
      chased ||= !!f.chase;
      if (on && f.phase === 'fight') on.fight += DT;
      if (on && f.phase === 'landing') on.landing += DT;
      if (on && f.phase !== 'fight' && f.phase !== 'landing') {
        if (f.taken) out.taken++;
        else if (shown) {
          out.landed.push(on);
          if (chased) out.escaped++;
        } else out.lost++;
        on = null;
        shown = chased = false;
      }
      was = f.phase;
    }
    f.reset();
  }
  return out;
}

/** What predators would take of these fish, out of all of them; coming `m` times as often, with `w` seconds of warning or none. */
const share = (fish: Caught[], m: number, w: number | null): number =>
  fish.reduce((a, c) => a + 1 - c.takers.reduce((q, t) => q * (1 - Math.min(1, t.perS * m)) ** (w == null ? c.fight + c.landing : Math.max(0, c.fight - w)), 1), 0) / fish.length;
/** How many of them something would come up behind. */
const comes = (fish: Caught[], m: number): number => fish.reduce((a, c) => a + 1 - c.takers.reduce((q, t) => q * (1 - Math.min(1, t.perS * m)) ** c.fight, 1), 0) / fish.length;

// Predators that never come: every fish is played out, and what hunts it is written down with its own rate.
const quiet = play(hours, (t) => ({ ...t, perS: 1e-12 }), Number(opt('seed', '7')));
const rate = new Map(loc.takers.map((t) => [t.speciesId, t.perS]));
const fish = quiet.landed.map((c) => ({ ...c, takers: c.takers.map((t) => ({ ...t, perS: rate.get(t.speciesId)! })) }));
const secs = fish.map((c) => c.fight).sort((a, b) => a - b);
const one = (p: number) => (p > 0 ? `1 in ${(1 / p).toFixed(0)}` : 'none');
const today = share(fish, 1, null);
const target = opt('target', '') ? 1 / Number(opt('target', '')) : today;
/** How many times as often one has to come for the losses to be the ones wanted; no more than one a second. */
const rateFor = (w: number): number => {
  let lo = 0.01, hi = 1 / Math.max(...rate.values());
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (share(fish, m, w) < target) lo = m; else hi = m; }
  return lo;
};
const perS = (m: number) => [...rate.values()].map((r) => (r * m).toFixed(4)).join(' and ');
const beaten = (m: number, w: number) => `${(100 * (1 - share(fish, m, w) / comes(fish, m))).toFixed(0)}% beaten`;

// The check: the same water with predators ten times as keen, played with the warning.
const loud = 10;
const played = play(hours / 3, (t) => ({ ...t, perS: Math.min(0.9, t.perS * loud), warnS: warn }), Number(opt('seed', '7')) + 1);
const tried = played.landed.length + played.taken;

console.log(
  `${loc.name}, ${rigId}, line let go at ${holdTo}: ${loc.takers.map((t) => `${t.speciesId} at ${t.perS} a second`).join(', ')}\n` +
    `  ${fish.length} fish landed in ${hours} h and ${quiet.lost} lost; ${((100 * fish.filter((c) => c.takers.length).length) / fish.length).toFixed(0)}% of the landed are hunted; half the fights are under ${secs[Math.floor(secs.length / 2)].toFixed(1)} s, and ${((100 * secs.filter((x) => x > warn).length) / secs.length).toFixed(0)}% over ${warn}\n` +
    `  no warning, as now: ${one(today)} taken\n` +
    `  ${warn} s of warning, ${mult} times as often: ${one(share(fish, mult, warn))} taken; one comes for ${one(comes(fish, mult))}, ${beaten(mult, warn)}\n` +
    `  to lose ${one(target)}${target === today ? ', as now' : ''}:\n` +
    [2, 3, 4, warn].filter((w, i, all) => all.indexOf(w) === i).sort((x, y) => x - y).map((w) => {
      const m = rateFor(w);
      return `    ${w} s of warning: perS ${perS(m)} (${m.toFixed(1)} times); one comes for ${one(comes(fish, m))}, ${beaten(m, w)}\n`;
    }).join('') +
    `  played out at ${loud} times the rate: ${played.taken} of ${tried} taken (${((100 * played.taken) / tried).toFixed(1)}%), where the sum gives ${(100 * share(fish, loud, warn)).toFixed(1)}%; ${played.escaped} came and were beaten (${((100 * played.escaped) / tried).toFixed(1)}%, the sum ${(100 * (comes(fish, loud) - share(fish, loud, warn))).toFixed(1)}%)`,
);
