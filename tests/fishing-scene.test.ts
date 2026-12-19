/**
 * The fishing scene's line, from the cast to the landing (src/scenes/fishing/scene.ts), driven by touch in Node
 * with no canvas: the scene's logic needs only a store and a host. The clock and Math.random are pinned, so each
 * run is the same; the bot's touches are the ones the dev harness uses (src/dev/harness.ts).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { content, equip } from './helpers';
import type { GameAudio } from '../src/platform/audio';
import { Fishing, type FishPhase } from '../src/scenes/fishing';
import * as swim from '../src/scenes/fishing/swimmers';
import type { Swimmer } from '../src/scenes/fishing/types';
import { makeRng } from '../src/sim/rng';
import type { Reveal } from '../src/state/actions';
import { type GameState, newGame } from '../src/state/state';
import { Store } from '../src/state/store';
import { toastMs } from '../src/ui/reading';

const W = 390;
const H = 844;
const DT = 1 / 30;

/** Any method of the audio is a no-op. */
const audio = new Proxy({}, { get: () => () => {} }) as GameAudio;

function player(rigId: string, locationId: string): GameState {
  const s = equip(newGame(1, Date.parse('2027-07-16T14:00:00Z')), rigId, { bait: 40 });
  s.flags.launched = true;
  s.flags.introSeen = true;
  s.flags.tutDone = true;
  s.locationId = locationId;
  s.visited[locationId] = true;
  s.settings.sound = false;
  s.settings.haptics = false;
  return s;
}

/** A scene at a place, with a clock that moves only with its frames. */
function scene(rigId: string, locationId: string, at: string) {
  const t0 = Date.parse(at);
  let frames = 0;
  const store = new Store(player(rigId, locationId), { content, now: () => t0 + Math.round((frames * 1000) / 30), deviceTz: 'America/Belize' });
  const phases: FishPhase[] = [];
  const reveals: Reveal[] = [];
  const toasts: string[] = [];
  const f = new Fishing(content.locations[locationId], 0.42, {
    store, audio,
    onPhase: (p) => phases.push(p),
    showReveal: (r) => reveals.push(r),
    toast: (text) => toasts.push(text),
  });
  const frame = () => {
    frames++;
    f.update(DT, W, H);
  };
  /** The harness's bot: cast while idle, strike a bite, hold while the line is slack, reel a lure slowly. */
  const bot = () => {
    const st = f as unknown as { fight: null | { jumping: boolean; tension: number }; holding: boolean; lure: { speed: number } };
    if (f.phase === 'idle') {
      f.pointerDown(190, 450);
      f.pointerMove(190, 600);
      f.pointerUp(190, 600);
    } else if (f.phase === 'bite') {
      f.pointerDown(100, 100);
      f.pointerUp(100, 100);
    } else if (f.phase === 'fight' && st.fight) {
      const want = st.fight.jumping || st.fight.tension < 0.7;
      if (want && !st.holding) f.pointerDown(100, 100);
      if (!want && st.holding) f.pointerUp(100, 100);
    } else if (f.phase === 'retrieve') {
      const want = st.lure.speed < 0.5;
      if (want && !st.holding) f.pointerDown(100, 100);
      if (!want && st.holding) f.pointerUp(100, 100);
    } else if (f.phase === 'reveal') f.afterReveal();
  };
  /** Frames until `done` holds, at most `seconds` of them; true if it did. */
  const until = (done: () => boolean, seconds: number, drive = true) => {
    for (let i = 0; i < seconds * 30; i++) {
      if (done()) return true;
      if (drive) bot();
      frame();
    }
    return done();
  };
  frame();
  return { f, store, phases, reveals, toasts, frame, until };
}

beforeEach(() => {
  // The scene seeds its own dice from Math.random when it is made.
  vi.spyOn(Math, 'random').mockImplementation(makeRng(7).next);
});
afterEach(() => vi.restoreAllMocks());

