/**
 * The pool close up, looking down into it (decisions entry 145). The bottom and the rocks are painted once for each
 * look, on two sheets the width of the whole pool, and the animals are drawn between them, so a rock hides what is
 * under it. What tells you to hold still is the water: moving ruffles it, and it clears as you wait.
 */
import { type Light, type RGB, css, hash01, mix, rgb } from '../../scenes/light';
import { clamp, lerp } from '../../sim/rng';
import type { PoolId } from './animals';
import { drawAnimal } from './animalArt';
import { smooth } from './flat';
import { type PoolLook, type Resident, WIDE, ease } from './pool';

type G = CanvasRenderingContext2D;

interface Theme {
  /** The dry coral round the pool, the bottom, the water over it, and rock as middle, lit and dark. */
  shelf: string; floor: string; low: string; water: string; tint: number;
  rock: [string, string, string];
  fry: string;
  corals: number;
  weed: string;
}

const THEME: Record<PoolId, Theme> = {
  sand: { shelf: '#bfa67c', floor: '#f4e2b4', low: '#dcc48e', water: '#2fcfc4', tint: 0.22, rock: ['#8f7560', '#ab8e73', '#66513f'], fry: '#54808a', corals: 5, weed: '#6f8f4a' },
  coral: { shelf: '#b99a78', floor: '#e6cf9f', low: '#c4ab7c', water: '#17bcc6', tint: 0.27, rock: ['#96755f', '#b8927a', '#6c5041'], fry: '#2f63c4', corals: 15, weed: '#8a8f45' },
  deep: { shelf: '#a48f76', floor: '#a3b796', low: '#5f8a83', water: '#0a7f9c', tint: 0.38, rock: ['#667069', '#848f83', '#444f4d'], fry: '#e4c24e', corals: 7, weed: '#5b7d4c' },
  outer: { shelf: '#b08478', floor: '#f7ecd6', low: '#d8c3b4', water: '#00a4ea', tint: 0.3, rock: ['#a56c7c', '#c8929b', '#774b5c'], fry: '#f08a3c', corals: 18, weed: '#a2506a' },
};
const CORALS = ['#c98a5e', '#b5627a', '#cfa24e', '#8a7fae', '#c96f5c', '#8f9f5e', '#5f9fae'];
const hex = (c: RGB): string => `#${c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
const toward = (a: string, b: string, k: number): string => hex(mix(rgb(a), rgb(b), k));

/** Round the pool's edge, `inset` screens in from it: a long soft-cornered shape, a little ragged. */
function basin(g: G, W: number, H: number, seed: number, inset: number): void {
  const rx = WIDE / 2 - 0.055 - inset, ry = 0.35 - (inset * W) / H;
  g.beginPath();
  for (let i = 0; i <= 240; i++) {
    const a = (i / 240) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const rag = 1 + 0.03 * Math.sin(a * 5 + seed) + 0.02 * Math.sin(a * 11 + seed * 3) + 0.008 * Math.sin(a * 29 + seed * 2);
    const x = WIDE / 2 + Math.sign(c) * Math.pow(Math.abs(c), 0.6) * rx * (1 + (rag - 1) * 0.6), y = 0.475 + Math.sign(s) * Math.pow(Math.abs(s), 0.42) * ry * rag;
    g.lineTo(x * W, y * H);
  }
  g.closePath();
}

function blob(g: G, x: number, y: number, rx: number, ry: number, c: string, rot = 0): void {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, 7);
  g.fill();
}

/** One coral: a clump of fingers, a plate, a round brain, or an anemone. `r` in pixels. */
function coral(g: G, x: number, y: number, r: number, c: string, kind: number, seed: number): void {
  const dark = toward(c, '#22222c', 0.45), lit = toward(c, '#fff4e0', 0.45);
  blob(g, x, y + r * 0.25, r * 1.15, r * 0.42, 'rgba(20,30,36,0.25)');
  if (kind === 0) {
    g.lineCap = 'round';
    for (const [col, w, k] of [[dark, 0.3, 1], [c, 0.2, 0.98], [lit, 0.08, 0.95]] as const) {
      g.strokeStyle = col;
      g.lineWidth = r * w;
      g.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.36, l = (0.7 + 0.4 * hash01(i + seed)) * r * k;
        g.moveTo(x + (i - 4) * 0.09 * r, y + 0.1 * r);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.85);
      }
      g.stroke();
    }
  } else if (kind === 1) {
    blob(g, x, y + r * 0.08, r * 1.15, r * 0.55, dark);
    blob(g, x, y - r * 0.02, r * 1.15, r * 0.52, c);
    for (let i = 0; i < 3; i++) blob(g, x - r * 0.12, y - r * 0.07, r * (0.86 - i * 0.26), r * (0.36 - i * 0.11), i % 2 ? c : lit);
  } else if (kind === 2) {
    blob(g, x, y, r * 0.9, r * 0.74, dark);
    blob(g, x - r * 0.04, y - r * 0.07, r * 0.82, r * 0.64, c);
    g.strokeStyle = lit;
    g.lineWidth = Math.max(1, r * 0.055);
    g.lineCap = 'round';
    for (let i = 0; i < 13; i++) {
      const a = hash01(seed + i * 3) * 6.3, q = Math.sqrt(hash01(seed + i)) * 0.58;
      g.beginPath();
      g.arc(x + Math.cos(a) * q * r - r * 0.04, y + Math.sin(a) * q * r * 0.72 - r * 0.07, r * 0.11, a, a + 2.6);
      g.stroke();
    }
  } else {
    blob(g, x, y, r * 0.75, r * 0.5, dark);
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4, q = Math.sqrt(i / 34) * 0.95;
      g.strokeStyle = i % 2 ? c : lit;
      g.lineWidth = r * 0.12;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x + Math.cos(a) * q * r * 0.6, y + Math.sin(a) * q * r * 0.4);
      g.lineTo(x + Math.cos(a) * q * r, y + Math.sin(a) * q * r * 0.7 - r * 0.1);
      g.stroke();
    }
  }
}

function sheet(W: number, H: number, dpr: number): { c: HTMLCanvasElement; g: G } {
  const c = document.createElement('canvas');
  c.width = Math.round(W * WIDE * dpr);
  c.height = Math.round(H * dpr);
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  return { c, g };
}

export class PoolPainter {
  private floor: HTMLCanvasElement;
  private over: HTMLCanvasElement;
  private theme: Theme;
  private seed: number;

  constructor(private look: PoolLook, readonly W: number, readonly H: number, readonly dpr: number) {
    this.theme = THEME[look.pool];
    this.seed = ['sand', 'coral', 'deep', 'outer'].indexOf(look.pool) * 31 + 7;
    this.floor = this.paintFloor();
    this.over = this.paintRocks();
  }

  private paintFloor(): HTMLCanvasElement {
    const { W, H, theme: T, seed, look } = this;
    const { c, g } = sheet(W, H, this.dpr);
    const WW = W * WIDE, h = (n: number) => hash01(n + seed * 13.7);
    // the dry coral you are kneeling on
    g.fillStyle = T.shelf;
    g.fillRect(0, 0, WW, H);
    for (let i = 0; i < 260; i++) {
      const col = i % 4 === 0 ? CORALS[i % CORALS.length] : toward(T.shelf, i % 2 ? '#54463a' : '#fff2d8', 0.18 + 0.2 * h(i));
      g.globalAlpha = 0.55;
      blob(g, h(i * 3) * WW, h(i * 5 + 1) * H, W * (0.02 + 0.05 * h(i * 7)), W * (0.012 + 0.026 * h(i * 11)), col, h(i) * 3);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 26; i++) coral(g, h(i * 2.7 + 9) * WW, (i % 2 ? 0.03 + 0.07 * h(i * 3) : 0.87 + 0.12 * h(i * 3)) * H, W * (0.045 + 0.05 * h(i * 5)), toward(CORALS[(i * 5) % CORALS.length], T.shelf, 0.35), Math.floor(h(i * 7) * 3), i);
    // wet round the edge, then in
    basin(g, W, H, seed, -0.03);
    g.fillStyle = toward(T.shelf, '#3c3a36', 0.42);
    g.fill();
    basin(g, W, H, seed, 0);
    g.fillStyle = toward(T.rock[2], '#1c2a30', 0.35);
    g.fill();
    g.save();
    basin(g, W, H, seed, 0.014);
    g.clip();
    const f = g.createLinearGradient(0, 0.12 * H, 0, 0.83 * H);
    f.addColorStop(0, T.low);
    f.addColorStop(0.45, T.floor);
    f.addColorStop(1, T.low);
    g.fillStyle = f;
    g.fillRect(0, 0, WW, H);
    // combed sand
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = h(i * 2.1) * WW, y = (0.16 + 0.63 * h(i * 3.3)) * H, l = W * (0.1 + 0.2 * h(i));
      for (const [dy, col] of [[0, 'rgba(70,60,40,0.13)'], [2.5, 'rgba(255,250,230,0.28)']] as const) {
        g.strokeStyle = col;
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(x - l, y + dy);
        g.bezierCurveTo(x - l * 0.4, y - 7 + dy, x + l * 0.3, y + 7 + dy, x + l, y + dy);
        g.stroke();
      }
    }
    for (let i = 0; i < 420; i++) blob(g, h(i * 1.7) * WW, (0.13 + 0.7 * h(i * 2.9)) * H, 0.8 + 1.6 * h(i), 0.7 + h(i * 3), i % 3 ? 'rgba(80,66,46,0.35)' : 'rgba(255,250,236,0.6)');
    for (let i = 0; i < 26; i++) blob(g, h(i * 4.1) * WW, (0.2 + 0.56 * h(i * 6.1)) * H, W * (0.008 + 0.012 * h(i)), W * (0.006 + 0.007 * h(i * 2)), i % 3 ? toward(T.rock[1], '#ffffff', 0.25) : '#efe2cc', h(i * 5) * 3);
    // corals, kept off the places where animals sit and big along the edges
    let n = 0;
    for (let i = 0; i < 90 && n < T.corals; i++) {
      const edge = h(i * 7.3) < 0.6, x = 0.12 + h(i * 2.3) * (WIDE - 0.24), y = edge ? (h(i * 9.1) < 0.5 ? 0.165 + 0.03 * h(i) : 0.76 + 0.035 * h(i)) : 0.22 + 0.5 * h(i * 3.9);
      const r = W * (edge ? 0.06 + 0.05 * h(i * 4) : 0.035 + 0.025 * h(i * 4));
      const spots = [...look.residents.flatMap((q) => [q.at, q.den]), ...look.rocks];
      if (spots.some((q) => Math.hypot(q.x - x, ((q.y - y) * H) / W) < (edge ? 0.2 : 0.28))) continue;
      coral(g, x * W, y * H, r, toward(CORALS[(i * 3 + seed) % CORALS.length], T.water, 0.1), Math.floor(h(i * 6.7) * 4), i + seed);
      n++;
    }
    // the dark under each rock
    for (const q of look.rocks) {
      const s = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      s.addColorStop(0, 'rgba(8,20,26,0.92)');
      s.addColorStop(0.72, 'rgba(8,20,26,0.75)');
      s.addColorStop(1, 'rgba(8,20,26,0)');
      g.save();
      g.translate(q.x * W, (q.y + q.h * 0.42) * H);
      g.scale(q.w * W * 0.54, q.h * H * 0.5);
      g.fillStyle = s;
      g.beginPath();
      g.arc(0, 0, 1, 0, 7);
      g.fill();
      g.restore();
    }
    // the shadow of the rim, and the water's own colour, thickest in the middle
    const rim = g.createLinearGradient(0, 0.12 * H, 0, 0.21 * H);
    rim.addColorStop(0, 'rgba(10,26,32,0.6)');
    rim.addColorStop(1, 'rgba(10,26,32,0)');
    g.fillStyle = rim;
    g.fillRect(0, 0, WW, H * 0.3);
    const [r0, g0, b0] = rgb(T.water);
    for (let i = 0; i < 4; i++) {
      basin(g, W, H, seed + i, 0.03 + i * 0.07);
      g.fillStyle = `rgba(${r0},${g0},${b0},${T.tint * 0.42})`;
      g.fill();
    }
    g.restore();
    basin(g, W, H, seed, 0.012);
    g.strokeStyle = 'rgba(255,255,255,0.4)';
    g.lineWidth = 1.6;
    g.stroke();
    return c;
  }

  private paintRocks(): HTMLCanvasElement {
    const { W, H, theme: T } = this;
    const { c, g } = sheet(W, H, this.dpr);
    const [mid, lit, dark] = T.rock.map((q) => toward(q, T.water, 0.1));
    for (const q of this.look.rocks) {
      const x = q.x * W, y = q.y * H, w = q.w * W * 0.5, h = q.h * H * 0.5, r = (n: number) => hash01(q.seed + n);
      // a ragged slab: lumps along its length, dark below and lit on top
      const lumps = Array.from({ length: 7 }, (_, i) => ({ x: lerp(-0.82, 0.82, i / 6) + 0.08 * (r(i) - 0.5), y: 0.12 * (r(i + 9) - 0.5), rx: 0.26 + 0.12 * r(i + 20), ry: (0.66 + 0.3 * r(i + 30)) * (1 - 0.3 * Math.abs(i / 3 - 1)) }));
      for (const [dy, k, col] of [[0.18, 1.06, toward(dark, '#101a20', 0.4)], [0.06, 1.02, dark], [-0.06, 0.92, mid]] as const) for (const l of lumps) blob(g, x + l.x * w, y + (l.y + dy) * h, l.rx * w * k, l.ry * h * k, col, (l.x * 0.2));
      for (const l of lumps) blob(g, x + (l.x - 0.03) * w, y + (l.y - 0.4) * h, l.rx * w * 0.66, l.ry * h * 0.34, lit, -0.05);
      for (let i = 0; i < 24; i++) blob(g, x + (r(i * 2 + 50) * 1.7 - 0.85) * w, y + (r(i * 3 + 60) * 1.3 - 0.8) * h, w * (0.018 + 0.03 * r(i)), h * (0.04 + 0.05 * r(i + 4)), [dark, toward(lit, '#ffffff', 0.25), '#a2586a', '#8f9a62'][i % 4]);
      // something growing on the top of it
      const col = toward(CORALS[q.seed % CORALS.length], T.water, 0.08);
      coral(g, x + (r(70) - 0.5) * w * 1.1, y - h * 0.72, w * 0.26, col, [0, 1, 3][q.seed % 3], q.seed);
      if (r(71) > 0.5) coral(g, x + (r(72) - 0.5) * w * 1.5, y - h * 0.5, w * 0.16, toward(T.weed, T.water, 0.08), 3, q.seed + 5);
    }
    return c;
  }

  private resident(g: G, r: Resident): void {
    const { W, H, look, theme: T } = this;
    const { x, y } = look.place(r), s = r.a.size * W, face = look.facing(r);
    const px = (x - look.left) * W, py = y * H, k = ease(r.out);
    const pose = { t: r.t, out: r.out, rock: T.rock.map((q) => toward(q, T.water, 0.1)) };
    if (px < -s || px > W + s) return;
    g.save();
    if (r.a.hides === 'burrow') {
      // Down a hole at its tail: only what is on the near side of the hole's middle shows.
      const hole = px + face * s * 0.4, hy = py + s * 0.05;
      blob(g, hole, hy, s * 0.21, s * 0.13, toward(T.low, '#ffffff', 0.2));
      blob(g, hole, hy, s * 0.155, s * 0.09, '#10191c');
      g.beginPath();
      g.rect(face > 0 ? hole + s * 0.1 - W * 2 : hole - s * 0.1, 0, W * 2, H);
      g.clip();
      g.translate(px + face * s * 0.9 * (1 - k), py);
      if (k > 0.02) drawAnimal(g, r.a.id, s, face, pose);
      g.restore();
      for (const q of [1, 0.75, 0.5]) blob(g, hole + face * s * 0.05, hy - s * 0.01, s * 0.135 * q, s * 0.1 * q, 'rgba(12,22,26,0.55)');
      for (let i = 0; i < 7; i++) blob(g, hole + face * s * (0.05 + 0.12 * hash01(i)), hy + s * (0.04 + 0.05 * hash01(i * 3)), s * 0.03, s * 0.022, i % 2 ? T.rock[1] : T.rock[0]);
      return;
    }
    g.translate(px, py);
    if (r.a.hides === 'ledge' || r.a.hides === 'swims') g.globalAlpha = smooth(0, 0.2, r.out);
    if (r.a.id !== 'stonefish') blob(g, 0, s * r.a.tall * (r.a.hides === 'swims' ? 0.7 : 0.36), s * 0.42 * (r.a.hides === 'sand' || r.a.hides === 'ledge' ? k : 1), s * 0.09, `rgba(10,30,36,${r.a.hides === 'ledge' ? 0.16 : 0.26})`);
    if (r.a.hides === 'sand') {
      // The sand slides off it, and closes over it again.
      if (r.out > 0.03) drawAnimal(g, r.a.id, s, face, pose);
      g.globalAlpha = 1;
      const over = 1 - k;
      if (over > 0.01) for (let i = 0; i < 26; i++) {
        const u = hash01(i * 3.1) * 2 - 1, v = hash01(i * 5.7) * 2 - 1;
        blob(g, u * s * 0.42, lerp(s * 0.2, v * s * 0.17, over), s * 0.17 * (0.25 + 0.75 * over), s * 0.085 * over, i % 4 ? T.floor : toward(T.floor, T.low, 0.5));
      }
    } else drawAnimal(g, r.a.id, s, face, pose);
    g.restore();
  }

  paint(g: G, L: Light, t: number): void {
    const { W, H, look, theme: T } = this;
    const dark = smooth(0.1, 0.6, L.night), rough = 1 - look.calm, sun = 1 - dark;
    const off = -look.left * W;
    g.save();
    // Leaning in: the pool comes up to meet you.
    const lean = 1 - Math.pow(1 - clamp(look.age / 0.55, 0, 1), 3), zoom = lerp(0.88, 1, lean);
    g.fillStyle = css(mix([12, 28, 38], rgb(T.shelf), 0.75 * sun));
    g.fillRect(0, 0, W, H);
    g.translate(W / 2, H * 0.47);
    g.scale(zoom, zoom);
    g.translate(-W / 2, -H * 0.47);
    g.drawImage(this.floor, off, 0, W * WIDE, H);
    // the far ones first, so a near one is never under it
    for (const r of [...look.residents].sort((a, b) => a.at.y - b.at.y)) if (r.a.hides !== 'swims' || r.out < 0.6) this.resident(g, r);
    g.drawImage(this.over, off, 0, W * WIDE, H);
    for (const f of look.fry) {
      const x = (f.x - look.left) * W, y = f.y * H, s = W * 0.021;
      if (x < -20 || x > W + 20 || f.fear > 0.98) continue;
      g.save();
      g.globalAlpha = 1 - f.fear;
      blob(g, x + 3, y + s * 1.3, s * 0.9, s * 0.3, 'rgba(10,30,36,0.2)');
      g.translate(x, y);
      g.rotate(f.dir);
      const wag = Math.sin(t * (9 + 14 * f.fear) + f.seed) * 0.35;
      g.fillStyle = T.fry;
      g.beginPath();
      g.moveTo(-s * 0.7, 0);
      g.lineTo(-s * 1.35, s * (0.35 + wag));
      g.lineTo(-s * 1.35, s * (-0.35 + wag));
      g.fill();
      blob(g, 0, 0, s, s * 0.36, T.fry);
      blob(g, s * 0.05, -s * 0.1, s * 0.7, s * 0.12, 'rgba(255,255,255,0.45)');
      blob(g, s * 0.62, -s * 0.05, s * 0.12, s * 0.12, '#12181c');
      g.restore();
    }
    // a big fish swims over the small ones
    for (const r of look.residents) if (r.a.hides === 'swims' && r.out >= 0.6) this.resident(g, r);
    this.surface(g, t, rough, sun);
    if (dark < 0.99) {
      // the colour of the hour
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = css(mix([255, 255, 255], L.tint, 0.75 * sun));
      g.fillRect(-W, -H, W * 3, H * 3);
      g.globalCompositeOperation = 'source-over';
    }
    if (sun > 0.02) this.shadow(g, rough, sun);
    g.restore();
    if (dark > 0.01) this.torch(g, dark);
    this.chevrons(g, t);
    const fade = 1 - clamp(look.age / 0.4, 0, 1);
    if (fade > 0) { g.fillStyle = `rgba(8,20,28,${fade})`; g.fillRect(0, 0, W, H); }
  }

  /** Light on the water. Ruffled, it hides the bottom behind bright bands; calm, it is only a slow net of sun. */
  private surface(g: G, t: number, rough: number, sun: number): void {
    const { W, H, look } = this;
    g.save();
    g.translate(-look.left * W, 0);
    basin(g, W, H, this.seed, 0.014);
    g.clip();
    g.translate(look.left * W, 0);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 0; i < 11; i++) {
      const y0 = (0.16 + 0.062 * i) * H;
      g.strokeStyle = `rgba(255,255,255,${0.1 * sun + 0.03})`;
      g.lineWidth = 2.6;
      g.beginPath();
      for (let k = 0; k <= 48; k++) {
        const x = (k / 48 * 1.2 - 0.1) * W, w = x + look.left * W;
        g.lineTo(x, y0 + Math.sin(w * 0.026 + i * 1.7 + t * 0.55) * 13 + Math.sin(w * 0.061 - t * 0.8 + i * 3.1) * 8);
      }
      g.stroke();
    }
    if (rough > 0.01) {
      g.fillStyle = `rgba(196,228,232,${0.34 * rough * (0.35 + 0.65 * sun)})`;
      g.fillRect(-W * 0.1, 0, W * 1.2, H);
      for (let i = 0; i < 20; i++) {
        const y0 = (0.13 + 0.036 * i) * H + Math.sin(t * 3 + i) * 5;
        g.strokeStyle = `rgba(255,255,255,${0.42 * rough * (0.4 + 0.6 * sun) * (0.5 + 0.5 * hash01(i))})`;
        g.lineWidth = 2 + 5 * hash01(i * 3);
        g.beginPath();
        const x0 = (hash01(i * 7) - 0.2) * W;
        for (let k = 0; k <= 24; k++) g.lineTo(x0 + (k / 24) * W * 0.7, y0 + Math.sin(k * 0.43 + t * 6 + i) * 6 * rough);
        g.stroke();
      }
    }
    for (const q of look.ripples) {
      const k = q.age, x = (q.x - look.left) * W;
      g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`;
      g.lineWidth = 2;
      for (const d of [0, 0.35]) if (k > d) { g.beginPath(); g.ellipse(x, q.y * H, W * 0.12 * (k - d * 0.6), W * 0.09 * (k - d * 0.6), 0, 0, 7); g.stroke(); }
    }
    g.restore();
  }

  /** Your own shadow, over the near edge: right across the pool as you lean in, and back as you settle. */
  private shadow(g: G, rough: number, sun: number): void {
    const { W, H } = this, y = lerp(0.88, 0.6, rough) * H, a = lerp(0.2, 0.42, rough) * sun;
    const s = g.createRadialGradient(W * 0.5, y + W * 0.42, W * 0.1, W * 0.5, y + W * 0.42, W * 0.72);
    s.addColorStop(0, `rgba(6,22,30,${a})`);
    s.addColorStop(0.75, `rgba(6,22,30,${a})`);
    s.addColorStop(1, 'rgba(6,22,30,0)');
    g.fillStyle = s;
    g.fillRect(-W * 0.1, 0, W * 1.2, H * 1.2);
    const head = g.createRadialGradient(W * 0.5, y - W * 0.2, W * 0.1, W * 0.5, y - W * 0.2, W * 0.24);
    head.addColorStop(0, `rgba(6,22,30,${a})`);
    head.addColorStop(1, 'rgba(6,22,30,0)');
    g.fillStyle = head;
    g.fillRect(-W * 0.1, 0, W * 1.2, H);
  }

  /** After dark: a warm pool of torchlight wide enough for the whole width of the screen, and the night round it. */
  private torch(g: G, dark: number): void {
    const { W, H } = this;
    // Lamplight is yellow, and takes the blue out of everything.
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = css(mix([255, 255, 255], [255, 226, 168], dark));
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    g.save();
    g.translate(W * 0.5, H * 0.45);
    // Taller than wide on a phone, so both rows of hiding places are in the beam.
    g.scale(1, Math.max(1, (H * 0.3) / (W * 0.5)));
    const s = g.createRadialGradient(0, 0, 0, 0, 0, W * 1.15);
    s.addColorStop(0, `rgba(255,236,176,${0.16 * dark})`);
    s.addColorStop(0.36, `rgba(255,214,140,${0.05 * dark})`);
    s.addColorStop(0.45, `rgba(20,20,34,${0.24 * dark})`);
    s.addColorStop(0.6, `rgba(8,14,34,${0.66 * dark})`);
    s.addColorStop(0.8, `rgba(5,10,28,${0.9 * dark})`);
    s.addColorStop(1, `rgba(4,8,24,${0.95 * dark})`);
    g.fillStyle = s;
    g.fillRect(-W, -H, W * 2, H * 2);
    g.restore();
  }

  /** There is more pool this way. */
  private chevrons(g: G, t: number): void {
    const { W, H, look } = this;
    g.lineWidth = 3.5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [on, x, s] of [[look.left > 0.03, 13, -1], [look.left < WIDE - 1.03, W - 13, 1]] as const) {
      if (!on) continue;
      const d = 2 * Math.sin(t * 2.2) * s;
      g.strokeStyle = 'rgba(8,24,32,0.35)';
      for (const c of ['rgba(8,24,32,0.4)', 'rgba(255,255,255,0.85)']) {
        g.strokeStyle = c;
        g.lineWidth = c.startsWith('rgba(8') ? 7 : 3.5;
        g.beginPath();
        g.moveTo(x - 4 * s + d, H * 0.47 - 11);
        g.lineTo(x + 4 * s + d, H * 0.47);
        g.lineTo(x - 4 * s + d, H * 0.47 + 11);
        g.stroke();
      }
    }
  }
}
