/**
 * The tide trial's page (`tide.html`, decisions entries 143 and 145): wires the canvas, the touch, the sound and the
 * buttons to the trial, as `src/main.tsx` does for the game, and the close look into a pool with its notebook. It
 * shares the game's origin, so it must never touch the save: no IndexedDB, no localStorage, no `Store`. Nothing here
 * outlives the page, the notebook included.
 */
import { loadContent } from '../../content/loadBrowser';
import { assetUrl, loadManifest } from '../../platform/assets';
import { GameAudio, type Sfx } from '../../platform/audio';
import { systemClock } from '../../platform/clock';
import { Engine } from '../../scenes/engine';
import type { FishPhase } from '../../scenes/fishing';
import type { Light } from '../../scenes/light';
import { formatLength } from '../../sim/catch';
import { clamp } from '../../sim/rng';
import type { Reveal } from '../../state/actions';
import { ANIMALS, type Animal, type PoolId, animal, likeliest } from './animals';
import { paintFlat } from './draw';
import { flatFishing } from './fishing';
import { PoolPainter } from './poolArt';
import { sketch } from './sketch';
import { PLACE, Trial } from './trial';

/** The trial's own version and the day it last changed, set by hand with each change, so Andy can tell builds apart. */
const VERSION = '0.2.0';
const CHANGED = '25 December 2026';

const el = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const put = (e: HTMLElement, text: string) => { if (e.textContent !== text) e.textContent = text; };
const audio = new GameAudio();
let engine: Engine | null = null;

// ---------- what the player reads ----------

const says = el('says');
function say(text: string, glyph?: string, seconds = 3.6): void {
  const d = document.createElement('div');
  d.textContent = glyph ? `${glyph} ${text}` : text;
  says.append(d);
  while (says.children.length > 2) says.firstElementChild!.remove();
  setTimeout(() => d.classList.add('gone'), seconds * 1000);
  setTimeout(() => d.remove(), seconds * 1000 + 500);
}

const trial = new Trial({
  content: loadContent(),
  now: () => systemClock.now(),
  seed: (crypto.getRandomValues(new Uint32Array(1))[0] || 1) >>> 0,
  phase: () => engine?.fishing?.phase ?? 'idle',
  onEvents(events) {
    for (const e of events) {
      if (e.type === 'toast') say(e.text, e.glyph);
      else if (e.type === 'sfx') audio.play(e.id as Sfx);
    }
  },
});
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
trial.still = calm.matches;
calm.addEventListener('change', () => { trial.still = calm.matches; });

const card = el('catch');
function show(r: Reveal): void {
  const sp = trial.store.content.species[r.speciesId];
  const pic = el<HTMLImageElement>('pic');
  const url = assetUrl(`specimen/${sp.id}`);
  pic.hidden = !url;
  if (url) pic.src = url;
  el('name').textContent = sp.commonName;
  el('size').textContent = formatLength(r.lengthCm);
  card.hidden = false;
}
el('free').onclick = () => {
  card.hidden = true;
  audio.play('release');
  engine?.fishing?.afterReveal();
};

// ---------- the pools ----------

const water = el<HTMLCanvasElement>('pool');
const paper = water.getContext('2d')!;
let painter: PoolPainter | null = null;
/** Said once each, the first time they are true. */
const told = new Set<string>();
const once = (id: string, text: string): void => { if (!told.has(id)) { told.add(id); say(text, undefined, 5); } };

/** Look into the pool that was tapped, or say why not. */
function crouch(pool: PoolId | 'puddle'): void {
  audio.play('tap');
  if (!trial.low) return say(`The pools are under water. They are bare at ${trial.clock(trial.tide().nextLow.at)}.`);
  if (pool === 'puddle') return say('Only a puddle, with nobody in it. Try one of the bigger pools.');
  if (!trial.look(pool)) return;
  says.replaceChildren();
  fitPool();
  document.body.classList.add('look');
}

function fitPool(): void {
  const look = trial.looking;
  if (!look) return;
  // Shown before it is measured: a canvas that is not laid out has no size.
  water.hidden = false;
  const r = water.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  water.width = Math.round(r.width * dpr);
  water.height = Math.round(r.height * dpr);
  painter = new PoolPainter(look, r.width, r.height, dpr);
}
window.addEventListener('resize', fitPool);

