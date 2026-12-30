/**
 * Swimmers and sight casting: fish cruising the sight zones, an animal passing now and then, a tap that notes
 * one, the bait landing on a fish's head or in front of it, and a fish that comes to the bait.
 */
import type { Zone } from '../../content/schema';
import { vibrate } from '../../platform/audio';
import { type Cruiser, drawCruiser } from '../../sim/catch';
import { clamp, range } from '../../sim/rng';
import { tideAt } from '../../sim/water';
import { reactToBait, refusal, sighting, sunAt } from '../../state/actions';
import { drawLegend, legendDue } from '../../state/legends';
import { TOP_DOWN } from '../silhouettes';
import { type Swimmer, Y_NEAR } from './types';
import type { Fishing } from './scene';

/** Tap on the water while idle: note a silhouette. False when nothing was there. */
export function lookAt(scene: Fishing, x: number, y: number): boolean {
  let best: Swimmer | null = null;
  let bestD = 1e9;
  for (const sw of scene.swimmers) {
    const len = lenOf(scene, sw);
    const d = Math.hypot((sw.x - x) * scene.W, (sw.y - y) * scene.H) / scene.W;
    if (d < Math.max(0.07, len * 0.7) && d < bestD) {
      best = sw;
      bestD = d;
    }
  }
  if (best) {
    scene.ripples.push({ x: best.x, y: best.y, age: 0, life: 0.9, size: 0.09 });
    if (!best.looked) {
      best.looked = true;
      scene.host.store.run(sighting, best.speciesId, best.zoneId);
    }
  }
  return !!best;
}

export function lenOf(scene: Fishing, sw: Cruiser & { y: number }): number {
  return clamp(sw.lengthCm * 0.003 * scene.scaleAt(sw.y), 0.045, 0.6);
}

/** A fish coming to the bait swims this much faster than it cruises. */
const APPROACH_PACE = 1.8;

/** Screen widths a second a fish covers as it comes to the bait. */
const approachSpeed = (scene: Fishing, sw: Swimmer): number => sw.speed * scene.scaleAt(sw.y) * APPROACH_PACE;

/** How near the bait a fish must come to take it, in screen widths. */
const takeAt = (scene: Fishing, sw: Swimmer): number => Math.max(0.025, lenOf(scene, sw) * 0.5);

/** The moments a fish can see the bait: as it lands, while it waits, and as a lure comes back. */
export type SightMoment = 'landing' | 'waiting' | 'retrieve';

/** How far a fish sees the bait at this moment, in screen widths: in its own lengths, capped on the screen (decisions entry 131). */
export function noticeReach(scene: Fishing, sw: Swimmer, moment: SightMoment): number {
  const r = scene.host.store.content.balance.sight[moment];
  const L = lenOf(scene, sw);
  return Math.min(r.lengths * L, Math.max(r.screen, r.keepLengths * L));
}

/** Where the fish would go for: the lure on a retrieve, otherwise the bait. */
const baitPos = (scene: Fishing): { x: number; y: number } => (scene.phase === 'retrieve' ? scene.lurePos() : scene.floatPos);

/** Seconds until this fish reaches the bait, swimming straight at it. */
const secondsOff = (scene: Fishing, sw: Swimmer, bait: { x: number; y: number }): number =>
  Math.max(0, Math.hypot((bait.x - sw.x) * scene.W, (bait.y - sw.y) * scene.H) / scene.W - takeAt(scene, sw)) / approachSpeed(scene, sw);

/**
 * Is a fish about to take the bait? Other bites and a lure's own strikes wait for it only in the last moment of
 * its approach, so a fish coming from across the flat does not hold up everything else (decisions entry 131).
 */
export function arriving(scene: Fishing): boolean {
  const bait = baitPos(scene);
  const holdS = scene.host.store.content.balance.sight.holdS;
  return scene.swimmers.some((sw) => sw.state === 'approach' && secondsOff(scene, sw, bait) <= holdS);
}

