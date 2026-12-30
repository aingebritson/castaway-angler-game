/**
 * Legends (improvement spec section 12). Each one moves through stages: heard
 * of, seen, known, hooked, landed. Signs show him before the fight, losing him
 * always gives something, and the choice when he is landed is a story either
 * way: kept, his story ends on the wall; let go, he is still out there. A fish
 * of a protected kind always goes back.
 *
 * Named fish (spec 13.4) use the same records with `tier: 'named'`: one
 * person's story, one or two conditions, and an ordinary fight.
 */
import type { Content } from '../content/assemble';
import { LEGEND_STAGES, type LegendStage, type Legendary } from '../content/schema';
import { type FishBite, formatLength, legendChance, legendDimensionHolds, legendaryBite } from '../sim/catch';
import { outOfSize, sizeLimits } from '../sim/limits';
import { chance } from '../sim/rng';
import { type Ctx, type GameEvent, type Reveal, catchCtx, countEvent, entry, grantClue, log, onSeenQuests, questMet, runningQuests, takenFish, withRng } from './actions';
import type { GameState, LegendSave } from './state';
import { sayable, whenHolds } from './conditions';

export function legendRec(s: GameState, id: string): LegendSave {
  s.legends ??= {};
  return (s.legends[id] ??= { signs: {}, hooked: 0, lost: 0, landed: 0 });
}

/** Has this happened with him yet? Each stage is its own event: a legend can be known without ever being seen. */
export function legendReached(s: GameState, content: Content, id: string, stage: LegendStage): boolean {
  const leg = content.legendaries[id];
  if (!leg) return false;
  const r = s.legends?.[id];
  switch (stage) {
    case 'heard':
      return !!r?.heardAt || (r?.hooked ?? 0) > 0 || s.clues.some((c) => c.startsWith(`${id}:`))
        || content.pages.some((p) => p.names.includes(id) && !!p.lesson && s.lessons.includes(p.lesson))
        || (!!leg.list && listHeld(s, content) && listReadable(s, leg));
    case 'seen':
      return Object.values(r?.signs ?? {}).some((n) => n > 0);
    case 'known':
      return leg.clues.every((c) => s.clues.includes(`${id}:${c.dimension}`));
    case 'hooked':
      return (r?.hooked ?? 0) > 0;
    case 'landed':
      return (r?.landed ?? 0) > 0;
  }
}

/** The other castaway's list has come to the player: every legend with a line on it has been heard of. */
export function listHeld(s: GameState, content: Content): boolean {
  return Object.values(content.items).some((i) => i.reads === 'list' && s.everHeld[i.id]);
}

/** A line of the list that can be read: not one still too faint, waiting on a flag. */
export function listReadable(s: GameState, leg: Legendary): boolean {
  return !!leg.list && (!leg.list.faint || !!s.flags[leg.list.faint]);
}

/** The list, line by line in his order, with what has become of each fish since. Faint lines are left out until they can be read. */
export function listLines(s: GameState, content: Content): { leg: Legendary; line: string; rec: LegendSave | undefined }[] {
  return Object.values(content.legendaries)
    .filter((l) => l.list && listReadable(s, l))
    .sort((a, b) => a.list!.order - b.list!.order)
    .map((leg) => ({ leg, line: leg.list!.line, rec: s.legends?.[leg.id] }));
}

/** How many of the list's lines have the player's pencil under them: a fish landed, or hooked and lost. */
export function listPencilled(s: GameState, content: Content): number {
  return listLines(s, content).filter(({ rec }) => !!rec && (rec.landed > 0 || rec.lost > 0)).length;
}

/** Errands that wait on the player's pencil under the list's lines (`list` goals). */
export function checkListGoals(s: GameState, ctx: Ctx): void {
  const n = listPencilled(s, ctx.content);
  for (const { quest } of runningQuests(s, ctx)) if (quest.goal.type === 'list' && n >= quest.goal.count) questMet(s, ctx, quest.id);
}

