/**
 * The sound trial's page (`sound.html`, decisions entry 148): the game's sounds beside new ones made in code, to be
 * marked good or bad. The old ones are the real `GameAudio`. The page shares the game's origin, so it must never touch
 * the save: no IndexedDB, no localStorage, no `Store`. Marks are gone when it closes.
 */
import { GameAudio } from '../../platform/audio';
import { Soundboard } from '../../platform/soundboard';
import type { EffectId } from '../../sound/bank';
import { db, ease } from '../../sound/dsp';
import { FISH, type Item, type Mark, type Place, SECTIONS, type Whole, notes } from './list';
import { story } from './story';

/** The trial's own version and the day it last changed, set by hand with each change, so Andy can tell builds apart. */
const VERSION = '0.1.0';
const CHANGED = '25 December 2026';

/**
 * The old backgrounds are this much louder than the new ones, so they are turned down by it here: the louder of two
 * sounds always seems the better. The new are not turned up to meet them, because a nibble has to be heard over them.
 */
const OLD_PLACES = db(-6);

const el = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
function add<K extends keyof HTMLElementTagNameMap>(to: HTMLElement, tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  to.append(e);
  return e;
}

// ---------- sound ----------

const board = new Soundboard();
/** The game's own sound, twice: one for effects and one for the background, since it has no way to stop a background. */
let oldFx = new GameAudio();
let oldPlace: GameAudio | null = null;

/** Ends a `GameAudio` for good. An iPhone allows a page only a few, and the game, which needs one, has no way to. */
function end(a: GameAudio | null): void {
  void a?.['ctx']?.close().catch(() => {});
}

/** Every touch starts sound, or brings it back after a phone call. */
function touch(): void {
  if (board.touch()) {
    end(oldFx);
    oldFx = new GameAudio();
    if (oldPlace) stopPlace();
  }
  oldFx.unlock();
  // the game's surf never quite falls silent, and here an effect is heard on its own
  oldFx['ambientGain']?.disconnect();
  oldFx.resume();
  oldPlace?.resume();
}

let fish = 1;
let stopSolo = () => {};
/** Only one sound at a time, apart from a place. */
function solo(stop: () => void): void {
  stopSolo();
  stopSolo = stop;
}

/** Makes the sounds ahead of being asked for them, in the order of the page, and lets go of the other fish's. */
async function getReady(): Promise<void> {
  const { kg } = FISH[fish];
  board.drop((name) => !/:(splash|jump|run|landing):/.test(name) || name.endsWith(`:${kg}`));
  for (const id of ['reel', 'drag', 'strain'] as const) await board.ready(id);
  for (const s of SECTIONS) {
    for (const i of s.items) {
      if (i.kind === 'one') await board.ready(i.now, i.fish && kg);
      // another fish was picked meanwhile, and has its own round of this
      if (kg !== FISH[fish].kg) return;
    }
  }
}

// ---------- places ----------

let playing: { item: Place; old: boolean } | null = null;
function stopPlace(): void {
  end(oldPlace);
  oldPlace = null;
  void board.place(null);
  playing = null;
  words();
}
function goPlace(item: Place, old: boolean): void {
  const same = playing?.item === item && playing.old === old;
  stopPlace();
  if (same) return;
  playing = { item, old };
  if (old) {
    oldPlace = new GameAudio();
    oldPlace.unlock();
    const master = oldPlace['master'];
    if (master) master.gain.value *= OLD_PLACES;
    oldPlace.ambient(item.surf, item.night);
  } else void board.place(item.now);
  words();
}

// ---------- the page ----------

const marks = new Map<number, Mark>();
const list = el('list');
/** Buttons whose words follow what is playing. */
const follow: (() => void)[] = [];
function words(): void {
  for (const f of follow) f();
  el('here').textContent = playing ? `${playing.item.name} (${playing.old ? 'old' : 'new'})` : 'No place playing';
  el<HTMLButtonElement>('stop').hidden = !playing;
}

