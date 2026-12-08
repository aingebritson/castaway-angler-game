/**
 * Placeholder scenes for Kachemak Bay: Homer on the Spit and its five fishing
 * spots. Cold green-grey water, snow on the mountains across the bay, spruce
 * on the bluffs. Real art replaces these (plan step 9).
 */
import { hash01 } from './light';
import { type P, type Painter, registerPainters, toolkit } from './painters';

const { sky, sea, patches, hills, poly, blob, rock } = toolkit;

const BAY = ['#3d5a63', '#46676d', '#527575', '#5e837c'];
const KENAI = ['#3f8f8a', '#4aa39a', '#57b2a6', '#66c0b1'];
const GRAVEL = '#8f8a80';

/** Mountains across the bay with snow on top, and a glacier tongue. */
function mountains(p: P, y: number, seed = 1): void {
  const { g, W, H, L } = p;
  const pts: number[][] = [[-0.05, y + 0.01]];
  for (let i = 0; i <= 12; i++) pts.push([i / 12, y - 0.07 - 0.09 * hash01(i * 2.3 + seed)]);
  pts.push([1.05, y + 0.01]);
  g.fillStyle = L.haze('#5d6b78', 0.35);
  poly(g, W, H, pts);
  g.fill();
  g.fillStyle = L.haze('#eef2f5', 0.3);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, top] = pts[i];
    poly(g, W, H, [[x - 0.03, top + 0.03], [x, top], [x + 0.03, top + 0.03]]);
    g.fill();
  }
  g.fillStyle = L.haze('#dfe8ee', 0.3);
  poly(g, W, H, [[0.62, y - 0.06], [0.66, y - 0.06], [0.7, y], [0.58, y]]);
  g.fill();
}

/** A dark line of spruce along a shore or bluff. */
function spruce(p: P, y: number, depth: number, seed = 1, color = '#24402f'): void {
  const { g, W, H, L } = p;
  g.fillStyle = L.haze(color, 0.2);
  for (let i = 0; i < 40; i++) {
    const x = i / 40 + 0.01 * hash01(i + seed);
    const h = depth * (0.6 + 0.4 * hash01(i * 3.1 + seed));
    poly(g, W, H, [[x - 0.012, y], [x, y - h], [x + 0.012, y]]);
    g.fill();
  }
}

/** A skiff's bow underfoot, aluminium grey. */
function skiffBow(p: P): void {
  const { g, W, H, L } = p;
  const y = Math.sin(p.t * 1.1) * 0.004;
  g.fillStyle = L.shade('#8c939a');
  poly(g, W, H, [[0.28, 1.02], [0.44, 0.93 + y], [0.5, 0.9 + y], [0.56, 0.93 + y], [0.72, 1.02]]);
  g.fill();
  g.fillStyle = L.shade('#a9b0b6');
  poly(g, W, H, [[0.35, 1.02], [0.46, 0.945 + y], [0.54, 0.945 + y], [0.65, 1.02]]);
  g.fill();
}

/** A drift boat's bow, varnished wood and green. */
function driftBow(p: P): void {
  const { g, W, H, L } = p;
  const y = Math.sin(p.t * 0.9) * 0.003;
  g.fillStyle = L.shade('#3f6a4a');
  poly(g, W, H, [[0.3, 1.02], [0.45, 0.92 + y], [0.5, 0.885 + y], [0.55, 0.92 + y], [0.7, 1.02]]);
  g.fill();
  g.fillStyle = L.shade('#a8784a');
  poly(g, W, H, [[0.37, 1.02], [0.47, 0.94 + y], [0.53, 0.94 + y], [0.63, 1.02]]);
  g.fill();
}

/** A boat in the harbour: a hull with a cabin and a mast. */
function boat(p: P, x: number, y: number, w: number, hull: string): void {
  const { g, W, H, L } = p;
  g.fillStyle = L.shade(hull);
  poly(g, W, H, [[x, y], [x + w, y], [x + w * 0.92, y + 0.025], [x + w * 0.05, y + 0.025]]);
  g.fill();
  g.fillStyle = L.shade('#eceae4');
  g.fillRect((x + w * 0.45) * W, (y - 0.03) * H, w * 0.3 * W, 0.03 * H);
  g.strokeStyle = L.shade('#3a3a3a');
  g.lineWidth = Math.max(1, W * 0.002);
  g.beginPath();
  g.moveTo((x + w * 0.35) * W, y * H);
  g.lineTo((x + w * 0.35) * W, (y - 0.09) * H);
  g.stroke();
}