/** The furthest he has come, once his name is known; null while he is only a shadow. */
export function legendStage(s: GameState, content: Content, id: string): LegendStage | null {
  if (!legendReached(s, content, id, 'heard')) return null;
  let at: LegendStage = 'heard';
  for (const st of LEGEND_STAGES) if (legendReached(s, content, id, st)) at = st;
  return at;
}

/** Still out there to be met: not kept. */
export function legendAbroad(s: GameState, id: string): boolean {
  return s.legends?.[id]?.fate !== 'kept';
}

/**
 * Can he take a bait? A legend can before anyone has named him; a named fish is one person's story, and waits
 * until it has been told.
 */
export function legendBites(s: GameState, content: Content, id: string): boolean {
  const leg = content.legendaries[id];
  return !!leg && legendAbroad(s, id) && (leg.tier !== 'named' || legendReached(s, content, id, 'heard'));
}

/** The legends still in the water: the ones that can take a bait, in content order. The bite and the finder's big mark both read this. */
export function legendsInWater(s: GameState, content: Content): Legendary[] {
  return Object.values(content.legendaries).filter((leg) => legendBites(s, content, leg.id));
}

/**
 * Casts fished for him since he was last on the line. A save from before they were counted starts from the casts
 * already made in his water, whatever was on the hook, up to a cap; but not if he has been hooked since.
 */
export function castsFor(s: GameState, content: Content, leg: Legendary): number {
  const r = s.legends?.[leg.id];
  if (r?.casts != null) return r.casts;
  if ((r?.hooked ?? 0) > 0) return 0;
  return Math.min(content.balance.legends.creditMax, s.castsBefore[`${leg.spawn.locationId}/${leg.spawn.zone}`] ?? 0);
}

/** The legends still to have their chance on this cast, in this zone, with what is on the line. */
function legendsDue(s: GameState, ctx: Ctx, zoneId: string): { leg: Legendary; p: number }[] {
  const c = catchCtx(s, ctx, zoneId, s.rig.method);
  if (!c) return [];
  return legendsInWater(s, ctx.content)
    .filter((leg) => s.legends?.[leg.id]?.drawnOn !== s.stats.casts)
    .map((leg) => ({ leg, p: legendChance(leg, c, castsFor(s, ctx.content, leg)) }))
    .filter(({ p }) => p > 0);
}

/** Does any legend still have his chance to come here on this cast? Asks only: nothing is drawn, and nothing is counted. */
export const legendDue = (s: GameState, ctx: Ctx, zoneId: string): boolean => legendsDue(s, ctx, zoneId).length > 0;

/**
 * A cast is being fished in this zone: each legend who could take here has his one chance on it, and the cast is
 * counted (decisions entry 146). A cast that has already given him his chance gives him no other. No dice are
 * thrown where no legend could take.
 */
export function drawLegend(s: GameState, ctx: Ctx, zoneId: string): FishBite | null {
  for (const { leg, p } of legendsDue(s, ctx, zoneId)) {
    const r = legendRec(s, leg.id);
    r.casts = castsFor(s, ctx.content, leg) + 1;
    r.drawnOn = s.stats.casts;
    if (withRng(s, (rng) => chance(rng, p))) return legendaryBite(leg, catchCtx(s, ctx, zoneId, s.rig.method)!);
  }
  return null;
}

/** Can this sign of his show for this player? He is out there, and they have done what it waits for. The world is the scene's to check. */
export function signOpen(s: GameState, ctx: Ctx, legendId: string, signId: string): boolean {
  const sign = ctx.content.legendaries[legendId]?.signs.find((x) => x.id === signId);
  return !!sign && legendAbroad(s, legendId) && (!sign.after || whenHolds(sign.after, s, ctx));
}

/** Regions whose people know him. */
export function legendRegions(leg: Legendary, content: Content): string[] {
  return leg.regions ?? [content.locations[leg.spawn.locationId]?.regionId].filter((r): r is string => !!r);
}