export function spawn(scene: Fishing, kinds: Array<'sight' | 'sighting'>, zone: Zone, rare = false): void {
  const { store } = scene.host;
  const sun = sunAt(store.ctx(), scene.loc.id);
  const c = drawCruiser({ content: store.content, locationId: scene.loc.id, zoneId: zone.id, phase: sun.phase, month: sun.local.month, local: sun.local, tide: tideAt(store.content, scene.loc.id, store.ctx().now)?.state }, scene.fx, kinds);
  if (!c) return;
  const sp = store.content.species[c.speciesId];
  const band = scene.bands.find((b) => b.zone === zone);
  // Fish to cast to are anywhere in the water that counts as theirs, from the feet out in the nearest zone. An animal
  // passing keeps to where the zone's own water starts: a beluga does not come up to the bank (decisions entry 151).
  // Where the painting says where the zone is, all of it is off the bank already.
  const d0 = Math.max(sp.kind === 'sighting' && !zone.painted ? zone.minCastRange : band?.from ?? zone.minCastRange, 0.06);
  const d1 = Math.min(band?.to ?? 0.97, 0.97);
  const d = range(scene.fx, d0 + (d1 - d0) * 0.1, d1 - (d1 - d0) * 0.1);
  const fromLeft = scene.fx.next() < 0.5;
  const top = TOP_DOWN.has(sp.silhouette);
  scene.swimmers.push({
    ...c, x: fromLeft ? -0.12 : 1.12, y: scene.yOf(d), dir: fromLeft ? range(scene.fx, -0.2, 0.2) : Math.PI + range(scene.fx, -0.2, 0.2),
    speed: (top ? 0.025 : range(scene.fx, 0.035, 0.07)) * (rare ? 1.6 : 1), state: 'cruise', t: 0, noticed: false,
    sightingOnly: sp.kind === 'sighting', closed: !!zone.noFishing, shape: sp.silhouette, zoneId: zone.id, wander: scene.fx.next() * 10,
  });
}

/** The bait has just landed: spook fish it hit, turn fish that saw it. */
export function spookOrAttract(scene: Fishing): void {
  const { x, y } = scene.floatPos;
  let spooked = false;
  for (const sw of scene.swimmers) {
    if (sw.sightingOnly || sw.state !== 'cruise') continue;
    const L = lenOf(scene, sw);
    const dist = Math.hypot((x - sw.x) * scene.W, (y - sw.y) * scene.H) / (L * scene.W);
    if (dist < 1) {
      sw.state = 'flee';
      sw.dir += Math.PI * (0.7 + 0.6 * scene.fx.next());
      spooked = true;
    }
  }
  if (spooked) {
    scene.host.toast('Right on its head. It bolted.', '💨', 'warn');
    for (const sw of scene.swimmers) {
      const near = Math.hypot((x - sw.x) * scene.W, (y - sw.y) * scene.H) / scene.W < 0.3;
      if (near && !sw.sightingOnly && sw.state === 'cruise') {
        sw.state = 'flee';
        sw.dir += Math.PI * 0.8;
      }
    }
    return;
  }
  noticeCheck(scene, 'landing');
}

/** Does any cruising fish have the bait ahead of it and close enough to see? */
export function noticeCheck(scene: Fishing, moment: SightMoment): void {
  if (scene.hooked || scene.swimmers.some((s) => s.state === 'approach')) return;
  const bait = baitPos(scene);
  const sight = scene.host.store.content.balance.sight;
  for (const sw of scene.swimmers) {
    if (sw.sightingOnly || sw.state !== 'cruise' || sw.noticed || sw.closed) continue;
    const L = lenOf(scene, sw) * scene.W;
    const vx = (bait.x - sw.x) * scene.W;
    const vy = (bait.y - sw.y) * scene.H;
    const dist = Math.hypot(vx, vy);
    if (dist > noticeReach(scene, sw, moment) * scene.W || dist < 0.6 * L) continue;
    const ahead = (Math.cos(sw.dir) * vx + Math.sin(sw.dir) * vy) / dist;
    if (ahead < 0.25) continue;
    sw.noticed = true;
    if (scene.fx.next() > sight[moment].chance) continue;
    sw.state = 'approach';
    sw.t = 0;
    // It has the time to swim there straight, and a little more; after that, it loses interest.
    sw.closest = dist / scene.W;
    sw.chase = secondsOff(scene, sw, bait) + sight.chaseSlackS;
    return;
  }
}

/** Something far bigger is at the bait: a sighted fish leaves it. */
function bolt(scene: Fishing, sw: Swimmer): void {
  sw.state = 'flee';
  sw.dir += Math.PI * (0.7 + 0.6 * scene.fx.next());
}

export function arrive(scene: Fishing, sw: Swimmer): void {
  const { store } = scene.host;
  if (scene.coming) return bolt(scene, sw);
  const zoneId = scene.phase === 'retrieve' ? scene.zoneAt(scene.lure.d).id : scene.cast.zoneId;
  const r = store.act(reactToBait, zoneId, sw);
  if (r.kind === 'refuse') {
    sw.state = 'flee';
    sw.speed *= 0.6;
    sw.dir += Math.PI * (0.55 + 0.3 * scene.fx.next());
    store.run(refusal, sw.speciesId, r.reason, zoneId);
    return;
  }
  // This take is the cast's bite: a legend who lives here and has not had his chance on it has it now.
  const legend = legendDue(store.state, store.ctx(), zoneId) ? store.act(drawLegend, zoneId) : null;
  if (legend) bolt(scene, sw);
  else {
    scene.swimmers = scene.swimmers.filter((s) => s !== sw);
    scene.hooked = sw;
  }
  const bite = legend ?? r.bite;
  scene.bite = bite;
  scene.cast.zoneId = zoneId;
  if (scene.phase === 'retrieve') {
    // A lure is moving: the fish hooks itself on the strike.
    scene.floatPos = scene.lurePos();
    scene.host.audio.play('bite');
    scene.splash(scene.floatPos.x, scene.floatPos.y, 10, 0.8);
    scene.strike();
    return;
  }
  scene.windowLeft = bite.hookWindowS;
  scene.under = 1;
  scene.flash = 1;
  scene.host.audio.play('bite');
  vibrate(40, store.state.settings.haptics);
  scene.splash(scene.floatPos.x, scene.floatPos.y, 5, 0.4);
  scene.setPhase('bite');
}

