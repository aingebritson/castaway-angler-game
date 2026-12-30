/**
 * Drawing the fishing scene: the water and what is in it (swimmers, events, signs, the float or lure, the fish on
 * the line), then over it the rod, the line, the aim, the zone tags, the gauges and the hints. Drawing reads the
 * scene's state; the little it changes (ripples from a rolling dolphin, the finder's cached readout, where the zone
 * tags sit) is the scene's to keep.
 */
import { castRange, finderBigMark, finderReadout } from '../../sim/catch';
import { type FightState, coverDir, coverName, inCover } from '../../sim/fight';
import { closedHere } from '../../sim/closures';
import { clamp, lerp, range } from '../../sim/rng';
import { moonIndex } from '../../sim/time';
import { type Band, tideAt } from '../../sim/water';
import { sunAt, finderTier } from '../../state/actions';
import { legendsInWater } from '../../state/legends';
import type { Light } from '../light';
import { TOP_DOWN, drawRoller, drawShape, drawSwimmerHead } from '../silhouettes';
import { assetImage } from '../../platform/assets';
import type { Zone } from '../../content/schema';
import { fitX } from '../fit';
import { type FinderLine, type G, type ShownSign, type Swimmer, Y_NEAR } from './types';
import type { Fishing } from './scene';
import * as events from './events';
import * as swim from './swimmers';

/**
 * Air-breathers seen at the surface rather than under it: dolphins as backs and fins rolling over in a
 * small pod, otters as heads with a wake, a family in a line. A slow cycle that fades in and out with the
 * water rather than popping up and vanishing.
 */
export function drawSurfacer(scene: Fishing, g: G, L: Light, sw: Swimmer, lenN: number, fade: number): void {
  const { W, H } = scene;
  const sp = scene.host.store.content.species[sw.speciesId];
  // A wet back reads darker than the animal's colour in the field guide; some keep more of it (the boto its pink).
  const wet = (hex: string, k: number) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k).toString(16).padStart(2, '0'));
    return `#${c.join('')}`;
  };
  const look = sp.surfacing ?? {};
  const fill = L.shade(wet(sp.tint?.body ?? '#7f8c96', look.wet ?? 0.55));
  const light = `rgba(255,255,255,${0.5 * (1 - 0.6 * L.night)})`;
  const foam = `rgba(255,255,255,${0.75 * (1 - 0.5 * L.night)})`;
  const heading = Math.cos(sw.dir) < 0 ? -1 : 1;
  const otter = sp.silhouette === 'otter';
  const n = Math.floor(sw.wander);
  // How many travel together this time (the boto mostly alone; most others in ones to threes).
  const pods = look.pod ?? (otter ? [2, 3, 4] : [1, 2, 3]);
  const pod = pods[n % pods.length];
  const fin = look.fin ?? 0.16;
  for (let i = pod - 1; i >= 0; i--) {
    const t = sw.t + sw.wander - i * (otter ? 0.3 : 0.55);
    const size = lenN * W * (i ? 0.85 : 1);
    g.save();
    g.translate((sw.x - heading * i * lenN * (otter ? 0.85 : 0.6)) * W, sw.y * H + i * lenN * W * 0.12);
    if (heading > 0) g.scale(-1, 1);
    g.scale(size, size);
    g.globalAlpha = fade * (1 - 0.3 * L.night);
    if (otter) {
      const cycle = 9 + (n % 3);
      const c = (((t % cycle) + cycle) % cycle) - (cycle - 1.4);
      drawSwimmerHead(g, t, c > 0 ? c / 1.4 : -1, { fill, light, foam });
    } else {
      const period = 5.2 + (n % 3) * 0.4;
      const up = look.roll ?? 1.6;
      const c = ((t % period) + period) % period;
      if (c < up) {
        drawRoller(g, c / up, { fill, light, foam, fin });
        if (i === 0 && c / up > 0.8 && c / up < 0.86 && scene.fx.next() < 0.3) scene.ripples.push({ x: sw.x + heading * lenN * 0.3, y: sw.y, age: 0, life: 1.2, size: lenN * 0.5 });
      }
    }
    g.restore();
  }
}

