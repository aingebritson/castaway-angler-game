/**
 * Everything the fly toy draws, in placeholder shapes: the pool and its three lanes (seen moving as foam, chop
 * and bubbles carried at their own speeds), the trout, the duns of a hatch, the line and its belly, the fly and
 * its wake when it drags, the rise rings, the fight's gauge and the landed card. Reads the toy; changes nothing.
 */
import { drawShape } from '../../scenes/silhouettes';
import * as D from '../../sim/drift';
import { clamp, lerp, makeRng } from '../../sim/rng';
import { type FlyToy, type Pt, type Trout, Y_FAR } from './toy';

type G = CanvasRenderingContext2D;

const FONT = 'ui-rounded, system-ui, sans-serif';
const WATER_NEAR = '#2f6e6a';
const WATER_FAR = '#79a8a2';
const GRAVEL = '#a39a88';

/** Riverbed stones, in pool metres, the same every visit. */
let stones: { p: Pt; r: number; tone: number }[] | null = null;

function bedStones(toy: FlyToy) {
  if (stones) return stones;
  const rng = makeRng(17);
  const { nearBankM, farBankM, lengthM } = toy.f.pool;
  stones = [];
  for (let i = 0; i < 170; i++) {
    const y = -2 + Math.pow(rng.next(), 1.4) * (lengthM + 2);
    stones.push({ p: { x: lerp(nearBankM - 2, farBankM + 2, rng.next()), y }, r: 0.08 + 0.3 * rng.next() * rng.next(), tone: rng.next() });
  }
  return stones;
}

/** Screen pixels for pool metres. */
function px(toy: FlyToy, p: Pt): Pt {
  const s = toy.toScreen(p);
  return { x: s.x * toy.W, y: s.y * toy.H };
}

/** The river between its banks, from below the bottom of the screen to the horizon. */
function riverPath(toy: FlyToy, g: G, from: number, to: number): void {
  const L = toy.f.pool.lengthM;
  g.beginPath();
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const p = px(toy, { x: from, y: lerp(-5, L, i / n) });
    if (i === 0) g.moveTo(p.x, p.y);
    else g.lineTo(p.x, p.y);
  }
  for (let i = n; i >= 0; i--) {
    const p = px(toy, { x: to, y: lerp(-5, L, i / n) });
    g.lineTo(p.x, p.y);
  }
  g.closePath();
}

function drawLand(toy: FlyToy, g: G): void {
  const { W, H } = toy;
  const hy = Y_FAR * H;
  const sky = g.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, '#9fc3d6');
  sky.addColorStop(1, '#dfe8df');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, hy + 2);
  // Far ranges and the beech forest down to the water.
  g.fillStyle = '#8ea3ad';
  g.beginPath();
  g.moveTo(0, hy * 0.62);
  for (let i = 0; i <= 8; i++) g.lineTo((W * i) / 8, hy * (0.34 + 0.26 * Math.abs(Math.sin(i * 1.7 + 0.4))));
  g.lineTo(W, hy);
  g.lineTo(0, hy);
  g.fill();
  g.fillStyle = '#e8eef0';
  for (let i = 1; i < 8; i += 3) {
    const x = (W * i) / 8;
    const y = hy * (0.34 + 0.26 * Math.abs(Math.sin(i * 1.7 + 0.4)));
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - W * 0.035, y + hy * 0.1);
    g.lineTo(x + W * 0.035, y + hy * 0.1);
    g.fill();
  }
  g.fillStyle = '#3f5a3c';
  g.beginPath();
  g.moveTo(0, hy);
  for (let i = 0; i <= 30; i++) g.lineTo((W * i) / 30, hy - H * (0.022 + 0.012 * Math.abs(Math.sin(i * 2.3))));
  g.lineTo(W, hy + 2);
  g.lineTo(0, hy + 2);
  g.fill();
  // Gravel banks under everything below the horizon.
  const bank = g.createLinearGradient(0, hy, 0, H);
  bank.addColorStop(0, '#8b8576');
  bank.addColorStop(1, GRAVEL);
  g.fillStyle = bank;
  g.fillRect(0, hy, W, H - hy);
}

