/**
 * One door to a person (decisions entry 150): a market or a shop belongs to whoever keeps it, so its button opens
 * them and they need no second dot of their own. Rodel Bautista had two in Homer; he is behind the plant dock now.
 */
import { describe, expect, it } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import type { Location } from '../src/content/schema';
import { type GameState, newGame } from '../src/state/state';
import { hotspotVisible } from '../src/state/conditions';
import { acceptQuest, currentQuest } from '../src/state/port';
import { ask, doorOf, hasNews, hearOffer, newsFor, opening, reportBack, topicsNow, whoIsAt } from '../src/state/talk';
import { content, ctxAt } from './helpers';

const ctx = ctxAt('2027-06-20T20:00:00Z');
const homer = content.locations.homer;

/** In Homer, with these errands taken or done, and nobody met but the ones who gave them. */
function inHomer(quests: Record<string, 'active' | 'done'>, flags: string[] = []): GameState {
  const s = newGame(4, ctx.now);
  Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true, hasRod: true }, Object.fromEntries(flags.map((f) => [f, true])));
  s.locationId = 'homer';
  s.visited.homer = true;
  for (const [id, state] of Object.entries(quests)) {
    s.quests[id] = { state, progress: 0 };
    s.people[content.quests[id].personId] ??= { lastTalkAt: 0, heard: ['meet'], talkHeld: [] };
  }
  return s;
}

/** The buttons that open Rodel now. */
const doors = (s: GameState, who = 'rodel') => homer.scene.hotspots.filter((h) => hotspotVisible(s, ctx, h) && whoIsAt(content, h) === who).map((h) => h.id);

describe('a person has one door', () => {
  it('in every town: no two buttons open the same person', () => {
    const twice: string[] = [];
    for (const loc of Object.values(content.locations)) {
      const seen = new Set<string>();
      for (const h of loc.scene.hotspots) {
        const who = whoIsAt(content, h);
        if (who && seen.has(who)) twice.push(`${who} at ${loc.id}`);
        if (who) seen.add(who);
      }
    }
    expect(twice).toEqual([]);
  });

  it('and the validator says so if one is added', () => {
    const files = structuredClone(readContentFiles());
    const town = (files['locations/alaska.json'] as Location[]).find((l) => l.id === 'homer')!;
    town.scene.hotspots.push({ id: 'rodel', kind: 'npc', x: 0.7, y: 0.72, label: 'Rodel Bautista', glyph: '🧑🏽', ref: 'rodel' });
    expect(assembleContent(files).issues.errors).toEqual([expect.stringContaining('rodel already has a door here, "market"')]);
  });
});

describe('Rodel, at the plant dock', () => {
  it('can be found in every case he could before: after a first sale, Kit’s first errand, or Augie’s', () => {
    expect(doors(inHomer({}))).toEqual([]);
    expect(doors(inHomer({}, ['sold:alaska']))).toEqual(['market']);
    expect(doors(inHomer({ 'kit-1': 'done' }))).toEqual(['market']);
    expect(doors(inHomer({ 'augie-1': 'done' }))).toEqual(['market']);
    expect(doors(inHomer({ 'rodel-1': 'active' }))).toEqual(['market']);
  });

  it('is gone once his box is full, by whichever way he was found, and the dock stays open without him', () => {
    for (const by of ['kit-1', 'augie-1']) {
      const s = inHomer({ [by]: 'done', 'rodel-1': 'done', 'rodel-2': 'done', 'rodel-3': 'done' }, ['sold:alaska']);
      expect(doors(s), by).toEqual([]);
      expect(homer.scene.hotspots.filter((h) => h.kind === 'market' && hotspotVisible(s, ctx, h)).map((h) => h.id), by).toEqual(['plant-dock']);
    }
  });

  it('says everything he has to say there: the meeting, his errands told, taken and reported, his topics, and the dot throughout', () => {
    const s = inHomer({ 'augie-1': 'done' });
    s.people.kit = { lastTalkAt: 0, heard: ['meet'], talkHeld: [] };
    const door = { locationId: 'homer', hotspotId: 'market' };
    expect(doorOf(s, ctx, 'rodel')).toEqual(door);
    expect(hasNews(s, ctx, 'rodel')).toBe(true);
    // The market sheet opens on its keeper, as every market's does: the first meeting, then his errand.
    const keeper = whoIsAt(content, homer.scene.hotspots.find((h) => h.id === door.hotspotId)!)!;
    opening(s, ctx, keeper);
    expect(s.people.rodel.heard).toEqual(expect.arrayContaining(['meet', 'offer:rodel-1']));
    const asked = new Set<string>();
    for (const id of ['rodel-1', 'rodel-2', 'rodel-3']) {
      hearOffer(s, ctx, 'rodel');
      expect(currentQuest(s, content, 'rodel', ctx)?.quest.id).toBe(id);
      expect(s.people.rodel.heard).toContain(`offer:${id}`);
      acceptQuest(s, ctx, id);
      s.quests[id].state = 'ready';
      expect(newsFor(s, ctx, 'rodel').report, id).toBe(true);
      expect(doorOf(s, ctx, 'rodel'), id).toEqual(door);
      for (const t of topicsNow(s, ctx, 'rodel')) {
        expect(ask(s, ctx, 'rodel', t.id), t.id).not.toEqual([]);
        asked.add(t.id);
      }
      reportBack(s, ctx, 'rodel');
      expect(s.quests[id].state, id).toBe('done');
      expect(s.people.rodel.heard).toContain(`done:${id}`);
    }
    expect([...asked]).toEqual(expect.arrayContaining(['the-road', 'the-house', 'son']));
    expect(doorOf(s, ctx, 'rodel')).toBeNull();
  });
});

describe('Homer’s buttons', () => {
  it('stand far enough apart to read every name on a phone', () => {
    // On a screen 390 wide and 844 tall: a 48-pixel dot over its name, whose letters run about 6.2 pixels wide.
    // Near an edge the name runs inward from the dot, as App.tsx places it.
    const names = homer.scene.hotspots.filter((h) => h.id !== 'plant-dock').map((h) => {
      const w = h.label.length * 6.2;
      const x = h.x * 390;
      const left = h.x < 0.25 ? x - 24 : h.x > 0.75 ? x + 24 - w : x - w / 2;
      return { id: h.id, left, right: left + w, top: h.y * 844 + 18, bottom: h.y * 844 + 30 };
    });
    const over = names.flatMap((a, i) => names.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map((b) => `${a.id} and ${b.id}`));
    expect(over).toEqual([]);
  });
});