/** Things in and under the water: silhouettes, ripples. Drawn before foreground land. */
export function drawWater(scene: Fishing, g: G, L: Light): void {
  const { W, H } = scene;
  const content = scene.host.store.content;
  const ink = L.night > 0.5 ? 'rgba(4,10,24,' : 'rgba(10,36,48,';
  const drawFish = (shape: string, x: number, y: number, lenN: number, dir: number, alpha: number, t: number, top: boolean, face?: number) => {
    const len = lenN * W;
    g.save();
    g.translate(x * W, y * H);
    // shadow on the bottom, a little below the fish
    if (top) g.rotate(dir + Math.PI);
    else {
      // seen side-on: narrow through a turn rather than flipping in one frame
      const f = face ?? Math.sign(Math.cos(dir));
      g.scale(-(Math.sign(f) || 1) * Math.max(0.15, Math.abs(f)), 1);
      g.rotate(Math.sin(t * 3) * 0.035);
    }
    g.scale(len, len * (top ? 1 : 0.9));
    g.globalAlpha = alpha * 0.25;
    g.translate(0.03, 0.09);
    drawShape(g, shape, { fill: `${ink}1)`, flat: true });
    g.translate(-0.03, -0.09);
    g.globalAlpha = alpha;
    drawShape(g, shape, { fill: `${ink}1)`, flat: true });
    g.restore();
  };
  for (const sw of scene.swimmers) {
    const fade = clamp(Math.min(sw.t * 1.5, 1), 0, 1) * (sw.state === 'flee' ? 0.5 : 1);
    const lenN = swim.lenOf(scene, sw);
    const sp = content.species[sw.speciesId];
    if (sp.silhouette === 'dolphin' || sp.silhouette === 'otter') {
      drawSurfacer(scene, g, L, sw, lenN, fade);
      continue;
    }
    drawFish(sw.shape, sw.x, sw.y, lenN, sw.dir, 0.5 * fade * (1 - 0.4 * L.night), sw.t + sw.wander, TOP_DOWN.has(sw.shape), sw.face);
  }
  // the fish on the line, as a shape under the surface
  if (scene.bite && !scene.hole && (scene.phase === 'fight' || scene.phase === 'landing' || scene.phase === 'bite') && scene.jumpT === 0) {
    const sp = content.species[scene.bite.speciesId];
    const p = scene.phase === 'bite' ? { x: scene.floatPos.x, y: scene.floatPos.y + 0.012 } : scene.floatPos;
    const lenN = clamp(scene.bite.lengthCm * 0.003 * scene.scaleAt(p.y), 0.045, 0.6);
    const dir = scene.fight ? (scene.fight.sideVel >= 0 ? 0 : Math.PI) : Math.PI / 2;
    drawFish(sp.silhouette, p.x, p.y + 0.008, lenN, dir, scene.phase === 'bite' ? 0.3 : 0.46, scene.t * 2, TOP_DOWN.has(sp.silhouette));
  }
  drawEvents(scene, g, L, 'water');
  // a legend's signs under the surface: a long shadow, or the dark heart of a swirl
  for (const sg of scene.shownSigns) {
    const y = scene.yOf(sg.d);
    const sp = content.species[sg.leg.speciesId];
    const k = sg.age / sg.life;
    const lenN = clamp(sg.leg.lengthCm * 0.003 * scene.scaleAt(y), 0.08, 0.6);
    if (sg.sign.kind === 'shadow') {
      const a = (k < 0.25 ? k / 0.25 : k > 0.7 ? (1 - k) / 0.3 : 1) * 0.42 * (1 - 0.3 * L.night);
      drawFish(sp.silhouette, sg.x + sg.dir * (k - 0.5) * 0.05, y, lenN, sg.dir > 0 ? 0 : Math.PI, a, scene.t * 0.5, TOP_DOWN.has(sp.silhouette));
    } else if (sg.sign.kind === 'swirl') {
      const a = (k < 0.15 ? k / 0.15 : 1 - k) * 0.32;
      g.fillStyle = `${ink}${a})`;
      g.beginPath();
      g.ellipse(sg.x * W, y * H, lenN * W * 0.32 * (0.6 + k), lenN * W * 0.1 * (0.6 + k), 0, 0, 7);
      g.fill();
    } else if (sg.sign.kind === 'scatter') drawScatter(scene, g, sg, ink);
  }
  // a legend come up behind the lure: a long shape trailing it in, nose to the hook
  if (scene.follow && scene.phase === 'retrieve' && events.stopLine(scene) != null) drawStopped(scene, g, ink, L);
  else if (scene.follow && scene.phase === 'retrieve') {
    const f = scene.follow;
    const p = scene.lurePos();
    const sp = content.species[f.leg.speciesId];
    const len = clamp(f.leg.lengthCm * 0.003 * scene.scaleAt(p.y), 0.08, 0.6) * W;
    const a = Math.min(1, f.t / 0.8) * (f.t > 2.6 ? Math.max(0, 1 - (f.t - 2.6) / 0.6) : 1) * 0.42 * (1 - 0.3 * L.night);
    g.save();
    g.translate(p.x * W, (p.y + 0.004) * H);
    g.scale(1, 0.45);
    g.rotate(-Math.PI / 2 + f.dir * 0.18 + Math.sin(scene.t * 2.2) * 0.06);
    g.scale(len, len * 0.8);
    g.translate(0.55, 0);
    g.globalAlpha = a;
    drawShape(g, sp.silhouette, { fill: `${ink}1)`, flat: true });
    g.restore();
  }
  // one that gives warning, coming up behind the fish: closer and plainer as its time runs out, and gone wide once the fish is in
  if (scene.chase && !scene.hole && (scene.phase === 'fight' || scene.phase === 'landing')) {
    const { taker, t, dir, off } = scene.chase;
    const sp = content.species[taker.speciesId];
    const k = clamp(t / taker.warnS!, 0, 1);
    const wide = clamp(off / 0.6, 0, 1);
    const p = scene.floatPos;
    const at = { x: p.x + dir * (lerp(0.2, 0.035, k) + 0.25 * wide), y: Math.max(scene.yFar + 0.012, p.y - lerp(0.1, 0.014, k)) };
    const lenN = clamp(sp.lengthCm.common * 0.003 * scene.scaleAt(at.y), 0.08, 0.6);
    const heading = wide ? (dir > 0 ? 0 : Math.PI) : Math.atan2((p.y - at.y) * H, (p.x - at.x) * W);
    const alpha = Math.min(1, t / 0.5) * lerp(0.36, 0.66, k) * (1 - wide) * (1 - 0.3 * L.night);
    drawFish(sp.silhouette, at.x, at.y, lenN, heading, alpha, scene.t * 3, TOP_DOWN.has(sp.silhouette));
  }
  // the predator that just took the fish: a lunge through the swirl, and gone
  if (scene.taken) {
    const tk = scene.taken;
    const k = tk.t / 1.3;
    const alpha = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * 0.6;
    drawFish(tk.shape, tk.x + tk.dir * (k - 0.25) * 0.22, tk.y + 0.006, tk.len, tk.dir > 0 ? 0 : Math.PI, Math.max(0, alpha), scene.t * 4, TOP_DOWN.has(tk.shape));
  }
  // ripples: down a hole, only what is in the hole
  const { hole } = scene;
  if (hole) {
    g.save();
    g.beginPath();
    g.ellipse(hole.x * W, hole.y * H, hole.rx * W, hole.ry * H, 0, 0, 7);
    g.clip();
  }
  for (const r of scene.ripples) {
    const k = r.age / r.life;
    g.strokeStyle = `rgba(255,255,255,${0.55 * (1 - k) * (1 - 0.4 * L.night)})`;
    g.lineWidth = Math.max(1, H * 0.0022);
    g.beginPath();
    const sc = scene.scaleAt(r.y);
    g.ellipse(r.x * W, r.y * H, r.size * W * (0.3 + k) * sc, r.size * W * (0.3 + k) * sc * 0.32, 0, 0, 7);
    g.stroke();
  }
  if (hole) g.restore();
}

/** Small fish fleeing in every direction from something under them, slowing as they go. */
function drawScatter(scene: Fishing, g: G, sg: ShownSign, ink: string): void {
  const { W, H } = scene;
  const k = sg.age / sg.life;
  const y = scene.yOf(sg.d);
  const far = events.scatterR(scene, sg.d) * W;
  const size = Math.max(2.5, W * 0.02 * scene.scaleAt(y));
  g.fillStyle = `${ink}${0.62 * (k < 0.08 ? k / 0.08 : k > 0.55 ? (1 - k) / 0.45 : 1)})`;
  for (let i = 0; i < 26; i++) {
    // Each its own way and its own speed, the same from frame to frame.
    const a = i * 2.39996 + sg.x * 9;
    const r = far * (0.12 + (0.55 + 0.6 * ((i * 7) % 11) / 10) * (1 - (1 - k) ** 2.2));
    g.beginPath();
    g.ellipse(sg.x * W + Math.cos(a) * r, y * H + Math.sin(a) * r * 0.34, size, size * 0.3, Math.atan2(Math.sin(a) * 0.34, Math.cos(a)), 0, 7);
    g.fill();
  }
}

/** A follow that ends at the line nobody may fish past: he comes at the lure from beyond it, stops dead there, and sinks away. */
function drawStopped(scene: Fishing, g: G, ink: string, L: Light): void {
  const { W, H } = scene;
  const f = scene.follow!;
  const sp = scene.host.store.content.species[f.leg.speciesId];
  const at = events.stopLine(scene)!;
  const rush = clamp(f.t / 0.7, 0, 1);
  const sink = clamp((f.t - 2.4) / 0.8, 0, 1);
  // His nose is what stops at the line, so his body lies past it.
  const y = lerp(scene.yOf(Math.min(0.99, at + 0.3)), scene.yOf(at), 1 - (1 - rush) ** 2) - 0.004 * sink;
  const len = clamp(f.leg.lengthCm * 0.003 * scene.scaleAt(y), 0.08, 0.6) * W * (1 - 0.12 * sink);
  g.save();
  g.translate(f.x * W, y * H);
  g.scale(1, 0.45);
  g.rotate(-Math.PI / 2 + f.dir * 0.2);
  g.scale(len, len * 0.8);
  g.translate(0.5, 0);
  g.globalAlpha = Math.min(1, f.t / 0.25) * (1 - sink) * 0.5 * (1 - 0.3 * L.night);
  drawShape(g, sp.silhouette, { fill: `${ink}1)`, flat: true });
  g.restore();
}

