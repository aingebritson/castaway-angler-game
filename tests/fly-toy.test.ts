/**
 * The fly toy's pool (src/toys/fly/toy.ts, decisions entry 136, round two), played by touch in Node as a person
 * plays it: aim above a trout, let the fly drift, and tap a moment after the trout starts up. Round one's bots
 * struck perfectly, so nothing tested a person's timing; this does.
 */
import { describe, expect, it } from 'vitest';
import type { FlyTuning } from '../src/content/schema';
import { humanTap } from '../src/sim/drift';
import { makeRng } from '../src/sim/rng';
import { FlyToy, type Sfx, type Trout } from '../src/toys/fly/toy';
import { content } from './helpers';

const W = 375;
const H = 812;
const STEP = 1 / 60;

/** A toy whose trout always take (`take`), or always come up and refuse. */
function pool(seed: number, rises: 'take' | 'refuse') {
  const f = structuredClone(content.balance.fly) as FlyTuning;
  const take = rises === 'take' ? 1 : 0;
  f.rise = { ...f.rise, clean: take, drag: take, wrong: take, refuse: 1 };
  const sounds: Sfx[] = [];
  let buzzes = 0;
  const host = { sfx: (id: Sfx) => sounds.push(id), hiss: () => {}, reel: () => {}, buzz: () => { buzzes++; } };
  const toy = new FlyToy(content, f, host, makeRng(seed));
  toy.hatchMode = 'on';
  toy.update(0, W, H);
  return { toy, f, sounds, buzzes: () => buzzes };
}

const step = (toy: FlyToy, s: number) => {
  for (let t = 0; t < s - 1e-9; t += STEP) toy.update(STEP, W, H);
};

/** Drag back from the middle of the screen until the marker sits a little above the trout's window, and let go. */
function castAbove(toy: FlyToy, f: FlyTuning, t: Trout): void {
  const aim = { x: t.home.x, y: t.home.y + f.window.lengthM + 0.5 };
  const from = { x: W / 2, y: H * 0.7 };
  toy.pointerDown(from.x, from.y);
  let best = { dx: 0, dy: 40, err: Infinity };
  for (let dx = -160; dx <= 160; dx += 2) {
    for (let dy = 20; dy <= 260; dy += 2) {
      toy.pointerMove(from.x + dx, from.y + dy);
      const at = toy.target().at;
      const err = Math.hypot(at.x - aim.x, at.y - aim.y);
      if (err < best.err) best = { dx, dy, err };
    }
  }
  toy.pointerMove(from.x + best.dx, from.y + best.dy);
  toy.pointerUp(from.x + best.dx, from.y + best.dy);
}

const tap = (toy: FlyToy) => {
  toy.pointerDown(W / 2, H / 2);
  toy.pointerUp(W / 2, H / 2);
};

/** Step until a trout starts up for the fly, or comes up to refuse it; null if none does in 20 seconds. */
function waitFor(toy: FlyToy, mode: 'rising' | 'refusing'): Trout | null {
  for (let s = 0; s < 20; s += STEP) {
    toy.update(STEP, W, H);
    const t = toy.trout.find((x) => x.mode === mode);
    if (t) return t;
    if (toy.phase === 'idle') return null;
  }
  return null;
}

describe('the fly toy, played as a person plays it', () => {
  it('a tap 0.2 to 0.6 s after a trout starts up always hooks it, at every station', () => {
    let hooked = 0;
    let tries = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { toy, f } = pool(seed, 'take');
      const target = toy.trout[seed % toy.trout.length];
      castAbove(toy, f, target);
      const riser = waitFor(toy, 'rising');
      expect(riser, `seed ${seed}`).not.toBeNull();
      tries++;
      step(toy, humanTap(makeRng(seed * 7)));
      tap(toy);
      if (toy.phase === 'fight') hooked++;
      expect(toy.counts.early, `seed ${seed}`).toBe(0);
    }
    expect(hooked).toBe(tries);
  });

  it('a trout starting up for the fly gives a cue before it reaches it: a flash, a sound and a buzz', () => {
    const { toy, f, sounds, buzzes } = pool(3, 'take');
    castAbove(toy, f, toy.trout[1]);
    const before = buzzes();
    const riser = waitFor(toy, 'rising')!;
    expect(riser.mode).toBe('rising');
    expect(toy.take).toBeNull();
    expect(sounds).toContain('rise');
    expect(buzzes()).toBeGreaterThan(before);
    expect(toy.rings.some((r) => r.flash)).toBe(true);
  });

  it('a trout left alone with the fly lets go of it after the late limit, and stays on its station', () => {
    const { toy, f } = pool(5, 'take');
    castAbove(toy, f, toy.trout[1]);
    const riser = waitFor(toy, 'rising')!;
    step(toy, riser.meet + f.strike.lateS + 0.3);
    expect(toy.counts.late).toBe(1);
    expect(toy.phase).toBe('idle');
    step(toy, 1);
    expect(riser.mode).toBe('holding');
  });

  it('tapping on a trout that refuses costs nothing: it settles back and rises again on the next drift', () => {
    const { toy, f } = pool(4, 'refuse');
    const target = toy.trout[1];
    castAbove(toy, f, target);
    const refuser = waitFor(toy, 'refusing')!;
    expect(refuser).toBe(target);
    step(toy, 0.3);
    tap(toy);
    expect(toy.phase).toBe('idle');
    step(toy, 2.5);
    expect(target.mode).toBe('holding');
    expect(toy.counts.spooks).toBe(0);
    // The next drift, with the right fly and a clean drift taken every time: it comes up for it.
    f.rise = { ...f.rise, clean: 1, drag: 1, wrong: 1 };
    castAbove(toy, f, target);
    expect(waitFor(toy, 'rising')).toBe(target);
  });
});
