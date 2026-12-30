/**
 * The castaway's next thought. Derived from state every time, never stored, so
 * the player can never be left without a way forward.
 */
import { goalCount, goalProgress } from './port';
import type { Content } from '../content/assemble';
import { type Ctx, fishKinds, has, raftStatus } from './actions';
import { nextLesson } from './lessons';
import { sourceOf } from './sources';
import { currentQuest, doorOf } from './talk';
import { recipeView, craftCheck } from '../sim/world';
import type { GameState } from './state';

export interface Goal {
  text: string;
  /** Location the goal points at, for the map. */
  where?: string;
  /** Hotspot at that location to ring in gold. */
  hs?: string;
  /** Stable name for this goal, so the castaway does not keep saying it. */
  key: string;
  /**
   * What makes the castaway say it out loud: 'now' the moment it becomes the
   * goal, 'arrive' each time they walk into the place it points at, null
   * never (the walkthrough or a card is already saying it).
   */
  nudge: 'now' | 'arrive' | null;
}

/**
 * The player's rank, an index into STAGE_NAMES. On the island it follows the island's own tools; after it,
 * the boats, charts and fish finder held, in any region: a tier-1 boat makes a Deckhand, a tier-2 boat or a
 * passage chart a Skipper, and a chart with a fish finder a Voyager.
 */
export function stage(s: GameState, content: Content): number {
  if (s.flags.launched) {
    const held = Object.keys(s.inventory).filter((id) => s.inventory[id] > 0).map((id) => content.items[id]).filter((i) => !!i);
    const chart = held.some((i) => i.kind === 'chart');
    const boat = Math.max(-1, ...held.map((i) => i.boat?.tier ?? -1));
    if (chart && held.some((i) => i.finder)) return 6;
    if (chart || boat >= 2) return 5;
    return boat >= 1 ? 4 : 3;
  }
  if (has(s, 'bamboo-rod') && has(s, 'braided-line')) return 2;
  if (has(s, 'stone-knife')) return 1;
  return 0;
}

export const STAGE_NAMES = ['Washed up', 'Toolmaker', 'Angler', 'Raft', 'Deckhand', 'Skipper', 'Voyager', 'Master'];

/** After the island, the next thought comes from whoever you owe a visit. */
function portGoal(s: GameState, ctx: Ctx): Goal | null {
  const { content } = ctx;
  const port = Object.values(content.locations).find((l) => l.kind === 'port' && l.regionId === content.locations[s.locationId]?.regionId)
    ?? Object.values(content.locations).find((l) => l.kind === 'port');
  if (!port) return null;
  // Errands from this region's people come first; a ready one points at the town of whoever set it.
  const regionOf = (qid: string) => content.locations[content.people[content.quests[qid].personId]?.locationId]?.regionId;
  const here = port.regionId;
  const entries = Object.entries(s.quests).filter(([id]) => content.quests[id]).sort(([a], [b]) => Number(regionOf(b) === here) - Number(regionOf(a) === here));
  const ready = entries.find(([, q]) => q.state === 'ready');
  if (ready) return { text: `${content.people[content.quests[ready[0]].personId].name} will want to hear about it.`, where: content.people[content.quests[ready[0]].personId].locationId, key: `told:${ready[0]}`, nudge: 'now' };
  const active = entries.find(([id, q]) => q.state === 'active' && regionOf(id) === here) ?? entries.find(([, q]) => q.state === 'active');
  if (active) {
    const q = content.quests[active[0]];
    const g = q.goal;
    const n = goalCount(q);
    return { text: `${content.people[q.personId].name}: ${q.progressText.toLowerCase()}${n > 1 ? ` (${goalProgress(s, ctx, q)} of ${n})` : ''}.`, where: 'locationId' in g ? g.locationId : g.type === 'answer' || g.type === 'quiz' ? content.people[q.personId].locationId : undefined, key: `quest:${active[0]}`, nudge: null };
  }
  const local = Object.values(content.people).filter((p) => content.locations[p.locationId]?.regionId === here);
  if (!entries.some(([id]) => regionOf(id) === here) && local.length) {
    // Each region says this in its own words (Region.townGoal); the validator makes sure every region with a port has them.
    return { text: content.regions[here]?.townGoal ?? 'A new town. Somebody here will know the water.', where: port.id, key: `town:${here}`, nudge: null };
  }
  // Someone here has an errand not yet taken, and their door is open: ring it, an errand not yet heard first (decisions entry 135).
  const asking = local.map((p) => ({ p, cur: currentQuest(s, content, p.id, ctx), door: doorOf(s, ctx, p.id) })).filter((x) => x.cur && !x.cur.save && x.door);
  const next = asking.find((x) => !s.people[x.p.id]?.heard.includes(`offer:${x.cur!.quest.id}`)) ?? asking[0];
  if (next) return { text: 'Someone in town may have another errand.', where: next.door!.locationId, hs: next.door!.hotspotId, key: 'errand', nudge: null };
  const open = local.some((p) => (content.questsByPerson[p.id] ?? []).some((q) => !s.quests[q.id]))
    || Object.values(content.questsByPerson).some((list) => list.some((q) => !s.quests[q.id]));
  return open ? { text: 'Someone in town may have another errand.', where: port.id, key: 'errand', nudge: null } : null;
}

