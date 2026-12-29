/**
 * The museum (spec section 9, M5): one specimen per species, a wing per region,
 * a trophy wall of personal bests, and badges. A specimen is donated in person,
 * or, with the specimen kit, preserved where it was caught (improvement spec,
 * work package 4). A finished wing brings a letter from the curator with the
 * payment and any legend clue the wing holds; the party waits for the next
 * visit, as her remark. A wing that gains kinds after it was finished opens
 * again; finishing it again sets `wing-again:<region>`, which her remark for it
 * waits on, and pays nothing twice (decisions entry 127). A wing may also show
 * things that are not specimens, such as the schooner's bell (decisions entry 139).
 */
import type { Content } from '../content/assemble';
import { type Grade, formatLength, gradeFor, sizePercentile } from '../sim/catch';
import type { QuestGoal, Region } from '../content/schema';
import { type Ctx, type GameEvent, type Reveal, has, log, onDonateQuests, questMet, runningQuests, speciesCaught } from './actions';
import { whenHolds } from './conditions';
import type { GameState } from './state';

export const KIT = 'specimen-kit';

/**
 * Species that can be donated for a region's wing: kept animals, not protected ones or bait. Given the player, a jar
 * already on the shelf stays there, and counts, though its kind has since become bait (decisions entry 191).
 */
export function wingSpecies(content: Content, regionId: string, s?: GameState): string[] {
  const out = new Set<string>();
  for (const o of content.occurrences) {
    if (content.locations[o.locationId]?.regionId !== regionId) continue;
    const sp = content.species[o.speciesId];
    if (!sp || sp.kind === 'sighting' || sp.conservation.releaseOnly || (sp.gathersAs && !s?.guide[sp.id]?.donated)) continue;
    out.add(sp.id);
  }
  return [...out].sort((a, b) => content.species[a].family.localeCompare(content.species[b].family) || a.localeCompare(b));
}

export interface WingStatus {
  regionId: string;
  species: string[];
  donated: number;
  complete: boolean;
}

export function wings(s: GameState, content: Content): WingStatus[] {
  return Object.values(content.regions)
    .sort((a, b) => a.order - b.order)
    .map((r) => {
      const species = wingSpecies(content, r.id, s);
      const donated = species.filter((id) => s.guide[id]?.donated).length;
      return { regionId: r.id, species, donated, complete: species.length > 0 && donated === species.length };
    });
}

/** An item on show in a wing beside its specimens (`Region.exhibits`, decisions entry 139). */
export type Exhibit = NonNullable<Region['exhibits']>[number];

/** What a region's wing has on show besides its specimens: each exhibit once its `when` holds, in content order. */
export function exhibitsOnShow(s: GameState, ctx: Ctx, regionId: string): Exhibit[] {
  return (ctx.content.regions[regionId]?.exhibits ?? []).filter((x) => whenHolds(x.when, s, ctx));
}

/**
 * A `donate` errand that names a kind or a wing is met by what the museum
 * holds, whenever it was given.
 */
export function donateGoalMet(s: GameState, content: Content, g: QuestGoal): boolean {
  if (g.type !== 'donate') return false;
  if (g.speciesId) return !!s.guide[g.speciesId]?.donated;
  if (g.regionId) return wingSpecies(content, g.regionId, s).filter((id) => s.guide[id]?.donated).length >= g.count;
  return false;
}

/** Mark ready every running errand that the museum's shelves now satisfy. */
export function checkDonateGoals(s: GameState, ctx: Ctx): void {
  for (const { quest } of runningQuests(s, ctx)) if (donateGoalMet(s, ctx.content, quest.goal)) questMet(s, ctx, quest.id);
}

/** Does the museum still want this kind: in a wing, and not yet given? */
export function museumWants(s: GameState, content: Content, speciesId: string): boolean {
  if (s.guide[speciesId]?.donated) return false;
  return Object.keys(content.regions).some((r) => wingSpecies(content, r).includes(speciesId));
}

/** Can this fish be preserved for the museum now? */
export function canPreserve(s: GameState, content: Content, speciesId: string): boolean {
  return has(s, KIT) && museumWants(s, content, speciesId);
}