function drawWaterBase(toy: FlyToy, g: G): void {
  const { W, H, f } = toy;
  const water = g.createLinearGradient(0, Y_FAR * H, 0, H);
  water.addColorStop(0, WATER_FAR);
  water.addColorStop(0.5, '#4f8b86');
  water.addColorStop(1, WATER_NEAR);
  riverPath(toy, g, f.pool.nearBankM, f.pool.farBankM);
  g.fillStyle = water;
  g.fill();
  g.save();
  g.clip();
  // The bed through clear water.
  for (const s of bedStones(toy)) {
    const p = px(toy, s.p);
    const m = toy.pxm(s.p.y);
    g.fillStyle = `rgba(${Math.round(30 + 40 * s.tone)},${Math.round(60 + 40 * s.tone)},${Math.round(55 + 30 * s.tone)},0.16)`;
    g.beginPath();
    g.ellipse(p.x, p.y, s.r * m.x, s.r * m.y * 0.8, 0, 0, 7);
    g.fill();
  }
  // The tongue: paler, broken water, soft at its seams.
  const l = f.lanes;
  for (const [a, b, alpha] of [[l.tongueFromM - l.seamM / 2, l.tongueToM + l.seamM / 2, 0.05], [l.tongueFromM, l.tongueToM, 0.06], [l.tongueFromM + l.seamM / 2, l.tongueToM - l.seamM / 2, 0.05]] as const) {
    riverPath(toy, g, a, b);
    g.fillStyle = `rgba(235,250,245,${alpha})`;
    g.fill();
  }
  g.restore();
}

/** Foam on the seams, chop on the tongue, bubbles in the slow water: each moving at its lane's speed. */
function drawSurface(toy: FlyToy, g: G): void {
  for (const fl of toy.foam) {
    if (fl.p.y > toy.f.pool.lengthM || fl.p.y < -2) continue;
    const p = px(toy, fl.p);
    const m = toy.pxm(fl.p.y);
    if (fl.kind === 'chop') {
      g.strokeStyle = 'rgba(235,250,248,0.28)';
      g.lineWidth = Math.max(1, m.x * 0.05);
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x, p.y + fl.size * m.y);
      g.stroke();
    } else {
      g.fillStyle = fl.kind === 'foam' ? 'rgba(245,250,246,0.7)' : 'rgba(230,245,240,0.35)';
      g.beginPath();
      g.ellipse(p.x, p.y, Math.max(0.8, fl.size * m.x), Math.max(0.6, fl.size * m.y * 0.6), 0, 0, 7);
      g.fill();
    }
  }
}

function drawRings(toy: FlyToy, g: G): void {
  for (const r of toy.rings) {
    const k = r.age / r.life;
    const p = px(toy, r.p);
    const m = toy.pxm(r.p.y);
    const rad = r.size * (0.35 + 1.4 * k);
    if (r.flash) {
      // A burst of light on the water as the trout breaks from its station.
      const glow = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(8, rad * 1.6 * m.x));
      glow.addColorStop(0, `rgba(255,253,225,${0.75 * (1 - k)})`);
      glow.addColorStop(1, 'rgba(255,253,225,0)');
      g.fillStyle = glow;
      g.beginPath();
      g.ellipse(p.x, p.y, Math.max(8, rad * 1.6 * m.x), Math.max(6, rad * 1.6 * m.y * 0.75), 0, 0, 7);
      g.fill();
      g.lineWidth = Math.max(2.5, m.x * 0.07);
      g.strokeStyle = `rgba(255,255,240,${1 - k})`;
      g.beginPath();
      g.ellipse(p.x, p.y, rad * m.x, rad * m.y * 0.75, 0, 0, 7);
      g.stroke();
      continue;
    }
    g.strokeStyle = `rgba(255,255,255,${r.strong * (1 - k)})`;
    g.lineWidth = Math.max(1, m.x * 0.03);
    g.beginPath();
    g.ellipse(p.x, p.y, rad * m.x, rad * m.y * 0.75, 0, 0, 7);
    g.stroke();
    if (r.strong > 0.8 && k < 0.6) {
      g.beginPath();
      g.ellipse(p.x, p.y, rad * 0.55 * m.x, rad * 0.55 * m.y * 0.75, 0, 0, 7);
      g.stroke();
    }
  }
}