describe('the fishing scene, cast to landing', () => {
  it('a drag back and a release cast: aiming, then the bait flies and lands, then the wait', () => {
    const { f, phases, store, until } = scene('arrival', 'town-pier', '2027-07-16T14:00:00Z');
    expect(f.phase).toBe('idle');
    f.pointerDown(190, 450);
    f.pointerMove(190, 600);
    expect(f.phase).toBe('aiming');
    const casts = store.state.stats.casts;
    f.pointerUp(190, 600);
    expect(f.phase).toBe('flying');
    expect(until(() => f.phase !== 'flying', 3, false)).toBe(true);
    expect(f.phase).toBe('waiting');
    expect(phases.slice(0, 3)).toEqual(['aiming', 'flying', 'waiting']);
    expect(store.state.stats.casts).toBe(casts + 1);
  });

  it('a tap with no drag is not a cast', () => {
    const { f } = scene('arrival', 'town-pier', '2027-07-16T14:00:00Z');
    f.pointerDown(190, 450);
    f.pointerUp(190, 450);
    expect(f.phase).toBe('idle');
  });

  it('a short drag puts the rod down again', () => {
    const { f } = scene('arrival', 'town-pier', '2027-07-16T14:00:00Z');
    f.pointerDown(190, 450);
    f.pointerMove(190, 470);
    f.pointerUp(190, 470);
    expect(f.phase).toBe('idle');
  });

  it('with no bait, a drag says what is missing and does not cast', () => {
    const { f, store, toasts } = scene('arrival', 'town-pier', '2027-07-16T14:00:00Z');
    store.act((d) => {
      d.inventory.shrimp = 0;
      d.rig.bait = null;
    });
    f.pointerDown(190, 450);
    f.pointerMove(190, 600);
    expect(f.phase).toBe('idle');
    expect(toasts.length).toBe(1);
  });

  it('struck and played, a fish comes to hand and is shown, and the scene waits for the card', () => {
    const { f, store, reveals, until } = scene('arrival', 'town-pier', '2027-07-16T14:00:00Z');
    expect(until(() => reveals.length > 0, 600)).toBe(true);
    const r = reveals[0];
    expect(content.species[r.speciesId]).toBeTruthy();
    expect(f.phase).toBe('reveal');
    expect(store.state.guide[r.speciesId]?.state).toBe('caught');
    f.afterReveal();
    expect(f.phase).toBe('idle');
  });

  it('a bite left alone is missed: counted as missed, and the line goes back to waiting or comes in', () => {
    const { f, store, until } = scene('arrival', 'town-pier', '2027-07-16T14:00:00Z');
    // Cast, then do nothing but watch until something takes.
    f.pointerDown(190, 450);
    f.pointerMove(190, 600);
    f.pointerUp(190, 600);
    expect(until(() => f.phase === 'bite', 300, false)).toBe(true);
    const missed = store.state.counts.missed ?? 0;
    expect(until(() => f.phase !== 'bite', 10, false)).toBe(true);
    expect(['waiting', 'reelin']).toContain(f.phase);
    expect(store.state.counts.missed).toBe(missed + 1);
  });

  it('a fish on a line never reeled pulls free: lost, and the rod is ready again', () => {
    const { f, store, until } = scene('arrival', 'town-pier', '2027-07-16T14:00:00Z');
    expect(until(() => f.phase === 'fight', 600)).toBe(true);
    const lost = store.state.stats.lost;
    expect(until(() => f.phase !== 'fight', 60, false)).toBe(true);
    expect(f.phase).toBe('idle');
    expect(store.state.stats.lost).toBe(lost + 1);
    expect(f.busy).toBe(false);
  });

  it('a lure: held, it comes back through the water; the retrieve ends at the feet or in a take', () => {
    const { f, phases, until } = scene('angler-lure', 'the-cut', '2027-07-16T22:30:00Z');
    f.pointerDown(190, 450);
    f.pointerMove(190, 600);
    f.pointerUp(190, 600);
    expect(until(() => f.phase === 'retrieve', 3, false)).toBe(true);
    expect(until(() => f.phase !== 'retrieve', 120)).toBe(true);
    expect(['idle', 'fight', 'landing', 'reelin']).toContain(f.phase);
    expect(phases).toContain('retrieve');
  });

  it('reset in the middle of a fight winds in and leaves nothing on the line', () => {
    const { f, until } = scene('arrival', 'town-pier', '2027-07-16T14:00:00Z');
    expect(until(() => f.phase === 'fight', 600)).toBe(true);
    f.reset();
    expect(f.phase).toBe('idle');
    expect(f.busy).toBe(false);
  });

  it('a water event that shows in a fight keeps its first words until the line is quiet (decisions entry 130)', () => {
    const { f, store, frame, until } = scene('arrival', 'town-pier', '2027-07-16T14:00:00Z');
    const said: string[] = [];
    store.onEvent((e) => {
      if (e.type === 'toast') said.push(e.text);
    });
    const ev = content.locations['town-pier'].events.find((e) => e.id === 'pier-nervous')!;
    const key = 'event:town-pier/pier-nervous';
    expect(until(() => f.phase === 'fight', 600)).toBe(true);
    delete store.state.flags[key];
    f.events = f.events.filter((e) => e.def.id !== ev.id);
    f.eventNext[ev.id] = 0;
    frame();
    expect(f.events.some((e) => e.def.id === ev.id)).toBe(true);
    expect(store.state.flags[key]).toBeUndefined();
    expect(said).not.toContain(ev.first);
    expect(until(() => f.phase === 'idle' || f.phase === 'waiting', 60, false)).toBe(true);
    frame();
    expect(store.state.flags[key]).toBe(true);
    expect(said.filter((t) => t === ev.first)).toHaveLength(1);
    expect(f.heldWords).toEqual([]);
  });

  it('the same touches at the same moment play out the same way', () => {
    const run = () => {
      vi.spyOn(Math, 'random').mockImplementation(makeRng(7).next);
      const { store, phases, until } = scene('arrival', 'town-pier', '2027-07-16T14:00:00Z');
      until(() => false, 240);
      return JSON.stringify({ stats: store.state.stats, phases });
    };
    expect(run()).toBe(run());
  });
});

