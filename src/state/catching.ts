/**
 * The catch pipeline: casting, the bite, landing, losing, a fish taken by a predator, junk, sightings and
 * refusals, and what becomes of a fish once it is in hand (kept, released, cut for bait).
 */
import type { Content } from '../content/assemble';
import type { Phase, Structure } from '../content/schema';
import { type Bite, type Boost, type CatchCtx, type FishBite, type Rig, type WaitPlan, type Cruiser, type Refusal, type SightReaction, baitType, fishValue, formatLength, planWait, resolveBite, sightReaction, sizeClass } from '../sim/catch';
import { coverName } from '../sim/fight';
import { chance } from '../sim/rng';
import { closedHere } from '../sim/closures';
import { outOfSize, sizeLimits } from '../sim/limits';
import { moonIndex, sayDay } from '../sim/time';
import { tideAt } from '../sim/water';
import { noteObs } from './known';
import { drawLegend, legendLanded, legendLost } from './legends';
import type { GameState, KeptFish } from './state';
import { type Ctx, type GameEvent, type Reveal, addItem, autoEquip, countEvent, describeRig, entry, has, isDark, log, rigOf, sunAt, takeItem, tidyRig, toast, withRng } from './core';
import { gain } from './camp';
import { smallestOnBoard } from './boards';
import { gradeAtLeast, onCastQuests, onCatchQuests, onEscapedQuests, onJunkQuests, onKeepQuests, onLoseQuests, onReleaseQuests, onScanQuests, onSeenQuests, onSightQuests, onTakenQuests } from './errands';

// ---------- fishing ----------

export function catchCtx(s: GameState, ctx: Ctx, zoneId: string, method: CatchCtx['method']): CatchCtx | null {
  const rig = rigOf(s, ctx.content);
  if (!rig) return null;
  const sun = sunAt(ctx, s.locationId);
  return {
    content: ctx.content, locationId: s.locationId, zoneId, phase: sun.phase, month: sun.local.month, local: sun.local, rig, method,
    dark: isDark(s, ctx), moon: moonIndex(ctx.now), tide: tideAt(ctx.content, s.locationId, ctx.now)?.state ?? null, finder: finderTier(s, ctx.content),
  };
}

/** The best fish finder carried, 0 for none. */
export function finderTier(s: GameState, content: Content): number {
  let t = 0;
  for (const id of Object.keys(s.inventory)) if (s.inventory[id] > 0 && content.items[id]?.finder) t = Math.max(t, content.items[id].finder!.tier);
  return t;
}

/** The line is in the water. Returns how long until something happens. */
export function beginCast(s: GameState, ctx: Ctx, zoneId: string, power = 0.5, boost?: Boost): WaitPlan | null {
  const c = catchCtx(s, ctx, zoneId, s.rig.method);
  if (!c) return null;
  c.boost = boost;
  s.stats.casts++;
  countEvent(s, `cast:${s.locationId}/${zoneId}`);
  if (power >= 0.92) countEvent(s, 'longCast');
  if (c.phase === 'dusk' || c.phase === 'night') countEvent(s, 'darkCast');
  if (c.phase === 'night') countEvent(s, 'nightCast');
  s.stats.castsSinceBottle++;
  s.zonesSeen[`${s.locationId}/${zoneId}`] = true;
  if (c.finder) onScanQuests(s, ctx, zoneId);
  onCastQuests(s, ctx);
  const plan = withRng(s, (rng) => planWait(c, rng));
  // A page is waiting: this cast brings it in, without keeping anyone waiting.
  if (s.stage) return { ...plan, active: true, waitS: Math.min(plan.waitS, 3), nibbles: 0 };
  // The very first fish comes quickly, after a nibble or two, so the player learns the rhythm.
  if (s.stats.catches === 0 && plan.active) return { ...plan, waitS: Math.min(plan.waitS, 3 + 2 * (s.stats.casts - 1)), nibbles: Math.max(1, plan.nibbles) };
  return plan;
}

/**
 * Something takes the bait (or does not). `boost`: the bait is in a water event, and the fish it carries are more
 * likely. If a legend has not had his chance on this cast, this is it (`drawLegend`).
 */
