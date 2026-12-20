/**
 * The fish finder's big mark (decisions entry 138): a zone's label shows it when a legend could take there right
 * now. The rule is pure (`finderBigMark` in src/sim/catch.ts); which legends are still in the water is the save's
 * to say (`legendsInWater` in src/state/legends.ts); the scene reads both into the zone labels while aiming.
 */
import { describe, expect, it } from 'vitest';
import { content, ctxAt, equip } from './helpers';
import type { Legendary } from '../src/content/schema';
import type { GameAudio } from '../src/platform/audio';
import { Fishing } from '../src/scenes/fishing';
import { finderText } from '../src/scenes/fishing/draw';
import { type CatchCtx, type WaterCtx, finderBigMark, legendChance, legendDimensionHolds } from '../src/sim/catch';
import { rigFromPreset } from '../src/sim/simulate';
import { moonIndex } from '../src/sim/time';
import { addItem, sunAt } from '../src/state/actions';
import { hearOf, legendRec, legendsInWater } from '../src/state/legends';
import { type GameState, newGame } from '../src/state/state';
import { Store } from '../src/state/store';

/** A legend of our own, so the rule is tested apart from any record: one place, by day, three months, two moons, one bait. */
const base = Object.values(content.legendaries)[0];
const LEG: Legendary = {
  ...base,
  id: 'test-giant',
  spawn: { ...base.spawn, locationId: 'test-water', zone: 'deep', phases: ['day'], months: [8, 9, 10], moon: [3, 4], rig: ['popper'] },
};
const HOLDS: WaterCtx = { locationId: 'test-water', zoneId: 'deep', phase: 'day', month: 9, moon: 4 };

describe('the big mark, as a rule', () => {
  it('marks when his place, hour, months and moon all hold', () => {
    expect(finderBigMark([LEG], HOLDS)).toBe(true);
  });

  it('does not mark when any one of them fails', () => {
    expect(finderBigMark([LEG], { ...HOLDS, locationId: 'other-water' })).toBe(false);
    expect(finderBigMark([LEG], { ...HOLDS, zoneId: 'shallows' })).toBe(false);
    expect(finderBigMark([LEG], { ...HOLDS, phase: 'night' })).toBe(false);
    expect(finderBigMark([LEG], { ...HOLDS, moon: 0 })).toBe(false);
    expect(finderBigMark([LEG], { ...HOLDS, moon: undefined })).toBe(false);
  });

  it('does not mark out of his best months or hours, though he could still take then, at a cut chance', () => {
    const rig = rigFromPreset(content, 'river-popper');
    const off: CatchCtx = { ...HOLDS, content, month: 2, rig, method: 'lure' };
    expect(legendChance(LEG, off)).toBeGreaterThan(0);
    expect(finderBigMark([LEG], off)).toBe(false);
    const dusk: CatchCtx = { ...HOLDS, content, phase: 'dusk', rig, method: 'lure' };
    expect(legendChance(LEG, dusk)).toBeGreaterThan(0);
    expect(finderBigMark([LEG], dusk)).toBe(false);
  });

  it('ignores the rig: the sonar sees him whatever is on the hook', () => {
    const wrong: CatchCtx = { ...HOLDS, content, rig: rigFromPreset(content, 'river-giant'), method: 'bait' };
    expect(legendDimensionHolds(LEG, 'bait', wrong)).toBe(false);
    expect(legendChance(LEG, wrong)).toBe(0);
    expect(finderBigMark([LEG], wrong)).toBe(true);
  });

  it('a legend with no hours, months or moon of his own marks in his water at any time', () => {
    const any: Legendary = { ...LEG, spawn: { ...LEG.spawn, phases: [], months: [], moon: undefined } };
    for (const phase of ['dawn', 'day', 'dusk', 'night'] as const) expect(finderBigMark([any], { ...HOLDS, phase, month: 0, moon: undefined })).toBe(true);
    expect(finderBigMark([any], { ...HOLDS, zoneId: 'shallows' })).toBe(false);
  });

  it('shows nothing when no legend is in the water, and one mark for any of several', () => {
    expect(finderBigMark([], HOLDS)).toBe(false);
    const elsewhere: Legendary = { ...LEG, id: 'test-other', spawn: { ...LEG.spawn, zone: 'reef' } };
    expect(finderBigMark([elsewhere, LEG], HOLDS)).toBe(true);
    expect(finderBigMark([elsewhere], HOLDS)).toBe(false);
  });

  it('every legend and named fish in the content can show, in his own zone and nowhere else', () => {
    for (const leg of Object.values(content.legendaries)) {
      const s = leg.spawn;
      const at: WaterCtx = { locationId: s.locationId, zoneId: s.zone, phase: s.phases[0] ?? 'day', month: s.months[0] ?? 0, moon: s.moon?.[0] ?? 0 };
      expect(finderBigMark([leg], at), leg.id).toBe(true);
      for (const z of content.locations[s.locationId].zones) if (z.id !== s.zone) expect(finderBigMark([leg], { ...at, zoneId: z.id }), `${leg.id} at ${z.id}`).toBe(false);
    }
  });
});