const homer: Painter = {
  horizon: 0.34,
  water: BAY,
  paint(p) {
    const { g, W, H, L } = p;
    sky(p, this.horizon);
    mountains(p, this.horizon, 3);
    sea(p, this.horizon, 0.6, this.water);
    boat(p, 0.08, 0.45, 0.16, '#2f4f6f');
    boat(p, 0.3, 0.47, 0.13, '#b8452c');
    boat(p, 0.66, 0.46, 0.18, '#e6e2d6');
    // the Spit: gravel, boardwalk shacks, and the crane on the dock
    g.fillStyle = L.shade(GRAVEL);
    poly(g, W, H, [[-0.02, 0.6], [1.02, 0.58], [1.02, 1.02], [-0.02, 1.02]]);
    g.fill();
    const shacks: [number, string, string][] = [[0.04, '#c9a46a', '#6a3a2a'], [0.3, '#7fa3b8', '#3a3a3a'], [0.55, '#d9d2c0', '#8a2f2a'], [0.78, '#b86a3a', '#2f3a3a']];
    for (const [x, wall, roof] of shacks) {
      g.fillStyle = L.shade(wall);
      g.fillRect(x * W, 0.62 * H, 0.17 * W, 0.08 * H);
      g.fillStyle = L.shade(roof);
      poly(g, W, H, [[x - 0.01, 0.62], [x + 0.085, 0.58], [x + 0.18, 0.62]]);
      g.fill();
    }
    g.strokeStyle = L.shade('#c9a23a');
    g.lineWidth = Math.max(2, W * 0.006);
    g.beginPath();
    g.moveTo(0.95 * W, 0.6 * H);
    g.lineTo(0.95 * W, 0.4 * H);
    g.lineTo(0.84 * W, 0.42 * H);
    g.stroke();
    g.fillStyle = L.shade('#6a5a48');
    g.fillRect(-0.02 * W, 0.71 * H, 1.04 * W, 0.02 * H);
  },
};

const spit: Painter = {
  horizon: 0.32,
  water: BAY,
  paint(p) {
    const { g, W, H, L } = p;
    sky(p, this.horizon);
    mountains(p, this.horizon, 5);
    sea(p, this.horizon, 1, this.water);
    // harbour floats down the right, a lagoon mouth with armour rock on the left
    g.fillStyle = L.shade('#b9b4a8');
    for (let i = 0; i < 4; i++) g.fillRect((0.62 + i * 0.1) * W, (0.48 + i * 0.03) * H, 0.08 * W, 0.012 * H);
    boat(p, 0.7, 0.44, 0.14, '#2f4f6f');
    rock(p, [[0.0, 0.6], [0.06, 0.55], [0.18, 0.54], [0.26, 0.6]], '#4a4844', '#6a6660');
    patches(p, [[0.3, 0.7, 0.3, 0.03]], '#2a3a3a', 0.25);
  },
  front(p) {
    const { g, W, H, L } = p;
    g.fillStyle = L.shade(GRAVEL);
    poly(g, W, H, [[-0.02, 0.9], [0.5, 0.88], [1.02, 0.91], [1.02, 1.02], [-0.02, 1.02]]);
    g.fill();
  },
};

