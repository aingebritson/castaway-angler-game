/**
 * The tide trial's page (`tide.html`, decisions entry 143): wires the canvas, the touch, the sound and the buttons to
 * the trial, as `src/main.tsx` does for the game. It shares the game's origin, so it must never touch the save: no
 * IndexedDB, no localStorage, no `Store`. Nothing here outlives the page.
 */
import { loadContent } from '../../content/loadBrowser';
import { assetUrl, loadManifest } from '../../platform/assets';
import { GameAudio, type Sfx } from '../../platform/audio';
import { systemClock } from '../../platform/clock';
import { Engine } from '../../scenes/engine';
import type { FishPhase } from '../../scenes/fishing';
import { formatLength } from '../../sim/catch';
import type { Reveal } from '../../state/actions';
import { paintFlat } from './draw';
import { flatFishing } from './fishing';
import { PLACE, Trial } from './trial';

/** The trial's own version and the day it last changed, set by hand with each change, so Andy can tell builds apart. */
const VERSION = '0.1.0';
const CHANGED = '22 December 2026';

const el = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const audio = new GameAudio();
let engine: Engine | null = null;

// ---------- what the player reads ----------

const says = el('says');
function say(text: string, glyph?: string): void {
  const d = document.createElement('div');
  d.textContent = glyph ? `${glyph} ${text}` : text;
  says.append(d);
  while (says.children.length > 2) says.firstElementChild!.remove();
  setTimeout(() => d.classList.add('gone'), 3600);
  setTimeout(() => d.remove(), 4100);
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

// ---------- the scene ----------

const canvas = el<HTMLCanvasElement>('flat');
const hello = el('hello');
let lastT = 0;
engine = new Engine(canvas, trial.store, audio, {
  onPhase: (p: FishPhase) => document.body.classList.toggle('out', p !== 'idle' && p !== 'reveal'),
  showReveal: show,
  toast: say,
}, {
  Fishing: flatFishing(() => trial, (l) => {
    audio.play('tap');
    if (l.creature) say(l.creature.text, l.creature.glyph);
    else if (l.fish) say(`${trial.store.content.species[l.fish.speciesId].commonName}, about ${Math.round(l.fish.lengthCm / 5) * 5} cm.`, '👀');
  }),
  paint(p) {
    trial.tick(Math.max(0, p.t - lastT));
    lastT = p.t;
    words();
    engine!.paused = trial.jumping || !hello.hidden || !card.hidden;
    paintFlat(p, trial.view, trial.creatures);
  },
});

const buttons = { hour: el<HTMLButtonElement>('hour'), tide: el<HTMLButtonElement>('tide'), tomorrow: el<HTMLButtonElement>('tomorrow'), now: el<HTMLButtonElement>('now') };
/** Moves the clock, and takes down whatever was said about the water before it. */
const move = (go: () => boolean) => () => { if (go()) says.replaceChildren(); };
buttons.hour.onclick = move(() => trial.hourOn());
buttons.tide.onclick = move(() => trial.toNextTide());
buttons.tomorrow.onclick = move(() => trial.sameTimeTomorrow());
buttons.now.onclick = move(() => trial.backToNow());
for (const b of Object.values(buttons)) b.addEventListener('pointerdown', () => audio.unlock());

const put = (e: HTMLElement, text: string) => { if (e.textContent !== text) e.textContent = text; };
/** The line about the water and the buttons, kept up with the clock. */
function words(): void {
  put(el('when'), `${trial.day()} on the reef`);
  if (!trial.jumping) {
    put(el('water'), trial.water());
    const n = trial.nextTide();
    put(buttons.tide, `On to ${n.high ? 'high' : 'low'}, ${trial.clock(n.at)}`);
  }
  for (const b of Object.values(buttons)) b.disabled = trial.jumping;
  buttons.now.disabled ||= trial.atNow;
}

el('go').onclick = () => {
  audio.unlock();
  hello.hidden = true;
};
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
