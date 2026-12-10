/**
 * Losing a fish, and what is left after: where the guide notes it, the rig when the last lure goes, and a hook
 * straightened by a fish too long for it. From Andy's playtest notes (docs/PLAYTEST-NOTES.md).
 */
import { describe, expect, it } from 'vitest';
import { content, ctxAt } from './helpers';
import { type Ctx, loseFish, placeState, refusal } from '../src/state/actions';
import { makeFishBite } from '../src/sim/catch';
import { rigFromPreset } from '../src/sim/simulate';
import { migrate, newGame } from '../src/state/state';

const START = Date.parse('2027-02-01T14:00:00Z');
const ctx = (now = START): Ctx => ctxAt(now);
const bite = (speciesId: string) => ({ speciesId, lengthCm: 120, weightG: 9000, outcome: 'overmatched' }) as never;

describe('losing a fish', () => {
  it('a fish lost on the line is noted where it happened, not under "place not yet known"', () => {
    const s = newGame(1, START);
    s.locationId = 'rocky-point';
    loseFish(s, ctx(), bite('gymnothorax-moringa'), 'shallows', 'pulled');
    const e = s.guide['gymnothorax-moringa'];
    expect(e.state).toBe('sighted');
    expect(placeState(e, 'rocky-point')).toBe('seen');
  });

  it('a fish that refuses the bait is noted where it happened', () => {
    const s = newGame(1, START);
    s.locationId = 'lagoon';
    refusal(s, ctx(), 'albula-vulpes', 'bait');
    expect(placeState(s.guide['albula-vulpes'], 'lagoon')).toBe('seen');
  });

  it('an old save takes the place of a lost fish from its journal', () => {
    const s = newGame(1, START);
    s.guide['gymnothorax-moringa'] = { state: 'sighted', count: 0, released: 0, cells: {}, rumours: [] };
    s.journal.push({ id: 99, at: START, kind: 'away', text: 'Something big…', locationId: 'rocky-point', speciesId: 'gymnothorax-moringa' });
    const back = migrate(JSON.parse(JSON.stringify(s)), START);
    expect(placeState(back.guide['gymnothorax-moringa'], 'rocky-point')).toBe('seen');
  });

  it('losing the last lure puts the rig back on hook and bait', () => {
    const s = newGame(1, START);
    s.flags.hasRod = true;
    s.locationId = 'rocky-point';
    s.inventory['feather-lure'] = 1;
    s.rig.lure = 'feather-lure';
    s.rig.method = 'lure';
    loseFish(s, ctx(), bite('caranx-ruber'), 'shallows', 'snapped');
    expect(s.inventory['feather-lure'] ?? 0).toBe(0);
    expect(s.rig.method).toBe('bait');
  });

  it('a fish too long for the hook says it straightened the hook, and the hook is kept', () => {
    const rig = rigFromPreset(content, 'starter');
    expect(rig.method).toBe('bait');
    const maxCm = rig.hook!.hook!.maxCm;
    const sp = content.species['sphyraena-barracuda'];
    const big = makeFishBite({ content, rig } as never, sp, maxCm + 20, 4000);
    expect(big.tooBig).toBe(true);
    expect(big.outcome).toBe('overmatched');
    expect(makeFishBite({ content, rig } as never, sp, maxCm - 5, 200).tooBig).toBeUndefined();

    const s = newGame(1, START);
    s.locationId = 'rocky-point';
    s.rig.method = 'bait';
    s.rig.hook = rig.hook!.id;
    s.inventory[rig.hook!.id] = 1;
    const events = loseFish(s, ctx(), { ...big, ratio: 1.6 }, 'shallows', 'snapped');
    expect(s.inventory[rig.hook!.id]).toBe(1);
    expect(JSON.stringify(events)).toContain('The hook straightened');
    expect(s.journal.at(-1)!.text).toContain('I need a bigger one');
  });
});
