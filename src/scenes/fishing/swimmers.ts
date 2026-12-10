/**
 * Swimmers and sight casting: fish cruising the sight zones, an animal passing now and then, a tap that notes
 * one, the bait landing on a fish's head or in front of it, and a fish that comes to the bait.
 */
import type { Zone } from '../../content/schema';
import { vibrate } from '../../platform/audio';
import { type Cruiser, drawCruiser } from '../../sim/catch';
import { clamp, range } from '../../sim/rng';
import { reactToBait, refusal, sighting, sunAt } from '../../state/actions';
import { TOP_DOWN } from '../silhouettes';
import { type Swimmer, Y_NEAR } from './types';
import type { Fishing } from './scene';

/** Tap on the water while idle: note a silhouette. */
export function lookAt(scene: Fishing, x: number, y: number): void {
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
    if (best.looked) return;
    best.looked = true;
    scene.host.store.run(sighting, best.speciesId, best.zoneId);
  }
}

export function lenOf(scene: Fishing, sw: Cruiser & { y: number }): number {
  return clamp(sw.lengthCm * 0.003 * scene.scaleAt(sw.y), 0.045, 0.6);
}

export function spawn(scene: Fishing, kinds: Array<'sight' | 'sighting'>, zone: Zone, rare = false): void {
  const { store } = scene.host;
  const sun = sunAt(store.ctx(), scene.loc.id);
  const c = drawCruiser({ content: store.content, locationId: scene.loc.id, zoneId: zone.id, phase: sun.phase, month: sun.local.month, local: sun.local }, scene.fx, kinds);
  if (!c) return;
  const sp = store.content.species[c.speciesId];
  const idx = scene.zones.indexOf(zone);
  const next = scene.zones[idx + 1];
  const d0 = Math.max(zone.minCastRange, 0.06);
  const d1 = Math.min(next ? next.minCastRange : 0.97, 0.97);
  const d = range(scene.fx, d0 + (d1 - d0) * 0.1, d1 - (d1 - d0) * 0.1);
  const fromLeft = scene.fx.next() < 0.5;
  const top = TOP_DOWN.has(sp.silhouette);
  scene.swimmers.push({
    ...c, x: fromLeft ? -0.12 : 1.12, y: scene.yOf(d), dir: fromLeft ? range(scene.fx, -0.2, 0.2) : Math.PI + range(scene.fx, -0.2, 0.2),
    speed: (top ? 0.025 : range(scene.fx, 0.035, 0.07)) * (rare ? 1.6 : 1), state: 'cruise', t: 0, noticed: false,
    sightingOnly: sp.kind === 'sighting', shape: sp.silhouette, zoneId: zone.id, wander: scene.fx.next() * 10,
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
  noticeCheck(scene, 3.6, 1);
}

/** Does any cruising fish have the bait ahead of it and close enough to see? */
export function noticeCheck(scene: Fishing, maxLengths: number, chance: number): void {
  if (scene.hooked || scene.swimmers.some((s) => s.state === 'approach')) return;
  const { x, y } = scene.phase === 'retrieve' ? scene.lurePos() : scene.floatPos;
  for (const sw of scene.swimmers) {
    if (sw.sightingOnly || sw.state !== 'cruise' || sw.noticed) continue;
    const L = lenOf(scene, sw) * scene.W;
    const vx = (x - sw.x) * scene.W;
    const vy = (y - sw.y) * scene.H;
    const dist = Math.hypot(vx, vy);
    if (dist > maxLengths * L || dist < 0.6 * L) continue;
    const ahead = (Math.cos(sw.dir) * vx + Math.sin(sw.dir) * vy) / dist;
    if (ahead < 0.25) continue;
    sw.noticed = true;
    if (scene.fx.next() > chance) continue;
    sw.state = 'approach';
    sw.t = 0;
    return;
  }
}

export function arrive(scene: Fishing, sw: Swimmer): void {
  const { store } = scene.host;
  const zoneId = scene.phase === 'retrieve' ? scene.zoneAt(scene.lure.d).id : scene.cast.zoneId;
  const r = store.act(reactToBait, zoneId, sw);
  if (r.kind === 'refuse') {
    sw.state = 'flee';
    sw.speed *= 0.6;
    sw.dir += Math.PI * (0.55 + 0.3 * scene.fx.next());
    store.run(refusal, sw.speciesId, r.reason, zoneId);
    return;
  }
  scene.swimmers = scene.swimmers.filter((s) => s !== sw);
  scene.hooked = sw;
  scene.bite = r.bite;
  scene.cast.zoneId = zoneId;
  if (scene.phase === 'retrieve') {
    // A lure is moving: the fish hooks itself on the strike.
    scene.floatPos = scene.lurePos();
    scene.host.audio.play('bite');
    scene.splash(scene.floatPos.x, scene.floatPos.y, 10, 0.8);
    scene.strike();
    return;
  }
  scene.windowLeft = r.bite.hookWindowS;
  scene.under = 1;
  scene.flash = 1;
  scene.host.audio.play('bite');
  vibrate(40, store.state.settings.haptics);
  scene.splash(scene.floatPos.x, scene.floatPos.y, 5, 0.4);
  scene.setPhase('bite');
}

export function updateSwimmers(scene: Fishing, dt: number): void {
  const dark = scene.dark();
  if (dark) {
    scene.swimmers = [];
    return;
  }
  // residents of the sight zones
  const sightZones = scene.zones.filter((z) => scene.loc.sightZones.includes(z.id));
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
    const zone = scene.zones[Math.floor(scene.fx.next() * scene.zones.length)];
    if (zone && !scene.swimmers.some((sw) => sw.sightingOnly)) spawn(scene, ['sighting'], zone, true);
    scene.ambientIn = range(scene.fx, 90, 210);
  }
  const bait = scene.phase === 'retrieve' ? scene.lurePos() : scene.floatPos;
  for (const sw of scene.swimmers) {
    sw.t += dt;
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
      if (dist < Math.max(0.025, lenOf(scene, sw) * 0.5)) {
        if (scene.phase === 'waiting' || scene.phase === 'retrieve') arrive(scene, sw);
        else sw.state = 'cruise';
        continue;
      }
      if (scene.phase !== 'waiting' && scene.phase !== 'retrieve') sw.state = 'cruise';
    }
    const v = sw.speed * sc * (sw.state === 'flee' ? 4 : sw.state === 'approach' ? 1.8 : 1);
    sw.x += Math.cos(sw.dir) * v * dt;
    sw.y += Math.sin(sw.dir) * v * dt * (scene.W / scene.H) * 0.6;
  }
  scene.swimmers = scene.swimmers.filter((s) => s.x > -0.25 && s.x < 1.25 && s.y > scene.yFar - 0.02 && s.y < 1.05 && s.t < 90);
}