describe('toasts', () => {
  it('stay up long enough to read: short ones 3.6 seconds, longer ones by their length, at most 12 (decisions entry 130)', () => {
    expect(toastMs('Not a fish: driftwood.')).toBe(3600);
    const first = content.locations['town-pier'].events.map((e) => e.first);
    for (const t of first) expect(toastMs(t)).toBeGreaterThanOrEqual(Math.min(12000, t.length * 60));
    expect(toastMs('x'.repeat(400))).toBe(12000);
  });
});

describe('sight casting (decisions entry 131)', () => {
  /** One fish of this length cruising rightward across the lagoon flat, and the bait out and waiting. */
  const setup = (lengthCm: number) => {
    const sc = scene('starter', 'lagoon', '2027-02-01T17:00:00Z');
    const { f } = sc;
    f.swimmers = [];
    const zone = f.zones.find((z) => f.loc.sightZones.includes(z.id))!;
    swim.spawn(f, ['sight'], zone);
    expect(f.swimmers).toHaveLength(1);
    const sw = f.swimmers[0];
    Object.assign(sw, { lengthCm, x: 0.1, y: f.yOf(0.25), dir: 0, speed: 0.05 });
    f.setPhase('waiting');
    return { ...sc, sw };
  };
  const baitAhead = (f: Fishing, sw: Swimmer, widths: number) => (f.floatPos = { x: sw.x + widths, y: sw.y });

  it('a bait landed up to three lengths ahead of a fish is seen, however big the fish', () => {
    const { f, sw } = setup(100);
    const L = swim.lenOf(f, sw);
    expect(3 * L).toBeGreaterThan(0.45);
    expect(swim.noticeReach(f, sw, 'landing')).toBeGreaterThanOrEqual(3 * L);
    baitAhead(f, sw, 2.9 * L);
    swim.noticeCheck(f, 'landing');
    expect(sw.state).toBe('approach');
  });

  it('a bait left waiting is seen no further off than a fifth of the screen, however big the fish', () => {
    const { f, sw } = setup(100);
    expect(swim.noticeReach(f, sw, 'waiting')).toBe(0.2);
    baitAhead(f, sw, 0.25);
    swim.noticeCheck(f, 'waiting');
    expect(sw.noticed).toBe(false);
    baitAhead(f, sw, 0.19);
    swim.noticeCheck(f, 'waiting');
    expect(sw.noticed).toBe(true);
  });

  it('a fish coming to the bait gives up once the bait gets away from it', () => {
    const { f, sw } = setup(40);
    baitAhead(f, sw, 0.15);
    swim.noticeCheck(f, 'landing');
    expect(sw.state).toBe('approach');
    let t = 0;
    while (sw.state === 'approach' && t < 5) {
      f.floatPos = { x: f.floatPos.x + 0.3 * DT, y: f.floatPos.y };
      swim.updateSwimmers(f, DT);
      t += DT;
    }
    expect(sw.state).toBe('cruise');
    expect(t).toBeLessThan(2);
    swim.noticeCheck(f, 'waiting');
    expect(sw.state).toBe('cruise');
  });

  it('and once it has had the time to swim there straight, and a second and a half more', () => {
    const { f, sw } = setup(40);
    baitAhead(f, sw, 0.15);
    swim.noticeCheck(f, 'landing');
    const chase = sw.chase!;
    expect(chase).toBeGreaterThan(1.5);
    let t = 0;
    // The bait keeps just ahead of it, never further: it is not outpaced, it simply never gets there.
    while (sw.state === 'approach' && t < 20) {
      swim.updateSwimmers(f, DT);
      baitAhead(f, sw, 0.15);
      t += DT;
    }
    expect(sw.state).toBe('cruise');
    expect(t).toBeCloseTo(chase, 0);
  });

  it('other bites wait for a fish only in the last second before it takes', () => {
    const { f, sw } = setup(40);
    baitAhead(f, sw, 0.19);
    swim.noticeCheck(f, 'landing');
    expect(sw.state).toBe('approach');
    expect(swim.arriving(f)).toBe(false);
    let t = 0;
    while (!swim.arriving(f) && t < 5) {
      swim.updateSwimmers(f, DT);
      t += DT;
    }
    expect(sw.state).toBe('approach');
    expect(t).toBeGreaterThan(0.3);
    expect(swim.arriving(f)).toBe(true);
  });
});
