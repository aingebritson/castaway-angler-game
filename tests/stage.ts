/** A screen for the engine in Node: a canvas that draws nothing, a clock stepped by hand, and a thumb that fights a fish as a person does. */
import { vi } from 'vitest';
import type { GameAudio } from '../src/platform/audio';
import type { Engine } from '../src/scenes/engine';
import { Fishing } from '../src/scenes/fishing';
import type { FishingHost } from '../src/scenes/fishing/types';
import { coverFit, sceneHorizon } from '../src/scenes/fit';
import { type GameState, newGame } from '../src/state/state';
import { Store } from '../src/state/store';
import { zonesNow } from '../src/state/travel';
import { content, equip } from './helpers';

export const W = 375;
export const H = 812;

/** Silent, and yes to everything. */
export const audio = new Proxy({}, { get: () => () => {} }) as GameAudio;

function context(): CanvasRenderingContext2D {
  const props: Record<string, unknown> = {};
  return new Proxy({} as CanvasRenderingContext2D, {
    get(_, k: string) {
      if (k in props) return props[k];
      if (k === 'measureText') return (t: string) => ({ width: t.length * 6.5 });
      return () => (k.startsWith('create') ? { addColorStop: () => {} } : undefined);
    },
    set(_, k: string, v) {
      props[k] = v;
      return true;
    },
  });
}

export interface Stage {
  canvas: HTMLCanvasElement;
  /** Run the engine for some seconds of frames. `each` runs before every frame. */
  run(seconds: number, each?: () => void): void;
}

/** Stand in for the browser. Call before making an Engine, and `vi.unstubAllGlobals()` when done. */
export function stage(): Stage {
  let ts = performance.now();
  let next: ((ts: number) => void) | null = null;
  vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {}, devicePixelRatio: 1 });
  vi.stubGlobal('requestAnimationFrame', (fn: (ts: number) => void) => { next = fn; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => { next = null; });
  const g = context();
  const canvas = {
    getContext: () => g, addEventListener: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }), parentElement: null, width: 0, height: 0,
  } as unknown as HTMLCanvasElement;
  return {
    canvas,
    run(seconds, each) {
      for (let t = 0; t < seconds; t += 1 / 30) {
        each?.();
        ts += 1000 / 30;
        next?.(ts);
      }
    },
  };
}

export const fishingOf = (engine: Engine): Fishing => engine.fishing!;

/** Drag back `down` pixels and `across` pixels, and let go. */
export function cast(f: Fishing, down: number, across = 0): void {
  f.pointerDown(W / 2, 450);
  f.pointerMove(W / 2 - across, 450 + down);
  f.pointerUp(W / 2 - across, 450 + down);
}

/**
 * A person's thumb: strikes about a third of a second after the float goes under, holds to reel and lets go when the
 * line runs red, a beat late each time. Call before every frame; `phase` is watched, so one thumb serves many casts.
 */
export function thumb(f: () => Fishing | null): () => void {
  let since = 0;
  let late = 0;
  let want = true;
  let was = '';
  return () => {
    const s = f();
    if (!s) return;
    since = s.phase === was ? since + 1 / 30 : 0;
    was = s.phase;
    const inner = s as unknown as { holding: boolean };
    if (s.phase === 'bite' && since > 0.33) {
      s.pointerDown(100, 400);
      s.pointerUp(100, 400);
    } else if (s.phase === 'fight' && s.fight) {
      const now = s.fight.jumping ? false : s.fight.tension < 0.78;
      late = now === want ? 0 : late + 1 / 30;
      if (late > 0.2) want = now;
      if (want && !inner.holding) s.pointerDown(100, 400);
      if (!want && inner.holding) s.pointerUp(100, 400);
    } else if (inner.holding && s.phase !== 'aiming') s.pointerUp(100, 400);
  };
}

/** Someone past the first lessons, at a place, with a rig and a light and whatever else they carry. */
export function fisher(place: string, rigId = 'alaska-arrival', items: string[] = []): GameState {
  const s = equip(newGame(5, Date.parse('2027-01-01T00:00:00Z')), rigId, { bait: 50 });
  Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true, hasRod: true });
  for (const id of ['lantern', ...items]) s.inventory[id] = 1;
  s.locationId = place;
  s.visited[place] = true;
  s.stats.casts = 100;
  return s;
}

/** The paintings' size, or near enough for their shape. */
const ART = { w: 862, h: 1824 };

/** The fishing scene as the engine makes it: with the zones this player can fish that day, fitted to a screen as if its painting had loaded. */
export function sceneAt(place: string, when: string, s = fisher(place), host: Partial<FishingHost> = {}, screen = { w: 390, h: 844 }) {
  const store = new Store(s, { content, now: () => Date.parse(when), deviceTz: 'America/Belize' });
  const loc = content.locations[place];
  const f = new Fishing({ ...loc, zones: zonesNow(store.ctx(), place, s) }, 0.3, { store, audio, onPhase: () => {}, showReveal: () => {}, toast: () => {}, askGuide: () => {}, ...host });
  const fit = coverFit(screen.w, screen.h, ART.w, ART.h);
  f.setHorizon(sceneHorizon(loc.scene, fit), fit);
  f.update(1 / 30, screen.w, screen.h);
  return { f, store, fit };
}
