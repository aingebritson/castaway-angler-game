/**
 * The water's own life: water events (birds working, a boil, tailing fish) and a legend's signs across the water,
 * his follow behind a lure and his take of a fish on the line, and the marks on zone tags where he is known to be.
 */
import type { Legendary, Sign } from '../../content/schema';
import { legendDimensionHolds } from '../../sim/catch';
import { type World, duration, firstWait, nextWait, whenWorld } from '../../sim/events';
import { VIEW_SIGNS, signChance, signShows } from '../../sim/legends';
import { closedHere } from '../../sim/closures';
import { clamp, lerp, range } from '../../sim/rng';
import { moonIndex } from '../../sim/time';
import { tideAt, waterLevel } from '../../sim/water';
import { catchCtx, sunAt, waterEventNoted, waterEventSighted } from '../../state/actions';
import { legendAbroad, signOpen, witnessSign } from '../../state/legends';
import { fitX } from '../fit';
import { type ShownEvent, SIGN_LIFE } from './types';
import type { Fishing } from './scene';

/** His signs across the water: each can show while the player fishes in view of it, one at a time, never while he is on the line. */
export function updateSigns(scene: Fishing, dt: number): void {
  for (const sg of scene.shownSigns) {
    sg.age += dt;
    const y = scene.yOf(sg.d);
    if (sg.sign.kind === 'swirl' && sg.age < sg.life * 0.6 && scene.fx.next() < dt * 4) {
      scene.ripples.push({ x: sg.x + (scene.fx.next() - 0.5) * 0.03, y, age: 0, life: 1.6, size: 0.06 + 0.05 * scene.fx.next() });
    }
    // Small fish breaking the surface as they flee, further out all the while.
    if (sg.sign.kind === 'scatter' && sg.age < sg.life * 0.7 && scene.fx.next() < dt * 16) {
      const k = sg.age / sg.life;
      const a = scene.fx.next() * Math.PI * 2;
      const r = scatterR(scene, sg.d) * (0.25 + 1.1 * k);
      scene.splash(sg.x + Math.cos(a) * r, y + Math.sin(a) * r * 0.32 * (scene.W / scene.H), 2, 0.35);
    }
    if (sg.sign.kind === 'jump' && sg.age - dt < 0.12 && sg.age >= 0.12) scene.splash(sg.x, y, 12, 0.9);
    if (sg.sign.kind === 'jump' && sg.age - dt < 1.05 && sg.age >= 1.05) {
      scene.splash(sg.x, y, 18, 1.1);
      scene.ripples.push({ x: sg.x, y, age: 0, life: 1.8, size: 0.09 });
    }
    // Witnessed once it has been on the water long enough to be seen.
    if (!sg.seen && sg.age > sg.life * 0.5) {
      sg.seen = true;
      scene.host.store.run(witnessSign, sg.leg.id, sg.sign.id);
    }
  }
  scene.shownSigns = scene.shownSigns.filter((sg) => sg.age < sg.life);
  if (!scene.legends.length) return;
  if (scene.t - scene.signsAt > 2) {
    scene.signsAt = scene.t;
    const { store } = scene.host;
    const w = world(scene);
    const st = store.state;
    const ctx = store.ctx();
    scene.openSigns = scene.legends.flatMap((leg) => leg.signs.filter((g) => signShows(g, w) && signOpen(st, ctx, leg.id, g.id)).map((sign) => ({ leg, sign })));
  }
  if (scene.shownSigns.length || scene.duel || scene.phase === 'fight' || scene.phase === 'reveal') return;
  for (const o of scene.openSigns) {
    if (!VIEW_SIGNS.has(o.sign.kind) || scene.fx.next() >= signChance(o.sign, dt)) continue;
    showSign(scene, o.leg, o.sign);
    break;
  }
}

/** Put a sign on the water, in his zone: far out, even beyond reach. */
export function showSign(scene: Fishing, leg: Legendary, sign: Sign): void {
  const band = scene.bands.find((b) => b.zone.id === sign.zone);
  if (!band) return;
  const far = Math.min(band.to, 0.97);
  const near = Math.max(band.from, 0.08);
  const d = range(scene.fx, near + (far - near) * 0.2, far - (far - near) * 0.15);
  const ow = scene.loc.scene.openWater;
  const k = clamp(scene.out(d), 0, 1);
  const x = ow ? clamp(fitX(scene.fit, range(scene.fx, lerp(ow.near[0], ow.far[0], k), lerp(ow.near[1], ow.far[1], k))), 0.12, 0.88) : range(scene.fx, 0.2, 0.8);
  scene.shownSigns.push({ leg, sign, x, d, age: 0, life: SIGN_LIFE[sign.kind] ?? 3, dir: scene.fx.next() < 0.5 ? -1 : 1, seen: false });
  if (sign.kind === 'swirl') scene.ripples.push({ x, y: scene.yOf(d), age: 0, life: 2, size: 0.1 });
  if (sign.kind === 'scatter') scene.splash(x, scene.yOf(d), 14, 0.6);
}

