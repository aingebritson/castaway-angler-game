/**
 * Fixes from Andy's playtest notes (docs/PLAYTEST-NOTES.md).
 */
import { describe, expect, it } from 'vitest';
import { loadContentNode } from '../src/content/loadNode';
import { type Ctx, loseFish, placeState, refusal } from '../src/state/actions';
import { migrate, newGame } from '../src/state/state';
import { locationOpen, onMap } from '../src/state/travel';

const { content } = loadContentNode();
const START = Date.parse('2027-02-01T14:00:00Z');
const ctx = (now = START): Ctx => ({ content, now, deviceTz: 'America/Belize' });
const bite = (speciesId: string) => ({ speciesId, lengthCm: 120, weightG: 9000, outcome: 'overmatched' }) as never;

describe('playtest fixes', () => {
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

  it('a place waiting on a lesson stays off the map; one waiting on a boat shows, locked', () => {
    const s = newGame(1, START);
    expect(onMap(s, ctx(), 'grove')).toBe(false);
    s.lessons.push('edge');
    expect(onMap(s, ctx(), 'grove')).toBe(true);
    expect(onMap(s, ctx(), 'mangrove-creek')).toBe(true);
    expect(locationOpen(s, ctx(), 'mangrove-creek')).toBe(false);
  });
});