function marksFor(row: HTMLElement, item: Item): void {
  const both = (['good', 'bad'] as const).map((m) => {
    const b = add(row, 'button', `mark ${m}`, m === 'good' ? '👍' : '👎');
    b.setAttribute('aria-label', `${item.name}: ${m}`);
    b.onclick = () => {
      if (marks.get(item.n) === m) marks.delete(item.n);
      else marks.set(item.n, m);
      show();
    };
    return [m, b] as const;
  });
  const show = () => {
    for (const [m, b] of both) b.setAttribute('aria-pressed', String(marks.get(item.n) === m));
    row.closest('.row')!.classList.toggle('marked', marks.has(item.n));
  };
  show();
}

function flash(b: HTMLElement): void {
  b.classList.add('on');
  setTimeout(() => b.classList.remove('on'), 220);
}

/** Hold to reel, and slide right to pull harder: at three quarters the drag starts to slip, and at the end the line is about to go. */
function pad(row: HTMLElement, old: boolean): void {
  const p = add(row, 'div', `pad ${old ? 'old' : 'new'}`);
  const bar = add(p, 'i');
  const label = add(p, 'span', '', old ? 'Old: hold to reel' : 'New: hold to reel');
  label.dataset.rest = label.textContent!;
  let held: number | null = null;
  const pull = (e: PointerEvent) => {
    const r = p.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientX - r.left - 16) / (r.width - 32)));
    bar.style.width = `${(t * 100).toFixed(1)}%`;
    label.textContent = t < 0.4 ? 'Easy' : t < 0.72 ? 'Pulling hard' : t < 0.93 ? 'Line slipping out' : 'About to snap';
    if (old) oldFx.reel(0.5, t);
    else board.line(0.5, ease(0.7, 1, t), t);
  };
  const quiet = () => {
    held = null;
    p.classList.remove('on');
    bar.style.width = '0';
    label.textContent = label.dataset.rest!;
    if (old) oldFx.reel(0);
    else board.line(0, 0, 0);
  };
  p.addEventListener('pointerdown', (e) => {
    solo(quiet);
    held = e.pointerId;
    p.setPointerCapture(e.pointerId);
    p.classList.add('on');
    pull(e);
  });
  p.addEventListener('pointermove', (e) => { if (held === e.pointerId) pull(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) p.addEventListener(type, (e) => { if (held === e.pointerId) quiet(); });
}

let telling: { item: Whole; old: boolean } | null = null;
function tell(item: Whole, old: boolean, say: HTMLElement): void {
  const same = telling?.item === item && telling.old === old;
  stopSolo();
  stopSolo = () => {};
  if (same) return;
  const { kg } = FISH[fish];
  const { moments, seconds } = story(kg, item.lands);
  // a big fish is louder too; the single sounds are all set level with the old ones
  const gain = db([-3, 0, 3][fish]);
  const stops: (() => void)[] = [];
  const timers = moments.map((m) => setTimeout(() => {
    if (m.say) say.textContent = m.say;
    if (m.line) {
      if (old) oldFx.reel(...m.line);
      else board.line(m.line[0], 0, m.line[1]);
    }
    if (!m.play) return;
    if (old) {
      if (m.play !== 'run' && m.play !== 'landing') oldFx.play(m.play === 'tune' ? 'catch' : m.play);
      return;
    }
    const theFish = m.play === 'run' || m.play === 'jump' || m.play === 'landing';
    stops.push(board.play(m.play === 'tune' ? 'catchString' : (m.play as EffectId), theFish ? { kg, gain } : {}));
  }, m.at * 1000));
  const finish = () => {
    timers.forEach(clearTimeout);
    stops.forEach((s) => s());
    oldFx.reel(0);
    board.line(0, 0, 0);
    say.textContent = '';
    telling = null;
    words();
  };
  timers.push(setTimeout(() => { if (telling?.item === item) { stopSolo = () => {}; finish(); } }, seconds * 1000));
  telling = { item, old };
  stopSolo = finish;
  words();
}

function heldRow(row: HTMLElement): void {
  row.classList.add('tall');
  add(row, 'p', 'hint', 'Hold, and slide right to pull harder.');
  pad(row, true);
  pad(row, false);
}

for (const section of SECTIONS) {
  const box = add(list, 'section');
  add(box, 'h2', '', section.title);
  if (section.about) add(box, 'p', '', section.about);
  if (section.fish) {
    const pick = add(box, 'div', 'pick');
    const all = FISH.map((f, i) => {
      const b = add(pick, 'button', '', f.name);
      b.onclick = () => {
        fish = i;
        all.forEach((x, k) => x.setAttribute('aria-pressed', String(k === fish)));
        void getReady();
      };
      b.setAttribute('aria-pressed', String(i === fish));
      return b;
    });
  }
  for (const item of section.items) {
    const row = add(box, 'div', 'row');
    const name = add(row, 'div', 'name');
    add(name, 'b', '', String(item.n));
    add(name, 'span', '', item.name);
    const plays = (word: string, cls: string, act: (b: HTMLButtonElement) => void, on?: () => boolean) => {
      const b = add(row, 'button', cls, word);
      b.setAttribute('aria-label', `${item.name}: ${word}`);
      b.onclick = () => act(b);
      if (on) follow.push(() => { b.classList.toggle('on', on()); b.textContent = on() ? 'Stop' : word; });
    };
    switch (item.kind) {
      case 'one':
        if (item.old) plays('Old', 'old', (b) => { solo(() => {}); flash(b); oldFx.play(item.old!); });
        else add(row, 'span', 'none', 'no old');
        plays('New', 'new', (b) => { solo(() => {}); flash(b); stopSolo = board.play(item.now, { kg: item.fish && FISH[fish].kg }); });
        break;
      case 'held':
        add(row, 'span');
        add(row, 'span');
        break;
      case 'whole': {
        const say = add(name, 'em');
        for (const old of [true, false]) plays(old ? 'Old' : 'New', old ? 'old' : 'new', () => tell(item, old, say), () => telling?.item === item && telling.old === old);
        break;
      }
      case 'place':
        for (const old of [true, false]) plays(old ? 'Old' : 'New', old ? 'old' : 'new', () => goPlace(item, old), () => playing?.item === item && playing.old === old);
        break;
      case 'music': {
        let on = false;
        let over: ReturnType<typeof setTimeout>;
        add(row, 'span', 'none', 'no old');
        plays('New', 'new', () => {
          const was = on;
          stopSolo();
          stopSolo = () => {};
          if (was) return;
          const stop = board.play('music');
          on = true;
          const finish = () => { on = false; clearTimeout(over); stop(); words(); };
          over = setTimeout(() => { if (on) { stopSolo = () => {}; finish(); } }, 62e3);
          stopSolo = finish;
          words();
        }, () => on);
        break;
      }
    }
    marksFor(row, item);
    if (item.kind === 'held') heldRow(row);
  }
}

el('stop').onclick = stopPlace;

const sayCopied = (text: string) => {
  const b = el('copy');
  b.textContent = text;
  setTimeout(() => { b.textContent = 'Copy my notes'; }, 1800);
};
el('copy').onclick = async () => {
  const text = notes(marks, `Version ${VERSION}. Sounds took ${(board.spent / 1000).toFixed(1)} s to make on this phone, and hold ${(board.held / 1e6).toFixed(0)} MB.`);
  try {
    await navigator.clipboard.writeText(text);
    sayCopied('Copied');
  } catch {
    // no clipboard here (it needs a secure page): show them, to be copied by hand
    el<HTMLTextAreaElement>('text').value = text;
    el('byhand').hidden = false;
    el<HTMLTextAreaElement>('text').select();
  }
};
el('shut').onclick = () => { el('byhand').hidden = true; };

el('go').onclick = () => { el('hello').hidden = true; };
const chunk = /sound-([\w-]+)\.js/.exec(import.meta.url)?.[1];
el('build').textContent = `v${VERSION} · ${CHANGED} · ${import.meta.env.DEV ? 'dev server' : `build ${chunk ?? '?'}`}`;

// iPhones count the end of a touch as leave to make sound, and some versions only that; `pointerdown` is for the pads.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click']) document.addEventListener(type, touch, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopSolo();
    stopSolo = () => {};
    board.hush();
    oldFx.suspend();
    oldPlace?.suspend();
  } else {
    board.wake();
    oldFx.resume();
    oldPlace?.resume();
  }
});
for (const type of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

words();
void getReady();
// For the console while testing, as `game` is on the game's page.
Object.assign(window, { sound: board });