export function nextGoal(s: GameState, ctx: Ctx): Goal | null {
  const { content } = ctx;
  if (s.flags.launched) return portGoal(s, ctx);
  const caught = fishKinds(s, content);
  // The walkthrough says these itself; only someone who skipped it needs telling.
  const early = s.flags.tutDone ? 'now' : null;
  if (!s.flags.hasRod) return { text: 'Something long and thin is tangled in the wrack on the beach.', where: 'beach', hs: 'old-rod', key: 'rod', nudge: early };
  if (!s.everHeld['sand-flea'] && !s.everHeld['small-crab'] && !s.everHeld['cut-bait']) {
    return { text: 'Bait first. The wet sand at the water’s edge is alive with sand fleas.', where: 'beach', hs: 'swash', key: 'bait', nudge: early };
  }
  if (s.stats.catches === 0) return { text: 'The rocks at the point look fishy. Drag back and let go to cast.', where: 'rocky-point', key: 'first-cast', nudge: early };
  const made = madeNext(s, ctx);
  if (made) return made;
  const raft = raftStatus(s);
  const lesson = nextLesson(s, content);
  if (lesson?.id === 'bearing' && caught < content.balance.bearing.speciesNeeded) {
    return { text: `I should know these waters before I trust a raft to them. ${caught} of ${content.balance.bearing.speciesNeeded} kinds of fish so far.`, key: 'know-waters', nudge: null };
  }
  if (lesson?.hint) return { text: lesson.hint, key: `lesson:${lesson.id}`, nudge: null };
  if (!raft.bearing) return null;
  const missing = raft.parts.filter((p) => !p.done);
  // Said again each time a part is finished, so the castaway always knows what is left.
  if (missing.length) return { text: `The raft still needs: ${missing.map((p) => content.items[p.id].name.toLowerCase()).join(', ')}.`, where: 'camp', hs: 'raft', key: `raft:${missing.map((p) => p.id).join(',')}`, nudge: 'now' };
  return { text: 'The raft is ready. The wind is fair.', where: 'camp', hs: 'raft', key: 'raft-ready', nudge: 'now' };
}

const ONE_OFF = ['tool', 'station', 'utility', 'rod', 'line', 'float', 'sinker', 'lure', 'trap', 'hook'];

/** Not made yet, and either a tool or tackle, or a material a lesson is waiting on (cordage, before the float). */
export function worthMaking(s: GameState, content: Content, itemId: string): boolean {
  const out = content.items[itemId];
  if (!out || s.everHeld[itemId]) return false;
  return ONE_OFF.includes(out.kind) || content.lessons.some((l) => !s.lessons.includes(l.id) && l.after.includes(itemId));
}

/**
 * Something the castaway has learned how to make but has not made yet: say
 * what is still missing and where it is, oldest idea first so tools come
 * before the things they make.
 */
function madeNext(s: GameState, ctx: Ctx): Goal | null {
  const { content } = ctx;
  for (const id of s.recipesKnown) {
    const r = content.recipes[id];
    if (!r || r.tier >= 3 || recipeView(r, s.recipesKnown) !== 'known') continue;
    const out = content.items[r.output.item];
    if (!worthMaking(s, content, out.id)) continue;
    const name = out.name.toLowerCase();
    const missingTool = [...r.tools, ...(r.station ? [r.station] : [])].find((t) => !has(s, t));
    if (missingTool && !s.recipesKnown.includes(content.recipes[missingTool]?.id ?? '')) continue;
    if (missingTool) continue; // the tool's own recipe comes first in the list
    const check = craftCheck(r, s.inventory);
    if (check.ok) return { text: `I have everything for a ${name}. To the workbench at camp.`, where: 'camp', hs: 'workbench', key: `ready:${id}`, nudge: 'now' };
    const m = check.missing[0];
    const item = content.items[m.item];
    const need = m.need - m.have;
    if (m.item === 'fish-bone' || m.item === 'cut-bait') {
      return { text: `A ${name} needs ${m.item === 'fish-bone' ? 'a fish bone' : 'cut bait'}. Keep a fish, then clean it: it is in the bag, under Catch.`, key: `make:${id}:${m.item}`, nudge: 'now' };
    }
    // A missing part that is itself made (cord): point at its ingredients instead.
    const sub = Object.values(content.recipes).find((x) => x.output.item === m.item && recipeView(x, s.recipesKnown) === 'known');
    if (sub) {
      const subCheck = craftCheck(sub, s.inventory);
      if (subCheck.ok) return { text: `A ${name} needs ${item.name.toLowerCase()}. I can make that at the workbench.`, where: 'camp', hs: 'workbench', key: `ready:${sub.id}`, nudge: 'now' };
      const sm = subCheck.missing[0];
      const ssrc = sourceOf(ctx, sm.item, s);
      return {
        text: `A ${name} needs ${item.name.toLowerCase()}, and for that I need ${content.items[sm.item].name.toLowerCase()}: ${ssrc ? content.locations[ssrc.locationId].name : 'somewhere'}.`,
        where: ssrc?.locationId, hs: ssrc?.hotspotId, key: `make:${id}:${sm.item}`, nudge: 'arrive',
      };
    }
    const src = sourceOf(ctx, m.item, s);
    const place = src ? content.locations[src.locationId].name : 'somewhere on the island';
    return { text: `I know how to make a ${name} now. Still need ${need} ${need > 1 ? plural(item.name) : item.name.toLowerCase()}: ${place}.`, where: src?.locationId, hs: src?.hotspotId, key: `make:${id}:${m.item}`, nudge: 'arrive' };
  }
  return null;
}

const plural = (name: string) => {
  const n = name.toLowerCase();
  return n.endsWith('s') ? n : n.endsWith('y') ? n.slice(0, -1) + 'ies' : n.endsWith('sh') ? n + 'es' : n + 's';
};