/** The specimen that would be donated: the biggest fresh one in the basket. */
export function donatable(s: GameState, speciesId: string) {
  return s.creel.filter((f) => f.speciesId === speciesId).sort((a, b) => b.lengthCm - a.lengthCm)[0];
}

/** The first time a wing is whole. */
function firstWhole(s: GameState, ctx: Ctx, w: WingStatus): void {
  s.flags[`wing:${w.regionId}`] = true;
  log(s, ctx, 'quest', `The ${ctx.content.regions[w.regionId].name} wing of the museum is complete: ${w.species.length} specimens.`);
}

/**
 * On load: a wing left whole because the last kinds it lacked are no longer wanted. No jar will come in to finish it,
 * so it is finished here, and the curator's letter follows.
 */
export function syncWings(s: GameState, ctx: Ctx): void {
  for (const w of wings(s, ctx.content)) if (w.complete && !s.flags[`wing:${w.regionId}`]) firstWhole(s, ctx, w);
}

/**
 * A specimen joins the collection. A wing it completes is marked; the curator's
 * letter about it (content/letters.json, "wing-<region>") carries the payment and
 * the legend clue, and arrives in the next town.
 */
function accession(s: GameState, ctx: Ctx, speciesId: string, how: 'donated to' | 'preserved for'): GameEvent[] {
  const e = s.guide[speciesId];
  e.donated = true;
  s.flags.donated = true;
  onDonateQuests(s, ctx);
  checkDonateGoals(s, ctx);
  const sp = ctx.content.species[speciesId];
  const events: GameEvent[] = [{ type: 'sfx', id: 'discover' }, { type: 'toast', text: `${sp.commonName} ${how} the museum.`, glyph: '🏛️', tone: 'good' }];
  for (const w of wings(s, ctx.content)) {
    if (!w.complete || !w.species.includes(speciesId)) continue;
    const region = ctx.content.regions[w.regionId];
    // This kind was the last missing, so the wing is whole as of now. Paid once already: the curator only remarks on it.
    if (s.flags[`wing:${w.regionId}`]) {
      s.flags[`wing-again:${w.regionId}`] = true;
      events.push({ type: 'toast', text: `${region.name} wing complete again.`, glyph: '🏛️', tone: 'good' });
      continue;
    }
    firstWhole(s, ctx, w);
    events.push({ type: 'toast', text: `${region.name} wing complete.`, glyph: '🏛️', tone: 'good' });
  }
  return events;
}

/** Hand over a fresh fish from the basket, at the museum. */
export function donate(s: GameState, ctx: Ctx, speciesId: string): GameEvent[] {
  const f = donatable(s, speciesId);
  const e = s.guide[speciesId];
  if (!f || !e || e.donated) return [];
  s.creel = s.creel.filter((x) => x.uid !== f.uid);
  return accession(s, ctx, speciesId, 'donated to');
}

function preserved(s: GameState, ctx: Ctx, speciesId: string, lengthCm: number): GameEvent[] {
  const sp = ctx.content.species[speciesId];
  s.flags.preserved = true;
  log(s, ctx, 'catch', `Preserved a ${sp.commonName.toLowerCase()}, ${formatLength(lengthCm)}, for the museum.`, { speciesId, locationId: s.locationId });
  return accession(s, ctx, speciesId, 'preserved for');
}

/** Preserve a fish as it is landed, with the specimen kit: it is the museum's at once. */
export function preserve(s: GameState, ctx: Ctx, r: Reveal): GameEvent[] {
  if (r.releaseOnly || r.bagged || !canPreserve(s, ctx.content, r.speciesId)) return [];
  return preserved(s, ctx, r.speciesId, r.lengthCm);
}

/** Preserve a fish already in the basket. */
export function preserveKept(s: GameState, ctx: Ctx, uid: number): GameEvent[] {
  const f = s.creel.find((x) => x.uid === uid);
  if (!f || !canPreserve(s, ctx.content, f.speciesId)) return [];
  s.creel = s.creel.filter((x) => x.uid !== uid);
  return preserved(s, ctx, f.speciesId, f.lengthCm);
}

