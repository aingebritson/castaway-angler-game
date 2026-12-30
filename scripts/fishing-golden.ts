/**
 * A fingerprint of the fishing scene (src/scenes/fishing/), for changes that should not change how it plays or
 * looks. A bot fishes twenty minutes at each of six places with the clock and the dice pinned, and the scene draws
 * every frame onto a canvas that keeps no pixels: each call and setting goes into a hash. Run it before a change
 * and after; any line that differs is a change in play (state, phases, toasts) or in drawing.
 *
 *   npm run golden > before.txt   …change…   npm run golden | diff before.txt -
 */
import { loadContentNode } from '../src/content/loadNode';
import type { GameAudio } from '../src/platform/audio';
import { Fishing } from '../src/scenes/fishing';
import { type Light, lightFor } from '../src/scenes/light';
import { makeRng } from '../src/sim/rng';
import { sunAt } from '../src/state/actions';
import { newGame } from '../src/state/state';
import { Store } from '../src/state/store';

const { content } = loadContentNode();
const MINUTES = 20;
const W = 390;
const H = 844;
const PLACES: Record<string, [rigId: string, locationId: string, at: string]> = {
  island: ['starter', 'rocky-point', '2027-02-01T21:00:00Z'],
  cayes: ['arrival', 'town-pier', '2027-07-16T14:00:00Z'],
  lure: ['angler-lure', 'the-cut', '2027-07-16T22:30:00Z'],
  river: ['river-arrival', 'mariua-waterfront', '2027-10-15T13:00:00Z'],
  alaska: ['alaska-arrival', 'the-spit', '2027-06-20T18:00:00Z'],
  night: ['arrival', 'town-pier', '2027-07-17T04:00:00Z'],
};

/**
 * Top-level save fields added since the fingerprint was first taken, and still empty after twenty minutes at these
 * places: left out of the state's hash, so that a field nothing here uses does not read as a change in play. One of
 * them filling up shows as a line of its own.
 */
const SINCE = ['boards', 'ownList'];

let hash = 0x811c9dc5;
let calls = 0;
const feed = (str: string) => {
  for (let i = 0; i < str.length; i++) hash = Math.imul(hash ^ str.charCodeAt(i), 0x01000193);
};
const fnv = (str: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16);
};
const val = (v: unknown): string => ((typeof v === 'object' || typeof v === 'function') && v !== null ? ((v as { tag?: string }).tag ?? '[o]') : String(v));

/** A canvas context that keeps no pixels: every call and every property set goes into the running hash. */
function recorder(): CanvasRenderingContext2D {
  const init: Record<string, unknown> = {
    globalAlpha: 1, lineWidth: 1, font: '10px sans-serif', fillStyle: '#000000', strokeStyle: '#000000', globalCompositeOperation: 'source-over',
    textAlign: 'start', textBaseline: 'alphabetic', lineCap: 'butt', lineJoin: 'miter', filter: 'none', shadowBlur: 0, shadowColor: 'rgba(0,0,0,0)',
    shadowOffsetX: 0, shadowOffsetY: 0, imageSmoothingEnabled: true, lineDashOffset: 0, miterLimit: 10,
  };
  let props = { ...init };
  const stack: Record<string, unknown>[] = [];
  let made = 0;
  const gradient = () => {
    const tag = `[g${made++}]`;
    return { tag, addColorStop: (o: number, c: string) => feed(`${tag}stop${o},${c};`) };
  };
  return new Proxy({} as CanvasRenderingContext2D, {
    get(_, k: string) {
      if (k in props) return props[k];
      if (k === 'canvas') return { width: W, height: H };
      if (k === 'save') return () => { feed('save;'); stack.push({ ...props }); };
      if (k === 'restore') return () => { feed('restore;'); props = stack.pop() ?? props; };
      if (k === 'measureText') return (t: string) => { feed(`measure${t};`); return { width: t.length * 6.5, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }; };
      return (...a: unknown[]) => {
        feed(`${k}(${a.map(val).join(',')});`);
        calls++;
        return k.startsWith('create') ? gradient() : undefined;
      };
    },
    set(_, k: string, v) {
      feed(`${k}=${val(v)};`);
      props[k] = v;
      return true;
    },
  });
}