export function updateSwimmers(scene: Fishing, dt: number): void {
  const dark = scene.dark();
  if (dark || scene.hole) {
    scene.swimmers = [];
    return;
  }
  // residents of the sight zones, those in water nobody may fish among them
  const waters = scene.bands.map((b) => b.zone);
  const sightZones = waters.filter((z) => scene.loc.sightZones.includes(z.id));
  if (sightZones.length) {
    scene.spawnIn -= dt;
    const fish = scene.swimmers.filter((sw) => !sw.sightingOnly).length;
    if (scene.spawnIn <= 0 && fish < 4) {
      // Most cruisers are on the near flat, where they can be cast to.
      const zone = scene.fx.next() < 0.7 ? sightZones[0] : sightZones[sightZones.length - 1];
      spawn(scene, ['sight'], zone);
      scene.spawnIn = range(scene.fx, 3, 8);
    }
  }
  // The occasional passer-by: a dolphin off the drop-off, a ray on the flat, a shark over the reef.
  // One at a time and minutes apart, so each one is a moment rather than scenery.
  scene.ambientIn -= dt;
  if (scene.ambientIn <= 0) {
    const zone = waters[Math.floor(scene.fx.next() * waters.length)];
    if (zone && !scene.swimmers.some((sw) => sw.sightingOnly)) spawn(scene, ['sighting'], zone, true);
    scene.ambientIn = range(scene.fx, 90, 210);
  }
  const bait = scene.phase === 'retrieve' ? scene.lurePos() : scene.floatPos;
  for (const sw of scene.swimmers) {
    sw.t += dt;
    const edges = scene.edgesOf(waters.find((z) => z.id === sw.zoneId));
    sw.face = (sw.face ?? Math.sign(Math.cos(sw.dir))) + (Math.sign(Math.cos(sw.dir)) - (sw.face ?? 0)) * Math.min(1, dt * 3);
    const sc = scene.scaleAt(sw.y);
    if (sw.state === 'cruise') {
      sw.dir += Math.sin(sw.t * 0.7 + sw.wander) * 0.25 * dt;
      // keep to the zone's band of water
      const bandTop = scene.yOf(0.97);
      if (sw.y < bandTop + 0.02) sw.dir += 0.6 * dt * Math.sign(Math.cos(sw.dir));
      if (sw.y > Y_NEAR - 0.04) sw.dir -= 0.6 * dt * Math.sign(Math.cos(sw.dir));
    } else if (sw.state === 'approach') {
      const vx = (bait.x - sw.x) * scene.W;
      const vy = (bait.y - sw.y) * scene.H;
      const want = Math.atan2(vy, vx);
      let diff = want - sw.dir;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      sw.dir += clamp(diff, -3 * dt, 3 * dt);
      const dist = Math.hypot(vx, vy) / scene.W;
      if (dist < takeAt(scene, sw)) {
        if (scene.phase === 'waiting' || scene.phase === 'retrieve') arrive(scene, sw);
        else sw.state = 'cruise';
        continue;
      }
      if (scene.phase !== 'waiting' && scene.phase !== 'retrieve') sw.state = 'cruise';
      else {
        // It gives up when its time is out, or when the lure is getting away from it (decisions entry 131).
        sw.closest = Math.min(sw.closest ?? dist, dist);
        sw.chase = (sw.chase ?? 0) - dt;
        const outpaced = dist > sw.closest + scene.host.store.content.balance.sight.outpacedLengths * lenOf(scene, sw);
        if (sw.chase <= 0 || outpaced) sw.state = 'cruise';
      }
    }
    const v = sw.speed * sc * (sw.state === 'flee' ? 4 : sw.state === 'approach' ? APPROACH_PACE : 1);
    sw.x += Math.cos(sw.dir) * v * dt;
    sw.y += Math.sin(sw.dir) * v * dt * (scene.W / scene.H) * 0.6;
    // where a zone's water has ground beside it, nothing swims out over that
    if (edges) sw.y = clamp(sw.y, edges.far, edges.near);
  }
  scene.swimmers = scene.swimmers.filter((s) => s.x > -0.25 && s.x < 1.25 && s.y > scene.yFar - 0.02 && s.y < 1.05 && s.t < 90);
}