function standUp(): void {
  audio.play('tap');
  const moved = trial.stand();
  water.hidden = true;
  painter = null;
  document.body.classList.remove('look');
  if (moved) say('The water has moved on while you looked.');
  else if (trial.found === ANIMALS.length) once('all', 'That is all twelve in the notebook.');
  else if (trial.out.length && !trial.bare.some((p) => trial.unmet(p))) say('That is everyone out at this low. Others will be out at the next one.', undefined, 5);
}
el('stand').onclick = standUp;

/** One finger on the pool. A tap on an animal in sight always draws it; only a drag moves you. */
const spot = (e: PointerEvent): [number, number, number] => [e.pointerId, e.clientX, e.clientY];
water.addEventListener('pointerdown', (e) => { e.preventDefault(); water.setPointerCapture?.(e.pointerId); trial.looking?.down(...spot(e)); });
water.addEventListener('pointermove', (e) => trial.looking?.move(...spot(e)));
water.addEventListener('pointerup', (e) => {
  const r = trial.looking?.up(...spot(e));
  if (r) draw(r.a);
});
water.addEventListener('pointercancel', () => trial.looking?.cancel());

/** The page the drawing is made on, and how long it has been open. */
const page = el('drawing');
let sketching: { a: Animal; t: number } | null = null;
function draw(a: Animal): void {
  const fresh = trial.draw(a.id);
  audio.play(fresh ? 'page' : 'tap');
  openPage(a, fresh ? `New in your notebook: ${trial.found} of ${ANIMALS.length}` : 'Already in your notebook', fresh);
}
function openPage(a: Animal, where: string, fresh: boolean): void {
  put(el('animal'), a.name);
  put(el('line'), a.line);
  put(el('count'), where);
  put(el('done'), book.hidden ? 'Back to the pool' : 'Back to the notebook');
  sketching = { a, t: fresh ? 0 : 9 };
  page.hidden = false;
  drawOn(0);
}
/** The outline goes down first, then the colour. */
function drawOn(dt: number): void {
  if (!sketching) return;
  const was = sketching.t;
  sketching.t += dt;
  if (was < 2 || dt === 0) sketch(el<HTMLCanvasElement>('sketch'), sketching.a, clamp(sketching.t / 0.8, 0, 1), clamp((sketching.t - 0.6) / 0.8, 0, 1));
}
const closePage = () => { page.hidden = true; sketching = null; };
el('done').onclick = closePage;
// A tap beside the card closes it too, but not one that lands as it opens.
page.addEventListener('click', (e) => { if (e.target === page && (sketching?.t ?? 9) > 0.5) closePage(); });

// ---------- the notebook ----------

const book = el('book');
function openBook(): void {
  audio.play('page');
  put(el('found'), `${trial.found} of ${ANIMALS.length}`);
  put(el('about'), `${trial.found < ANIMALS.length ? 'A blank says where that animal is likeliest, but any of them can turn up anywhere.' : 'You have found everybody.'} The notebook is forgotten when you close this page.`);
  el('blanks').replaceChildren(...ANIMALS.map((a) => {
    const b = document.createElement('button');
    if (a.id in trial.drawn) {
      const c = document.createElement('canvas');
      c.width = 220;
      c.height = 150;
      sketch(c, a);
      const name = document.createElement('span');
      name.textContent = a.name;
      b.append(c, name);
      b.onclick = () => openPage(animal(a.id), 'In your notebook', false);
    } else {
      b.className = 'blank';
      b.disabled = true;
      const mark = document.createElement('i'), where = document.createElement('span');
      mark.textContent = '?';
      where.textContent = likeliest(a);
      b.append(mark, where);
    }
    return b;
  }));
  book.hidden = false;
}
for (const id of ['notes', 'notes2']) el(id).onclick = openBook;
el('shut').onclick = () => { audio.play('tap'); book.hidden = true; };

// ---------- the scene ----------