function drawTrout(toy: FlyToy, g: G, t: Trout): void {
  if (t.mode === 'away' || t.mode === 'hooked' || t.fade <= 0.01) return;
  const sp = toy.content.species[toy.f.speciesId];
  const depth = Math.max(t.depth, Math.sin(t.sip * Math.PI) * 0.5);
  const len = D.bodyM(toy.f, t.lengthCm) * (1 + 0.15 * depth);
  const fin = Math.sin(toy.t * 4.2 + t.home.x) * 0.05;
  const at = (dx: number, dy: number, fill: string) => {
    const nose = { x: t.pos.x + dx, y: t.pos.y + dy };
    const c = px(toy, { x: nose.x, y: nose.y - len / 2 });
    const m = toy.pxm(nose.y);
    g.save();
    g.translate(c.x, c.y);
    g.scale(m.x, m.y);
    g.rotate(Math.PI / 2 + t.turn + fin);
    g.scale(len, len);
    drawShape(g, sp.silhouette, { fill, flat: true });
    g.restore();
  };
  // Its shadow on the stones: a soft smudge under it, left further behind as it comes up.
  {
    const c = px(toy, { x: t.pos.x + 0.1 + 0.3 * depth, y: t.pos.y - len * 0.55 - 0.15 * depth });
    const m = toy.pxm(t.pos.y);
    g.globalAlpha = t.fade * (0.2 - 0.08 * depth);
    g.fillStyle = '#0a1616';
    g.beginPath();
    g.ellipse(c.x, c.y, len * 0.16 * m.x, len * 0.42 * m.y, -t.turn * 0.8, 0, 7);
    g.fill();
  }
  // The fish, seen through the water: darker deep down, plainer as it comes up. One coming up for the fly glows,
  // so it reads at a glance; one coming up only to look does not.
  const cue = t.mode === 'rising' || t.mode === 'taken';
  g.globalAlpha = t.fade * (0.62 + 0.3 * depth);
  if (cue) {
    g.shadowColor = 'rgba(255,250,210,0.95)';
    g.shadowBlur = 16;
  }
  at(0, 0, cue ? '#8f9a6a' : depth > 0.5 ? '#5f6a4c' : '#3f4f40');
  g.shadowBlur = 0;
  g.globalAlpha = 1;
}

function drawWindows(toy: FlyToy, g: G): void {
  const { f } = toy;
  g.save();
  g.setLineDash([5, 5]);
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(255,230,90,0.8)';
  for (const t of toy.trout) {
    const w = f.window;
    const c = [
      { x: t.home.x - w.halfWidthM, y: t.home.y },
      { x: t.home.x + w.halfWidthM, y: t.home.y },
      { x: t.home.x + w.halfWidthM, y: t.home.y + w.lengthM },
      { x: t.home.x - w.halfWidthM, y: t.home.y + w.lengthM },
    ].map((p) => px(toy, p));
    g.beginPath();
    c.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  for (const x of [f.lanes.tongueFromM, f.lanes.tongueToM]) {
    const a = px(toy, { x, y: -2 });
    const b = px(toy, { x, y: f.pool.lengthM });
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
  }
  g.restore();
}

function drawDuns(toy: FlyToy, g: G): void {
  for (const u of toy.duns) {
    const p = px(toy, u.p);
    const m = toy.pxm(u.p.y);
    const s = Math.max(2.2, m.x * 0.07);
    const lift = u.up * toy.H * 0.06;
    g.globalAlpha = clamp(1 - u.up / 1.4, 0, 1) * clamp(u.age / 0.5, 0, 1);
    g.fillStyle = '#d9ddd2';
    g.beginPath();
    g.moveTo(p.x, p.y - lift - s * 1.8);
    g.lineTo(p.x - s * 0.55, p.y - lift);
    g.lineTo(p.x + s * 0.55, p.y - lift);
    g.fill();
    g.fillStyle = '#6e7650';
    g.fillRect(p.x - s * 0.7, p.y - lift - s * 0.2, s * 1.4, s * 0.45);
  }
  g.globalAlpha = 1;
}

/** The fly on the water: its body, its wings or legs, a little bigger than life so a thumb can follow it. */
function drawFly(toy: FlyToy, g: G, at: Pt, airborne = false, tilt = 0): void {
  const fly = toy.fly();
  const s = Math.max(3.2, toy.W * 0.0105 * toy.scaleAt(at.y)) * fly.size;
  g.save();
  g.translate(at.x * toy.W, at.y * toy.H);
  g.rotate(tilt);
  if (!airborne) {
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath();
    g.ellipse(0, s * 0.3, s * 1.8, s * 0.65, 0, 0, 7);
    g.fill();
  }
  g.fillStyle = fly.tint.body;
  g.beginPath();
  g.ellipse(0, 0, s * 1.1, s * 0.45, 0, 0, 7);
  g.fill();
  g.fillStyle = fly.tint.accent;
  if (fly.size > 1.8) {
    // a cicada: broad wings laid back over its body
    g.globalAlpha = 0.85;
    g.beginPath();
    g.ellipse(-s * 0.2, -s * 0.15, s * 1.25, s * 0.32, -0.12, 0, 7);
    g.fill();
  } else {
    // a dry fly's upright wings
    g.globalAlpha = 0.9;
    g.beginPath();
    g.moveTo(-s * 0.1, -s * 0.2);
    g.lineTo(-s * 0.6, -s * 1.9);
    g.lineTo(s * 0.3, -s * 1.7);
    g.fill();
  }
  g.restore();
}

/** The V a dragging fly cuts, opening behind the way it skates over the water. */
function drawWake(toy: FlyToy, g: G, d: D.Drift): void {
  const sp = Math.hypot(d.slip.x, d.slip.y);
  if (sp < 0.01) return;
  const p = px(toy, d.fly);
  const m = toy.pxm(d.fly.y);
  const dir = { x: d.slip.x * m.x, y: -d.slip.y * m.y };
  const n = Math.hypot(dir.x, dir.y) || 1;
  const back = Math.atan2(-dir.y / n, -dir.x / n);
  const len = (0.25 + 0.9 * d.drag) * m.x;
  g.strokeStyle = `rgba(255,255,255,${0.35 + 0.5 * d.drag})`;
  g.lineWidth = Math.max(1, m.x * 0.035);
  for (const side of [-0.42, 0.42]) {
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x + Math.cos(back + side) * len, p.y + Math.sin(back + side) * len * 0.75);
    g.stroke();
  }
}