export function rollBite(s: GameState, ctx: Ctx, zoneId: string, boost?: Boost): Bite {
  const c = catchCtx(s, ctx, zoneId, s.rig.method);
  if (!c) return { kind: 'none' };
  c.boost = boost;
  const legend = drawLegend(s, ctx, zoneId);
  if (legend) return legend;
  return withRng(s, (rng): Bite => {
    if (s.stage) return { kind: 'junk', itemId: 'message-bottle' };
    let bite = resolveBite(c, rng);
    // Until the first catch, the water is kind: a fish, small enough to land, with time to strike.
    for (let i = 0; i < 8 && s.stats.catches === 0 && !(bite.kind === 'fish' && bite.outcome !== 'overmatched'); i++) bite = resolveBite(c, rng);
    if (s.stats.catches === 0 && bite.kind === 'fish') bite = { ...bite, hookWindowS: Math.max(2.2, bite.hookWindowS * 1.8) };
    // Taken in a water event while it lasted, for errands that ask for one.
    if (boost && bite.kind === 'fish') bite = { ...bite, inEvent: true };
    return bite;
  });
}

/** A sighted fish has reached the bait. Does it eat? */
export function reactToBait(s: GameState, ctx: Ctx, zoneId: string, fish: Cruiser): SightReaction {
  const c = catchCtx(s, ctx, zoneId, 'sight');
  if (!c) return { kind: 'refuse', reason: 'bait' };
  s.zonesSeen[`${s.locationId}/${zoneId}`] = true;
  return withRng(s, (rng) => sightReaction(c, fish, rng));
}

export function useBait(s: GameState, ctx: Ctx): void {
  if (s.rig.method === 'bait' && s.rig.bait) {
    takeItem(s, s.rig.bait);
    tidyRig(s, ctx.content);
  }
}

/** What was on the line as a fish took, read before the bait is used up (decisions entry 128). */
export interface OnTheLine {
  rig: Rig | null;
  /** The bait item on the hook, or null on a lure. */
  bait: string | null;
}

export const onTheLine = (s: GameState, content: Content): OnTheLine => ({ rig: rigOf(s, content), bait: s.rig.method === 'bait' ? s.rig.bait : null });

/**
 * Record a landed animal in the guide and journal. Does not decide keep or release.
 * `at.phase`: when a trap's catch came in, if not now. `at.line`: what was on the line as the fish took,
 * if the bait has been used up since; the line as it is now if not given.
 */
