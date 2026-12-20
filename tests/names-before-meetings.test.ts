/**
 * Decisions entry 134: nobody is named before they are met, in any kind of line. A line in a list (idle lines, a
 * daily opener, a companion's bubbles, a legend's story thoughts) may wait on a condition; errands wait on the
 * meetings their words need; Marlys's door waits on Augie. The lint's side is in writing.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { loadContentNode, readContentFiles } from '../src/content/loadNode';
import { type Said, sayOf } from '../src/content/schema';
import { makeRng } from '../src/sim/rng';
import type { Ctx, GameEvent } from '../src/state/actions';
import { companionLine } from '../src/state/companions';
import { hotspotVisible, sayable } from '../src/state/conditions';
import { dailyWord } from '../src/state/daily';
import { legendLost } from '../src/state/legends';
import { currentQuest, questReady, turnIn } from '../src/state/port';
import { type GameState, newGame } from '../src/state/state';

const { content } = loadContentNode();
const NOW = Date.parse('2027-02-10T16:00:00Z');
const DAY = 86400e3;
const ctx: Ctx = { content, now: NOW, deviceTz: 'America/Belize' };
const met = (s: GameState, ...ids: string[]) => ids.forEach((id) => (s.people[id] = { lastTalkAt: 0, heard: ['meet'], talkHeld: [] }));
const thought = (ev: GameEvent[]) => (ev.find((e) => e.type === 'thought') as { lines: string[] }).lines;

describe('a line that waits on a meeting', () => {
  it('is said only once its condition holds; plain lines always are', () => {
    const s = newGame(1, NOW);
    const lines: Said[] = ['Grunt’s a dollar a pound.', { say: 'Marisol says otherwise.', when: [[{ type: 'met', person: 'marisol' }]] }];
    expect(sayable(lines, s, ctx)).toEqual(['Grunt’s a dollar a pound.']);
    met(s, 'marisol');
    expect(sayable(lines, s, ctx)).toEqual(['Grunt’s a dollar a pound.', 'Marisol says otherwise.']);
  });

  it('in a legend’s story: the Hatch Cover’s first loss names Augie only to a player who has met him', () => {
    const lost = content.legendaries['hatch-cover'].story!.lost[0];
    expect(lost.some((l) => typeof l !== 'string')).toBe(true);
    const stranger = newGame(2, NOW);
    expect(thought(legendLost(stranger, ctx, 'hatch-cover'))).toEqual(lost.filter((l) => typeof l === 'string'));
    const friend = newGame(3, NOW);
    met(friend, 'augie');
    expect(thought(legendLost(friend, ctx, 'hatch-cover'))).toEqual(lost.map(sayOf));
  });

  it('in a companion’s bubbles: Raimundo names Joelma once she is met, and a cue with nothing to say falls through', () => {
    const c = content.companions.find((x) => x.id === 'raimundo-mariua-waterfront')!;
    const joelma = 'Who taught you? Don’t say Joelma.';
    const draws = (cues: string[], s?: GameState) => {
      const rng = makeRng(4);
      return new Set(Array.from({ length: 200 }, () => companionLine(c, cues, [], rng, s, s && ctx)));
    };
    const s = newGame(4, NOW);
    met(s, 'raimundo');
    expect(draws(['land']).has(joelma)).toBe(false);
    expect(draws(['land'], s).has(joelma)).toBe(false);
    met(s, 'joelma');
    expect(draws(['land'], s).has(joelma)).toBe(true);
    // The jaraqui's own line is about Bené: before he is met, the next cue speaks instead.
    expect(c.lines['land:semaprochilodus-insignis'].every((l) => typeof l !== 'string')).toBe(true);
    const land = new Set(sayable(c.lines.land, s, ctx));
    for (const l of draws(['land:semaprochilodus-insignis', 'land'], s)) expect(land.has(l!)).toBe(true);
  });

  it('in a daily word: Tobias’s rumour opener about Delphine waits until she is met', () => {
    const opener = 'Delphine heard it first, so the whole town know it, but I tell it better.';
    const openers = (s: GameState) => {
      const out = new Set<string>();
      for (let d = 0; d < 90; d++) {
        const w = dailyWord(s, { ...ctx, now: NOW + d * DAY }, 'tobias', content.people.tobias.daily!);
        if (w && w.beats.length > 1) out.add(w.beats[1].say!);
      }
      return out;
    };
    const s = newGame(5, NOW);
    expect(openers(s).size).toBeGreaterThan(0);
    expect(openers(s).has(opener)).toBe(false);
    met(s, 'delphine');
    expect(openers(s).has(opener)).toBe(true);
  });

  it('the content check keeps a plain line in every list but a companion’s cue, and checks the conditions', () => {
    const files = structuredClone(readContentFiles()) as Record<string, any>;
    const people = files['people.json'] as { id: string; idle: Said[] }[];
    const delphine = people.find((p) => p.id === 'delphine')!;
    delphine.idle = delphine.idle.map((l) => ({ say: sayOf(l), when: [[{ type: 'met', person: 'marisol' }]] }));
    const tobias = people.find((p) => p.id === 'tobias')!;
    tobias.idle = [...tobias.idle, { say: 'Ask Nobody.', when: [[{ type: 'met', person: 'nobody' }]] }];
    const comps = files['companions.json'] as { id: string; lines: Record<string, Said[]> }[];
    const raimundo = comps.find((c) => c.id === 'raimundo-mariua-waterfront')!;
    raimundo.lines.arrive = raimundo.lines.arrive.map((l) => ({ say: sayOf(l), when: [[{ type: 'met', person: 'bene' }]] }));
    const errors = assembleContent(files).issues.errors;
    expect(errors.some((e) => e.includes('person delphine idle') && e.includes('every line waits'))).toBe(true);
    expect(errors.some((e) => e.includes('person tobias idle') && e.includes('nobody'))).toBe(true);
    expect(errors.some((e) => e.includes('raimundo-mariua-waterfront'))).toBe(false);
  });
});

describe('errands that wait on a meeting', () => {
  /** Errands whose only wait is on meetings, with what they wait for. */
  const held = Object.values(content.quests).filter((q) => q.when?.every((g) => g.every((c) => c.type === 'met')));

  it('are the ten whose words name someone the player may not have met', () => {
    expect(held.map((q) => q.id).sort()).toEqual(['augie-2', 'bene-2', 'bene-3', 'delphine-4', 'prado-3', 'raimundo-5', 'reyes-2', 'rodel-3', 'socorro-1', 'tobias-3']);
  });

  it('are not offered until then, and a save that had already taken one keeps it and can finish it', () => {
    for (const q of held) {
      const wait = [...new Set(q.when!.flat().map((c) => (c.type === 'met' ? c.person : '')))];
      const s = newGame(6, NOW);
      for (const prev of content.questsByPerson[q.personId]) {
        if (prev.id === q.id) break;
        s.quests[prev.id] = { state: 'done', progress: 0 };
      }
      met(s, q.personId);
      expect(currentQuest(s, content, q.personId, ctx), q.id).toBeNull();
      met(s, ...wait);
      expect(currentQuest(s, content, q.personId, ctx)?.quest.id, q.id).toBe(q.id);
      // Taken before it waited: still theirs, with nobody else met, and handed in as before.
      const t = newGame(7, NOW);
      for (const prev of content.questsByPerson[q.personId]) if (prev.order < q.order) t.quests[prev.id] = { state: 'done', progress: 0 };
      t.quests[q.id] = { state: 'ready', progress: 99 };
      met(t, q.personId);
      expect(currentQuest(t, content, q.personId, ctx)?.quest.id, q.id).toBe(q.id);
      if (q.goal.type !== 'craft' && q.goal.type !== 'deliver' && q.goal.type !== 'pay') {
        expect(questReady(t, q), q.id).toBe(true);
        turnIn(t, ctx, q.id);
        expect(t.quests[q.id].state, q.id).toBe('done');
      }
    }
  });
});

describe('Marlys’s door', () => {
  const door = content.locations.homer.scene.hotspots.find((h) => h.kind === 'npc' && h.ref === 'marlys')!;

  it('opens once Augie’s first errand is taken, not Kit’s, and stays open once she is met', () => {
    const s = newGame(8, NOW);
    s.quests['kit-1'] = { state: 'active', progress: 0 };
    expect(hotspotVisible(s, ctx, door)).toBe(false);
    s.quests['augie-1'] = { state: 'active', progress: 0 };
    expect(hotspotVisible(s, ctx, door)).toBe(true);
    const t = newGame(9, NOW);
    t.quests['kit-1'] = { state: 'done', progress: 0 };
    met(t, 'marlys');
    expect(hotspotVisible(t, ctx, door)).toBe(true);
  });
});