export interface Trophy {
  speciesId: string;
  lengthCm: number;
  weightG: number;
  grade: Grade;
  percentile: number;
  at: number;
  locationId: string;
  rig: string;
}

/** Personal bests, best first by how exceptional they are for their kind. */
export function trophyWall(s: GameState, content: Content): Trophy[] {
  const out: Trophy[] = [];
  for (const [id, e] of Object.entries(s.guide)) {
    const sp = content.species[id];
    if (!e.pb || !sp?.lengthWeight || sp.gathersAs) continue;
    const percentile = sizePercentile(sp, e.pb.lengthCm, content.balance);
    out.push({ speciesId: id, ...e.pb, percentile, grade: gradeFor(percentile, content.balance, e.pb.lengthCm / sp.lengthCm.max) });
  }
  return out.sort((a, b) => b.percentile - a.percentile);
}

export interface Badge {
  id: string;
  name: string;
  glyph: string;
  desc: string;
  got: boolean;
}

type RegionBadge = NonNullable<Region['badges']>[number];

/** Has this region badge been earned? A same-day badge is kept by its flag once the day is over. */
function regionBadgeGot(s: GameState, content: Content, regionId: string, badge: RegionBadge): boolean {
  if (badge.sameDay) return !!s.flags[`badge:${badge.id}`] || badge.sameDay.every((id) => s.today.ids.includes(id));
  const kinds = new Set(content.occurrences.filter((o) => content.locations[o.locationId]?.regionId === regionId).map((o) => o.speciesId));
  return kinds.size > 0 && [...kinds].every((id) => s.guide[id]?.state === 'caught');
}

export function badges(s: GameState, content: Content): Badge[] {
  const caught = speciesCaught(s, content);
  const nightKinds = Object.values(s.guide).filter((e) => e.state === 'caught' && e.cells['phase:night'] === 'c').length;
  const trophies = trophyWall(s, content);
  const awayCount = s.journal.filter((j) => j.kind === 'away').length;
  const b = (id: string, glyph: string, name: string, desc: string, got: boolean): Badge => ({ id, glyph, name, desc, got });
  return [
    b('first', '🐟', 'First fish', 'Land a fish.', s.stats.catches > 0),
    b('toolmaker', '🔪', 'Toolmaker', 'Knap a stone knife.', !!s.everHeld['stone-knife']),
    b('night', '🌙', 'Night shift', 'Catch five different kinds after dark.', nightKinds >= 5),
    b('ten', '📖', 'Naturalist', 'Catch ten different kinds.', caught >= 10),
    b('castaway', '⛵', 'Castaway no more', 'Sail off the island.', !!s.flags.launched),
    b('stories', '💥', 'Stories to tell', 'Lose ten fish worth telling about.', awayCount >= 10 || s.stats.lost >= 10),
    b('trophy', '🏆', 'One for the wall', 'Catch a trophy-grade fish.', trophies.some((t) => t.grade === 'trophy' || t.grade === 'record')),
    b('record', '📏', 'Record book', 'Catch a record-grade fish: within a whisker of the largest of its kind ever recorded.', trophies.some((t) => t.grade === 'record')),
    b('tagger', '🏷️', 'Citizen scientist', 'Tag and release five protected animals.', s.stats.tagged >= 5),
    b('thirty', '🧭', 'Field guide', 'Catch thirty different kinds.', caught >= 30),
    b('curator', '🏛️', 'Curator', 'Complete a museum wing.', Object.keys(s.flags).some((k) => k.startsWith('wing:') && s.flags[k])),
    b('legend', '✨', 'Legend', 'Land a legendary fish.', s.legendariesCaught.length > 0),
    // Each region's own (Region.badges), in region order.
    ...Object.values(content.regions).sort((x, y) => x.order - y.order).flatMap((r) =>
      (r.badges ?? []).map((x) => b(x.id, x.glyph, x.name, x.desc, regionBadgeGot(s, content, r.id, x)))),
  ];
}