export function recordCatch(s: GameState, ctx: Ctx, bite: FishBite, zoneId: string, source: Reveal['source'], at: { phase?: Phase; line?: OnTheLine } = {}): Reveal {
  const sp = ctx.content.species[bite.speciesId];
  const sun = sunAt(ctx, s.locationId);
  const phase = at.phase ?? sun.phase;
  const e = entry(s, sp.id);
  const isNew = e.state !== 'caught';
  if (isNew && sp.kind === 'fish') countEvent(s, 'newKind');
  e.state = 'caught';
  e.count++;
  e.firstAt ??= ctx.now;
  e.cells[`phase:${phase}`] = 'c';
  e.cells[`month:${sun.local.month}`] = 'c';
  e.cells[`zone:${s.locationId}/${zoneId}`] = 'c';
  s.zonesSeen[`${s.locationId}/${zoneId}`] = true;
  if (s.today.day !== sun.local.dayKey) s.today = { day: sun.local.dayKey, ids: [] };
  if (!s.today.ids.includes(sp.id)) s.today.ids.push(sp.id);
  // A same-day badge (Region.badges) is kept once earned, though the day it was earned on passes.
  for (const r of Object.values(ctx.content.regions)) for (const b of r.badges ?? []) if (b.sameDay?.every((id) => s.today.ids.includes(id))) s.flags[`badge:${b.id}`] = true;
  const line = at.line ?? onTheLine(s, ctx.content);
  const rig = line.rig;
  const bt = source === 'rod' ? (rig ? baitType(rig) : null) : source;
  const bait = source === 'rod' ? line.bait : null;
  if (bt) e.cells[`bait:${bt}`] = 'c';
  noteObs(e, 'caught', `${s.locationId}/${zoneId}`, phase, sun.local.month, bt, bite.lengthCm);
  const prevBestCm = e.pb?.lengthCm;
  const isPB = !e.pb || bite.lengthCm > e.pb.lengthCm;
  if (isPB) {
    e.pb = {
      lengthCm: bite.lengthCm, weightG: bite.weightG, at: ctx.now, locationId: s.locationId,
      rig: source === 'rod' && rig ? describeRig(rig) : source === 'trap' ? 'trap' : source === 'net' ? 'hand net' : 'by hand',
    };
  }
  const loc = ctx.content.locations[s.locationId];
  if (!sp.gathersAs) {
    s.stats.catches++;
    // "catch:<region>": fish caught in each region, for people who count them.
    countEvent(s, `catch:${loc.regionId}`);
  }
  const long = sp.lengthWeight ? `, ${formatLength(bite.lengthCm)}` : '';
  if (bite.legendaryId) {
    legendLanded(s, ctx, bite.legendaryId, bite);
  } else if (isNew) {
    log(s, ctx, 'catch', `First ${sp.commonName.toLowerCase()}${long}, ${source === 'trap' ? 'from the trap' : source === 'hand' ? 'taken by hand' : source === 'net' ? 'in the net' : `at ${loc.name}`} at ${phase}.`, { speciesId: sp.id });
  } else if (isPB && (bite.grade === 'large' || bite.grade === 'trophy' || bite.grade === 'record')) {
    log(s, ctx, 'pb', `New best ${sp.commonName.toLowerCase()}: ${formatLength(bite.lengthCm)}${bite.grade !== 'large' ? `, a ${bite.grade}` : ''}.`, { speciesId: sp.id });
  }
  onCatchQuests(s, ctx, bite, phase, zoneId, source, bait);
  if (source === 'rod' && sp.kind === 'fish') smallestOnBoard(s, ctx, sp.id, bite.lengthCm);
  // A size limit here: a Kenai rainbow over 41 cm goes back, though a lake's may be kept, and so does a fish under its legal size.
  const size = outOfSize(sizeLimits(ctx.content, s.locationId, sp.id), bite.lengthCm);
  return {
    speciesId: sp.id, lengthCm: bite.lengthCm, weightG: bite.weightG, grade: bite.grade, isNew, isPB: isPB && !isNew,
    releaseOnly: sp.conservation.releaseOnly || !!size, ...(!size ? {} : 'over' in size ? { limitCm: size.over } : { underCm: size.under }), source, locationId: s.locationId, zoneId, phase,
    ...(bite.inEvent ? { inEvent: true } : {}), ...(bait ? { bait } : {}), legendaryId: bite.legendaryId,
    bagged: sp.gathersAs, value: fishValue(sp, bite.grade, ctx.content.balance), prevBestCm,
  };
}

/** A fish is in hand after a cast. */
export function landFish(s: GameState, ctx: Ctx, bite: FishBite, zoneId: string): Reveal {
  // What it took, before the bait is gone: the guide and an errand that counts each bait go by it.
  const line = onTheLine(s, ctx.content);
  useBait(s, ctx);
  const r = recordCatch(s, ctx, bite, zoneId, 'rod', { line });
  // a bait fish on the rod (a sardinha) goes into the bait bag, as it does from the net
  if (r.bagged) {
    addItem(s, r.bagged.item, r.bagged.qty);
    autoEquip(s, ctx.content, r.bagged.item);
  }
  // The ship's rusty hook gives out on the fifth fish: the first thing the castaway has to work out.
  if (s.rig.hook === 'rusty-hook' && s.stats.catches >= 5 && !s.lessons.includes('hooks')) {
    takeItem(s, 'rusty-hook');
    tidyRig(s, ctx.content);
  }
  return r;
}

export type LossReason = 'snapped' | 'pulled' | 'spooled' | 'cut' | 'missed';