const bay: Painter = {
  horizon: 0.36,
  water: ['#2f4a55', '#38565f', '#426269', '#4d6e72'],
  paint(p) {
    const { g, W, H, L } = p;
    sky(p, this.horizon);
    mountains(p, this.horizon, 9);
    sea(p, this.horizon, 1, this.water);
    // the bluffs on the left, the pinnacle's rip in the middle, kelp on the right
    g.fillStyle = L.shade('#6d5a48');
    poly(g, W, H, [[-0.02, 0.3], [0.2, 0.32], [0.28, 0.4], [-0.02, 0.42]]);
    g.fill();
    spruce(p, 0.31, 0.03, 4);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(230,240,240,${0.15 + 0.2 * hash01(i)})`;
      g.fillRect((0.4 + 0.2 * hash01(i * 2.1)) * W, (0.5 + 0.03 * hash01(i * 3.3)) * H, W * 0.02, H * 0.002);
    }
    g.fillStyle = L.shade('#5a4a22', 0.6);
    for (let i = 0; i < 18; i++) {
      blob(g, W, H, [[0.8 + 0.18 * hash01(i), 0.6 + 0.3 * hash01(i * 7)], [0.83 + 0.18 * hash01(i), 0.61 + 0.3 * hash01(i * 7)], [0.81 + 0.18 * hash01(i), 0.62 + 0.3 * hash01(i * 7)]]);
      g.fill();
    }
  },
  front: skiffBow,
};

const kenai: Painter = {
  horizon: 0.3,
  water: KENAI,
  paint(p) {
    const { g, W, H, L, t } = p;
    sky(p, this.horizon);
    hills(p, [[0, 0.24], [0.3, 0.2], [0.65, 0.23], [1, 0.19]], '#3e5a4a', 0.35);
    spruce(p, this.horizon, 0.06, 8);
    sea(p, this.horizon, 1, this.water);
    // current lines and a boulder with water piling against it
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(255,255,255,${0.12 + 0.12 * (0.5 + 0.5 * Math.sin(t * 2 + i))})`;
      g.fillRect(hash01(i * 3.7) * W, (0.4 + 0.5 * hash01(i * 1.3)) * H, W * 0.04, H * 0.002);
    }
    rock(p, [[0.58, 0.56], [0.62, 0.52], [0.7, 0.515], [0.74, 0.56]], '#4a4a48', '#6a6a66');
    g.fillStyle = L.shade('#4f6a3a');
    poly(g, W, H, [[-0.02, 0.32], [0.12, 0.34], [0.06, 0.5], [-0.02, 0.55]]);
    g.fill();
  },
  front: driftBow,
};

const anchor: Painter = {
  horizon: 0.34,
  water: BAY,
  paint(p) {
    const { g, W, H, L } = p;
    sky(p, this.horizon);
    mountains(p, this.horizon, 13);
    sea(p, this.horizon, 1, this.water);
    // a river mouth cutting the beach on the right, tractors' launch on the left
    g.fillStyle = L.shade('#7a7468');
    poly(g, W, H, [[-0.02, 0.62], [0.55, 0.6], [0.6, 0.66], [-0.02, 0.7]]);
    g.fill();
    g.fillStyle = L.shade('#5a8a86');
    poly(g, W, H, [[0.58, 0.6], [1.02, 0.56], [1.02, 0.64], [0.62, 0.66]]);
    g.fill();
    g.fillStyle = L.shade('#6a5a3a');
    poly(g, W, H, [[0.7, 0.5], [1.02, 0.46], [1.02, 0.56], [0.74, 0.58]]);
    g.fill();
    spruce(p, 0.5, 0.05, 12);
  },
  front(p) {
    const { g, W, H, L } = p;
    g.fillStyle = L.shade('#8a8274');
    poly(g, W, H, [[-0.02, 0.9], [1.02, 0.88], [1.02, 1.02], [-0.02, 1.02]]);
    g.fill();
  },
};

const lake: Painter = {
  horizon: 0.36,
  water: ['#33505c', '#3b5c66', '#456870', '#4f747a'],
  paint(p) {
    const { g, W, H, L } = p;
    sky(p, this.horizon);
    hills(p, [[0, 0.3], [0.4, 0.27], [0.7, 0.3], [1, 0.28]], '#3a5546', 0.35);
    spruce(p, this.horizon, 0.05, 21);
    sea(p, this.horizon, 1, this.water);
    // in winter the ice covers it: a grey-white sheet with a hole and a bucket
    const iced = p.info.zones.includes('through-ice');
    if (iced) {
      g.fillStyle = L.shade('#d9e2e6');
      poly(g, W, H, [[-0.02, this.horizon], [1.02, this.horizon], [1.02, 1.02], [-0.02, 1.02]]);
      g.fill();
      g.fillStyle = L.shade('#2a3a40');
      g.beginPath();
      g.ellipse(0.5 * W, 0.78 * H, W * 0.05, H * 0.015, 0, 0, 7);
      g.fill();
    } else patches(p, [[0.5, 0.4, 0.6, 0.02]], '#1d2a28', 0.4);
  },
};

registerPainters({ homer, spit, bay, kenai, anchor, 'alaska-lake': lake });
