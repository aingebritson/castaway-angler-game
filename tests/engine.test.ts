/**
 * The render loop (src/scenes/engine.ts) and a place whose water changes while someone fishes it. The river's flood
 * pulse turns with the month; a tide turns within the hour. Either way the place must not change under a line that is
 * still out (decisions entry 143).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../src/scenes/engine';
import { newGame } from '../src/state/state';
import { Store } from '../src/state/store';
import { content, equip } from './helpers';
import { audio, cast, fishingOf, stage, thumb } from './stage';

afterEach(() => vi.unstubAllGlobals());

/** 31 December, low water: the river beach is out. A day later the bank behind it is flooded, and the beach is gone. */
const LOW = Date.parse('2027-12-31T15:00:00Z');
const RISING = Date.parse('2028-01-01T15:00:00Z');

function river(seed = 5) {
  let now = LOW;
  const s = equip(newGame(seed, now), 'river-cut', { bait: 200 });
  Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true });
  for (const id of [s.rig.hook!, s.rig.float ?? s.rig.hook!]) s.inventory[id] = 50;
  s.locationId = 'rio-channel';
  s.visited['rio-channel'] = true;
  const store = new Store(s, { content, now: () => now, deviceTz: 'America/Manaus' });
  const screen = stage();
  const phases: string[] = [];
  const reveals: string[] = [];
  const engine = new Engine(screen.canvas, store, audio, {
    onPhase: (p) => phases.push(p), showReveal: (r) => reveals.push(r.speciesId), toast: () => {},
  });
  engine.setLocation('rio-channel');
  engine.start();
  screen.run(1);
  return { engine, screen, phases, reveals, turn: () => { now = RISING; } };
}

const near = (e: Engine) => fishingOf(e).zones[0].id;

describe('a place whose water changes', () => {
  it('changes at once while nobody is casting', () => {
    const r = river();
    expect(near(r.engine)).toBe('beach');
    r.turn();
    r.screen.run(3);
    expect(near(r.engine)).toBe('flooded-bank');
  });

  it('waits for the line to come in when the bait is in the water', () => {
    const r = river();
    cast(fishingOf(r.engine), 90);
    r.screen.run(1.2);
    const f = fishingOf(r.engine);
    expect(f.phase).toBe('waiting');
    r.turn();
    r.screen.run(3);
    expect(r.engine.fishing).toBe(f);
    expect(near(r.engine)).toBe('beach');
    // Wind in by hand: the place changes as soon as the line is up.
    f.reset();
    r.screen.run(0.1);
    expect(near(r.engine)).toBe('flooded-bank');
  });

  it('never ends a fight: the fish is landed, the card is read, and then the place changes', () => {
    // Whichever of the first few casts brings a fish that fights and is landed.
    for (let seed = 1; seed < 30; seed++) {
      const r = river(seed);
      const hand = thumb(() => r.engine.fishing);
      cast(fishingOf(r.engine), 150);
      const f = fishingOf(r.engine);
      for (let i = 0; i < 80 && f.phase !== 'fight' && f.phase !== 'idle' && f.phase !== 'reveal'; i++) r.screen.run(0.5, hand);
      if (f.phase !== 'fight') continue;
      r.turn();
      let frames = 0;
      while ((f.phase as string) === 'fight' && frames < 3000) {
        r.screen.run(1 / 30, hand);
        frames++;
        expect(r.engine.fishing).toBe(f);
      }
      if (frames < 90) continue; // over before the engine would have looked at the water
      r.screen.run(3, hand);
      if (!r.reveals.length) continue;
      expect(f.phase).toBe('reveal');
      expect(near(r.engine)).toBe('beach');
      f.afterReveal();
      r.screen.run(0.1);
      expect(r.engine.fishing).not.toBe(f);
      expect(near(r.engine)).toBe('flooded-bank');
      return;
    }
    throw new Error('no fight was landed in thirty tries');
  });
});