/** The one that got away. `into` is the cover it was running for: a legend's stage can bring its own, unlike the water's. */
export function loseFish(s: GameState, ctx: Ctx, bite: FishBite, zoneId: string, reason: LossReason, into?: Structure['kind']): GameEvent[] {
  const events: GameEvent[] = [];
  const sp = ctx.content.species[bite.speciesId];
  const loc = ctx.content.locations[s.locationId];
  const zone = loc.zones.find((z) => z.id === zoneId);
  const cover = into ?? zone?.structure?.kind;
  const sun = sunAt(ctx, s.locationId);
  if (reason === 'missed') {
    countEvent(s, 'missed');
    if (s.rig.method === 'bait' && !withRng(s, (rng) => chance(rng, ctx.content.balance.bite.missKeepBaitChance))) {
      useBait(s, ctx);
      events.push(toast('Missed it. The bait is gone.', '💨', 'warn'));
    } else events.push(toast('Missed it.', '💨', 'warn'));
    return events;
  }
  s.stats.lost++;
  // What it took, before the bait is gone.
  const rig = rigOf(s, ctx.content);
  const took = rig ? baitType(rig) : null;
  useBait(s, ctx);
  const hookName = s.rig.hook ? ctx.content.items[s.rig.hook]?.name.toLowerCase() : null;
  if (bite.tooBig && hookName) {
    // Too long for the hook: it opens out. The hook comes back bent, the rod was never the problem.
    countEvent(s, 'pulled');
    events.push(toast(`The hook straightened. That fish was too big for the ${hookName}.`, '🪝', 'warn'));
  } else if (reason === 'snapped' || reason === 'spooled' || reason === 'cut') {
    countEvent(s, reason === 'cut' ? 'cut' : 'snapped');
    const lost = s.rig.method === 'lure' ? s.rig.lure : s.rig.hook;
    // Over the line it is not broken off: nobody may fight a fish in there, so it is cut free.
    const off = cover === 'line' ? `It got over the ${coverName(cover)}, so I cut it free.` : `Broke off in the ${coverName(cover)}.`;
    if (lost) {
      takeItem(s, lost);
      tidyRig(s, ctx.content);
      const what = ctx.content.items[lost].name.toLowerCase();
      events.push(toast(reason === 'cut' ? `${off} Lost the ${what}.` : `The line parted. Lost the ${what}.`, '💥', 'warn'));
    } else if (reason === 'cut') events.push(toast(off, '💥', 'warn'));
  } else {
    countEvent(s, 'pulled');
    events.push(toast('The hook pulled free.', '🪝', 'warn'));
  }
  // "lostBig" (and "lostBig:<region>"): a big one, for people who hear about it; "lost:<legend>" for a legend.
  if (bite.legendaryId) countEvent(s, `lost:${bite.legendaryId}`);
  if (bite.legendaryId || bite.tooBig || gradeAtLeast(bite.grade, 'large')) {
    countEvent(s, 'lostBig');
    countEvent(s, `lostBig:${loc.regionId}`);
  }
  onLoseQuests(s, ctx, bite);
  const e = entry(s, sp.id);
  if (e.state === 'rumoured') e.state = 'sighted';
  // It was on the line here: the guide knows the place, if not yet the animal.
  e.cells[`seen:${s.locationId}`] = 'c';
  noteObs(e, 'seen', `${s.locationId}/${zoneId}`, sun.phase, sun.local.month, took);
  if (bite.legendaryId) {
    events.push(...legendLost(s, ctx, bite.legendaryId));
  } else if (bite.outcome !== 'auto') {
    const how = bite.tooBig && hookName ? `opened out the ${hookName} like wire` : reason === 'snapped' ? 'broke the line'
      : reason === 'cut' ? (cover === 'line' ? `got over the ${coverName(cover)}, where I had to cut it free` : `ran into the ${coverName(cover)} and cut me off`) : reason === 'spooled' ? 'took every yard of line I had and kept going' : 'threw the hook';
    const over = bite.tooBig && hookName ? ' Too big for that hook. I need a bigger one.' : bite.outcome === 'overmatched' ? ' I could do nothing with it. Not with this gear.' : '';
    log(s, ctx, 'away', `Something ${sizeClass(bite.lengthCm)} took the ${s.rig.method === 'lure' ? 'lure' : 'bait'} in the ${zone?.name.toLowerCase() ?? 'water'} at ${sun.phase} and ${how}.${over}`, { speciesId: sp.id });
  }
  return events;
}

/**
 * A predator took the fish on the line (spec section 11.4). The fish is gone and half of it comes back, the
 * predator goes in the guide as seen here, and the journal tells it. The first time in a region, a thought.
 */
