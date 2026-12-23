/**
 * The trial's flat, drawn in code (decisions entry 143). It follows the water's height without a break, so a jump in
 * time shows the sea coming and going. What tells the four waters apart without reading: bare coral and pools (low);
 * a line of foam creeping up dry ground (rising); water everywhere (high); wet ground streaming down to one white gap
 * in the rim (falling).
 */
import type { P } from '../../scenes/placeholder';
import { sky } from '../../scenes/placeholder';
import { type RGB, css, hash01, mix, rgb } from '../../scenes/light';
import { drawShape } from '../../scenes/silhouettes';
import { clamp, lerp } from '../../sim/rng';
import { type Creature, GUTTER, HORIZON, PLUME, POOLS, RIM, type View, dOf, pouring, rimBare, smooth, waterline, yOf } from './flat';

const DRY: RGB[] = ['#cdb892', '#c3a983', '#d8c7a4'].map(rgb);
const CORAL = ['#c98a5e', '#b5627a', '#cfa24e', '#8a7fae', '#c96f5c', '#8f9f5e', '#b48f72'].map(rgb);
const WET: RGB = rgb('#6d6250');
const hex = (c: RGB): string => `#${c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;

/** Coral heads on the flat, far to near, fixed for good. */
const HEADS = Array.from({ length: 120 }, (_, i) => ({
  x: hash01(i * 3.7) * 1.1 - 0.05, d: 0.015 + Math.pow(hash01(i * 5.9 + 1), 1.15) * (RIM.from - 0.03), r: 0.018 + 0.034 * hash01(i * 8.3), c: Math.floor(hash01(i * 1.3 + 4) * CORAL.length), tilt: hash01(i * 2.1), kind: Math.floor(hash01(i * 6.6 + 2) * 5),
})).filter((h) => !POOLS.some((p) => Math.hypot((h.x - p.x) / (p.rx * 1.12), (yOf(h.d) - p.y) / (p.ry * 1.3)) < 1)).sort((a, b) => b.d - a.d);

/** And along the rim, leaving the gutter open. */
const RIM_HEADS = Array.from({ length: 46 }, (_, i) => ({ x: (i + hash01(i * 4.4)) / 45, d: lerp(RIM.from + 0.015, RIM.to - 0.01, hash01(i * 6.1)), r: 0.026 + 0.026 * hash01(i * 9.7), c: (i * 5) % CORAL.length }))
  .filter((h) => Math.abs(h.x - GUTTER.x) > GUTTER.half).sort((a, b) => b.d - a.d);

const near = (y: number): number => clamp((y - HORIZON) / (0.9 - HORIZON), 0, 1);
const size = (y: number): number => lerp(0.35, 1, near(y));

export function paintFlat(p: P, v: View, creatures: readonly Creature[]): void {
  const { g, W, H, L, t } = p;
  const yRim = yOf(RIM.to), yIn = yOf(RIM.from);
  const bare = rimBare(v), pour = pouring(v);
  // Ground the sea has just left is dark and wet; ground it has not reached yet is pale and dry.
  const wet = v.up ? 0 : smooth(0.02, 0.2, v.fill);
  const ell = (x: number, y: number, rx: number, ry: number) => { g.beginPath(); g.ellipse(x * W, y * H, rx * W, ry * H, 0, 0, 7); g.fill(); };

  sky(p, HORIZON);

  // the deep water outside, and a far island
  const sea = g.createLinearGradient(0, HORIZON * H, 0, yRim * H);
  sea.addColorStop(0, L.haze('#2a6d9e', 0.35));
  sea.addColorStop(0.45, L.shade('#1f6796'));
  sea.addColorStop(1, L.shade('#2787a4'));
  g.fillStyle = L.haze('#5f7f78', 0.55);
  g.beginPath();
  g.moveTo(0.06 * W, HORIZON * H + 1);
  g.quadraticCurveTo(0.14 * W, (HORIZON - 0.028) * H, 0.2 * W, (HORIZON - 0.02) * H);
  g.quadraticCurveTo(0.27 * W, (HORIZON - 0.036) * H, 0.38 * W, HORIZON * H + 1);
  g.fill();
  g.fillStyle = sea;
  g.fillRect(0, HORIZON * H, W, (yRim - HORIZON) * H + 2);
  glints(p, HORIZON, yRim, 9, 0.5);

  // the ground: sand and rubble from the rim to the feet
  const sand = g.createLinearGradient(0, yRim * H, 0, H);
  DRY.forEach((c, i) => sand.addColorStop(i / (DRY.length - 1), L.shade(hex(mix(c, WET, wet * 0.62)))));
  g.fillStyle = sand;
  g.fillRect(0, yRim * H, W, H - yRim * H);
  if (wet > 0.05) runnels(p, v, wet);
  for (const h of HEADS) head(p, h.x, yOf(h.d), h.r, mix(CORAL[h.c], WET, wet * 0.35), h.tilt, wet, h.kind);

  // pools, seen through the sea when it covers them
  POOLS.forEach((q, i) => {
    // Under a tide's depth of water a pool is only a paler patch.
    g.globalAlpha = 1 - 0.85 * smooth(0, 0.22, dOf(q.y) - waterline(q.x, v));
    g.fillStyle = L.shade(hex(mix(rgb('#9c8866'), WET, wet * 0.6)));
    ell(q.x, q.y + q.ry * 0.06, q.rx * 1.08, q.ry * 1.16);
    const c = g.createLinearGradient(0, (q.y - q.ry) * H, 0, (q.y + q.ry) * H);
    c.addColorStop(0, L.shade('#2f8f9a'));
    c.addColorStop(1, L.shade('#54c0b8'));
    g.fillStyle = c;
    ell(q.x, q.y, q.rx, q.ry);
    // coral on the bottom, and the sky on top
    for (let k = 0; k < 6; k++) {
      const a = hash01(i * 17 + k) * 6.3, r = 0.2 + 0.5 * hash01(i * 11 + k * 3);
      g.fillStyle = L.shade(hex(CORAL[(i + k) % CORAL.length]), 0.42);
      ell(q.x + Math.cos(a) * r * q.rx, q.y + Math.sin(a) * r * q.ry, q.rx * 0.12, q.ry * 0.17);
    }
    // small fish turning about in it
    g.fillStyle = `rgba(10,40,50,${0.5 * (1 - 0.4 * L.night)})`;
    for (let k = 0; k < 5; k++) {
      const a = t * (0.35 + 0.3 * hash01(i * 7 + k)) * (k % 2 ? 1 : -1) + k * 1.9 + i;
      const r = 0.3 + 0.35 * hash01(k * 5 + i);
      const x = q.x + Math.cos(a) * r * q.rx, y = q.y + Math.sin(a) * r * q.ry;
      g.beginPath();
      g.ellipse(x * W, y * H, W * 0.011 * size(y), W * 0.0042 * size(y), Math.atan2(Math.cos(a) * q.ry * H, -Math.sin(a) * q.rx * W), 0, 7);
      g.fill();
    }
    g.fillStyle = `rgba(255,255,255,${0.2 * (1 - 0.6 * L.night)})`;
    ell(q.x - q.rx * 0.3, q.y - q.ry * 0.45, q.rx * 0.34, q.ry * 0.12);
    g.globalAlpha = 1;
  });

  // the sea on the flat
  if (v.fill > 0.12) {
    const edge = Array.from({ length: 33 }, (_, i) => {
      const x = i / 32;
      const lap = v.up ? 0.006 * Math.sin(t * 0.9 + x * 9) + 0.004 * Math.sin(t * 1.7 + x * 21) : 0.002 * Math.sin(t * 1.1 + x * 13);
      const d = waterline(x, v);
      return { x, y: d <= 0.001 ? 0.91 : yOf(clamp(d + lap, 0, RIM.from)) };
    });
    const path = () => {
      g.beginPath();
      g.moveTo(0, yRim * H);
      for (const e of edge) g.lineTo(e.x * W, e.y * H);
      g.lineTo(W, yRim * H);
      g.closePath();
    };
    const yNear = Math.max(...edge.map((e) => e.y));
    const deep = smooth(0.15, 0.95, v.fill);
    const sheet = g.createLinearGradient(0, yRim * H, 0, yNear * H);
    sheet.addColorStop(0, L.shade('#1f9ab8', lerp(0.72, 0.92, deep)));
    sheet.addColorStop(0.5, L.shade('#36c3c6', lerp(0.62, 0.84, deep)));
    sheet.addColorStop(1, L.shade('#8deed6', lerp(0.42, 0.66, deep)));
    path();
    g.fillStyle = sheet;
    g.fill();
    g.save();
    path();
    g.clip();
    glints(p, yRim, yNear, 13, 0.9, v.up ? 1 : -1);
    g.restore();
    // Coming in, the edge is a line of foam pushing up the dry ground. Going out it only leaves a wet shine.
    if (yNear < 0.905) {
      const line = (dy: number, w: number, a: number) => {
        g.strokeStyle = `rgba(255,255,255,${a * (1 - 0.45 * L.night)})`;
        g.lineWidth = Math.max(1, W * w);
        g.lineJoin = 'round';
        g.beginPath();
        edge.forEach((e, i) => (i ? g.lineTo(e.x * W, e.y * H + dy * H) : g.moveTo(e.x * W, e.y * H + dy * H)));
        g.stroke();
      };
      if (v.up) {
        line(0, 0.016, 0.9);
        line(-0.012 - 0.003 * Math.sin(t * 0.9), 0.007, 0.5);
        line(-0.026 - 0.004 * Math.sin(t * 0.7 + 1), 0.004, 0.3);
      } else line(0, 0.004, 0.35);
    }
  }

  // the rim: standing out, or a dark line under the sea
  const gap = GUTTER.half;
  for (const h of RIM_HEADS) {
    const y = yOf(h.d);
    if (bare > 0.02) {
      g.globalAlpha = bare;
      head(p, h.x, y - 0.004 * bare, h.r, mix(CORAL[h.c], WET, 0.25), 0.5, 0.6, 1 + (h.c % 4));
      g.globalAlpha = 1;
    }
    if (bare < 0.98) {
      g.fillStyle = L.shade('#1d6f80', 0.3 * (1 - bare));
      ell(h.x, y, h.r * 0.8, h.r * 0.16);
    }
  }

  // the gutter: always water, and white when the flat is pouring out through it
  g.save();
  g.globalAlpha = Math.max(bare, 0.02);
  const cut = g.createLinearGradient(0, yRim * H, 0, yIn * H);
  cut.addColorStop(0, L.shade('#2787a4'));
  cut.addColorStop(1, L.shade('#5cc0bd'));
  g.fillStyle = cut;
  g.beginPath();
  g.moveTo((GUTTER.x - gap * 1.25) * W, yIn * H);
  g.quadraticCurveTo((GUTTER.x - gap * 0.6) * W, ((yIn + yRim) / 2) * H, (GUTTER.x - gap * 0.9) * W, yRim * H - 1);
  g.lineTo((GUTTER.x + gap * 0.9) * W, yRim * H - 1);
  g.quadraticCurveTo((GUTTER.x + gap * 0.6) * W, ((yIn + yRim) / 2) * H, (GUTTER.x + gap * 1.25) * W, yIn * H);
  g.quadraticCurveTo(GUTTER.x * W, (yIn + 0.018) * H, (GUTTER.x - gap * 1.25) * W, yIn * H);
  g.fill();
  g.restore();
  if (pour > 0.02) pourOut(p, v, pour);

  // surf along the outside of the rim, heaviest when it stands bare
  for (let i = 0; i < 16; i++) {
    const x = (i + 0.5) / 16 + 0.02 * Math.sin(t * 0.5 + i);
    if (pour > 0.2 && Math.abs(x - GUTTER.x) < 0.1) continue;
    const beat = 0.5 + 0.5 * Math.sin(t * 0.8 + i * 0.9);
    g.fillStyle = `rgba(255,255,255,${(0.18 + 0.5 * bare) * (0.45 + 0.55 * beat) * (1 - 0.4 * L.night)})`;
    ell(x, yRim - 0.002 - 0.003 * beat, 0.034, 0.0022 + 0.0022 * beat * (0.4 + bare));
  }

  if (v.state === 'low') for (const c of creatures) drawCreature(p, c);

  // the bank underfoot, never covered
  g.fillStyle = L.shade('#b59c72');
  g.beginPath();
  g.moveTo(0, 0.905 * H);
  g.quadraticCurveTo(0.3 * W, 0.888 * H, 0.55 * W, 0.902 * H);
  g.quadraticCurveTo(0.8 * W, 0.914 * H, W, 0.896 * H);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.fill();
  g.fillStyle = L.shade('#8f7852', 0.5);
  for (let i = 0; i < 26; i++) ell(hash01(i * 3.3), 0.925 + 0.07 * hash01(i * 7.1), 0.008 + 0.012 * hash01(i), 0.002 + 0.002 * hash01(i * 2));
}

/** One piece of coral: a lump, a plate or a branching clump, with a lit top, and a shine if it is wet. */
function head(p: P, x: number, y: number, r: number, c: RGB, tilt: number, wet: number, kind: number): void {
  const { g, W, H, L } = p;
  const s = r * size(y) * W, cx = x * W, cy = y * H;
  const dark = L.shade(hex(mix(c, [34, 34, 44], 0.45))), mid = L.shade(hex(c)), lit = L.shade(hex(mix(c, [255, 246, 226], 0.4)));
  const blob = (dx: number, dy: number, rx: number, ry: number, style: string) => {
    g.fillStyle = style;
    g.beginPath();
    g.ellipse(cx + dx * s, cy + dy * s, rx * s, ry * s, (tilt - 0.5) * 0.3, 0, 7);
    g.fill();
  };
  blob(0, 0.16, 1.1, 0.3, `rgba(40,36,34,${0.3 - 0.1 * L.night})`);
  if (kind === 0) {
    // branching: a clump of short fingers with pale tips
    g.lineCap = 'round';
    for (const [style, w, k] of [[dark, 0.3, 1], [mid, 0.2, 1]] as const) {
      g.strokeStyle = style;
      g.lineWidth = s * w;
      g.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.42, l = (0.75 + 0.3 * hash01(i + tilt * 9)) * k;
        g.moveTo(cx + (i - 3) * 0.13 * s, cy + 0.08 * s);
        g.lineTo(cx + Math.cos(a) * l * s, cy + Math.sin(a) * l * 0.72 * s);
      }
      g.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.42, l = 0.75 + 0.3 * hash01(i + tilt * 9);
      blob(Math.cos(a) * l, Math.sin(a) * l * 0.72, 0.09, 0.08, lit);
    }
    return;
  }
  if (kind === 1) {
    // a plate, wider than it is tall
    blob(0, 0.02, 1.15, 0.3, dark);
    blob(0, -0.08, 1.15, 0.28, mid);
    blob(-0.15, -0.13, 0.75, 0.15, lit);
  } else {
    // a lump of two or three together
    blob(0.42, -0.02, 0.6, 0.38, dark);
    blob(0.4, -0.1, 0.56, 0.34, mid);
    blob(-0.2, -0.1, 0.8, 0.5, dark);
    blob(-0.22, -0.18, 0.76, 0.46, mid);
    blob(-0.34, -0.34, 0.42, 0.2, lit);
  }
  if (wet > 0.3) blob(-0.42, -0.36, 0.16, 0.06, `rgba(255,255,255,${0.6 * wet * (1 - 0.6 * L.night)})`);
}

/** Light on moving water. `drift`: 1 toward the feet, -1 away, 0 along. */
function glints(p: P, y0: number, y1: number, rows: number, strength: number, drift = 0): void {
  const { g, W, H, L, t } = p;
  g.lineCap = 'round';
  for (let i = 0; i < rows * 3; i++) {
    const run = (((hash01(i * 1.9) + drift * t * 0.022) % 1) + 1) % 1;
    const y = lerp(y0, y1, Math.pow(run, 1.5));
    const k = near(y);
    const x = ((hash01(i * 4.7) * 1.2 + t * 0.008 * (hash01(i) - 0.5)) % 1.2 + 1.2) % 1.2 - 0.1;
    const len = (0.02 + 0.07 * k) * (0.6 + hash01(i * 2.3));
    // Fade in and out at the ends of the run, so nothing pops.
    const a = strength * (0.1 + 0.2 * k) * Math.sin(Math.PI * run) * (0.6 + 0.4 * Math.sin(t * 1.4 + i)) * (1 - 0.6 * L.night);
    g.strokeStyle = `rgba(255,255,255,${Math.max(0, a)})`;
    g.lineWidth = Math.max(1, H * 0.0016 * (1 + k));
    g.beginPath();
    g.moveTo(x * W, y * H);
    g.quadraticCurveTo((x + len / 2) * W, (y - 0.004 * (1 + k)) * H, (x + len) * W, y * H);
    g.stroke();
  }
}

/** Streams over the wet ground, narrow near the feet and wide where they reach the sea, with light running down them. */
const STREAMS = [{ x: 0.06, d: 0.05, to: 0.3 }, { x: 0.5, d: 0.02, to: 0.52 }, { x: 0.97, d: 0.09, to: 0.82 }, { x: 0.64, d: 0.13, to: 0.62 }, { x: 0.18, d: 0.2, to: 0.36 }];
function runnels(p: P, v: View, wet: number): void {
  const { g, W, H, L, t } = p;
  STREAMS.forEach((q, i) => {
    const far = Math.min(waterline(q.to, v) + 0.02, RIM.from);
    if (far < q.d + 0.05) return;
    const at = (u: number) => {
      const y = yOf(lerp(q.d, far, u));
      return { x: lerp(q.x, q.to, u * u * (3 - 2 * u)) + 0.03 * Math.sin(u * 8 + i * 2.4) * (1 - u), y, w: (0.004 + 0.03 * u * u) * size(y) };
    };
    const N = 18;
    g.fillStyle = L.shade('#57b9b6', 0.7 * wet);
    g.beginPath();
    for (let k = 0; k <= N; k++) { const e = at(k / N); g.lineTo((e.x - e.w) * W, e.y * H); }
    for (let k = N; k >= 0; k--) { const e = at(k / N); g.lineTo((e.x + e.w) * W, e.y * H); }
    g.fill();
    g.fillStyle = `rgba(255,255,255,${0.6 * wet * (1 - 0.5 * L.night)})`;
    for (let k = 0; k < 7; k++) {
      const u = (hash01(i * 9 + k) + t * 0.16) % 1, e = at(u);
      g.beginPath();
      g.ellipse((e.x + (hash01(k * 3 + i) - 0.5) * e.w) * W, e.y * H, W * 0.0035, W * 0.007, 0, 0, 7);
      g.globalAlpha = Math.sin(Math.PI * u);
      g.fill();
    }
    g.globalAlpha = 1;
  });
}

/** The flat emptying: streaks drawn together to the gutter, white water in it, and a tongue of it running out to sea. */
function pourOut(p: P, v: View, pour: number): void {
  const { g, W, H, L, t } = p;
  const lit = pour * (1 - 0.4 * L.night);
  g.lineCap = 'round';
  // the pale water outside, where the fish wait: soft patches, wider and fainter the further out
  for (let i = 5; i >= 0; i--) {
    const k = i / 5, y = yOf(lerp(RIM.to - 0.01, PLUME.d + PLUME.rd * 0.8, k)) * H;
    const rx = lerp(GUTTER.half * 1.5, PLUME.rx * 1.25, k) * W, flat = 0.2 + 0.06 * Math.sin(t * 0.8 + i);
    g.save();
    g.translate((GUTTER.x + 0.012 * Math.sin(t * 0.5 + i * 1.3)) * W, y);
    g.scale(1, flat);
    const soft = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    soft.addColorStop(0, L.shade(i < 2 ? '#e2fbf5' : '#8fded4', lerp(0.75, 0.34, k) * pour));
    soft.addColorStop(1, L.shade('#8fded4', 0));
    g.fillStyle = soft;
    g.beginPath();
    g.arc(0, 0, rx, 0, 7);
    g.fill();
    g.restore();
  }
  // One streak's way out: along the flat, through the gap, and spreading beyond it.
  for (let i = 0; i < 54; i++) {
    const a = hash01(i * 3.9) * 2 - 1;
    const x0 = clamp(GUTTER.x + a * 0.55, 0.03, 0.97);
    const d0 = clamp(waterline(x0, v) + 0.03 + 0.06 * hash01(i * 2.2), 0, RIM.from - 0.03);
    const at = (u: number) => {
      if (u < 0.5) {
        const k = u / 0.5;
        return { x: lerp(x0, GUTTER.x + a * GUTTER.half * 0.75, k * k * (3 - 2 * k)), y: yOf(lerp(d0, RIM.from + 0.01, k)) };
      }
      const k = (u - 0.5) / 0.5;
      return { x: GUTTER.x + a * lerp(GUTTER.half * 0.75, PLUME.rx, k * k), y: yOf(lerp(RIM.from + 0.01, PLUME.d + PLUME.rd * 1.2, k)) };
    };
    const run = (hash01(i * 6.7) + t * (0.2 + 0.08 * hash01(i))) % 1;
    const long = run < 0.5 ? 0.09 : 0.05;
    const b = at(run), m = at(Math.min(1, run + long / 2)), e = at(Math.min(1, run + long));
    const fast = smooth(0.3, 0.48, run) * (1 - smooth(0.52, 0.72, run));
    g.strokeStyle = `rgba(255,255,255,${lit * (0.38 + 0.4 * fast) * Math.min(1, run * 6, Math.max(0, 0.86 - run) * 3)})`;
    g.lineWidth = Math.max(1, W * (0.0034 + 0.002 * fast));
    g.beginPath();
    g.moveTo(b.x * W, b.y * H);
    g.quadraticCurveTo(m.x * W, m.y * H, e.x * W, e.y * H);
    g.stroke();
  }
  // the white heart of it, in the gap
  for (let i = 0; i < 30; i++) {
    const run = (hash01(i * 5.1) + t * 0.42) % 1;
    const y = yOf(lerp(RIM.from - 0.01, RIM.to + 0.06, run));
    const wide = GUTTER.half * lerp(0.8, 1.35, run);
    g.fillStyle = `rgba(255,255,255,${0.7 * lit * Math.sin(Math.PI * run)})`;
    g.beginPath();
    g.ellipse((GUTTER.x + (hash01(i * 3.3) * 2 - 1) * wide) * W, y * H, W * 0.017 * (0.8 + 0.3 * Math.sin(t * 4 + i * 2)), W * 0.0055, 0, 0, 7);
    g.fill();
  }
}

function drawCreature(p: P, c: Creature): void {
  const { g, W, H, L, t } = p;
  const s = c.size * W;
  const body = L.shade(c.body), accent = L.shade(c.accent);
  const seed = c.x * 40;
  g.save();
  g.translate(c.x * W, c.y * H);
  g.fillStyle = 'rgba(20,30,30,0.28)';
  g.beginPath();
  g.ellipse(0, s * 0.14, s * 0.5, s * 0.14, 0, 0, 7);
  g.fill();
  switch (c.draw) {
    case 'star':
      g.scale(1, 0.62);
      g.rotate(0.3);
      g.strokeStyle = body;
      g.lineCap = 'round';
      g.lineWidth = s * 0.17;
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(Math.cos(a + 0.15) * s * 0.25, Math.sin(a + 0.15) * s * 0.25, Math.cos(a) * s * 0.46, Math.sin(a) * s * 0.46);
        g.stroke();
      }
      g.fillStyle = accent;
      g.beginPath();
      g.arc(0, 0, s * 0.07, 0, 7);
      g.fill();
      break;
    case 'clam': {
      // A wavy blue mouth between two fluted shells, opening and closing a little.
      const open = 0.1 + 0.025 * Math.sin(t * 0.8);
      g.fillStyle = body;
      g.beginPath();
      g.ellipse(0, 0, s * 0.5, s * 0.27, 0, 0, 7);
      g.fill();
      g.fillStyle = accent;
      g.beginPath();
      for (let i = 0; i <= 24; i++) g.lineTo(lerp(-0.44, 0.44, i / 24) * s, (-open - 0.035 * Math.sin(i * 1.6)) * s * Math.sin((Math.PI * i) / 24));
      for (let i = 24; i >= 0; i--) g.lineTo(lerp(-0.44, 0.44, i / 24) * s, (open + 0.035 * Math.sin(i * 1.6)) * s * Math.sin((Math.PI * i) / 24));
      g.fill();
      break;
    }
    case 'cucumber':
      g.rotate(-0.12);
      g.fillStyle = body;
      g.beginPath();
      g.ellipse(0, 0, s * 0.5 + s * 0.02 * Math.sin(t * 0.7), s * 0.13, 0, 0, 7);
      g.fill();
      g.fillStyle = accent;
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        g.arc(lerp(-0.4, 0.4, i / 8) * s, (i % 2 ? -0.05 : 0.02) * s, s * 0.022, 0, 7);
        g.fill();
      }
      break;
    default:
      // The game's own shapes, a little life in them.
      if (c.draw === 'shark') g.translate(Math.sin(t * 0.25 + seed) * s * 0.25, 0);
      if (c.draw === 'crab') g.translate(Math.sign(Math.sin(t * 0.5)) * Math.min(1, Math.abs(Math.sin(t * 0.5)) * 6) * s * 0.12, 0);
      g.rotate(Math.sin(t * 0.8 + seed) * 0.05);
      g.scale(s, s * (c.draw === 'shark' ? 0.9 : 0.75));
      drawShape(g, c.draw, { fill: body, accent });
  }
  g.restore();
}
