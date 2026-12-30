/**
 * The one condition language (src/state/conditions.ts): the world's part judged where it is asked about, the
 * player's part, "not", and the hotspots and unlocks that once had languages of their own.
 */
import { describe, expect, it } from 'vitest';
import { content, ctxAt } from './helpers';
import { assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import type { Cond, Hotspot } from '../src/content/schema';
import { type Ctx, holds, hotspotVisible, whenHolds } from '../src/state/actions';
import { newGame } from '../src/state/state';
import { locationOpen, lockReason, onMap } from '../src/state/travel';

const at = (iso: string): Ctx => ctxAt(iso);

function player(locationId: string) {
  const s = newGame(1, Date.parse('2027-07-16T12:00:00Z'));
  s.flags.launched = true;
  s.locationId = locationId;
  return s;
}

describe('conditions', () => {
  it('"not" holds when its condition does not', () => {
    const s = player('town-pier');
    const ctx = at('2027-07-16T12:00:00Z');
    const flag: Cond = { type: 'flag', flag: 'seen-the-boto' };
    expect(holds({ type: 'not', cond: flag }, s, ctx)).toBe(true);
    s.flags['seen-the-boto'] = true;
    expect(holds({ type: 'not', cond: flag }, s, ctx)).toBe(false);
  });

  it('"met" holds once a person’s first meeting has played, and not on an errand alone (decisions entry 129)', () => {
    const s = player('town-pier');
    const ctx = at('2027-07-16T12:00:00Z');
    const met: Cond = { type: 'met', person: 'tobias' };
    expect(holds(met, s, ctx)).toBe(false);
    s.people.tobias = { lastTalkAt: 0, heard: ['offer:tobias-1'], talkHeld: [] };
    expect(holds(met, s, ctx)).toBe(false);
    s.people.tobias.heard.push('meet');
    expect(holds(met, s, ctx)).toBe(true);
  });

  it('the content check refuses "met" for someone who is not a person', () => {
    const files = readContentFiles();
    const people = files['people.json'] as { id: string; remarks: { when: unknown[][] }[] }[];
    people.find((p) => p.id === 'delphine')!.remarks[0].when = [[{ type: 'met', person: 'no-such-person' }]];
    const { issues } = assembleContent(files);
    expect(issues.errors.some((e) => e.includes('delphine') && e.includes('no-such-person'))).toBe(true);
  });

  it('the world’s part is judged on the clock where the player is', () => {
    // Belize is six hours behind UTC: 03:00 UTC is nine at night on the pier.
    const s = player('town-pier');
    const evening: Cond = { type: 'hours', from: 20, to: 23 };
    expect(holds(evening, s, at('2027-07-16T03:00:00Z'))).toBe(true);
    expect(holds(evening, s, at('2027-07-16T15:00:00Z'))).toBe(false);
    expect(whenHolds([[evening], [{ type: 'phase', phases: ['day'] }]], s, at('2027-07-16T15:00:00Z'))).toBe(true);
  });

  it('for an unlock, the world’s part is judged at the place it opens, not where the player is', () => {
    // 04:30 UTC in July: half past ten at night in Belize, half past eight in Alaska.
    const s = player('town-pier');
    const ctx = at('2027-07-16T04:30:00Z');
    const late: Cond = { type: 'hours', from: 22, to: 23 };
    expect(holds(late, s, ctx)).toBe(true);
    expect(holds(late, s, ctx, { locationId: 'kenai-river' })).toBe(false);
  });

  it('a place waiting on an item it names says why, and opens once the item is in the bag', () => {
    const why = 'The river is too fast to wade. A drift boat would do it.';
    const pier = content.locations['town-pier'];
    const c = { ...content, locations: { ...content.locations, 'town-pier': { ...pier, unlock: [{ type: 'carrying' as const, item: 'skiff', why }] } } };
    const s = player('port-esperanza');
    const ctx: Ctx = { content: c, now: Date.parse('2027-07-16T12:00:00Z'), deviceTz: 'America/Belize' };
    expect(locationOpen(s, ctx, 'town-pier')).toBe(false);
    expect(lockReason(s, ctx, 'town-pier')).toBe(why);
    s.inventory.skiff = 1;
    expect(locationOpen(s, ctx, 'town-pier')).toBe(true);
  });

  it('a place waiting on a lesson stays off the map; one waiting on a boat shows, locked', () => {
    const s = newGame(1, Date.parse('2027-02-01T14:00:00Z'));
    const ctx = at('2027-02-01T14:00:00Z');
    expect(onMap(s, ctx, 'grove')).toBe(false);
    s.lessons.push('edge');
    expect(onMap(s, ctx, 'grove')).toBe(true);
    expect(onMap(s, ctx, 'mangrove-creek')).toBe(true);
    expect(locationOpen(s, ctx, 'mangrove-creek')).toBe(false);
  });

  it('a hotspot shows while one of its groups holds', () => {
    const recipe = Object.keys(content.recipes)[0];
    const h = { id: 'test', kind: 'pickup', x: 0.5, y: 0.5, label: 'Test', glyph: '?', when: [[{ type: 'recipe', recipe }], [{ type: 'flag', flag: 'open' }, { type: 'not', cond: { type: 'flag', flag: 'shut' } }]] } as Hotspot;
    const s = player('town-pier');
    const ctx = at('2027-07-16T12:00:00Z');
    expect(hotspotVisible(s, ctx, h)).toBe(false);
    s.flags.open = true;
    expect(hotspotVisible(s, ctx, h)).toBe(true);
    s.flags.shut = true;
    expect(hotspotVisible(s, ctx, h)).toBe(false);
    s.recipesKnown.push(recipe);
    expect(hotspotVisible(s, ctx, h)).toBe(true);
    expect(hotspotVisible(s, ctx, { ...h, when: undefined })).toBe(true);
  });

  it('the content check refuses a hotspot or an unlock that names something missing', () => {
    const files = readContentFiles();
    const locs = files['locations/belize-cayes.json'] as { id: string; unlock: unknown[]; scene: { hotspots: { when?: unknown }[] } }[];
    const pier = locs.find((l) => l.id === 'town-pier')!;
    pier.scene.hotspots[0].when = [[{ type: 'not', cond: { type: 'know', lesson: 'no-such-lesson' } }]];
    pier.unlock = [{ type: 'carrying', item: 'no-such-item' }, { type: 'carrying', items: ['skiff', 'no-such-boat'] }, { type: 'carrying', item: 'skiff', items: ['skiff', 'raft'] }];
    const { issues } = assembleContent(files);
    expect(issues.errors.some((e) => e.includes('location town-pier unlock') && e.includes('no-such-boat'))).toBe(true);
    expect(issues.errors.filter((e) => e.includes('needs a species, an item or a list of items'))).toHaveLength(1);
    expect(issues.errors.some((e) => e.includes('hotspot town-pier') && e.includes('no-such-lesson'))).toBe(true);
    expect(issues.errors.some((e) => e.includes('location town-pier unlock') && e.includes('no-such-item'))).toBe(true);
  });
});
