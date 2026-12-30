/**
 * The wet mark on a pile (`scene.piles`, decisions entry 196): the wood is wet up to where the falling tide stood, and
 * dry right down to the water while it rises. Drawn over the painting from the real tide (`wetMark`), so that anyone
 * can read the tide by looking at it.
 */
import type { Location } from '../content/schema';
import type { wetMark } from '../sim/tide';
import { clamp } from '../sim/rng';
import { type Fit, fitX, fitY } from './fit';
import type { Light } from './light';
import type { G } from './fishing/types';

export function drawPiles(g: G, W: number, H: number, fit: Fit, piles: NonNullable<Location['scene']['piles']>, { up, wet }: ReturnType<typeof wetMark>, L: Light): void {
  if (wet <= 0.01) return;
  g.save();
  g.lineCap = 'butt';
  for (const p of piles) {
    const w = p.w * fit.sx * W;
    const x = fitX(fit, p.x) * W;
    const water = fitY(fit, p.y) * H;
    const h = Math.max(clamp(up, 0, 1) * p.range * fit.sy * H, 3);
    const top = water - h;
    // Wet wood is darker, darkest at the water; its top edge is uneven, as it dries from the top.
    const dark = g.createLinearGradient(0, top, 0, water);
    dark.addColorStop(0, `rgba(12,20,22,${0.4 * wet})`);
    dark.addColorStop(1, `rgba(8,16,20,${0.66 * wet})`);
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(x - w / 2, water);
    g.lineTo(x - w / 2, top + w * 0.07);
    for (let i = 1; i <= 4; i++) g.lineTo(x - w / 2 + (w * i) / 4, top + w * [0.02, 0.1, 0.0, 0.06][i - 1]);
    g.lineTo(x + w / 2, water);
    // Round, so the water meets it in a curve.
    g.quadraticCurveTo(x, water + w * 0.18, x - w / 2, water);
    g.fill();
    // A shine down the lit side, and a bead of light along the edge of the wet.
    g.strokeStyle = L.shade('#e8f2f0', 0.34 * wet);
    g.lineWidth = Math.max(1, w * 0.08);
    g.beginPath();
    g.moveTo(x - w * 0.24, top + Math.min(h * 0.2, w * 0.25));
    g.lineTo(x - w * 0.24, water - Math.min(h * 0.12, w * 0.2));
    g.stroke();
    g.strokeStyle = L.shade('#dfe9e4', 0.3 * wet);
    g.lineWidth = Math.max(1, w * 0.03);
    g.beginPath();
    g.moveTo(x - w / 2, top + w * 0.07);
    for (let i = 1; i <= 4; i++) g.lineTo(x - w / 2 + (w * i) / 4, top + w * [0.02, 0.1, 0.0, 0.06][i - 1]);
    g.stroke();
  }
  g.restore();
}