/** His name, if the castaway knows it; otherwise what they would call him. */
export function legendName(s: GameState, content: Content, id: string, unnamed = 'Something huge'): string {
  return legendReached(s, content, id, 'heard') ? content.legendaries[id].name : unnamed;
}

/** A page, a person or a letter has named him. */
export function hearOf(s: GameState, ctx: Ctx, id: string): void {
  const leg = ctx.content.legendaries[id];
  if (!leg) return;
  const r = legendRec(s, id);
  r.heardAt ??= ctx.now;
  // His kind goes in the guide, so the guide can show him.
  entry(s, leg.speciesId);
}

/**
 * The player saw a sign of him (spec 12.2). The first time, the castaway says what they saw. A sign teaches its
 * clue once his name is known, and only if that condition of his held as it happened.
 */
export function witnessSign(s: GameState, ctx: Ctx, legendId: string, signId: string, fill: Record<string, string> = {}): GameEvent[] {
  const leg = ctx.content.legendaries[legendId];
  const sign = leg?.signs.find((x) => x.id === signId);
  if (!leg || !sign) return [];
  const r = legendRec(s, legendId);
  const first = !r.signs[signId];
  r.signs[signId] = (r.signs[signId] ?? 0) + 1;
  countEvent(s, `sign:${legendId}`);
  onSeenQuests(s, ctx, { legend: legendId, zoneId: sign.zone, fishing: sign.kind === 'takes' || sign.kind === 'follow' });
  const lines = first ? sign.first.map((t) => t.replace(/\{(\w+)\}/g, (m, k: string) => fill[k] ?? m)) : [];
  const clueId = `${legendId}:${sign.teaches}`;
  if (sign.teaches && legendReached(s, ctx.content, legendId, 'heard') && !s.clues.includes(clueId) && leg.clues.some((c) => c.dimension === sign.teaches)) {
    const c = catchCtx(s, ctx, sign.zone, s.rig.method);
    if (c && legendDimensionHolds(leg, sign.teaches, c)) {
      grantClue(s, ctx, clueId);
      if (sign.taught) lines.push(sign.taught);
    }
  }
  if (!lines.length) return [];
  log(s, ctx, 'clue', lines.join(' '), { speciesId: leg.speciesId });
  return [{ type: 'thought', lines }];
}

/** He is on the line. The casts it took are done with: the count starts again. */
export function legendHooked(s: GameState, ctx: Ctx, legendId: string): void {
  const r = legendRec(s, legendId);
  r.hooked++;
  r.casts = 0;
  r.heardAt ??= ctx.now;
  countEvent(s, `hooked:${legendId}`);
}

/** He took the fish the player was fighting in his water: a sign, and half a fish. */
export function legendTook(s: GameState, ctx: Ctx, bite: FishBite, zoneId: string, legendId: string, signId: string): GameEvent[] {
  const leg = ctx.content.legendaries[legendId];
  if (!leg) return [];
  const name = legendName(s, ctx.content, legendId);
  const fish = ctx.content.species[bite.speciesId]?.commonName.toLowerCase() ?? 'fish';
  return [...takenFish(s, ctx, bite, zoneId, leg.speciesId, name), ...witnessSign(s, ctx, legendId, signId, { fish })];
}

/** Landed: the record of it. The choice comes on the card. */
export function legendLanded(s: GameState, ctx: Ctx, legendId: string, bite: FishBite): void {
  const leg = ctx.content.legendaries[legendId];
  const sp = ctx.content.species[leg.speciesId];
  const r = legendRec(s, legendId);
  r.landed++;
  r.heardAt ??= ctx.now;
  countEvent(s, `landed:${legendId}`);
  if (r.landed === 1) {
    if (leg.tier === 'legend') s.legendariesCaught.push(legendId);
    r.first = { lengthCm: bite.lengthCm, weightG: bite.weightG, at: ctx.now, locationId: s.locationId };
    log(s, ctx, 'catch', `${leg.name}. ${formatLength(bite.lengthCm)} of ${sp.commonName.toLowerCase()}, landed at last.`, { speciesId: sp.id });
  } else log(s, ctx, 'catch', `${leg.name} again, ${formatLength(bite.lengthCm)}. He came back.`, { speciesId: sp.id });
  checkListGoals(s, ctx);
}