export function takenFish(s: GameState, ctx: Ctx, bite: FishBite, zoneId: string, takerId: string, legend?: string): GameEvent[] {
  const events: GameEvent[] = [];
  const sp = ctx.content.species[bite.speciesId];
  const taker = ctx.content.species[takerId];
  const loc = ctx.content.locations[s.locationId];
  const zone = loc.zones.find((z) => z.id === zoneId);
  if (!sp || !taker) return events;
  s.stats.lost++;
  countEvent(s, 'taken');
  // A legend's take is his sign, with its own words: it is not the region's first predator.
  if (!legend) {
    countEvent(s, `taken:${loc.regionId}`);
    countEvent(s, `taken:${takerId}`);
    onTakenQuests(s, ctx, takerId, zoneId);
  }
  useBait(s, ctx);
  // Seen, in the place it hunts: the guide learns where, if not yet what it is like on the line.
  if (!legend) events.push(...sighting(s, ctx, takerId, zoneId, true).filter((e) => e.type === 'sfx'));
  const who = legend ?? `A ${taker.commonName.toLowerCase()}`;
  const knife = has(s, 'stone-knife') || has(s, 'fillet-knife');
  log(s, ctx, 'away', `${who} took the ${sp.commonName.toLowerCase()} I was bringing in, in the ${zone?.name.toLowerCase() ?? 'water'}. I wound in the front half.${knife ? ' It made bait.' : ''}`, { speciesId: takerId });
  events.push(toast(`${who} took it. Half came back.`, legend ? '✨' : '🦈', 'warn'));
  if (knife) gain(s, ctx, 'cut-bait', 1, events);
  return events;
}

/** A predator that gives warning was coming up behind this fish, and it was landed first (`Taker.warnS`, decisions entry 196). */
export function escapedFish(s: GameState, ctx: Ctx, bite: FishBite, zoneId: string, takerId: string): GameEvent[] {
  const sp = ctx.content.species[bite.speciesId];
  const taker = ctx.content.species[takerId];
  if (!sp || !taker) return [];
  const loc = ctx.content.locations[s.locationId];
  countEvent(s, 'escaped');
  countEvent(s, `escaped:${loc.regionId}`);
  onEscapedQuests(s, ctx, takerId);
  // It was in plain sight behind the fish.
  const seen = sighting(s, ctx, takerId, zoneId, true).filter((e) => e.type === 'sfx');
  const who = `A ${taker.commonName.toLowerCase()}`;
  log(s, ctx, 'catch', `${who} came up behind the ${sp.commonName.toLowerCase()} I had on, and I got it in first.`, { speciesId: sp.id });
  return [...seen, toast(`${who} was right behind it, but I got it in first.`, '🦈', 'good')];
}

/** A water event shows: every sighting counts for an errand that counts them. */
export function waterEventSighted(s: GameState, ctx: Ctx, eventId: string): GameEvent[] {
  const ev = ctx.content.locations[s.locationId]?.events.find((e) => e.id === eventId);
  if (ev) onSightQuests(s, ctx, eventId, ev.kind);
  return [];
}

/**
 * The castaway's first words on a water event: only the first sighting of it is news. The fishing scene holds them
 * until the line is idle or waiting, so they never come in a fight (decisions entry 130).
 */
export function waterEventNoted(s: GameState, ctx: Ctx, eventId: string): GameEvent[] {
  const key = `event:${s.locationId}/${eventId}`;
  const ev = ctx.content.locations[s.locationId]?.events.find((e) => e.id === eventId);
  if (!ev || s.flags[key]) return [];
  s.flags[key] = true;
  countEvent(s, `event:${ev.kind}`);
  log(s, ctx, 'sighting', ev.first);
  return [toast(ev.first, EVENT_GLYPH[ev.kind], 'info')];
}

/** A water event shows, with the castaway free to look: counted, and noted if it is the first. */
export function waterEventSeen(s: GameState, ctx: Ctx, eventId: string): GameEvent[] {
  return [...waterEventSighted(s, ctx, eventId), ...waterEventNoted(s, ctx, eventId)];
}

export const EVENT_GLYPH: Record<string, string> = { birds: '🐦', boil: '💥', tailing: '🐟', school: '🐠', rollers: '🌊', nervous: '〰️' };

export function stolenBait(s: GameState, ctx: Ctx): GameEvent[] {
  countEvent(s, 'stolen');
  useBait(s, ctx);
  return [toast('Something small stripped the hook. Too small for this hook to catch.', '🐟', 'warn')];
}