/** How wide small fish scatter from him, in screen widths. */
export const scatterR = (scene: Fishing, d: number): number => 0.21 * scene.scaleAt(scene.yOf(d));

/** The line a follow stops at: where the water nobody may fish begins, for one that comes out of it (`Sign.stops`). */
export const stopLine = (scene: Fishing): number | null => (scene.follow?.sign.stops && scene.line ? scene.line.from : null);

/** A follow: a lure drawn through his water may bring him up behind it, to look and turn away; or as far as the line nobody may fish past, and no further. */
export function updateFollow(scene: Fishing, dt: number, lureD: number): void {
  if (scene.follow) {
    scene.follow.t += dt;
    // He turns away at the feet, or when he has seen enough.
    if (scene.follow.t > 3.2 || lureD < 0.08) {
      const f = scene.follow;
      const at = stopLine(scene);
      scene.follow = null;
      scene.lure.followed = true;
      const p = scene.lurePos();
      if (at == null) {
        scene.splash(p.x, p.y + 0.01, 8, 0.7);
        scene.ripples.push({ x: p.x, y: p.y + 0.012, age: 0, life: 1.4, size: 0.08 });
      } else scene.ripples.push({ x: f.x, y: scene.yOf(at), age: 0, life: 1.8, size: 0.09 });
      scene.host.store.run(witnessSign, f.leg.id, f.sign.id);
    }
    return;
  }
  if (scene.lure.followed || !scene.rig()?.lure || scene.lure.speed < 0.15) return;
  const zoneId = scene.zoneAt(lureD).id;
  for (const o of scene.openSigns) {
    if (o.sign.kind !== 'follow' || o.sign.zone !== zoneId || scene.fx.next() >= signChance(o.sign, dt)) continue;
    scene.follow = { leg: o.leg, sign: o.sign, t: 0, dir: scene.fx.next() < 0.5 ? -1 : 1, x: scene.lurePos().x };
    return;
  }
}

/** A take: fighting a fish in his water, he may take it. Only fish well under his size. */
export function legendTake(scene: Fishing, dt: number): { leg: Legendary; sign: Sign } | null {
  const bite = scene.bite;
  if (!bite || bite.legendaryId || scene.duel) return null;
  for (const o of scene.openSigns) {
    if (o.sign.kind !== 'takes' || o.sign.zone !== scene.cast.zoneId || bite.lengthCm > o.leg.lengthCm * 0.4) continue;
    if (scene.fx.next() < signChance(o.sign, dt)) return o;
  }
  return null;
}

/** The marks on zone tags: where a legend is known to live, and whether everything known of him holds now. */
export function zoneMarks(scene: Fishing): Record<string, number> {
  if (scene.t - scene.marks.at < 2) return scene.marks.byZone;
  const { store } = scene.host;
  const st = store.state;
  const ctx = store.ctx();
  const out: Record<string, number> = {};
  for (const leg of Object.values(store.content.legendaries)) {
    if (leg.spawn.locationId !== scene.loc.id || !legendAbroad(st, leg.id) || !st.clues.includes(`${leg.id}:where`)) continue;
    const known = leg.clues.map((c) => c.dimension).filter((d) => d !== 'where' && st.clues.includes(`${leg.id}:${d}`));
    const c = catchCtx(st, ctx, leg.spawn.zone, st.rig.method);
    const now = known.length > 0 && !!c && known.every((d) => legendDimensionHolds(leg, d, c)) && !closedHere(store.content, scene.loc.id, leg.speciesId, c.local);
    out[leg.spawn.zone] = Math.max(out[leg.spawn.zone] ?? 0, now ? 2 : 1);
  }
  scene.marks = { at: scene.t, byZone: out };
  return out;
}

