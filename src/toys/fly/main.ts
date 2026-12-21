/**
 * The fly prototype's page (`fly.html`, decisions entry 136): wires the canvas, the touch, the sound and the panel
 * to the toy, as `src/main.tsx` does for the game. It shares the game's origin, so it must never touch the save:
 * no IndexedDB, no localStorage, no `Store`. The tuning lives in memory and is gone when the page closes.
 */
import { loadContent } from '../../content/loadBrowser';
import { GameAudio, vibrate } from '../../platform/audio';
import { makeRng } from '../../sim/rng';
import { drawToy } from './draw';
import { mountPanel } from './panel';
import { FlySound } from './sound';
import { FlyToy, type ToyHost } from './toy';

/** The toy's own version and the day it last changed: set both by hand with each change, so Andy can tell builds apart. */
const TOY_VERSION = '0.4.0';
const TOY_DATE = '20 December 2026';

/**
 * Which build of the toy this is: its version and date, and the hash Vite gave this file's chunk, which changes
 * only when the toy's code or what it imports changes. Nothing here changes with each build, so a push that leaves
 * the toy alone leaves the game's service worker alone too (decisions entry 136).
 */
function buildLabel(): string {
  const chunk = /fly-([\w-]+)\.js/.exec(import.meta.url)?.[1];
  return `v${TOY_VERSION} · ${TOY_DATE} · ${import.meta.env.DEV ? 'dev server' : `build ${chunk ?? '?'}`}`;
}

const content = loadContent();
const defaults = content.balance.fly;
if (!defaults) throw new Error('content/balance.json has no fly block');
const tuning = structuredClone(defaults);

const audio = new GameAudio();
const sound = new FlySound();
const host: ToyHost = {
  sfx(id) {
    switch (id) {
      case 'cast': audio.play('cast'); break;
      case 'land': sound.land(); break;
      case 'rise': sound.rise(); break;
      case 'sip': sound.sip(); break;
      case 'sipSmall': sound.sipSmall(); break;
      case 'hook': audio.play('hook'); break;
      case 'spook': audio.play('splash'); break;
      case 'jump': audio.play('jump'); break;
      case 'snap': audio.play('snap'); break;
      case 'catch': audio.play('catch'); break;
      case 'warn': audio.play('warn'); break;
      case 'lift': sound.lift(); break;
      case 'mend': sound.mend(); break;
    }
  },
  hiss: (level) => sound.hiss(level),
  reel: (speed, tension) => audio.reel(speed, tension),
  buzz: (pattern) => vibrate(pattern, true),
};
const seed = (crypto.getRandomValues(new Uint32Array(1))[0] || 1) >>> 0;
const toy = new FlyToy(content, tuning, host, makeRng(seed));

// The canvas fills the screen, at the device's pixel density as the game's engine draws.
const canvas = document.getElementById('pool') as HTMLCanvasElement;
const g = canvas.getContext('2d', { alpha: false })!;
let W = 1;
let H = 1;
const resize = () => {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  W = Math.max(1, r.width);
  H = Math.max(1, r.height);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
};
resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);

const pos = (e: PointerEvent): [number, number] => {
  const r = canvas.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  sound.unlock();
  canvas.setPointerCapture?.(e.pointerId);
  toy.pointerDown(...pos(e));
});
canvas.addEventListener('pointermove', (e) => toy.pointerMove(...pos(e)));
canvas.addEventListener('pointerup', (e) => toy.pointerUp(...pos(e)));
canvas.addEventListener('pointercancel', () => toy.cancelPointer());

// The flies, the hatch and the panel's corner.
const flies = document.getElementById('flies')!;
const flyBtns = tuning.flies.map((fl) => {
  const b = document.createElement('button');
  const name = document.createElement('b');
  name.textContent = fl.name;
  const note = document.createElement('small');
  note.textContent = fl.note;
  b.append(name, note);
  b.onclick = () => {
    toy.setFly(fl.id);
    paintFlies();
  };
  flies.append(b);
  return [fl.id, b] as const;
});
const paintFlies = () => flyBtns.forEach(([id, b]) => b.classList.toggle('on', toy.flyId === id));
paintFlies();

// The coach: what to do, in three lines, on every opening (nothing is kept between visits). A tap puts it away.
const coach = document.getElementById('coach')!;
coach.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  sound.unlock();
  coach.hidden = true;
});

const hatchChip = document.getElementById('hatch')!;
let hatchShown: boolean | null = null;
const panelRoot = document.getElementById('panel')!;
const panel = mountPanel(panelRoot, toy, tuning, defaults, buildLabel());
document.getElementById('gear')!.onclick = () => {
  toy.cancelPointer();
  if (panel.isOpen) panel.close();
  else panel.open();
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    audio.suspend();
    sound.suspend();
  } else {
    audio.resume();
    sound.resume();
  }
});
// iOS: no pinch zoom, no double-tap zoom, no long-press menu (as the game's page).
for (const type of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

let last = performance.now();
let tickIn = 0;
const frame = (ts: number) => {
  const dt = Math.min(0.05, Math.max(0, (ts - last) / 1000));
  last = ts;
  // The pool waits while the panel or the coach is open, so its counts are of fishing; it is drawn at the screen's
  // size all the same.
  toy.W = W;
  toy.H = H;
  if (!panel.isOpen && coach.hidden) toy.update(dt, W, H);
  else if (panel.isOpen) {
    host.hiss(0);
    tickIn -= dt;
    if (tickIn <= 0) {
      tickIn = 0.5;
      panel.tick();
    }
  }
  drawToy(toy, g);
  const hatch = toy.hatch();
  if (hatch !== hatchShown) {
    hatchShown = hatch;
    hatchChip.textContent = hatch ? 'Mayflies hatching' : 'No hatch';
    hatchChip.classList.toggle('on', hatch);
  }
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// For the console while testing, as `game` is on the game's page. In dev, `flyStep(seconds)` runs the pool and
// draws it without waiting for frames, for a browser pane that is hidden and so gets none (as the game's `T.fast`).
(window as unknown as { fly: FlyToy }).fly = toy;
if (import.meta.env.DEV) {
  (window as unknown as { flyStep: (s: number) => void }).flyStep = (s: number) => {
    for (let t = 0; t < s; t += 1 / 60) toy.update(1 / 60, W, H);
    drawToy(toy, g);
  };
}