describe('the legends still in the water', () => {
  const legends = Object.values(content.legendaries);
  const legend = legends.find((l) => l.tier !== 'named')!;
  const named = legends.find((l) => l.tier === 'named')!;
  const at = (leg: Legendary): WaterCtx => ({
    locationId: leg.spawn.locationId, zoneId: leg.spawn.zone, phase: leg.spawn.phases[0] ?? 'day', month: leg.spawn.months[0] ?? 0, moon: leg.spawn.moon?.[0] ?? 0,
  });

  it('a legend is in the water before anyone names him, and gone once he is kept', () => {
    const s = newGame(3, Date.parse('2027-03-10T15:00:00Z'));
    expect(legendsInWater(s, content)).toContain(legend);
    expect(finderBigMark(legendsInWater(s, content), at(legend))).toBe(true);
    legendRec(s, legend.id).fate = 'kept';
    expect(legendsInWater(s, content)).not.toContain(legend);
    expect(finderBigMark(legendsInWater(s, content), at(legend))).toBe(false);
  });

  it('one let go is still out there', () => {
    const s = newGame(3, Date.parse('2027-03-10T15:00:00Z'));
    legendRec(s, legend.id).fate = 'released';
    expect(finderBigMark(legendsInWater(s, content), at(legend))).toBe(true);
  });

  it('a named fish waits for his story to be told, as his bite does', () => {
    const s = newGame(3, Date.parse('2027-03-10T15:00:00Z'));
    expect(finderBigMark(legendsInWater(s, content), at(named))).toBe(false);
    hearOf(s, ctxAt('2027-03-10T15:00:00Z'), named.id);
    expect(finderBigMark(legendsInWater(s, content), at(named))).toBe(true);
  });
});

describe('the big mark on the zone labels', () => {
  const audio = new Proxy({}, { get: () => () => {} }) as GameAudio;
  // The legend that lies in the lagoon mouth, by day, in his months; the river is low in October.
  const leg = Object.values(content.legendaries).find((l) => l.spawn.locationId === 'rio-lagoon' && l.spawn.phases.includes('day') && l.spawn.months.includes(9))!;
  const NOON = Date.parse('2027-10-15T16:00:00Z');

  function sceneAt(now: number, finder: boolean, also: (s: GameState) => void = () => {}) {
    const s = equip(newGame(1, now), 'river-popper', { bait: 10 });
    Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true });
    s.locationId = 'rio-lagoon';
    s.visited['rio-lagoon'] = true;
    s.settings.sound = false;
    if (finder) addItem(s, 'fish-finder', 1);
    also(s);
    const store = new Store(s, { content, now: () => now, deviceTz: 'America/Belize' });
    return new Fishing(content.locations['rio-lagoon'], 0.42, { store, audio, onPhase: () => {}, showReveal: () => {}, toast: () => {} });
  }

  it('shows over his zone only, with a finder aboard, while his conditions hold', () => {
    expect(leg).toBeTruthy();
    const ctx = ctxAt(NOON);
    expect(sunAt(ctx, 'rio-lagoon').phase).toBe('day');
    expect(finderBigMark([leg], { locationId: 'rio-lagoon', zoneId: leg.spawn.zone, phase: 'day', month: 9, moon: moonIndex(NOON) })).toBe(true);
    const lines = finderText(sceneAt(NOON, true));
    expect(lines[leg.spawn.zone].big).toBe(true);
    for (const [zone, line] of Object.entries(lines)) if (zone !== leg.spawn.zone) expect(line.big, zone).toBe(false);
    // the counts are still read beside it
    expect(lines[leg.spawn.zone].text).toMatch(/kinds? below/);
  });

  it('shows nothing without a finder, at night, out of his months, or once he is kept', () => {
    expect(finderText(sceneAt(NOON, false))).toEqual({});
    const night = Date.parse('2027-10-16T03:00:00Z');
    expect(finderText(sceneAt(night, true))[leg.spawn.zone].big).toBe(false);
    const june = Date.parse('2027-06-15T16:00:00Z');
    expect(finderText(sceneAt(june, true))[leg.spawn.zone]?.big ?? false).toBe(false);
    const kept = sceneAt(NOON, true, (s) => {
      legendRec(s, leg.id).fate = 'kept';
    });
    expect(finderText(kept)[leg.spawn.zone].big).toBe(false);
  });
});