const audio = new Proxy({}, { get: () => () => {} }) as GameAudio;

for (const [name, [rigId, locationId, at]] of Object.entries(PLACES)) {
  // The scene seeds its own dice from Math.random when it is made.
  Math.random = makeRng(7).next;
  hash = 0x811c9dc5;
  calls = 0;
  const t0 = Date.parse(at);
  let frames = 0;
  const s = newGame(3, t0);
  const rig = content.rigs[rigId];
  for (const slot of ['rod', 'line', 'reel', 'hook', 'bait', 'lure', 'float', 'sinker'] as const) {
    const id = rig[slot];
    if (id) s.inventory[id] = slot === 'bait' ? 400 : ['hook', 'lure', 'float', 'sinker', 'line'].includes(slot) ? 60 : 1;
  }
  s.rig = { rod: rig.rod ?? null, line: rig.line ?? null, reel: rig.reel ?? null, hook: rig.hook ?? null, bait: rig.bait ?? null, lure: rig.lure ?? null, float: rig.float ?? null, sinker: rig.sinker ?? null, method: rig.method === 'sight' ? (rig.lure ? 'lure' : 'bait') : rig.method };
  Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true });
  s.locationId = locationId;
  s.visited[locationId] = true;
  s.settings.sound = false;
  s.settings.haptics = false;
  const store = new Store(s, { content, now: () => t0 + Math.round((frames * 1000) / 30), deviceTz: 'America/Belize' });
  const phases: string[] = [];
  const said: string[] = [];
  let reveals = 0;
  const f = new Fishing(content.locations[locationId], 0.42, {
    store, audio,
    onPhase: (p) => phases.push(p),
    showReveal: () => reveals++,
    toast: (t) => said.push(t),
    companionSay: (p, t) => said.push(`${p}:${t}`),
  });
  const st = f as unknown as { fight: null | { jumping: boolean; tension: number }; holding: boolean; lure: { speed: number } };
  const g = recorder();
  let L: Light = lightFor(sunAt(store.ctx(), locationId), false);
  for (let i = 0; i < MINUTES * 60 * 30; i++) {
    // The bot: casts while idle (a little to either side), strikes most bites, holds while the line is slack, reels a lure slowly.
    if (f.phase === 'idle') {
      f.pointerDown(190, 450);
      f.pointerMove(190 + (i % 7) * 9 - 27, 600);
      f.pointerUp(190, 600);
    } else if (f.phase === 'bite') {
      if (i % 5) {
        f.pointerDown(100, 100);
        f.pointerUp(100, 100);
      }
    } else if (f.phase === 'fight' && st.fight) {
      const want = st.fight.jumping || st.fight.tension < 0.7;
      if (want && !st.holding) {
        f.pointerDown(100, 100);
        f.pointerMove(100 + (i % 11) * 6, 100);
      }
      if (!want && st.holding) f.pointerUp(100, 100);
    } else if (f.phase === 'retrieve') {
      const want = st.lure.speed < 0.5;
      if (want && !st.holding) f.pointerDown(100, 100);
      if (!want && st.holding) f.pointerUp(100, 100);
    } else if (f.phase === 'reveal') f.afterReveal();
    frames++;
    f.update(1 / 30, W, H);
    if (i % 60 === 0) L = lightFor(sunAt(store.ctx(), locationId), false);
    f.drawWater(g, L);
    f.drawOver(g, L);
  }
  const st2 = store.state.stats;
  const saved = JSON.stringify(store.state, (k, v) => (SINCE.includes(k) ? undefined : v));
  console.log(
    `${name.padEnd(7)} state ${fnv(saved)}  phases ${phases.length} ${fnv(phases.join())}  said ${said.length} ${fnv(said.join('|'))}` +
      `  caught ${st2.catches} lost ${st2.lost} reveals ${reveals}  drawing ${(hash >>> 0).toString(16)} (${calls} calls)`,
  );
  const filled = SINCE.filter((k) => Object.keys((store.state as unknown as Record<string, object>)[k]).length);
  if (filled.length) console.log(`${name.padEnd(7)} also saved ${filled.join(', ')}`);
}