/** Line, float, rod and gauges. Drawn over everything. */
export function drawOver(scene: Fishing, g: G, L: Light): void {
  const { W, H } = scene;
  if (scene.lookOnly) {
    // No rod where nothing can be cast: only what there is to see.
    drawEvents(scene, g, L, 'air');
    drawZoneTags(scene, g);
    drawLeaps(scene, g, L);
    drawSpray(scene, g, L);
    return;
  }
  const rig = scene.rig();
  if (!rig) return;
  const b = scene.host.store.content.balance;
  const tip = scene.rodTip();
  const active = scene.phase !== 'idle' && scene.phase !== 'aiming' && scene.phase !== 'reveal';
  drawEvents(scene, g, L, 'air');
  if (scene.phase === 'fight' && scene.fight?.cover) drawCover(scene, g, scene.fight);

  if (scene.phase === 'aiming') drawAim(scene, g, L, tip);
  if (scene.phase === 'idle') drawZoneTags(scene, g);
  else scene.zoneTags = [];

  // where the line meets the water (or the float in the air)
  let end = { ...scene.floatPos };
  if (scene.phase === 'flying') {
    const k = clamp(scene.flyT / scene.flyDur, 0, 1);
    const e = 1 - (1 - k) * (1 - k);
    // Down a hole it falls straight, from the rod to the water.
    if (scene.hole) end = { x: lerp(tip.x, scene.cast.x, k), y: lerp(tip.y, scene.cast.y, k * k) };
    else end = { x: lerp(tip.x, scene.cast.x, e), y: lerp(tip.y, scene.cast.y, e) - Math.sin(Math.PI * k) * (0.1 + 0.16 * scene.cast.d) };
  }
  const bobY = scene.phase === 'waiting' || scene.phase === 'bite' ? Math.sin(scene.bob * 2.3) * 0.0035 : 0;

  if (active) {
    const tension = scene.fight ? clamp(scene.fight.tension, 0, 1) : scene.phase === 'landing' || scene.phase === 'reelin' ? 0.6 : 0.1;
    const sag = (1 - tension) * (scene.hole ? 0.006 : 0.07);
    const hot = scene.fight && scene.fight.tension > b.fight.redAt;
    g.strokeStyle = hot ? `rgba(255,${80 + 60 * Math.sin(scene.t * 30)},70,0.95)` : `rgba(250,250,245,${0.75 - 0.3 * L.night})`;
    g.lineWidth = Math.max(1, W * 0.0028);
    g.beginPath();
    g.moveTo(tip.x * W, tip.y * H);
    g.quadraticCurveTo(((tip.x + end.x) / 2) * W, ((tip.y + end.y) / 2 + sag) * H, end.x * W, (end.y + bobY) * H);
    g.stroke();
  }

  // float or lure; one let down a hole is out of sight until it comes up
  const below = !!scene.hole && rig.method === 'lure' && (scene.phase === 'retrieve' || scene.phase === 'bite');
  if (active && scene.phase !== 'fight' && scene.phase !== 'landing' && !(below && scene.phase === 'retrieve')) {
    const sc = scene.phase === 'flying' ? 0.8 : scene.scaleAt(end.y);
    const r = W * 0.022 * Math.max(sc, 0.62);
    const x = end.x * W;
    const y = (end.y + bobY) * H + scene.under * r * 1.3;
    if (below) {
      // only the ring below, to say that something has it
    } else if (rig.method === 'lure') {
      g.fillStyle = '#f4f1e6';
      g.beginPath();
      g.ellipse(x, y, r * 1.3, r * 0.45, -0.3, 0, 7);
      g.fill();
      g.fillStyle = '#d24a3a';
      g.beginPath();
      g.arc(x - r, y - r * 0.15, r * 0.35, 0, 7);
      g.fill();
    } else {
      const tint = rig.float?.tint;
      g.save();
      g.beginPath();
      g.rect(x - r * 2, y - r * 4, r * 4, r * 4 + (scene.phase === 'flying' ? r * 4 : r * 0.25));
      g.clip();
      g.fillStyle = tint?.body ?? '#e6e2d6';
      g.beginPath();
      g.ellipse(x, y - r * 0.3, r * 0.8, r, 0, 0, 7);
      g.fill();
      g.fillStyle = tint?.accent ?? '#d8402f';
      g.beginPath();
      g.ellipse(x, y - r * 0.75, r * 0.72, r * 0.55, 0, Math.PI, 0);
      g.fill();
      g.strokeStyle = '#2a2a2a';
      g.lineWidth = Math.max(1, r * 0.16);
      g.beginPath();
      g.moveTo(x, y - r * 1.25);
      g.lineTo(x, y - r * 2.1);
      g.stroke();
      g.restore();
    }
    if (scene.phase === 'bite') {
      // unmistakable: the float is gone and the water flashes
      const k = clamp(scene.windowLeft / Math.max(0.1, scene.bite?.hookWindowS ?? 1), 0, 1);
      g.strokeStyle = `rgba(255,255,255,${0.9})`;
      g.lineWidth = W * 0.008;
      g.beginPath();
      g.arc(x, y - r * 3.6, r * 2.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      g.stroke();
      g.fillStyle = '#fff';
      g.font = `800 ${Math.round(r * 3)}px ui-rounded, system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('!', x, y - r * 3.5);
    }
  }

  // a leaping fish; under the ice it can only thrash, which the line and the water show
  if (scene.jumpT > 0 && scene.bite && !scene.hole) {
    const sp = scene.host.store.content.species[scene.bite.speciesId];
    const k = scene.jumpT / 0.75;
    const p = scene.floatPos;
    const lenN = clamp(scene.bite.lengthCm * 0.003 * scene.scaleAt(p.y), 0.06, 0.6);
    g.save();
    g.translate(p.x * W, (p.y - Math.sin(Math.PI * k) * lenN * 0.9 * (W / H)) * H);
    g.rotate(-1.1 + k * 2.2);
    g.scale(lenN * W, lenN * W);
    drawShape(g, sp.silhouette, { fill: L.shade(sp.tint?.body ?? '#aab'), accent: sp.tint?.accent ? L.shade(sp.tint.accent) : undefined });
    g.restore();
  }

  drawLeaps(scene, g, L);
  drawSpray(scene, g, L);

  drawRod(scene, g, L, tip, rig.rod.id, !!rig.reel);

  if (scene.duelFade > 0.01) drawDuel(scene, g);
  if (scene.flash > 0) {
    g.fillStyle = `rgba(255,255,255,${scene.flash * 0.18})`;
    g.fillRect(0, 0, W, H);
  }
  if (scene.phase === 'fight' && scene.fight) drawTension(scene, g, scene.fight);
  if (scene.phase === 'retrieve') drawLureGauge(scene, g);
  if (scene.hintT > 0 && scene.hint) drawHint(scene, g, scene.hint, Math.min(1, scene.hintT));
}

/** A legend clearing the water far out. */
function drawLeaps(scene: Fishing, g: G, L: Light): void {
  const { W, H } = scene;
  for (const sg of scene.shownSigns) {
    if (sg.sign.kind !== 'jump') continue;
    const k = clamp((sg.age - 0.12) / 0.93, 0, 1);
    if (k <= 0 || k >= 1) continue;
    const sp = scene.host.store.content.species[sg.leg.speciesId];
    const y = scene.yOf(sg.d);
    const lenN = clamp(sg.leg.lengthCm * 0.003 * scene.scaleAt(y), 0.08, 0.6);
    g.save();
    // Far out, so a low arc: a long body clearing the water by about its own depth.
    g.translate((sg.x + sg.dir * (k - 0.5) * lenN * 0.8) * W, (y - Math.sin(Math.PI * k) * lenN * 0.28 * (W / H)) * H);
    g.rotate(-sg.dir * (0.9 - 1.8 * k));
    g.scale((sg.dir > 0 ? -1 : 1) * lenN * W, lenN * W);
    drawShape(g, sp.silhouette, { fill: L.shade(sp.tint?.body ?? '#aab'), accent: sp.tint?.accent ? L.shade(sp.tint.accent) : undefined });
    g.restore();
  }

}

function drawSpray(scene: Fishing, g: G, L: Light): void {
  const { W, H } = scene;
  g.fillStyle = `rgba(255,255,255,${0.85 - 0.3 * L.night})`;
  for (const d of scene.drops) {
    g.globalAlpha = 1 - d.age / 0.7;
    g.beginPath();
    g.arc(d.x * W, d.y * H, W * 0.005, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
}

export function drawRod(scene: Fishing, g: G, L: Light, tip: { x: number; y: number }, rodId: string, reel: boolean): void {
  const { W, H } = scene;
  const butt = { x: 0.93, y: 1.04 };
  const bend = scene.fight ? clamp(scene.fight.tension, 0, 1.2) * 0.07 : scene.phase === 'bite' ? 0.03 : 0;
  // The joint between the stiff butt section and the bending top.
  const cx = (butt.x + tip.x) / 2 + 0.05 + bend;
  const cy = (butt.y + tip.y) / 2 - 0.03 - bend * 0.6;
  const tint = scene.host.store.content.items[rodId]?.tint;
  const col = tint?.body ?? '#3d4a56';
  const ink = L.shade('#2a2420');
  // the bending top: a tapered blank, outlined like the painted art, with its guides
  const mid = { x: (cx * 0.5 + tip.x * 0.5 + bend * 0.2), y: (cy * 0.5 + tip.y * 0.5 - bend * 0.3) };
  const at = (k: number) => ({
    x: (1 - k) * (1 - k) * cx + 2 * (1 - k) * k * mid.x + k * k * tip.x,
    y: (1 - k) * (1 - k) * cy + 2 * (1 - k) * k * mid.y + k * k * tip.y,
  });
  g.lineCap = 'round';
  const N = 8;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < N; i++) {
      const a = at(i / N);
      const b = at((i + 1) / N);
      const w = lerp(0.0085, 0.0032, i / N) * W;
      g.strokeStyle = pass === 0 ? ink : L.shade(col);
      g.lineWidth = pass === 0 ? w + Math.max(1.2, W * 0.0028) : w;
      g.beginPath();
      g.moveTo(a.x * W, a.y * H);
      g.lineTo(b.x * W, b.y * H);
      g.stroke();
    }
  }
  g.fillStyle = L.shade('#d8d2c4');
  g.strokeStyle = ink;
  g.lineWidth = Math.max(1, W * 0.002);
  for (const k of [0.25, 0.55, 0.82]) {
    const p = at(k);
    g.beginPath();
    g.arc(p.x * W, p.y * H, W * 0.0042, 0, 7);
    g.fill();
    g.stroke();
  }
  // the butt section: painted art when there is some, lined up along the frame's diagonal
  const art = assetImage(`rod/${rodId}`);
  if (art && art.width) {
    const dx = (cx - butt.x) * W;
    const dy = (cy - butt.y) * H;
    const S = art.width;
    g.save();
    g.translate(butt.x * W, butt.y * H);
    g.rotate(Math.atan2(dy, dx) + (3 * Math.PI) / 4);
    const k = Math.hypot(dx, dy) / (S * Math.SQRT2);
    g.scale(k, k);
    g.filter = L.night > 0.3 ? `brightness(${1 - 0.55 * L.night})` : 'none';
    g.drawImage(art, -S, -S, S, S);
    g.restore();
  } else {
    const cpx = butt.x * 0.55 + cx * 0.45;
    const cpy = butt.y * 0.55 + cy * 0.45;
    const blank = () => {
      g.beginPath();
      g.moveTo(butt.x * W, butt.y * H);
      g.quadraticCurveTo(cpx * W, cpy * H, cx * W, cy * H);
      g.stroke();
    };
    g.strokeStyle = ink;
    g.lineWidth = W * 0.016 + Math.max(1.5, W * 0.003);
    blank();
    g.strokeStyle = L.shade(col);
    g.lineWidth = W * 0.016;
    blank();
    // a lighter stripe down the blank, from the upper-left light
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = W * 0.004;
    g.save();
    g.translate(-W * 0.003, -W * 0.002);
    blank();
    g.restore();
    // the grip, and a reel below it when there is one
    const gp = (k: number) => ({ x: butt.x + (cx - butt.x) * k, y: butt.y + (cy - butt.y) * k });
    // the bottom of the section sits under the toolbar: the grip runs up into view, the reel above it
    const g0 = gp(0.02);
    const g1 = gp(0.6);
    g.strokeStyle = ink;
    g.lineWidth = W * 0.026 + Math.max(1.5, W * 0.003);
    g.beginPath();
    g.moveTo(g0.x * W, g0.y * H);
    g.lineTo(g1.x * W, g1.y * H);
    g.stroke();
    g.strokeStyle = L.shade(tint?.accent ?? '#c9a77a');
    g.lineWidth = W * 0.026;
    g.stroke();
    if (reel) {
      const r = gp(0.7);
      g.fillStyle = L.shade('#5d6670');
      g.strokeStyle = ink;
      g.lineWidth = Math.max(1.2, W * 0.0025);
      g.beginPath();
      g.ellipse(r.x * W + W * 0.018, r.y * H + W * 0.01, W * 0.03, W * 0.022, -0.6, 0, 7);
      g.fill();
      g.stroke();
    }
  }
  if (L.torch) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const r = W * (0.75 + 0.02 * Math.sin(scene.t * 11));
    const grad = g.createRadialGradient(0.5 * W, 0.9 * H, 0, 0.5 * W, 0.9 * H, r);
    grad.addColorStop(0, `rgba(255,170,80,${0.34 * L.night})`);
    grad.addColorStop(0.5, `rgba(255,150,70,${0.12 * L.night})`);
    grad.addColorStop(1, 'rgba(255,150,70,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    g.restore();
  }
}

/**
 * Water events, painted where they happen: birds wheeling and diving, a boil of white water, tails on the flat,
 * a dark school, backs rolling, a nervous patch. `air` is what shows above the surface (the birds).
 */
export function drawEvents(scene: Fishing, g: G, L: Light, layer: 'water' | 'air'): void {
  const { W, H } = scene;
  const hash = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const dim = 1 - 0.45 * L.night;
  for (const e of scene.events) {
    const kind = e.def.kind;
    if ((layer === 'air') !== (kind === 'birds')) continue;
    const y = scene.yOf(e.d);
    const sc = scene.scaleAt(y);
    const cx = e.x * W;
    const cy = y * H;
    const r = events.eventR(scene, e) * W;
    const a = clamp(Math.min(e.age / 1.5, (e.life - e.age) / 2, 1), 0, 1) * dim;
    const t = e.age;
    g.save();
    switch (kind) {
      case 'birds': {
        // Terns and boobies wheeling over the bait, one now and then folding up and dropping in.
        const n = 8;
        g.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const ph = t * 0.9 + (i * Math.PI * 2) / n + e.seed;
          let bx = cx + Math.cos(ph) * r * 1.25;
          let by = cy - H * 0.06 * Math.max(0.7, sc) - Math.sin(ph) * r * 0.25 - (i % 3) * H * 0.016 * Math.max(0.7, sc);
          const k = ((t + i * 1.37 + e.seed) % 4.2) / 4.2;
          const diving = k > 0.82;
          if (diving) {
            const q = (k - 0.82) / 0.18;
            bx = lerp(bx, cx + (hash(e.seed + i) - 0.5) * r, q);
            by = lerp(by, cy, q * q);
          }
          const span = W * 0.03 * Math.max(0.75, sc) * (diving ? 0.55 : 1);
          const flap = diving ? -0.2 : Math.sin(t * 11 + i * 1.7) * 0.5;
          g.strokeStyle = `rgba(28,30,36,${0.9 * a})`;
          g.lineWidth = Math.max(1.8, W * 0.0048);
          g.beginPath();
          g.moveTo(bx - span, by - span * (0.25 + flap * 0.5));
          g.quadraticCurveTo(bx - span * 0.45, by - span * (0.45 + flap * 0.3), bx, by);
          g.quadraticCurveTo(bx + span * 0.45, by - span * (0.45 + flap * 0.3), bx + span, by - span * (0.25 + flap * 0.5));
          g.stroke();
        }
        break;
      }
      case 'boil': {
        // White water: the bait bursting out ahead of whatever is under it.
        for (let i = 0; i < 6; i++) {
          const slot = Math.floor(t * 1.6 + hash(e.seed + i) * 3);
          const q = (t * 1.6 + hash(e.seed + i) * 3) % 1;
          const px = cx + (hash(e.seed + i * 13 + slot) - 0.5) * r * 1.7;
          const py = cy + (hash(e.seed + i * 29 + slot) - 0.5) * r * 0.5;
          const rr = r * (0.12 + 0.2 * q);
          g.fillStyle = `rgba(255,255,255,${0.55 * (1 - q) * a})`;
          g.beginPath();
          g.ellipse(px, py, rr, rr * 0.36, 0, 0, 7);
          g.fill();
        }
        break;
      }
      case 'tailing': {
        // Tails up on the flat, waving as the fish root for crabs head down.
        for (let i = 0; i < 3; i++) {
          const up = Math.sin(t * 1.3 + i * 2.1 + e.seed);
          if (up < 0.15) continue;
          const px = cx + (hash(e.seed + i * 7) - 0.5) * r * 1.6 + Math.sin(t * 0.25 + i) * r * 0.2;
          const py = cy + (hash(e.seed + i * 11) - 0.5) * r * 0.45;
          const h = r * 0.38 * Math.min(1, (up - 0.15) * 3);
          const w = h * 0.55;
          g.translate(px, py);
          g.rotate(Math.sin(t * 5 + i) * 0.25);
          g.fillStyle = `rgba(28,40,46,${0.75 * a})`;
          g.beginPath();
          g.moveTo(-w * 0.15, 0);
          g.lineTo(-w, -h);
          g.quadraticCurveTo(0, -h * 0.55, w, -h);
          g.lineTo(w * 0.15, 0);
          g.closePath();
          g.fill();
          g.setTransform(1, 0, 0, 1, 0, 0);
        }
        break;
      }
      case 'school': {
        // A dark cloud of fish under the surface, drifting, now and then a flank turning silver.
        const drift = Math.sin(t * 0.15 + e.seed) * r * 0.25;
        const shade = g.createRadialGradient(cx + drift, cy, 0, cx + drift, cy, r);
        shade.addColorStop(0, `rgba(10,30,40,${0.3 * a})`);
        shade.addColorStop(1, 'rgba(10,30,40,0)');
        g.fillStyle = shade;
        g.beginPath();
        g.ellipse(cx + drift, cy, r * 1.1, r * 0.36, 0, 0, 7);
        g.fill();
        for (let i = 0; i < 36; i++) {
          const px = cx + drift + (hash(e.seed + i) - 0.5) * r * 1.8 + Math.sin(t * 0.7 + i) * r * 0.12;
          const py = cy + (hash(e.seed + i * 7) - 0.5) * r * 0.5 + Math.cos(t * 0.9 + i) * r * 0.04;
          const glint = Math.sin(t * 4 + i * 1.3) > 0.94;
          g.fillStyle = glint ? `rgba(240,244,248,${0.9 * a})` : `rgba(12,30,40,${0.6 * a})`;
          g.beginPath();
          g.ellipse(px, py, r * 0.09, r * 0.028, 0.1, 0, 7);
          g.fill();
        }
        break;
      }
      case 'rollers': {
        // A back breaks the surface in a slow arc, fin and all, and goes down again.
        const cyc = (t + e.seed) / 3.2;
        const q = (cyc % 1) / 0.4;
        if (q <= 1) {
          const px = cx + (hash(Math.floor(cyc) + e.seed) - 0.5) * r * 1.3;
          const wb = r * 0.55;
          const hb = wb * 0.3 * Math.sin(Math.PI * q);
          g.fillStyle = `rgba(150,162,172,${0.9 * a})`;
          g.beginPath();
          g.ellipse(px, cy, wb, hb, 0, Math.PI, 0);
          g.fill();
          if (q > 0.3 && q < 0.75) {
            g.fillStyle = `rgba(40,48,56,${0.85 * a})`;
            g.beginPath();
            g.moveTo(px - wb * 0.05, cy - hb * 0.9);
            g.lineTo(px + wb * 0.18, cy - hb * 0.9 - wb * 0.32);
            g.lineTo(px + wb * 0.25, cy - hb * 0.85);
            g.closePath();
            g.fill();
          }
        }
        break;
      }
      case 'nervous': {
        // Nervous water: a patch where the surface shivers over a school just under it.
        g.lineCap = 'round';
        g.lineWidth = Math.max(1.3, W * 0.0036);
        for (let i = 0; i < 28; i++) {
          const px = cx + (hash(e.seed + i) - 0.5) * r * 1.8;
          const py = cy + (hash(e.seed + i * 5) - 0.5) * r * 0.5 + Math.sin(t * 9 + i * 2.3) * r * 0.02;
          const l = r * 0.11 * (0.6 + 0.4 * Math.sin(t * 3 + i));
          g.strokeStyle = i % 3 ? `rgba(16,40,52,${0.6 * a})` : `rgba(255,255,255,${0.7 * a})`;
          g.beginPath();
          g.moveTo(px - l, py);
          g.quadraticCurveTo(px, py - l * 0.25, px + l, py);
          g.stroke();
        }
        break;
      }
    }
    g.restore();
  }
}

/** The cover a fish is running for: the water on that side warms toward red as it gets in, with its name. */
export function drawCover(scene: Fishing, g: G, f: FightState): void {
  const { W, H } = scene;
  const dir = coverDir(f);
  if (!dir || !f.cover) return;
  const k = inCover(f);
  const warn = clamp((k - 0.35) / 0.45, 0, 1);
  const danger = f.coverTime > 0;
  const top = scene.yFar * H;
  const bottom = Y_NEAR * H;
  const x0 = dir < 0 ? 0 : W;
  const x1 = dir < 0 ? W * 0.26 : W * 0.74;
  const grad = g.createLinearGradient(x0, 0, x1, 0);
  const pulse = danger ? 0.12 * (1 + Math.sin(scene.t * 14)) : 0;
  grad.addColorStop(0, `rgba(205,62,44,${0.12 + 0.34 * warn + pulse})`);
  grad.addColorStop(1, 'rgba(205,62,44,0)');
  g.fillStyle = grad;
  g.fillRect(Math.min(x0, x1), top, Math.abs(x1 - x0), bottom - top);
  const p = scene.fishPos();
  const name = coverName(f.cover.kind);
  const label = name[0].toUpperCase() + name.slice(1);
  const fs = Math.round(Math.max(11, W * 0.03));
  g.font = `700 ${fs}px ui-rounded, system-ui, sans-serif`;
  g.textBaseline = 'middle';
  g.textAlign = dir < 0 ? 'left' : 'right';
  g.fillStyle = `rgba(255,255,255,${0.55 + 0.4 * warn})`;
  g.shadowColor = 'rgba(0,0,0,0.5)';
  g.shadowBlur = 5;
  g.fillText(danger ? `${label}!` : label, dir < 0 ? W * 0.03 : W * 0.97, clamp(p.y * H, top + fs, bottom - fs));
  g.shadowBlur = 0;
}

/**
 * With a fish finder aboard, each zone label says how many kinds are below right now, and how many are new; and
 * `big` when a legend could take there now (the big mark, decisions entry 138). Read every few seconds.
 */
export function finderText(scene: Fishing): Record<string, FinderLine> {
  if (scene.t - scene.finder.at < 3) return scene.finder.byZone;
  const { store } = scene.host;
  const s = store.state;
  const byZone: Record<string, FinderLine> = {};
  if (finderTier(s, store.content) > 0) {
    const ctx = store.ctx();
    const sun = sunAt(ctx, scene.loc.id);
    const moon = moonIndex(ctx.now);
    // A closed kind shows in the count, since it is down there, but nobody may take him now: no big mark.
    const legends = legendsInWater(s, store.content).filter((l) => !closedHere(store.content, scene.loc.id, l.speciesId, sun.local));
    const tide = tideAt(store.content, scene.loc.id, ctx.now)?.state;
    for (const z of scene.zones) {
      const water = { locationId: scene.loc.id, zoneId: z.id, phase: sun.phase, month: sun.local.month, moon, tide };
      const r = finderReadout({ ...water, content: store.content, local: sun.local }, (id) => s.guide[id]?.state === 'caught');
      const big = finderBigMark(legends, water);
      const counts = r.kinds ? `${r.kinds} kind${r.kinds > 1 ? 's' : ''} below${r.unknown ? `, ${r.unknown} new` : ''}` : big ? '' : 'nothing below';
      byZone[z.id] = { text: counts, big };
    }
  }
  scene.finder = { at: scene.t, byZone };
  return byZone;
}

/**
 * The big mark: a sonar arch, the crescent a big fish draws on a colour screen as it passes under the boat, thick on
 * top and tapering to points, in the hot colour of a strong return. It sits on the label's baseline, about `fs`
 * high, and breathes slowly as the screen refreshes. Returns its width.
 */
export function drawBigMark(scene: Fishing, g: G, x: number, base: number, fs: number): number {
  const rx = fs * 0.8;
  const ry = fs * 0.72;
  const cx = x + rx;
  const cy = base - fs * 0.1;
  const a = 0.82 + 0.18 * Math.sin(scene.t * 2.4);
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.45)';
  g.shadowBlur = 3;
  g.fillStyle = `rgba(240,104,64,${a})`;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2);
  g.ellipse(cx, cy, rx, ry - fs * 0.36, 0, Math.PI * 2, Math.PI, true);
  g.closePath();
  g.fill();
  g.restore();
  return rx * 2;
}

/** Is a zone's water tall enough in the painting for words besides its own name, at this size of letter? */
const roomy = (tall: number, fs: number): boolean => tall > fs * 8.4;

/** Text broken to fit a width, in the font that is set. */
function wrap(g: G, text: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last !== undefined && g.measureText(`${last} ${word}`).width <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** Where a zone's name starts: the left of the screen, or of its water where a bank stands there (`Zone.painted`), if it fits. */
function nameAt(scene: Fishing, g: G, z: Zone, edge: number, text: string): number {
  if (!z.painted?.left) return edge;
  const { W } = scene;
  return Math.max(edge, Math.min(fitX(scene.fit, z.painted.left) * W, W * 0.96 - g.measureText(text).width));
}

/** Water in the painting that cannot be fished now: greyed where it lies, with its name and why (decisions entry 152). */
function drawClosed(scene: Fishing, g: G, fs: number): void {
  const { W, H } = scene;
  for (const { zone, why } of scene.closed()) {
    const edges = scene.edgesOf(zone);
    if (!edges) continue;
    const top = edges.far * H;
    const foot = edges.near * H;
    const tall = foot - top;
    // Soft at its edges: a zone's water is not cut off square in the painting.
    const grey = g.createLinearGradient(0, top, 0, foot);
    const soft = Math.min(0.3, 10 / tall);
    grey.addColorStop(0, 'rgba(66,70,76,0)');
    grey.addColorStop(soft, 'rgba(66,70,76,0.62)');
    grey.addColorStop(1 - soft, 'rgba(66,70,76,0.62)');
    grey.addColorStop(1, 'rgba(66,70,76,0)');
    g.fillStyle = grey;
    g.fillRect(0, top, W, tall);
    // Clear of the flight of the cast, which crosses the middle, where there is the height for it.
    const lh = Math.round(fs * 1.2);
    const lines = wrap(g, why, W * (roomy(tall, fs) ? 0.5 : 0.92));
    const first = (top + foot) / 2 - (lh * lines.length) / 2;
    g.save();
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 4;
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = `700 ${fs}px ui-rounded, system-ui, sans-serif`;
    g.fillText(zone.name, W * 0.04, first);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.font = `500 ${fs}px ui-rounded, system-ui, sans-serif`;
    lines.forEach((l, i) => g.fillText(l, W * 0.04, first + lh * (i + 1)));
    g.restore();
  }
}

/** The edge of water closed to fishing, while aiming: an unbroken line with the water's name, plainer still when the cast would have gone over it. */
function drawLine(scene: Fishing, g: G, { zone, from }: Band, stopped: boolean, fs: number): void {
  const { W, H } = scene;
  const y = scene.yOf(from) * H;
  g.strokeStyle = `rgba(255,214,102,${stopped ? 0.95 : 0.6})`;
  g.lineWidth = stopped ? 3 : 2;
  g.beginPath();
  g.moveTo(0, y);
  g.lineTo(W, y);
  g.stroke();
  const text = `${zone.name} · ${stopped ? 'no fishing past this line' : 'no fishing'}`;
  g.textAlign = 'left';
  g.fillStyle = `rgba(255,232,170,${stopped ? 1 : 0.8})`;
  g.fillText(text, nameAt(scene, g, zone, W * 0.04, text), Math.max(y - 3, scene.yFar * H + fs));
}

export function drawAim(scene: Fishing, g: G, L: Light, tip: { x: number; y: number }): void {
  const { W, H } = scene;
  const tg = scene.target();
  const rig = scene.rig();
  const reach = rig ? castRange(rig) : 0;
  const small = Math.round(Math.max(11, W * 0.03));
  const plain = `600 ${small}px ui-rounded, system-ui, sans-serif`;
  const bold = `700 ${Math.round(small * 1.1)}px ui-rounded, system-ui, sans-serif`;
  g.font = plain;
  // In a thin band of the painting, or close under the no-fishing line, a label over the ring would lie on the words
  // of the water beyond, so there the band's own name is lit instead (decisions entries 152 and 193).
  const aimed = scene.zoneAt(tg.d);
  const water = scene.edgesOf(aimed);
  const underLine = !!scene.line && (tg.y - scene.yOf(scene.line.from)) * H < W * 0.035 + small * 1.5;
  const lit = underLine || (!!water && !roomy((water.near - water.far) * H, small));
  drawClosed(scene, g, small);
  g.textBaseline = 'bottom';
  // Where the bands follow the painting, their names lie on surf and gravel as well as on water.
  if (scene.zones[0]?.painted) {
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 4;
  }
  // zone bands: what is in reach, and what is not yet
  for (const band of scene.bands) {
    const { zone: z, from } = band;
    if (z.noFishing) {
      drawLine(scene, g, band, !!tg.stopped, small);
      continue;
    }
    // The nearest water starts at the feet, so it has no line of its own (decisions entry 151).
    const y = scene.yOf(Math.max(from, 0.001)) * H;
    const inReach = tg.reach >= from;
    if (from > 0) {
      g.strokeStyle = `rgba(255,255,255,${inReach ? 0.4 : 0.22})`;
      g.setLineDash([W * 0.02, W * 0.02]);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      g.setLineDash([]);
    }
    g.textAlign = 'left';
    g.fillStyle = `rgba(255,255,255,${inReach ? 0.8 : 0.45})`;
    const why = reach < from ? ' · out of range' : ' · too dark';
    const f = finderText(scene)[z.id];
    let head = z.name + (inReach ? '' : why) + (f ? ' · finder: ' : '');
    let at = nameAt(scene, g, z, W * 0.04, head + (f?.text ?? ''));
    if (lit && z === aimed) {
      g.save();
      g.fillStyle = '#fff';
      g.font = bold;
      g.shadowColor = 'rgba(0,0,0,0.9)';
      g.shadowBlur = 7;
      g.fillText(z.name, at, y - 3);
      at += g.measureText(z.name).width;
      g.restore();
      head = head.slice(z.name.length);
    }
    const rest = head + (f?.text ?? '');
    if (!f?.big) {
      if (rest) g.fillText(rest, at, y - 3);
    } else {
      // The mark comes first in the reading, so it is on screen even when a long label runs off the edge.
      g.fillText(head, at, y - 3);
      const x = at + g.measureText(head).width;
      const w = drawBigMark(scene, g, x, y - 3, small);
      g.fillText(f.text, x + w + small * 0.35, y - 3);
    }
  }
  if (scene.zones[0]?.painted) g.shadowBlur = 0;
  // flight path
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = Math.max(1.5, W * 0.005);
  g.setLineDash([W * 0.012, W * 0.02]);
  g.beginPath();
  g.moveTo(tip.x * W, tip.y * H);
  g.quadraticCurveTo(((tip.x + tg.x) / 2) * W, (Math.min(tip.y, tg.y) - 0.12 - 0.1 * tg.d) * H, tg.x * W, tg.y * H);
  g.stroke();
  g.setLineDash([]);
  // landing marker
  const sc = scene.scaleAt(tg.y);
  const pulse = 1 + 0.08 * Math.sin(scene.t * 8);
  g.strokeStyle = '#fff';
  g.lineWidth = Math.max(2, W * 0.006);
  g.beginPath();
  g.ellipse(tg.x * W, tg.y * H, W * 0.05 * sc * pulse, W * 0.018 * sc * pulse, 0, 0, 7);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.fill();
  if (!lit) {
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.font = bold;
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 6;
    g.fillText(aimed.name, clamp(tg.x, 0.2, 0.8) * W, tg.y * H - W * 0.035);
    g.shadowBlur = 0;
  }
  void L;
}

/**
 * While idle, each zone's name sits on its water as a small tag. Tapping one
 * opens the guide on what is known of that water, now, with this bait.
 * Not until the first few casts are made: the scene stays clear while the player learns to cast.
 */
export function drawZoneTags(scene: Fishing, g: G): void {
  scene.zoneTags = [];
  if (!scene.host.askGuide || scene.host.store.state.stats.casts < 4) return;
  const { W, H } = scene;
  const fs = Math.round(Math.max(11, W * 0.028));
  const blocked = scene.host.blocked?.() ?? [];
  const marks = events.zoneMarks(scene);
  g.save();
  g.font = `600 ${fs}px ui-rounded, system-ui, sans-serif`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  scene.bands.forEach(({ zone: z, from, to }) => {
    // By a hole, the tag is over the tip of the rod, clear of the hints above the toolbar, and carries what the finder
    // shows, which elsewhere comes up while aiming.
    const y = scene.hole ? scene.rodTip().y * H - fs * 2 : scene.yOf((from + to) / 2) * H;
    const mark = z.noFishing ? ' · no fishing' : marks[z.id] ? ` ${'✦'.repeat(marks[z.id])}` : '';
    const found = scene.hole ? finderText(scene)[z.id] : undefined;
    const head = `${z.name}${mark}${found ? ' · finder: ' : ''}`;
    const text = found ? `${head}${found.text} ›` : `${z.name}${mark} ›`;
    const arch = found?.big ? fs * 1.95 : 0;
    const w = g.measureText(text).width + arch + fs * 1.2;
    const h = fs * 1.9;
    // From the left edge, stepping past any button in the way; no tag if there is no room.
    let x = nameAt(scene, g, z, W * 0.03, text);
    for (let k = 0; k < 4; k++) {
      const hit = blocked.find((r) => x < r.r && x + w > r.l && y - h / 2 < r.b && y + h / 2 > r.t);
      if (!hit) break;
      x = hit.r + 6;
    }
    if (x + w > W * 0.97 || blocked.some((r) => x < r.r && x + w > r.l && y - h / 2 < r.b && y + h / 2 > r.t)) return;
    g.fillStyle = 'rgba(12,24,34,0.38)';
    g.beginPath();
    g.roundRect(x, y - h / 2, w, h, h / 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.88)';
    if (found && arch) {
      const at = x + fs * 0.6 + g.measureText(head).width;
      g.fillText(head, x + fs * 0.6, y);
      drawBigMark(scene, g, at, y + fs * 0.42, fs);
      g.fillStyle = 'rgba(255,255,255,0.88)';
      g.fillText(`${found.text} ›`, at + arch, y);
    } else g.fillText(text, x + fs * 0.6, y);
    scene.zoneTags.push({ zoneId: z.id, x: x / W, y: (y - h / 2) / H, w: w / W, h: h / H });
  });
  g.restore();
}

export function gaugeFrame(scene: Fishing, g: G, y: number, h: number): { x: number; w: number } {
  const { W } = scene;
  const w = W * 0.78;
  const x = (W - w) / 2;
  g.fillStyle = 'rgba(12,24,34,0.55)';
  g.beginPath();
  g.roundRect(x - 8, y - 8, w + 16, h + 16, 12);
  g.fill();
  return { x, w };
}

export function drawTension(scene: Fishing, g: G, f: FightState): void {
  const { W, H } = scene;
  const b = scene.host.store.content.balance.fight;
  const y = H * 0.135;
  const h = Math.max(14, H * 0.02);
  const shake = f.tension > b.redAt ? (scene.fx.next() - 0.5) * 6 : 0;
  g.save();
  g.translate(shake, 0);
  const { x, w } = gaugeFrame(scene, g, y, h + H * 0.03);
  const max = 1.1;
  const seg = (from: number, to: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x + (w * from) / max, y, (w * (to - from)) / max, h);
  };
  const yellowAt = b.yellowAt + 0.1 * f.greenBonus;
  seg(0, b.greenAt, '#5b7f95');
  seg(b.greenAt, yellowAt, '#4fc27a');
  seg(yellowAt, b.redAt, '#f0c341');
  seg(b.redAt, max, '#e2513f');
  // needle
  const nx = x + (w * clamp(f.tension, 0, max)) / max;
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(nx, y + h * 0.2);
  g.lineTo(nx - h * 0.5, y - h * 0.55);
  g.lineTo(nx + h * 0.5, y - h * 0.55);
  g.fill();
  g.fillRect(nx - 1.5, y, 3, h);
  // snap and slack warnings fill up
  if (f.redTime > 0) {
    g.fillStyle = `rgba(255,255,255,${0.35 + 0.3 * Math.sin(scene.t * 25)})`;
    g.fillRect(x + (w * b.redAt) / max, y, ((w * (max - b.redAt)) / max) * clamp(f.redTime / b.snapS, 0, 1), h);
  }
  if (f.slackTime > 0.3) {
    g.fillStyle = `rgba(255,255,255,${0.3 + 0.25 * Math.sin(scene.t * 14)})`;
    g.fillRect(x, y, ((w * b.greenAt) / max) * clamp(f.slackTime / b.slackS, 0, 1), h);
  }
  // line out: the fish working its way in (left) or out (right)
  const ly = y + h + H * 0.016;
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.fillRect(x, ly, w, 3);
  g.fillStyle = '#fff';
  const fx = x + w * clamp(f.dist / f.capacity, 0, 1);
  g.beginPath();
  g.moveTo(fx - 9, ly + 1.5);
  g.lineTo(fx + 3, ly - 5);
  g.lineTo(fx + 3, ly + 8);
  g.fill();
  g.beginPath();
  g.moveTo(fx + 3, ly + 1.5);
  g.lineTo(fx + 10, ly - 4);
  g.lineTo(fx + 10, ly + 7);
  g.fill();
  g.font = `600 ${Math.round(Math.max(10, W * 0.026))}px ui-rounded, system-ui, sans-serif`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.fillText('landed', x, ly + 14);
  g.textAlign = 'right';
  g.fillText('gone', x + w, ly + 14);
  g.restore();
}

export function drawLureGauge(scene: Fishing, g: G): void {
  const { W, H } = scene;
  const lure = scene.rig()?.lure?.lure;
  if (!lure) return;
  const y = H * 0.135;
  const h = Math.max(14, H * 0.02);
  const { x, w } = gaugeFrame(scene, g, y, h);
  g.fillStyle = '#5b7f95';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#4fc27a';
  g.fillRect(x + w * lure.speedBand[0], y, w * (lure.speedBand[1] - lure.speedBand[0]), h);
  const nx = x + w * clamp(scene.lure.speed, 0, 1);
  g.fillStyle = '#fff';
  g.fillRect(nx - 2, y - 4, 4, h + 8);
  g.font = `600 ${Math.round(Math.max(10, W * 0.026))}px ui-rounded, system-ui, sans-serif`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillText('slow', x + 4, y + h / 2);
  g.textAlign = 'right';
  g.fillText('fast', x + w - 4, y + h / 2);
}

/** A legend on the line: the light closes in, and at his first jump his name is written across the water. */
export function drawDuel(scene: Fishing, g: G): void {
  const { W, H } = scene;
  const a = scene.duelFade;
  const v = g.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.22, W / 2, H * 0.55, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(10,18,40,0)');
  v.addColorStop(1, `rgba(10,18,40,${0.62 * a})`);
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  g.fillStyle = `rgba(30,50,90,${0.14 * a})`;
  g.fillRect(0, 0, W, H);
  const d = scene.duel;
  if (!d || d.named < 0 || d.named > 4.5) return;
  const k = d.named;
  const fs = Math.round(Math.min(W * 0.11, 64));
  const y = scene.yOf(0.5) * H;
  g.save();
  g.globalAlpha = (k < 0.8 ? k / 0.8 : k > 3.3 ? Math.max(0, 1 - (k - 3.3) / 1.2) : 1) * 0.92;
  g.font = `italic 600 ${fs}px Georgia, 'Times New Roman', serif`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff8e6';
  g.shadowColor = 'rgba(0,0,0,0.55)';
  g.shadowBlur = fs * 0.3;
  // written out letter by letter, as if the water were writing it
  const name = d.leg.name;
  const shown = Math.min(name.length, Math.floor((k / 1.2) * name.length) + 1);
  let x = W / 2 - g.measureText(name).width / 2;
  for (let i = 0; i < shown; i++) {
    g.fillText(name[i], x, y + Math.sin(scene.t * 2 + i * 0.7) * fs * 0.04);
    x += g.measureText(name[i]).width;
  }
  g.restore();
}

export function drawHint(scene: Fishing, g: G, text: string, alpha: number): void {
  const { W, H } = scene;
  g.save();
  g.globalAlpha = alpha;
  g.font = `600 ${Math.round(Math.max(13, W * 0.037))}px ui-rounded, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Wrap to the screen: a long hint takes two or three lines rather than running off the edges.
  const max = W - 56;
  const lines = wrap(g, text, max);
  const lh = Math.round(Math.max(13, W * 0.037) * 1.3);
  const tw = Math.max(...lines.map((l) => g.measureText(l).width));
  const top = H * 0.225 - (lh * lines.length) / 2;
  g.fillStyle = 'rgba(12,24,34,0.6)';
  g.beginPath();
  g.roundRect(W / 2 - tw / 2 - 14, top - 9, tw + 28, lh * lines.length + 18, 16);
  g.fill();
  g.fillStyle = '#fff';
  lines.forEach((l, i) => g.fillText(l, W / 2, top + lh * (i + 0.5)));
  g.restore();
}