/**
 * Someone was with the player when he came in, and said their piece on the card. People's words in town can
 * wait on it ("landed:<legend>:<person>"): what was said in the boat need not be said again on the pier.
 */
export function legendWitnessed(s: GameState, _ctx: Ctx, legendId: string, personId: string): void {
  countEvent(s, `landed:${legendId}:${personId}`);
}

/** Lost him. Losing always gives something: what was seen of him, a thought, and talk in town. Never a lower chance next time than his own. */
export function legendLost(s: GameState, ctx: Ctx, legendId: string): GameEvent[] {
  const leg = ctx.content.legendaries[legendId];
  const r = legendRec(s, legendId);
  r.lost++;
  checkListGoals(s, ctx);
  const story = leg.story?.lost;
  const lines = story ? sayable(story[Math.min(r.lost, story.length) - 1], s, ctx) : [`${leg.name}. I had him on, and then I did not. He is still out there.`];
  log(s, ctx, 'clue', lines.join(' '), { speciesId: leg.speciesId });
  return [{ type: 'thought', lines }];
}

/**
 * May he be kept? Not one of a protected kind: a tarpon goes back, however long the town has waited for him. Nor
 * one over his water's size limit: a Kenai rainbow over 41 cm goes back, the Senator with him.
 */
export function legendKeepable(content: Content, id: string): boolean {
  const leg = content.legendaries[id];
  if (!leg || content.species[leg.speciesId]?.conservation.releaseOnly) return false;
  return !outOfSize(sizeLimits(content, leg.spawn.locationId, leg.speciesId, leg.spawn.zone), leg.lengthCm);
}

/** Kept: his story ends here, on the wall and in the museum. */
export function keepLegend(s: GameState, ctx: Ctx, rv: Reveal): GameEvent[] {
  const id = rv.legendaryId;
  const leg = id ? ctx.content.legendaries[id] : null;
  if (!leg || !id || !legendKeepable(ctx.content, id)) return [];
  legendRec(s, id).fate = 'kept';
  countEvent(s, `kept:${id}`);
  countEvent(s, 'kept');
  const lines = leg.story?.kept ? sayable(leg.story.kept, s, ctx) : [`${leg.name} goes on the wall.`];
  log(s, ctx, 'thought', lines.join(' '), { speciesId: leg.speciesId });
  return [{ type: 'sfx', id: 'keep' }, { type: 'thought', lines }];
}

/** Let go: a plaque with his measurements, and he is still out there. */
export function releaseLegend(s: GameState, ctx: Ctx, rv: Reveal): GameEvent[] {
  const id = rv.legendaryId;
  const leg = id ? ctx.content.legendaries[id] : null;
  if (!leg || !id) return [];
  const r = legendRec(s, id);
  r.fate = 'released';
  entry(s, leg.speciesId).released++;
  countEvent(s, `released:${id}`);
  const story = r.landed > 1 ? leg.story?.again : leg.story?.released;
  const lines = story ? sayable(story, s, ctx) : [`${leg.name} goes back.`];
  log(s, ctx, 'thought', lines.join(' '), { speciesId: leg.speciesId });
  return [{ type: 'sfx', id: 'release' }, { type: 'thought', lines }];
}

/** Legends landed at least once, in the order they were first landed: for the wall and the plaques. */
export function legendsLanded(s: GameState, content: Content): { leg: Legendary; rec: LegendSave }[] {
  return Object.values(content.legendaries)
    .map((leg) => ({ leg, rec: s.legends?.[leg.id] }))
    .filter((x): x is { leg: Legendary; rec: LegendSave } => (x.rec?.landed ?? 0) > 0)
    .sort((a, b) => (a.rec.first?.at ?? 0) - (b.rec.first?.at ?? 0));
}
