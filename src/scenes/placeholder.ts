/**
 * What a place looks like until its painting has loaded: the sky for the hour, the scene's own water polygon as
 * water, and plain ground around it. Every place has a painting, so this shows for a moment on a first visit (or
 * offline before the art is cached), and it is the same for every place. The horizon is the top of the water
 * polygon, as it is once the painting loads (`sceneHorizon` in fit.ts).
 */
import type { Location } from '../content/schema';
import { IDENTITY, sceneHorizon } from './fit';
import { type Light, css, hash01, mix } from './light';

type G = CanvasRenderingContext2D;

export interface P {
  g: G;
  W: number;
  H: number;
  /** Seconds, for animation. */
  t: number;
  L: Light;
  /** The moon's phase, 0..1 (0 new, 0.5 full). */
  moon: number;
}

/** Water, far to near, in midday colours: `Light` shades them for the hour. */
const WATER = ['#5f8fa3', '#4f8296', '#3f7488', '#35667a'];
const GROUND = '#6f6656';

export function paintPlaceholder(p: P, scene: Location['scene']): void {
  const { g, W, H, L } = p;
  const horizon = sceneHorizon(scene, IDENTITY);
  sky(p, horizon);
  g.fillStyle = L.shade(GROUND);
  g.fillRect(0, horizon * H, W, H - horizon * H + 1);
  if (!scene.waterPolygon.length) return;
  g.save();
  g.beginPath();
  scene.waterPolygon.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H)));
  g.closePath();
  g.clip();
  sea(p, horizon, 1, WATER);
  g.restore();
}

/** The sky for the hour, down to the horizon. */
export function sky(p: P, horizon: number): void {
  const { g, W, H, L, t } = p;
  const hy = horizon * H;
  const grad = g.createLinearGradient(0, 0, 0, hy);
  grad.addColorStop(0, css(L.skyTop));
  grad.addColorStop(1, css(L.skyBot));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, hy + 2);

  // stars
  if (L.night > 0.15) {
    g.fillStyle = '#fff';
    for (let i = 0; i < 70; i++) {
      const x = hash01(i * 3.1) * W;
      const y = hash01(i * 7.7) * hy * 0.92;
      const tw = 0.55 + 0.45 * Math.sin(t * (0.6 + hash01(i) * 1.6) + i);
      g.globalAlpha = Math.min(1, (L.night - 0.15) * 1.6) * tw * (0.35 + 0.65 * hash01(i * 1.3));
      const r = 0.6 + hash01(i * 9.1) * 1.1;
      g.fillRect(x, y, r, r);
    }
    g.globalAlpha = 1;
  }

  // sun: rises on the left, sets on the right
  const f = L.dayFrac;
  if (f > -0.06 && f < 1.06) {
    const sx = (0.12 + 0.76 * f) * W;
    const sy = hy - Math.sin(Math.PI * Math.max(0, Math.min(1, f))) * hy * 0.82 + (f < 0 || f > 1 ? hy * 0.06 : 0);
    const r = W * (0.05 + 0.02 * (1 - Math.min(1, Math.max(0, L.e))));
    const halo = g.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 6);
    halo.addColorStop(0, css(L.glow, 0.55));
    halo.addColorStop(1, css(L.glow, 0));
    g.fillStyle = halo;
    g.fillRect(0, 0, W, hy);
    g.fillStyle = css(mix(L.glow, [255, 255, 255], 0.5));
    g.beginPath();
    g.arc(sx, sy, r, 0, 7);
    g.fill();
  } else {
    // moon, with its real phase
    const nf = f < 0 ? 1 + f : f - 1; // rough night progress
    const mx = (0.2 + 0.6 * ((nf % 1) + 1) % 1) * W;
    const my = hy * (0.3 - 0.12 * Math.sin(Math.PI * (((nf % 1) + 1) % 1)));
    const r = W * 0.045;
    const ph = p.moon;
    const lit = 0.5 - 0.5 * Math.cos(ph * 2 * Math.PI);
    const halo = g.createRadialGradient(mx, my, r, mx, my, r * 5);
    halo.addColorStop(0, `rgba(190,205,255,${0.1 + 0.25 * lit})`);
    halo.addColorStop(1, 'rgba(190,205,255,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, W, hy);
    g.save();
    g.beginPath();
    g.arc(mx, my, r, 0, 7);
    g.clip();
    g.fillStyle = '#20284a';
    g.fillRect(mx - r, my - r, r * 2, r * 2);
    g.fillStyle = '#f2f0e2';
    g.beginPath();
    // lit limb: a half disc plus or minus an ellipse
    const waxing = ph < 0.5;
    g.arc(mx, my, r, waxing ? -Math.PI / 2 : Math.PI / 2, waxing ? Math.PI / 2 : -Math.PI / 2);
    const k = Math.cos(ph * 2 * Math.PI); // 1 new, -1 full
    g.ellipse(mx, my, Math.abs(k) * r, r, 0, waxing ? Math.PI / 2 : -Math.PI / 2, waxing ? -Math.PI / 2 : Math.PI / 2, (k > 0) === waxing);
    g.fill();
    g.restore();
  }

  // clouds
  for (let i = 0; i < 5; i++) {
    const cw = W * (0.22 + 0.2 * hash01(i * 5.3));
    const span = W + cw * 2;
    const x = ((hash01(i * 2.9) * span + t * (3 + i * 1.3)) % span) - cw;
    const y = hy * (0.14 + 0.6 * hash01(i * 4.1));
    const lit = mix(mix(L.skyBot, [255, 255, 255], 0.55 * (1 - L.night)), L.glow, 0.25);
    g.fillStyle = css(lit, 0.5 - 0.3 * L.night);
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.ellipse(x + cw * (0.2 + k * 0.2), y + (k % 2) * cw * 0.03, cw * (0.2 + 0.05 * (k % 2)), cw * (0.06 + 0.02 * ((k + i) % 2)), 0, 0, 7);
      g.fill();
    }
  }
}