/** The world as events see it, worked out every couple of seconds. */
export function world(scene: Fishing): World {
  if (scene.t - scene.worldAt.t < 2 && scene.worldAt.w) return scene.worldAt.w;
  const { store } = scene.host;
  const ctx = store.ctx();
  const sun = sunAt(ctx, scene.loc.id);
  const w: World = { phase: sun.phase, month: sun.local.month, water: waterLevel(store.content, scene.loc.regionId, sun.local.month), moon: moonIndex(ctx.now), tide: tideAt(store.content, scene.loc.id, ctx.now)?.state ?? null, local: sun.local };
  scene.worldAt = { t: scene.t, w };
  return w;
}

/** Whether the castaway is free to look up: between casts, or with the bait out and nothing on. */
const free = (scene: Fishing): boolean => scene.phase === 'idle' || scene.phase === 'waiting';

export function updateEvents(scene: Fishing, dt: number): void {
  // First words held from a busy moment come once the line is quiet again (decisions entry 130).
  if (scene.heldWords.length && free(scene)) {
    for (const id of scene.heldWords) scene.host.store.run(waterEventNoted, id);
    scene.heldWords = [];
  }
  for (const e of scene.events) {
    e.age += dt;
    // spray and rings on the water, so an event can be spotted out of the corner of an eye
    const k = e.def.kind;
    const rate = k === 'boil' ? 5 : k === 'birds' ? 1.6 : k === 'nervous' ? 2 : k === 'tailing' ? 1.2 : k === 'rollers' ? 0.6 : 0;
    if (rate && scene.fx.next() < rate * dt) {
      const r = eventR(scene, e);
      const x = e.x + (scene.fx.next() - 0.5) * r * 1.6;
      const y = scene.yOf(e.d) + (scene.fx.next() - 0.5) * r * 0.45 * (scene.W / scene.H);
      if (k === 'boil' || k === 'birds') scene.splash(x, y, k === 'boil' ? 4 : 3, k === 'boil' ? 0.6 : 0.35);
      else scene.ripples.push({ x, y, age: 0, life: 1, size: k === 'rollers' ? 0.07 : 0.03 });
    }
  }
  scene.events = scene.events.filter((e) => e.age < e.life);
  if (!scene.loc.events.length) return;
  const w = world(scene);
  for (const def of scene.loc.events) {
    const band = scene.bands.find((b) => b.zone.id === def.zone);
    if (!band || !whenWorld(def.when, w)) {
      delete scene.eventNext[def.id];
      continue;
    }
    if (scene.events.some((e) => e.def.id === def.id)) continue;
    scene.eventNext[def.id] = (scene.eventNext[def.id] ?? firstWait(def, scene.fx)) - dt;
    if (scene.eventNext[def.id] > 0) continue;
    scene.eventNext[def.id] = nextWait(def, scene.fx);
    const far = Math.min(band.to, 0.97);
    const near = Math.max(band.from, 0.08);
    const d = range(scene.fx, near + (far - near) * 0.25, far - (far - near) * 0.2);
    // Across the screen: in the scene's open water, if the art says where it is, so birds do not work over a pier deck.
    const ow = scene.loc.scene.openWater;
    const k = clamp(scene.out(d), 0, 1);
    const x = ow ? clamp(fitX(scene.fit, range(scene.fx, lerp(ow.near[0], ow.far[0], k), lerp(ow.near[1], ow.far[1], k))), 0.06, 0.94) : range(scene.fx, 0.2, 0.8);
    scene.events.push({ def, x, d, age: 0, life: duration(def, scene.fx), seed: scene.fx.next() * 1000 });
    scene.host.store.run(waterEventSighted, def.id);
    if (free(scene)) scene.host.store.run(waterEventNoted, def.id);
    else scene.heldWords.push(def.id);
    if (scene.phase !== 'fight') scene.speak([`event:${def.id}`, `event:${def.kind}`]);
  }
}

/** Screen size of an event's patch of water. */
export function eventR(scene: Fishing, e: ShownEvent): number {
  return 0.11 * scene.scaleAt(scene.yOf(e.d));
}

/** The event on show at this point of the water, if the bait is in it. */
export function eventAt(scene: Fishing, x: number, y: number): ShownEvent | null {
  for (const e of scene.events) {
    const r = eventR(scene, e) * 1.35;
    const dx = (x - e.x) * scene.W;
    const dy = (y - scene.yOf(e.d)) * scene.H;
    if ((dx * dx) / (r * scene.W) ** 2 + (dy * dy) / (r * scene.W * 0.45) ** 2 <= 1) return e;
  }
  return null;
}
