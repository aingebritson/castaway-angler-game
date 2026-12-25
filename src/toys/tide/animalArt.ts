/**
 * The twelve pool animals, drawn in code (decisions entry 145): in the water, and again on the notebook's page. Each
 * is drawn one unit long, centred on 0,0 and facing left, in plain daylight colours; the pool puts its own light on.
 */
import { lerp } from '../../sim/rng';
import { hash01 } from '../../scenes/light';
import { ease } from './pool';

type G = CanvasRenderingContext2D;
type Pt = [number, number];

export interface Pose {
  /** Seconds, for whatever keeps moving. */
  t: number;
  /** How far out of hiding, 0..1. */
  out: number;
  /** The rock around it, for the one that passes for a rock. */
  rock?: string[];
}

const TAU = Math.PI * 2;

function oval(g: G, x: number, y: number, rx: number, ry: number, c: string, rot = 0): void {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
  g.fill();
}

function line(g: G, pts: Pt[], w: number, c: string): void {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  g.lineTo(...pts[pts.length - 1]);
  g.stroke();
}

/** A curve that starts at a point, heads off at an angle and bends as it goes. */
function curl(x: number, y: number, angle: number, length: number, bend: (u: number) => number, n = 14): Pt[] {
  const pts: Pt[] = [[x, y]];
  for (let i = 1; i <= n; i++) {
    const a = angle + bend(i / n);
    x += (Math.cos(a) * length) / n;
    y += (Math.sin(a) * length) / n;
    pts.push([x, y]);
  }
  return pts;
}

/** A shape along a curve, `wide(u)` thick at each point. */
function tube(g: G, pts: Pt[], wide: (u: number) => number, c: string): void {
  const n = pts.length - 1, a: Pt[] = [], b: Pt[] = [];
  pts.forEach(([x, y], i) => {
    const [x0, y0] = pts[Math.max(0, i - 1)], [x1, y1] = pts[Math.min(n, i + 1)];
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, w = wide(i / n) / 2;
    a.push([x - ((y1 - y0) / l) * w, y + ((x1 - x0) / l) * w]);
    b.push([x + ((y1 - y0) / l) * w, y - ((x1 - x0) / l) * w]);
  });
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(...a[0]);
  for (const p of a) g.lineTo(...p);
  for (const p of b.reverse()) g.lineTo(...p);
  g.closePath();
  g.fill();
  oval(g, ...pts[0], wide(0) / 2, wide(0) / 2, c);
  oval(g, ...pts[n], wide(1) / 2, wide(1) / 2, c);
}

const at = (pts: Pt[], u: number): Pt => {
  const k = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k));
  return [lerp(pts[i][0], pts[i + 1][0], k - i), lerp(pts[i][1], pts[i + 1][1], k - i)];
};

function eye(g: G, x: number, y: number, r: number, iris = '#e8c65a'): void {
  oval(g, x, y, r, r, '#1b1a20');
  oval(g, x, y, r * 0.78, r * 0.78, iris);
  oval(g, x, y, r * 0.42, r * 0.42, '#131218');
  oval(g, x - r * 0.28, y - r * 0.3, r * 0.2, r * 0.2, '#ffffff');
}