/** The line on the water from the rod to the fly, bellied by the faster or slower water it lies across. */
function drawDriftLine(toy: FlyToy, g: G, d: D.Drift, tip: Pt): void {
  const { f } = toy;
  const rod = D.rodTip(f);
  const vFly = D.laneSpeed(f, d.fly.x);
  const n = 22;
  const lean: number[] = [];
  let most = 0.01;
  for (let i = 0; i <= n; i++) {
    const w = D.laneSpeed(f, lerp(rod.x, d.fly.x, i / n)) - vFly;
    lean.push(w);
    most = Math.max(most, Math.abs(w));
  }
  const belly = clamp(f.cast.slackM - d.slack, 0, f.cast.slackM + f.drag.fullM) * 0.9;
  const loose = clamp(d.slack / f.mend.maxSlackM, 0, 1) * 0.14;
  const mendBow = Math.sin(Math.PI * toy.mendT) * 0.7;
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const env = Math.sin(Math.PI * s);
    const base = { x: lerp(rod.x, d.fly.x, s), y: lerp(rod.y, d.fly.y, s) };
    const dy = -belly * (lean[i] / most) * env + loose * env * Math.sin(5 * Math.PI * s + 1.3) + mendBow * env;
    const dx = loose * 0.6 * env * Math.cos(4 * Math.PI * s);
    pts.push(px(toy, { x: base.x + dx, y: base.y + dy }));
  }
  const lead = D.leaderStart(f, d.fly);
  const len = Math.hypot(d.fly.x - rod.x, d.fly.y - rod.y);
  const cut = lead ? Math.round(n * (1 - f.cast.leaderM / len)) : 0;
  // rod tip down to the water
  g.strokeStyle = 'rgba(222,232,120,0.95)';
  g.lineWidth = Math.max(1.6, toy.W * 0.0042);
  g.beginPath();
  g.moveTo(tip.x * toy.W, tip.y * toy.H);
  g.quadraticCurveTo(tip.x * toy.W, pts[0].y, pts[0].x, pts[0].y);
  for (let i = 1; i <= cut; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke();
  g.strokeStyle = 'rgba(245,245,240,0.55)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(pts[cut].x, pts[cut].y);
  for (let i = cut + 1; i <= n; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke();
}

function drawRod(toy: FlyToy, g: G, tip: Pt): void {
  const { W, H } = toy;
  const hand = { x: 0.58 * W, y: 1.01 * H };
  const t = { x: tip.x * W, y: tip.y * H };
  const bend = toy.fight ? clamp(toy.fight.tension, 0, 1.2) * 0.06 * W : 0;
  const mid = { x: (hand.x + t.x) / 2 + bend, y: (hand.y + t.y) / 2 + bend * 0.3 };
  g.strokeStyle = '#3b2c22';
  g.lineCap = 'round';
  for (const [w, a, b] of [[5, 0, 0.35], [3.5, 0.35, 0.7], [2, 0.7, 1]] as const) {
    g.lineWidth = Math.max(1, (w * W) / 390);
    g.beginPath();
    const p = (k: number) => ({ x: (1 - k) * (1 - k) * hand.x + 2 * (1 - k) * k * mid.x + k * k * t.x, y: (1 - k) * (1 - k) * hand.y + 2 * (1 - k) * k * mid.y + k * k * t.y });
    const p0 = p(a);
    g.moveTo(p0.x, p0.y);
    for (let k = a; k <= b + 1e-6; k += 0.05) {
      const q = p(k);
      g.lineTo(q.x, q.y);
    }
    g.stroke();
  }
  g.fillStyle = '#c9a877';
  g.beginPath();
  g.ellipse(hand.x - (hand.x - t.x) * 0.06, hand.y - (hand.y - t.y) * 0.06, (5 * W) / 390, (11 * W) / 390, Math.atan2(t.x - hand.x, hand.y - t.y), 0, 7);
  g.fill();
  g.lineCap = 'butt';
}

function drawAim(toy: FlyToy, g: G, tip: Pt): void {
  const { W, H } = toy;
  const tg = toy.target();
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = Math.max(1.5, W * 0.005);
  g.setLineDash([W * 0.012, W * 0.02]);
  g.beginPath();
  g.moveTo(tip.x * W, tip.y * H);
  g.quadraticCurveTo(((tip.x + tg.x) / 2) * W, (Math.min(tip.y, tg.y) - 0.1) * H, tg.x * W, tg.y * H);
  g.stroke();
  g.setLineDash([]);
  const sc = toy.scaleAt(tg.y);
  const pulse = 1 + 0.08 * Math.sin(toy.t * 8);
  g.strokeStyle = '#fff';
  g.lineWidth = Math.max(2, W * 0.005);
  g.beginPath();
  g.ellipse(tg.x * W, tg.y * H, W * 0.035 * sc * pulse, W * 0.013 * sc * pulse, 0, 0, 7);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fill();
}

/** The game's tension gauge, drawn the same way, so the fight reads as the game's. */
function drawTension(toy: FlyToy, g: G): void {
  const f = toy.fight;
  if (!f) return;
  const { W, H } = toy;
  const b = toy.content.balance.fight;
  const y = H * 0.135;
  const h = Math.max(14, H * 0.02);
  const shake = f.tension > b.redAt ? (toy.rng.next() - 0.5) * 6 : 0;
  g.save();
  g.translate(shake, 0);
  const w = W * 0.78;
  const x = (W - w) / 2;
  g.fillStyle = 'rgba(12,24,34,0.55)';
  g.beginPath();
  g.roundRect(x - 8, y - 8, w + 16, h + H * 0.03 + 16, 12);
  g.fill();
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
  const nx = x + (w * clamp(f.tension, 0, max)) / max;
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(nx, y + h * 0.2);
  g.lineTo(nx - h * 0.5, y - h * 0.55);
  g.lineTo(nx + h * 0.5, y - h * 0.55);
  g.fill();
  g.fillRect(nx - 1.5, y, 3, h);
  if (f.redTime > 0) {
    g.fillStyle = `rgba(255,255,255,${0.35 + 0.3 * Math.sin(toy.t * 25)})`;
    g.fillRect(x + (w * b.redAt) / max, y, ((w * (max - b.redAt)) / max) * clamp(f.redTime / b.snapS, 0, 1), h);
  }
  if (f.slackTime > 0.3) {
    g.fillStyle = `rgba(255,255,255,${0.3 + 0.25 * Math.sin(toy.t * 14)})`;
    g.fillRect(x, y, ((w * b.greenAt) / max) * clamp(f.slackTime / b.slackS, 0, 1), h);
  }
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
  g.font = `600 ${Math.round(Math.max(10, W * 0.026))}px ${FONT}`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.fillText('landed', x, ly + 14);
  g.textAlign = 'right';
  g.fillText('gone', x + w, ly + 14);
  g.restore();
}

function drawFightFish(toy: FlyToy, g: G, tip: Pt): void {
  const f = toy.fight;
  if (!f) return;
  const { W, H } = toy;
  const p = toy.fishPos();
  const hot = f.tension > toy.content.balance.fight.redAt;
  const sag = (1 - clamp(f.tension, 0, 1)) * 0.07;
  g.strokeStyle = hot ? `rgba(255,${80 + 60 * Math.sin(toy.t * 30)},70,0.95)` : 'rgba(222,232,120,0.95)';
  g.lineWidth = Math.max(1.4, W * 0.004);
  g.beginPath();
  g.moveTo(tip.x * W, tip.y * H);
  g.quadraticCurveTo(((tip.x + p.x) / 2) * W, ((tip.y + p.y) / 2 + sag) * H, p.x * W, p.y * H);
  g.stroke();
  const sp = toy.content.species[toy.f.speciesId];
  const lenN = clamp((toy.hooked?.lengthCm ?? 45) * 0.003 * toy.scaleAt(p.y), 0.05, 0.4);
  if (toy.jumpT > 0) {
    const k = toy.jumpT / 0.75;
    g.save();
    g.translate(p.x * W, (p.y - Math.sin(Math.PI * k) * lenN * 0.9 * (W / H)) * H);
    g.rotate(-1.1 + k * 2.2);
    g.scale(lenN * W, lenN * W);
    drawShape(g, sp.silhouette, { fill: sp.tint?.body ?? '#8c9a7a', accent: sp.tint?.accent });
    g.restore();
  } else {
    g.fillStyle = 'rgba(30,45,40,0.55)';
    g.beginPath();
    g.ellipse(p.x * W, p.y * H, lenN * W * 0.45, lenN * W * 0.12, f.side * 0.4, 0, 7);
    g.fill();
  }
}

function drawLanded(toy: FlyToy, g: G): void {
  const h = toy.hooked;
  if (!h) return;
  const { W, H } = toy;
  const sp = toy.content.species[toy.f.speciesId];
  const w = W * 0.8;
  const ch = H * 0.3;
  const x = (W - w) / 2;
  const y = H * 0.3;
  g.fillStyle = 'rgba(14,26,30,0.86)';
  g.beginPath();
  g.roundRect(x, y, w, ch, 18);
  g.fill();
  g.save();
  g.translate(W / 2, y + ch * 0.38);
  const s = w * 0.62;
  g.scale(s, s);
  drawShape(g, sp.silhouette, { fill: sp.tint?.body ?? '#8c9a7a', accent: sp.tint?.accent });
  g.restore();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.font = `700 ${Math.round(W * 0.055)}px ${FONT}`;
  g.fillText(sp.commonName, W / 2, y + ch * 0.68);
  g.font = `600 ${Math.round(W * 0.04)}px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.8)';
  const kg = h.weightG >= 1000 ? `${(h.weightG / 1000).toFixed(1)} kg` : `${Math.round(h.weightG)} g`;
  g.fillText(`${Math.round(h.lengthCm)} cm · ${kg}`, W / 2, y + ch * 0.8);
  g.font = `500 ${Math.round(W * 0.034)}px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillText('Tap to let it go', W / 2, y + ch * 0.91);
}

function drawLabels(toy: FlyToy, g: G): void {
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.font = `700 ${Math.round(Math.max(13, toy.W * 0.042))}px ${FONT}`;
  for (const l of toy.labels) {
    const p = px(toy, l.p);
    g.globalAlpha = clamp(1.6 - l.age, 0, 1);
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 6;
    g.fillStyle = '#fff';
    g.fillText(l.text, clamp(p.x, toy.W * 0.2, toy.W * 0.8), p.y - toy.H * 0.03 - l.age * toy.H * 0.03);
  }
  g.shadowBlur = 0;
  g.globalAlpha = 1;
}

function drawHint(toy: FlyToy, g: G): void {
  const c = toy.counts;
  const { W, H } = toy;
  // A trout coming up for the fly, or holding it: the one thing to do now.
  if (toy.phase === 'drifting' && (toy.take || toy.riser())) {
    const size = Math.round(Math.max(18, W * 0.06));
    g.font = `800 ${size}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const y = H * 0.75;
    const w = g.measureText('Tap!').width + 44;
    const h = size * 1.9;
    g.fillStyle = 'rgba(240,244,214,0.95)';
    g.beginPath();
    g.roundRect((W - w) / 2, y - h / 2, w, h, h / 2);
    g.fill();
    g.fillStyle = '#1d2b25';
    g.fillText('Tap!', W / 2, y);
    return;
  }
  let lines: string[] = [];
  if (toy.phase === 'idle' && c.casts < 3) lines = ['Drag back and let go to cast'];
  else if (toy.phase === 'drifting' && c.drifts <= 6) lines = ['Flick up to straighten the line', 'Tap to pick up the fly'];
  else if (toy.phase === 'fight' && toy.fight && toy.fight.elapsed < 4) lines = ['Hold to reel. Let go when the line runs red.'];
  if (!lines.length) return;
  const size = Math.round(Math.max(12, W * 0.036));
  g.font = `600 ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lh = size * 1.45;
  const h = 14 + lh * lines.length;
  const y = toy.phase === 'fight' ? H * 0.22 : H * 0.75;
  const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 28;
  g.fillStyle = 'rgba(12,24,34,0.5)';
  g.beginPath();
  g.roundRect((W - w) / 2, y - h / 2, w, h, Math.min(15, h / 2));
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.92)';
  lines.forEach((l, i) => g.fillText(l, W / 2, y - ((lines.length - 1) * lh) / 2 + i * lh));
}

export function drawToy(toy: FlyToy, g: G): void {
  const { W, H, f } = toy;
  drawLand(toy, g);
  drawWaterBase(toy, g);
  const tip = toy.rodTip();

  g.save();
  riverPath(toy, g, f.pool.nearBankM, f.pool.farBankM);
  g.clip();
  for (const t of toy.trout) drawTrout(toy, g, t);
  drawSurface(toy, g);
  drawDuns(toy, g);
  drawRings(toy, g);
  if (toy.showWindows) drawWindows(toy, g);
  const d = toy.drift;
  if (d && toy.phase === 'drifting') {
    drawWake(toy, g, d);
    if (!toy.take) {
      const s = toy.toScreen(d.fly);
      const tilt = D.isDragging(d) ? clamp(d.slip.x * 1.5, -0.5, 0.5) + Math.sin(toy.t * 40) * 0.08 * d.drag : 0;
      drawFly(toy, g, s, false, tilt);
    }
  }
  g.restore();

  // the line, in the air or on the water
  if (toy.phase === 'drifting' && d) {
    if (toy.take) {
      const p = toy.toScreen(d.fly);
      g.strokeStyle = 'rgba(222,232,120,0.95)';
      g.lineWidth = Math.max(1.6, W * 0.0042);
      g.beginPath();
      g.moveTo(tip.x * W, tip.y * H);
      g.quadraticCurveTo(((tip.x + p.x) / 2) * W, ((tip.y + p.y) / 2 + 0.03) * H, p.x * W, p.y * H);
      g.stroke();
    } else drawDriftLine(toy, g, d, tip);
  } else if (toy.phase === 'flying') {
    const c = toy.cast;
    const k = clamp(c.t / c.dur, 0, 1);
    const e = 1 - (1 - k) * (1 - k);
    const at = { x: lerp(c.from.x, c.to.x, e), y: lerp(c.from.y, c.to.y, e) - Math.sin(Math.PI * k) * (0.06 + 0.004 * c.at.y) };
    g.strokeStyle = 'rgba(222,232,120,0.95)';
    g.lineWidth = Math.max(1.6, W * 0.0042);
    g.beginPath();
    g.moveTo(tip.x * W, tip.y * H);
    g.quadraticCurveTo(lerp(tip.x, at.x, 0.5) * W, (Math.min(tip.y, at.y) - 0.05 * (1 - k)) * H, at.x * W, at.y * H);
    g.stroke();
    drawFly(toy, g, at, true);
  } else if (toy.phase === 'fight') drawFightFish(toy, g, tip);
  if (toy.phase === 'aiming') drawAim(toy, g, tip);
  drawRod(toy, g, tip);
  drawLabels(toy, g);
  if (toy.phase === 'fight') drawTension(toy, g);
  if (toy.phase === 'landed') drawLanded(toy, g);
  drawHint(toy, g);

  // a little vignette, as the game seats its interface
  const v = g.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, 'rgba(0,0,0,0.22)');
  v.addColorStop(0.12, 'rgba(0,0,0,0)');
  v.addColorStop(0.88, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.28)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}