/** Water from y0 to y1 with moving glints. `stops` are midday colours, far to near. */
function sea(p: P, y0: number, y1: number, stops: string[]): void {
  const { g, W, H, L, t } = p;
  const a = y0 * H;
  const b = y1 * H;
  const grad = g.createLinearGradient(0, a, 0, b);
  stops.forEach((c, i) => {
    const pos = i / (stops.length - 1);
    // the far water takes on the colour of the sky above it
    grad.addColorStop(pos, i === 0 ? L.haze(c, 0.35) : L.shade(c));
  });
  g.fillStyle = grad;
  g.fillRect(0, a - 1, W, b - a + 2);

  // sun or moon path on the water
  const f = L.dayFrac;
  const low = L.e < 0.45 && L.e > -0.5 && f > -0.1 && f < 1.1;
  if (low || L.night > 0.6) {
    const gx = low ? (0.12 + 0.76 * Math.max(0, Math.min(1, f))) * W : 0.5 * W;
    const col = low ? L.glow : ([200, 212, 255] as [number, number, number]);
    for (let i = 0; i < 26; i++) {
      const k = i / 26;
      const y = a + (b - a) * Math.pow(k, 1.5);
      const w = W * (0.02 + 0.16 * k) * (0.6 + 0.4 * Math.sin(t * 2 + i * 1.7));
      g.fillStyle = css(col, (low ? 0.4 : 0.14) * (1 - k * 0.7));
      g.fillRect(gx - w / 2 + Math.sin(t * 1.3 + i) * W * 0.01, y, w, Math.max(1, H * 0.002 * (1 + k * 2)));
    }
  }

  // wave glints
  const rows = 22;
  g.lineCap = 'round';
  for (let i = 0; i < rows; i++) {
    const k = (i + 0.5) / rows;
    const y = a + (b - a) * Math.pow(k, 1.7);
    for (let j = 0; j < 3; j++) {
      const seed = i * 13 + j * 71;
      const speed = (4 + 10 * k) * (hash01(seed) > 0.5 ? 1 : -1);
      const span = W * 1.3;
      const x = (((hash01(seed * 1.7) * span + t * speed) % span) + span) % span - W * 0.15;
      const len = W * (0.03 + 0.09 * k) * (0.5 + hash01(seed * 2.3));
      const alpha = (0.1 + 0.16 * k) * (0.5 + 0.5 * Math.sin(t * 1.4 + seed)) * (1 - 0.6 * L.night);
      g.strokeStyle = `rgba(255,255,255,${alpha})`;
      g.lineWidth = Math.max(1, H * 0.0016 * (1 + 2 * k));
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len / 2, y - H * 0.004 * (1 + k), x + len, y);
      g.stroke();
    }
  }
}