const canvas = el<HTMLCanvasElement>('flat');
const hello = el('hello');
let lastT = 0;
let light: Light | null = null;
engine = new Engine(canvas, trial.store, audio, {
  onPhase: (p: FishPhase) => document.body.classList.toggle('out', p !== 'idle' && p !== 'reveal'),
  showReveal: show,
  toast: (text, glyph) => say(text, glyph),
}, {
  Fishing: flatFishing(() => trial, (l) => {
    if (l.pool) return crouch(l.pool);
    audio.play('tap');
    if (l.fish) say(`${trial.store.content.species[l.fish.speciesId].commonName}, about ${Math.round(l.fish.lengthCm / 5) * 5} cm.`, '👀');
  }),
  paint(p) {
    const dt = Math.max(0, p.t - lastT);
    lastT = p.t;
    light = p.L;
    trial.tick(dt);
    words();
    // A pool tapped while the clock was running: now it has stopped.
    if (trial.want && !trial.jumping) {
      const pool = trial.want;
      trial.want = null;
      crouch(pool);
    }
    const look = trial.looking, over = !page.hidden || !book.hidden;
    engine!.paused = trial.jumping || !!look || !hello.hidden || !card.hidden || over;
    if (!look) {
      if (trial.low && hello.hidden) {
        once('pools', 'Tap a pool to look in.');
        if (trial.bare.includes('outer')) once('outer', 'A very low tide. The outer pool, by the edge, is bare.');
      }
      paintFlat(p, trial.view, { bare: trial.bare, named: !!trial.low && engine!.fishing?.phase === 'idle', unmet: (id) => trial.unmet(id), clear: el('time').offsetTop, waiting: trial.want });
    } else if (painter) {
      if (!over) look.update(dt, painter.W, painter.H);
      paper.setTransform(painter.dpr, 0, 0, painter.dpr, 0, 0);
      painter.paint(paper, light, p.t);
      put(el('hint'), look.says((id) => id in trial.drawn, !trial.found));
    }
    drawOn(dt);
  },
});

// The engine takes no taps while the clock runs. One on a pool is kept for when it stops.
canvas.addEventListener('pointerdown', (e) => {
  if (!trial.jumping) return;
  const r = canvas.getBoundingClientRect();
  trial.tapWhileRunning((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
});

const buttons = { low: el<HTMLButtonElement>('low'), high: el<HTMLButtonElement>('high'), hour: el<HTMLButtonElement>('hour'), day: el<HTMLButtonElement>('day'), now: el<HTMLButtonElement>('now') };
/** Moves the clock, and takes down whatever was said about the water before it. */
const move = (go: () => boolean) => () => { if (go()) says.replaceChildren(); };
buttons.low.onclick = move(() => trial.to(false));
buttons.high.onclick = move(() => trial.to(true));
buttons.hour.onclick = move(() => trial.hourOn());
buttons.day.onclick = move(() => trial.sameTimeTomorrow());
buttons.now.onclick = move(() => trial.backToNow());
for (const b of Object.values(buttons)) b.addEventListener('pointerdown', () => audio.unlock());

/** The line about the water and the buttons, kept up with the clock. */
function words(): void {
  put(el('when'), `${trial.day()} on the reef`);
  if (!trial.jumping) {
    put(el('water'), trial.water());
    put(el('lowat'), trial.lowAhead());
    put(el('highat'), trial.clock(trial.ahead(true).at));
  }
  for (const b of Object.values(buttons)) b.disabled = trial.jumping;
  buttons.now.disabled ||= trial.atNow;
  for (const id of ['notes', 'notes2']) put(el(id), `Notebook ${trial.found} of ${ANIMALS.length}`);
}

/** Start where the water is, or go straight to where the pools are. */
const start = (go: boolean) => () => {
  audio.unlock();
  hello.hidden = true;
  if (go) trial.to(false);
};
el('go').onclick = start(false);
el('golow').onclick = start(true);
if (trial.low) { el('golow').hidden = true; el('go').className = ''; put(el('go'), 'Start'); }
const chunk = /tide-([\w-]+)\.js/.exec(import.meta.url)?.[1];
el('build').textContent = `v${VERSION} · ${CHANGED} · ${import.meta.env.DEV ? 'dev server' : `build ${chunk ?? '?'}`}`;

document.addEventListener('visibilitychange', () => (document.hidden ? audio.suspend() : audio.resume()));
// iOS: no pinch zoom, no double-tap zoom, no long-press menu (as the game's page).
for (const type of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

void loadManifest().then(() => {
  engine!.setLocation(PLACE);
  engine!.start();
});

// For the console while testing, as `game` is on the game's page. In dev, `tideStep(seconds)` runs the page without
// waiting for frames, for a browser pane that is hidden and so gets none.
Object.assign(window, { tide: trial, tideEngine: engine });
if (import.meta.env.DEV) {
  Object.assign(window, {
    tideStep(seconds: number, each?: () => void) {
      const e = engine as unknown as { frame(dt: number): void };
      for (let t = 0; t < seconds; t += 1 / 30) {
        each?.();
        e.frame(1 / 30);
      }
    },
  });
}