export function landJunk(s: GameState, ctx: Ctx, itemId: string): GameEvent[] {
  const events: GameEvent[] = [];
  const it = ctx.content.items[itemId];
  if (itemId !== 'message-bottle' && itemId !== 'crate') {
    events.push(toast(`Not a fish: ${it?.name.toLowerCase() ?? itemId}.`, it?.glyph));
    onJunkQuests(s, ctx);
  }
  gain(s, ctx, itemId, 1, events);
  return events;
}

/**
 * A silhouette the player has noticed, in the water it was swimming over. Sighting-only animals are fully recorded by
 * seeing them. `fishing`: it came to a fish on the line, so for an errand that wants no cast it was not only looked at.
 */
export function sighting(s: GameState, ctx: Ctx, speciesId: string, zoneId?: string, fishing = false): GameEvent[] {
  const sp = ctx.content.species[speciesId];
  if (!sp) return [];
  onSeenQuests(s, ctx, { speciesId, zoneId, fishing });
  const e = entry(s, speciesId);
  // Where it was seen, so the guide shows it under this place and no other.
  e.cells[`${sp.kind === 'sighting' ? 'at' : 'seen'}:${s.locationId}`] = 'c';
  if (sp.kind !== 'sighting') {
    const sun = sunAt(ctx, s.locationId);
    noteObs(e, 'seen', zoneId ? `${s.locationId}/${zoneId}` : s.locationId, sun.phase, sun.local.month, null);
  }
  if (sp.kind === 'sighting') {
    const isNew = e.state !== 'caught';
    e.state = 'caught';
    e.count++;
    e.firstAt ??= ctx.now;
    const sun = sunAt(ctx, s.locationId);
    e.cells[`phase:${sun.phase}`] = 'c';
    e.cells[`month:${sun.local.month}`] = 'c';
    if (isNew) {
      log(s, ctx, 'sighting', `Saw a ${sp.commonName.toLowerCase()} at ${ctx.content.locations[s.locationId].name}.`, { speciesId });
      return [toast(`${sp.commonName}. Noted in the field guide.`, '👁', 'good'), { type: 'sfx', id: 'discover' }];
    }
    return [toast(sp.commonName, '👁')];
  }
  if (e.state === 'caught') return [toast(sp.commonName, '👁')];
  if (e.state !== 'sighted') {
    e.state = 'sighted';
    log(s, ctx, 'sighting', `A shape in the water at ${ctx.content.locations[s.locationId].name} that I do not know. Sketched it.`, { speciesId });
    return [toast('A shape I do not know. Sketched it in the field guide.', '👁', 'good'), { type: 'sfx', id: 'discover' }];
  }
  return [toast('That shape again. Still no name for it.', '👁')];
}

/** A sighted fish looked at the bait and left. The reason is a clue; a kind that is closed says when it opens. */
export function refusal(s: GameState, ctx: Ctx, speciesId: string, reason: Refusal, zoneId?: string): GameEvent[] {
  const sun = sunAt(ctx, s.locationId);
  if (reason === 'closed') {
    const e = entry(s, speciesId);
    noteObs(e, 'seen', zoneId ? `${s.locationId}/${zoneId}` : s.locationId, sun.phase, sun.local.month, null);
    e.cells[`seen:${s.locationId}`] = 'c';
    const shut = closedHere(ctx.content, s.locationId, speciesId, sun.local);
    // Its name only if they know it by sight.
    const who = e.state === 'caught' ? ctx.content.species[speciesId].commonName : 'That kind of fish';
    return [toast(shut ? `${who} is closed to fishing until ${sayDay(shut.opens)}. I pulled the bait away from it.` : 'It looked, and turned away.', '🐟', 'warn')];
  }
  const key = `refused:${speciesId}:${reason}:${s.rig.method === 'lure' ? s.rig.lure : s.rig.bait}`;
  const text = reason === 'small-hook' ? 'It mouthed the bait and dropped it. The hook is too big for that one.' : 'It looked, and turned away. It wants something else.';
  // Seen here and now. What it turned down is not what it takes, so no bait goes on record.
  noteObs(entry(s, speciesId), 'seen', zoneId ? `${s.locationId}/${zoneId}` : s.locationId, sun.phase, sun.local.month, null);
  if (!s.flags[key]) {
    s.flags[key] = true;
    const e = entry(s, speciesId);
    if (e.state === 'rumoured') e.state = 'sighted';
    e.cells[`seen:${s.locationId}`] = 'c';
    log(s, ctx, 'sighting', `A fish at ${ctx.content.locations[s.locationId].name} came to the ${s.rig.method === 'lure' ? 'lure' : 'bait'}, looked, and turned away. It wants something I am not offering.`, { speciesId });
  }
  return [toast(text, '🐟', 'warn')];
}