const ART: Record<string, (g: G, p: Pose) => void> = {
  // A fat dark sausage dusted with sand, bare in round patches down its back.
  lollyfish(g, { t }) {
    const pts: Pt[] = Array.from({ length: 13 }, (_, i) => [-0.44 + (0.88 * i) / 12, 0.045 * Math.sin(i * 0.55 + 0.6) - 0.01]);
    const w = (u: number) => 0.235 * Math.pow(Math.sin(Math.PI * (0.07 + 0.86 * u)), 0.45) * (1 + 0.02 * Math.sin(t * 0.6 + u * 5));
    tube(g, pts, w, '#231a1a');
    tube(g, pts.map(([x, y]) => [x, y - 0.014]), (u) => w(u) * 0.86, '#3b2c2b');
    for (let i = 0; i < 90; i++) {
      const u = 0.05 + 0.9 * hash01(i * 3.3), [x, y] = at(pts, u), v = (hash01(i * 7.7) - 0.5) * w(u) * 0.86;
      oval(g, x, y + v, 0.014 + 0.012 * hash01(i), 0.009, i % 3 ? '#d8c596' : '#bfa877');
    }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const [x, y] = at(pts, 0.13 + i * 0.148);
      oval(g, x + (s > 0 ? 0.03 : 0), y + s * 0.036 - 0.012, 0.027, 0.02, '#2a1f1f');
      oval(g, x - 0.007 + (s > 0 ? 0.03 : 0), y + s * 0.036 - 0.018, 0.009, 0.006, '#75605c');
    }
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i - 3) * 0.32, r = 0.05 + 0.012 * Math.sin(t * 1.3 + i * 1.7);
      oval(g, -0.45 + Math.cos(a) * r, 0.018 + Math.sin(a) * r, 0.016, 0.012, '#141012');
    }
  },

  // Deep and flat-sided, with a blue-lined band through the eye.
  triggerfish(g, { t }) {
    const beat = Math.sin(t * 7), body = () => {
      g.beginPath();
      g.moveTo(-0.48, 0.03);
      g.quadraticCurveTo(-0.22, -0.24, 0.06, -0.22);
      g.quadraticCurveTo(0.24, -0.17, 0.33, -0.045);
      g.lineTo(0.33, 0.045);
      g.quadraticCurveTo(0.2, 0.2, 0.04, 0.23);
      g.quadraticCurveTo(-0.26, 0.2, -0.48, 0.07);
      g.closePath();
    };
    const fin = (y: number, s: number) => {
      g.fillStyle = 'rgba(214,226,214,0.85)';
      g.beginPath();
      g.moveTo(0.05, y * 0.92);
      g.quadraticCurveTo(0.17 + 0.02 * beat * s, y * 1.75, 0.29 + 0.03 * beat * s, y * 1.05);
      g.lineTo(0.28, y * 0.42);
      g.fill();
    };
    fin(-0.21, 1);
    fin(0.22, -1);
    g.fillStyle = '#d9a660';
    g.beginPath();
    g.moveTo(0.31, -0.04);
    g.quadraticCurveTo(0.42, -0.12, 0.49, -0.13 + 0.015 * beat);
    g.quadraticCurveTo(0.445, 0, 0.49, 0.13 + 0.015 * beat);
    g.quadraticCurveTo(0.42, 0.12, 0.31, 0.04);
    g.fill();
    g.save();
    body();
    g.fillStyle = '#f3ecda';
    g.fill();
    g.clip();
    oval(g, 0, -0.2, 0.5, 0.17, '#b98d58');
    oval(g, -0.02, -0.17, 0.42, 0.1, '#a67a48');
    // the black band from the eye down to the back fin, and the slanting bars behind it
    line(g, [[-0.16, -0.18], [-0.06, 0.02], [0.13, 0.12], [0.24, 0.16]], 0.13, '#2a211f');
    for (let i = 0; i < 4; i++) line(g, [[0.04 + i * 0.06, 0.06 + i * 0.006], [-0.04 + i * 0.06, 0.25]], 0.026, '#fbf7ea');
    for (const k of [0, 1, 2]) line(g, [[-0.205 + k * 0.034, -0.2], [-0.185 + k * 0.034, -0.06]], 0.011, k === 1 ? '#1d2c55' : '#3f8fe0');
    line(g, [[-0.5, 0.055], [-0.36, 0.055], [-0.2, 0.13]], 0.02, '#e2b52c');
    line(g, [[-0.49, 0.085], [-0.36, 0.09], [-0.22, 0.17]], 0.012, '#3f8fe0');
    oval(g, -0.46, 0.048, 0.035, 0.02, '#e9b93a');
    line(g, [[0.25, -0.02], [0.33, -0.015]], 0.012, '#2a211f');
    line(g, [[0.25, 0.02], [0.33, 0.02]], 0.012, '#2a211f');
    g.restore();
    eye(g, -0.17, -0.1, 0.034, '#d98a2c');
    line(g, [[-0.04, 0.045], [0.01, 0.03 + 0.03 * Math.sin(t * 5)], [0.035, 0.06]], 0.03, 'rgba(245,235,205,0.9)');
  },

  // Gold netting over white tents, and a striped snout feeling the water ahead.
  cone(g, { t, out }) {
    const k = ease(out * 1.4);
    line(g, curl(-0.36, 0.03, Math.PI + 0.25, 0.17 * k, (u) => -0.9 * u + 0.35 * Math.sin(t * 1.1) * u), 0.06, '#f2ede2');
    line(g, curl(-0.36, 0.03, Math.PI + 0.25, 0.14 * k, (u) => -0.9 * u + 0.35 * Math.sin(t * 1.1) * u).slice(-5), 0.06, '#c8402f');
    oval(g, -0.02, 0.15, 0.33 * k, 0.055, '#e9dfc9');
    const shell = () => {
      g.beginPath();
      g.moveTo(-0.42, 0.03);
      g.quadraticCurveTo(-0.1, -0.2, 0.2, -0.2);
      g.quadraticCurveTo(0.36, -0.16, 0.47, -0.02);
      g.quadraticCurveTo(0.36, 0.14, 0.22, 0.18);
      g.quadraticCurveTo(-0.1, 0.18, -0.42, 0.06);
      g.closePath();
    };
    g.save();
    shell();
    g.fillStyle = '#c98a34';
    g.fill();
    g.clip();
    for (let r = 0; r < 8; r++) for (let c = 0; c < 17; c++) {
      const x = -0.42 + c * 0.054 + (r % 2) * 0.027, y = -0.21 + r * 0.055, s = 0.018 + 0.02 * hash01(r * 17 + c);
      g.fillStyle = '#fbf6e6';
      g.beginPath();
      g.moveTo(x - s, y);
      g.lineTo(x + s, y - s * 0.95);
      g.lineTo(x + s, y + s * 0.95);
      g.closePath();
      g.fill();
      g.strokeStyle = '#6b3d1b';
      g.lineWidth = 0.007;
      g.stroke();
    }
    for (const x of [-0.12, 0.12]) line(g, [[x, -0.2], [x + 0.03, 0], [x, 0.2]], 0.03, 'rgba(120,68,26,0.45)');
    oval(g, -0.02, 0.17, 0.5, 0.08, 'rgba(70,40,20,0.28)');
    oval(g, 0, -0.13, 0.26, 0.022, 'rgba(255,255,255,0.4)');
    g.restore();
    for (let i = 0; i < 3; i++) line(g, [[0.24 + i * 0.07, -0.18 + i * 0.045], [0.3 + i * 0.06, -0.01], [0.25 + i * 0.07, 0.16 - i * 0.045]], 0.01, '#7b4a22');
    if (k > 0.5) for (const s of [-1, 1]) oval(g, -0.38, 0.03 + s * 0.045, 0.013, 0.013, '#26201c');
  },

  // Two fluted shells with a wavy blue lip between them.
  clam(g, { t, out }) {
    const open = lerp(0.028, 0.15, ease(out)) * (1 + 0.04 * Math.sin(t * 0.8));
    const wave = (u: number, amp: number) => amp * Math.sin(u * Math.PI * 7);
    const half = (s: number) => {
      g.beginPath();
      for (let i = 0; i <= 60; i++) { const u = i / 60; g.lineTo(lerp(-0.5, 0.5, u), s * (0.27 * Math.pow(Math.sin(Math.PI * u), 0.6) + Math.abs(wave(u, 0.03)))); }
      g.lineTo(0.5, 0);
      g.closePath();
    };
    for (const s of [-1, 1]) {
      half(s);
      g.fillStyle = s < 0 ? '#e2d8c2' : '#cbbfa6';
      g.fill();
      for (let i = 0; i < 7; i++) {
        const u = (i + 0.5) / 7, x = lerp(-0.47, 0.47, u);
        line(g, [[x, s * 0.29 * Math.pow(Math.sin(Math.PI * u), 0.6)], [x * 0.82, s * 0.05]], 0.02, 'rgba(120,102,78,0.35)');
        line(g, [[x * 0.94 - 0.02, s * 0.22 * Math.sin(Math.PI * u)], [x * 0.78 - 0.02, s * 0.1]], 0.014, 'rgba(255,255,255,0.4)');
      }
    }
    const lip = (k: number, c: string) => {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i <= 60; i++) { const u = i / 60; g.lineTo(lerp(-0.46, 0.46, u), (-open * Math.pow(Math.sin(Math.PI * u), 0.7) + wave(u, 0.022)) * k); }
      for (let i = 60; i >= 0; i--) { const u = i / 60; g.lineTo(lerp(-0.46, 0.46, u), (open * Math.pow(Math.sin(Math.PI * u), 0.7) + wave(u, 0.022)) * k); }
      g.fill();
    };
    lip(1.12, '#5a4a3c');
    lip(1, '#1f56c4');
    if (out > 0.3) {
      g.globalAlpha *= ease((out - 0.3) / 0.5);
      lip(0.72, '#2b86d8');
      for (let i = 0; i < 26; i++) {
        const u = 0.08 + 0.84 * hash01(i * 2.9), v = (hash01(i * 5.3) - 0.5) * 1.7;
        oval(g, lerp(-0.46, 0.46, u), v * open * Math.pow(Math.sin(Math.PI * u), 0.7) + wave(u, 0.02), 0.013, 0.009, i % 3 ? '#7fe3c4' : '#d8f08a');
      }
      line(g, Array.from({ length: 13 }, (_, i): Pt => [lerp(-0.36, 0.3, i / 12), 0.012 * Math.sin(i * 1.4)]), 0.016, '#0d2a63');
      oval(g, 0.26, 0, 0.035, 0.024, '#0d2a63');
    }
  },

  // Red legs and claws with white spots, under somebody else's shell.
  hermit(g, { t, out }) {
    const k = ease(out), step = Math.sin(t * 2.4) * 0.05 * k, red = '#d2492c', dark = '#9c2c1d';
    const spots = (pts: Pt[], n: number) => { for (let i = 1; i <= n; i++) { const [x, y] = at(pts, i / (n + 1)); oval(g, x, y, 0.013, 0.012, '#fff4e8'); } };
    if (k > 0.02) {
      g.save();
      g.translate(0.1 * (1 - k), -0.05 * (1 - k));
      g.scale(k, k);
      for (const [i, a] of [2.2, 1.85, 1.45].entries()) {
        const leg: Pt[] = [[-0.12 + i * 0.07, 0.1], [-0.2 + i * 0.12 + Math.cos(a) * 0.12 + step * (i % 2 ? 1 : -1), 0.17], [-0.25 + i * 0.13 + Math.cos(a) * 0.2 + step * (i % 2 ? 1 : -1), 0.31]];
        line(g, leg, 0.055, dark);
        line(g, leg, 0.036, red);
        spots(leg, 3);
      }
      for (const [x, y, s] of [[-0.36, 0.17, 1], [-0.3, 0.05, 0.8]] as const) {
        line(g, [[-0.12, 0.08], [x + 0.1, y - 0.03], [x, y]], 0.08 * s, dark);
        oval(g, x - 0.03, y + 0.005, 0.1 * s, 0.065 * s, dark, -0.3);
        oval(g, x - 0.03, y, 0.088 * s, 0.052 * s, red, -0.3);
        line(g, [[x - 0.15 * s, y + 0.045 * s], [x - 0.06 * s, y + 0.02 * s]], 0.012, '#4a1510');
        for (let i = 0; i < 5; i++) oval(g, x - 0.08 * s + i * 0.027, y - 0.015 + 0.03 * hash01(i * 3 + s), 0.01, 0.009, '#fff4e8');
      }
      for (const [x, d] of [[-0.2, 0], [-0.13, 0.4]] as const) {
        line(g, [[x + 0.02, 0.02], [x - 0.01, -0.06], [x - 0.03 + 0.008 * Math.sin(t + d), -0.12]], 0.022, '#e77a45');
        oval(g, x - 0.032 + 0.008 * Math.sin(t + d), -0.13, 0.02, 0.022, '#17202a');
        oval(g, x - 0.04 + 0.008 * Math.sin(t + d), -0.138, 0.006, 0.006, '#ffffff');
      }
      for (const s of [0, 1]) line(g, curl(-0.19, -0.02, Math.PI + 0.45 + s * 0.3, 0.3, (u) => 0.5 * u * Math.sin(t * 1.7 + s * 2)), 0.008, '#e9a06a');
      g.restore();
    }
    // the shell
    const whorls: [number, number, number, number][] = [[0.1, 0, 0.27, 0.23], [0.24, -0.09, 0.19, 0.16], [0.345, -0.155, 0.12, 0.1], [0.415, -0.2, 0.065, 0.055]];
    for (const [x, y, rx, ry] of [...whorls].reverse()) {
      oval(g, x, y, rx, ry, '#6d4a35', -0.5);
      oval(g, x - 0.01, y - 0.014, rx * 0.93, ry * 0.92, '#a97b56', -0.5);
      oval(g, x - 0.03, y - 0.05 * (ry / 0.23), rx * 0.66, ry * 0.5, '#cfa67c', -0.5);
    }
    for (let i = 0; i < 9; i++) oval(g, -0.06 + 0.04 * i, -0.06 + 0.1 * hash01(i * 4.1), 0.022, 0.012, 'rgba(240,222,190,0.6)', -0.5);
    oval(g, -0.075, 0.075, 0.105, 0.09, '#4b3022', 0.4);
    oval(g, -0.08, 0.078, 0.078, 0.066, k > 0.15 ? '#5d2418' : '#2a1a14', 0.4);
  },

  // A small disc with five long spiny arms, most of it still under the rock.
  brittle(g, { t, out }) {
    const k = ease(out);
    for (let i = 0; i < 5; i++) {
      const a = 1.57 + (i - 2) * 0.62, l = (0.5 + 0.1 * hash01(i * 3 + 1)) * lerp(0.3, 1, k) * (i === 2 ? 0.8 : 1);
      const pts = curl(Math.cos(a) * 0.05, -0.13 + Math.sin(a) * 0.05, a, l, (u) => u * (1.0 * Math.sin(t * 0.9 + i * 1.9) + (i - 2) * -0.35) + 0.3 * Math.sin(u * 7 + t * 1.6 + i), 20);
      for (let j = 1; j < 20; j++) {
        const [x, y] = pts[j], [x0, y0] = pts[j - 1], n = Math.atan2(y - y0, x - x0), s = 0.044 * (1 - (0.6 * j) / 20);
        line(g, [[x + Math.cos(n + 1.3) * s, y + Math.sin(n + 1.3) * s], [x + Math.cos(n - 1.3) * s, y + Math.sin(n - 1.3) * s]], 0.007, '#8b7a66');
      }
      tube(g, pts, (u) => 0.05 * (1 - 0.72 * u), '#4a3a35');
      for (let j = 1; j < 20; j += 2) { const [x, y] = pts[j]; oval(g, x, y, 0.018 * (1 - (0.5 * j) / 20), 0.018 * (1 - (0.5 * j) / 20), '#d9c4a0'); }
    }
    oval(g, 0, -0.13, 0.08, 0.066, '#3d2f2d');
    oval(g, 0, -0.137, 0.064, 0.05, '#6b554b');
    for (let i = 0; i < 5; i++) oval(g, Math.cos(1.57 + i * 1.257) * 0.034, -0.137 + Math.sin(1.57 + i * 1.257) * 0.027, 0.012, 0.01, '#d9c4a0');
  },

  // A bag of a head, eyes held high, and arms going everywhere, with a change of colour running over it.
  octopus(g, { t, out }) {
    const k = ease(out), flush = 0.5 + 0.5 * Math.sin(t * 0.55), tone = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], flush))).join(',')})`;
    const body = tone([142, 78, 58], [173, 128, 92]), dark = tone([98, 48, 38], [118, 80, 58]), pale = tone([190, 122, 92], [226, 194, 152]);
    const arms = [2.95, 2.5, 2.1, 1.75, 1.4, 1.05, 0.6, 0.2].map((a, i) => ({
      i, pts: curl(-0.02 + Math.cos(a) * 0.07, 0.05 + Math.sin(a) * 0.035, a, (0.4 + 0.1 * hash01(i * 5)) * lerp(0.35, 1, k), (u) => u * u * (i < 4 ? -2.6 : 2.6) * (0.7 + 0.5 * hash01(i * 2)) + 0.5 * u * Math.sin(t * 0.8 + i * 1.3), 18),
    }));
    for (const { i, pts } of arms) {
      tube(g, pts, (u) => 0.082 * (1 - 0.86 * u), dark);
      tube(g, pts.map(([x, y]) => [x, y - 0.008]), (u) => 0.062 * (1 - 0.86 * u), i % 2 ? body : tone([152, 86, 64], [186, 142, 104]));
      for (let j = 3; j < 16; j += 2) oval(g, pts[j][0], pts[j][1] + 0.014, 0.011 * (1 - j / 22), 0.009 * (1 - j / 22), pale);
    }
    // the head, tipped back, breathing
    const puff = 1 + 0.035 * Math.sin(t * 1.5);
    oval(g, 0.12, -0.1, 0.2 * puff, 0.15 * puff, dark, -0.42);
    oval(g, 0.115, -0.112, 0.183 * puff, 0.133 * puff, body, -0.42);
    oval(g, -0.02, 0, 0.12, 0.085, dark);
    oval(g, -0.02, -0.01, 0.108, 0.076, body);
    for (let i = 0; i < 18; i++) {
      const a = hash01(i * 4.7) * TAU, r = Math.sqrt(hash01(i * 2.3));
      oval(g, 0.12 + Math.cos(a) * r * 0.15, -0.112 + Math.sin(a) * r * 0.1, 0.012 + 0.012 * hash01(i), 0.01, i % 2 ? pale : dark);
    }
    for (const [x, y] of [[-0.075, -0.075], [0.025, -0.065]]) {
      oval(g, x, y + 0.012, 0.044, 0.044, dark);
      oval(g, x, y, 0.038, 0.036, pale);
      oval(g, x, y - 0.002, 0.026, 0.02, '#f4e6b8');
      oval(g, x, y - 0.002, 0.019, 0.0065, '#16131a');
    }
  },

  // Long and slim, spotted all over, with one great ringed spot behind the fin, walking.
  epaulette(g, { t }) {
    const spine: Pt[] = Array.from({ length: 27 }, (_, i) => { const u = i / 26; return [-0.47 + 0.97 * u, 0.05 * u * u * Math.sin(t * 1.5 - u * 5.5) + 0.01]; });
    const wide = (u: number) => (u < 0.1 ? lerp(0.075, 0.125, Math.sqrt(u / 0.1)) : lerp(0.125, 0.018, Math.pow((u - 0.1) / 0.9, 0.85)));
    const paddle = (u: number, s: number, phase: number, l: number) => {
      const [x, y] = at(spine, u), swing = 0.5 * Math.sin(t * 1.5 + phase);
      const pts = curl(x, y + s * wide(u) * 0.32, s * (1.0 + 0.4 * swing), l, () => 0, 6);
      tube(g, pts, (v) => 0.075 * Math.sin(Math.PI * (0.25 + 0.6 * v)), '#8f6f4b');
      tube(g, pts.map(([a, b]) => [a - 0.004, b - 0.006]), (v) => 0.056 * Math.sin(Math.PI * (0.25 + 0.6 * v)), '#c7a273');
    };
    paddle(0.19, -1, 0, 0.11);
    paddle(0.43, -1, 3.1, 0.085);
    paddle(0.19, 1, 3.1, 0.12);
    paddle(0.43, 1, 0, 0.09);
    // the tail's own fin, low and long
    g.fillStyle = '#a07f58';
    g.beginPath();
    g.moveTo(...at(spine, 0.8));
    g.lineTo(at(spine, 1)[0] + 0.01, at(spine, 1)[1] - 0.012);
    g.lineTo(at(spine, 0.97)[0], at(spine, 0.97)[1] + 0.042);
    g.lineTo(at(spine, 0.84)[0], at(spine, 0.84)[1] + 0.03);
    g.fill();
    tube(g, spine, wide, '#8f6f4b');
    tube(g, spine.map(([x, y]) => [x, y - 0.006]), (u) => wide(u) * 0.87, '#cba676');
    tube(g, spine.slice(1, 20).map(([x, y]) => [x, y - 0.018]), (u) => 0.035 * (1 - u), '#dfc197');
    for (const u of [0.54, 0.7]) {
      const [x, y] = at(spine, u);
      g.fillStyle = '#a98657';
      g.beginPath();
      g.moveTo(x - 0.035, y - 0.02);
      g.quadraticCurveTo(x + 0.02, y - 0.095, x + 0.05, y - 0.075);
      g.lineTo(x + 0.03, y - 0.01);
      g.fill();
    }
    for (let i = 0; i < 62; i++) {
      const u = 0.06 + 0.9 * hash01(i * 3.1), [x, y] = at(spine, u);
      if (Math.abs(u - 0.27) < 0.05) continue;
      oval(g, x, y + (hash01(i * 6.7) - 0.5) * wide(u) * 0.8, 0.0105 - 0.004 * u, 0.009 - 0.003 * u, '#5a3f27');
    }
    const [ox, oy] = at(spine, 0.27);
    oval(g, ox, oy + 0.004, 0.04, 0.036, '#fbf2dc');
    oval(g, ox, oy + 0.004, 0.03, 0.027, '#17120f');
    for (const s of [-1, 1]) oval(g, -0.41, 0.01 + s * 0.026, 0.011, 0.009, '#17120f');
    line(g, [[-0.468, -0.004], [-0.473, 0.012], [-0.468, 0.026]], 0.006, '#6b4e33');
  },

  // A lump among lumps: the same colours as the rocks, a turned-down mouth and two small eyes.
  stonefish(g, { t, rock = ['#8a6f5c', '#a5876c', '#6b5547'] }) {
    const [mid, lit, dark] = rock, breath = 1 + 0.012 * Math.sin(t * 0.9);
    oval(g, 0.02, 0.17, 0.5, 0.085, 'rgba(20,24,28,0.35)');
    for (const [x, y, rx, ry] of [[0.02, 0.03, 0.44, 0.2], [-0.2, 0.02, 0.27, 0.21], [0.2, 0.02, 0.24, 0.17], [0.42, 0.08, 0.1, 0.085], [-0.05, -0.08, 0.2, 0.14]]) oval(g, x, y, rx * breath, ry * breath, dark);
    for (const [x, y, rx, ry] of [[0.02, 0, 0.4, 0.165], [-0.2, -0.015, 0.235, 0.175], [0.19, -0.01, 0.2, 0.13], [-0.05, -0.11, 0.165, 0.1]]) oval(g, x, y, rx * breath, ry * breath, mid);
    for (let i = 0; i < 9; i++) oval(g, -0.24 + i * 0.065, -0.17 + 0.035 * Math.abs(i - 3), 0.026, 0.05, i % 2 ? dark : mid, (i - 4) * 0.12);
    for (let i = 0; i < 40; i++) {
      const a = hash01(i * 3.7) * TAU, r = Math.sqrt(hash01(i * 9.1));
      oval(g, 0.01 + Math.cos(a) * r * 0.36, 0.01 + Math.sin(a) * r * 0.15, 0.015 + 0.02 * hash01(i * 2), 0.011 + 0.01 * hash01(i), [lit, dark, '#a2586a', '#8f9a62', lit][i % 5]);
    }
    // the front fin, fanned like a frill of weed
    for (let i = 0; i < 6; i++) oval(g, -0.02 + i * 0.045, 0.13 + 0.012 * (i % 2), 0.03, 0.055, i % 2 ? '#b9836a' : mid, -0.3 + i * 0.1);
    // the face
    line(g, [[-0.42, 0.1], [-0.36, 0.0], [-0.27, 0.02], [-0.22, 0.09]], 0.034, '#3a2a28');
    line(g, [[-0.41, 0.09], [-0.355, 0.0], [-0.275, 0.018], [-0.235, 0.07]], 0.01, '#d6a596');
    const shut = Math.sin(t * 0.7) > 0.985;
    for (const [x, y] of [[-0.33, -0.09], [-0.2, -0.105]]) {
      oval(g, x, y + 0.01, 0.036, 0.034, dark);
      if (!shut) { oval(g, x, y, 0.021, 0.02, '#c9b25a'); oval(g, x, y, 0.01, 0.012, '#15120f'); }
    }
  },

  // Five plump arms, all the blue there is.
  star(g, { t }) {
    g.save();
    g.scale(1, 0.84);
    g.rotate(0.35 + 0.05 * Math.sin(t * 0.07));
    const arm = (i: number, dy: number) => curl(0, dy, (i * TAU) / 5 - 1.57, 0.46, (u) => 0.28 * u * Math.sin(i * 2.3 + 1) + 0.1 * u * Math.sin(t * 0.12 + i), 12);
    const wide = (u: number) => lerp(0.185, 0.115, u);
    for (let i = 0; i < 5; i++) tube(g, arm(i, 0.02), wide, '#1a3a86');
    for (let i = 0; i < 5; i++) tube(g, arm(i, 0), (u) => wide(u) * 0.93, '#2e62d0');
    for (let i = 0; i < 5; i++) tube(g, arm(i, -0.018), (u) => wide(u) * 0.36, '#5d8dec');
    for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) {
      const [x, y] = at(arm(i, 0), 0.12 + 0.1 * j);
      oval(g, x + (hash01(i * 9 + j) - 0.5) * 0.09, y + (hash01(i * 5 + j * 3) - 0.5) * 0.09, 0.009, 0.009, j % 2 ? '#1f4aa8' : '#86aef6');
    }
    oval(g, 0, 0, 0.022, 0.022, '#9fc0fa');
    g.restore();
  },

  // Green, red and blue, all eyes, coming up out of its hole.
  mantis(g, { t, out }) {
    const k = ease(out);
    const y = (u: number) => 0.05 - 0.05 * Math.sin(u * 2.4) + 0.006 * Math.sin(t * 1.4 + u * 5);
    // legs and paddles
    for (let i = 0; i < 6; i++) { const u = 0.38 + i * 0.09; line(g, [[-0.3 + u * 0.8, y(u) + 0.05], [-0.32 + u * 0.8 + 0.02 * Math.sin(t * 3 + i), y(u) + 0.15]], 0.026, i % 2 ? '#d94a2b' : '#ec7a35'); }
    // the back, in rings
    for (let i = 9; i >= 0; i--) {
      const u = i / 9, x = lerp(-0.13, 0.46, u), r = lerp(0.115, 0.085, u);
      oval(g, x, y(u), 0.052, r, '#26523a');
      oval(g, x - 0.006, y(u) - 0.01, 0.042, r * 0.9, i % 2 ? '#3f8a55' : '#5aa35c');
      oval(g, x - 0.01, y(u) - r * 0.45, 0.03, r * 0.24, '#a7cf74');
    }
    // the shield behind the head, spotted like a leopard
    oval(g, -0.16, 0.01, 0.145, 0.115, '#2a5a3c');
    oval(g, -0.165, 0, 0.13, 0.1, '#6aa75a');
    for (let i = 0; i < 9; i++) oval(g, -0.09 - 0.026 * (i % 3) + 0.03 * hash01(i), -0.035 + 0.034 * Math.floor(i / 3), 0.013, 0.012, i % 2 ? '#f6ead0' : '#5b2a1e');
    // the folded clubs
    const punch = Math.max(0, Math.sin(t * 0.45) - 0.985) * 6;
    for (const [dx, dy] of [[0, 0], [0.045, 0.022]]) {
      line(g, [[-0.2 + dx, 0.07 + dy], [-0.31 + dx - punch, 0.125 + dy], [-0.35 + dx - punch, 0.05 + dy]], 0.05, '#c23d25');
      oval(g, -0.345 + dx - punch, 0.05 + dy, 0.036, 0.045, '#f08a3c', 0.3);
      oval(g, -0.355 + dx - punch, 0.035 + dy, 0.012, 0.016, '#fbe0a8');
    }
    // the blue and red paddles by the face, and the feelers
    for (const s of [-1, 1]) {
      oval(g, -0.31, 0.01 + s * 0.055, 0.075, 0.026, '#d83a2a', s * 0.4 + 0.1 * Math.sin(t * 1.1));
      oval(g, -0.305, 0.01 + s * 0.055, 0.052, 0.013, '#3b78d8', s * 0.4 + 0.1 * Math.sin(t * 1.1));
      for (const q of [0, 1]) line(g, curl(-0.29, -0.01, Math.PI + s * (0.3 + q * 0.35), 0.24 * lerp(0.4, 1, k), (u) => 0.5 * u * Math.sin(t * 2.1 + q * 2 + s)), 0.008, '#e8603a');
    }
    // two eyes on stalks, each looking its own way
    for (const [x, s] of [[-0.265, 1], [-0.17, -1]] as const) {
      const r = 0.5 * Math.sin(t * 1.3 * (s > 0 ? 1 : 0.77) + s);
      line(g, [[x + 0.03, -0.06], [x + 0.01, -0.1], [x, -0.135]], 0.026, '#7fb35e');
      oval(g, x, -0.158, 0.05, 0.038, '#3a2a5c', r);
      oval(g, x, -0.16, 0.044, 0.032, '#b98fd8', r);
      line(g, [[x - 0.036 * Math.cos(r), -0.16 - 0.036 * Math.sin(r)], [x, -0.16], [x + 0.036 * Math.cos(r), -0.16 + 0.036 * Math.sin(r)]], 0.01, '#33204f');
      oval(g, x, -0.16, 0.008, 0.008, '#15101f');
    }
  },

  // Cream, with black snowflakes and yellow freckles, breathing through an open mouth.
  moray(g, { t, out }) {
    const k = ease(out), gape = 0.5 + 0.5 * Math.sin(t * 1.5);
    const pts = curl(0.36, -0.2, 2.45, lerp(0.42, 0.86, k), (u) => 0.95 * Math.sin(u * 3.1 + 0.35 * Math.sin(t * 0.5)) - 0.25 * u + 0.1 * Math.sin(t * 0.7) * u, 26);
    const wide = (u: number) => (u > 0.9 ? lerp(0.15, 0.08, (u - 0.9) / 0.1) : lerp(0.155, 0.15, u) + 0.02 * Math.sin(Math.PI * Math.max(0, (u - 0.62) / 0.3)));
    tube(g, pts.map(([x, y], i): Pt => [x + 0.012, y - 0.052 + 0.03 * (i / 26)]), (u) => 0.1 * (1 - u * u), '#b9ad8e');
    tube(g, pts, wide, '#a89c80');
    tube(g, pts.map(([x, y]) => [x - 0.004, y - 0.01]), (u) => wide(u) * 0.86, '#f3ecd8');
    for (let i = 0; i < 17; i++) {
      const u = 0.03 + 0.047 * i, [x, y] = at(pts, u), s = i % 2 ? 1 : -1;
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU + i;
        oval(g, x + Math.cos(a) * 0.02 + s * 0.006, y + s * 0.034 + Math.sin(a) * 0.017, 0.013 + 0.007 * hash01(i * 6 + j), 0.01, '#26211f');
      }
      oval(g, x + s * 0.006, y + s * 0.034, 0.011, 0.009, '#f0c93a');
    }
    // the head
    const [hx, hy] = at(pts, 0.985), [bx, by] = at(pts, 0.88), a = Math.atan2(hy - by, hx - bx);
    g.save();
    g.translate(hx, hy);
    g.rotate(a);
    oval(g, 0.018, 0.026 + 0.018 * gape, 0.075, 0.026, '#c9bc9c', 0.12 + 0.16 * gape);
    oval(g, 0.03, 0.012 + 0.008 * gape, 0.058, 0.008 + 0.012 * gape, '#6b2f33');
    oval(g, 0.012, -0.016, 0.088, 0.042, '#f3ecd8');
    for (const [x, y] of [[-0.03, -0.035], [0.02, -0.04], [-0.05, 0]]) oval(g, x, y, 0.012, 0.009, '#26211f');
    line(g, [[0.09, -0.028], [0.108, -0.04]], 0.013, '#f0b93a');
    oval(g, 0.045, -0.028, 0.017, 0.016, '#1a1613');
    oval(g, 0.045, -0.028, 0.0115, 0.011, '#f0a93a');
    oval(g, 0.046, -0.028, 0.006, 0.006, '#15110e');
    g.restore();
  },
};

/** Draw an animal centred on 0,0, `s` pixels long. */
export function drawAnimal(g: G, id: string, s: number, face: 1 | -1, pose: Pose): void {
  g.save();
  g.scale(s * face, s);
  ART[id](g, pose);
  g.restore();
}