// ---------- the catch, once landed ----------

export function keepFish(s: GameState, ctx: Ctx, r: Reveal): GameEvent[] {
  const sp = ctx.content.species[r.speciesId];
  if (sp.conservation.releaseOnly || r.releaseOnly) return releaseFish(s, ctx, r);
  if (s.creel.length >= creelLimit(s, ctx.content)) {
    countEvent(s, 'creelFull');
    return [toast('The basket is full. Release it, or clean, smoke or sell what is in it.', '🧺', 'warn')];
  }
  const f: KeptFish = { uid: s.nextUid++, speciesId: r.speciesId, lengthCm: r.lengthCm, weightG: r.weightG, grade: r.grade, at: ctx.now, locationId: r.locationId };
  const events: GameEvent[] = [{ type: 'sfx', id: 'keep' }];
  // A king is red or white inside, and nobody knows which until it is cleaned.
  const fixed = r.legendaryId ? ctx.content.legendaries[r.legendaryId]?.flesh : undefined;
  if (sp.flesh || fixed) {
    f.flesh = fixed ?? (withRng(s, (rng) => rng.next()) < sp.flesh!.white ? 'white' : 'red');
    countEvent(s, `flesh:${f.flesh}`);
    if (f.flesh === 'white') events.push(toast(`Cleaned it, and the meat is white as halibut. A white ${sp.commonName.toLowerCase()}.`, '🐟'));
  }
  s.creel.push(f);
  countEvent(s, 'kept');
  events.push(...onKeepQuests(s, ctx, f, r));
  return events;
}

export function creelLimit(s: GameState, content: Content): number {
  return content.balance.creelLimit + (has(s, 'cooler') ? 12 : 0);
}

export function releaseFish(s: GameState, ctx: Ctx, r: Reveal): GameEvent[] {
  entry(s, r.speciesId).released++;
  onReleaseQuests(s, ctx, r);
  const events: GameEvent[] = [{ type: 'sfx', id: 'release' }];
  const sp = ctx.content.species[r.speciesId];
  if (sp.conservation.releaseOnly && sp.kind !== 'sighting' && has(s, 'tag-kit')) {
    const pay = Math.round(ctx.content.balance.economy.tagPayment * (1 + r.lengthCm / 100));
    s.coins += pay;
    s.stats.coinsEarned += pay;
    s.stats.tagged++;
    log(s, ctx, 'catch', `Tagged and released a ${sp.commonName.toLowerCase()}, ${formatLength(r.lengthCm)}. Dr Reyes pays ${pay} coins for the record.`, { speciesId: sp.id });
    events.push(toast(`Tagged and released. +${pay} coins for the data.`, '🏷️', 'good'), { type: 'sfx', id: 'coin' });
  }
  return events;
}

/** Learn one condition of a legendary's spawn rule. */
export function grantClue(s: GameState, ctx: Ctx, clueId: string): boolean {
  if (s.clues.includes(clueId)) return false;
  const [lid, dim] = clueId.split(':');
  const leg = ctx.content.legendaries[lid];
  const clue = leg?.clues.find((c) => c.dimension === dim);
  if (!clue) return false;
  s.clues.push(clueId);
  log(s, ctx, 'clue', `${leg.name}: ${clue.text}`, { speciesId: leg.speciesId });
  return true;
}

export function fishToBait(s: GameState, ctx: Ctx, r: Reveal): GameEvent[] {
  if (!has(s, 'stone-knife') && !has(s, 'fillet-knife')) return [toast('I need a knife to cut bait.', '🔪', 'warn')];
  const events: GameEvent[] = [];
  countEvent(s, 'cleaned');
  gain(s, ctx, 'cut-bait', ctx.content.balance.camp.cleanBait, events);
  gain(s, ctx, 'fish-bone', ctx.content.balance.camp.cleanBones, events);
  return events;
}
