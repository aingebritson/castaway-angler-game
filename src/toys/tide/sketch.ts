/** An animal as the notebook has it (decisions entry 145): an ink outline, then a wash of colour, on the page's own paper. */
import type { Animal } from './animals';
import { drawAnimal } from './animalArt';

/** A pose that shows each one well, and holds still. */
const POSE = { t: 2.3, out: 1 };

function sheet(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d')!;
}

/** Fills the canvas. `ink` and `wash` run 0 to 1: how much of the outline is down, left to right, and then the colour. */
export function sketch(canvas: HTMLCanvasElement, a: Animal, ink = 1, wash = 1): void {
  const g = canvas.getContext('2d')!, w = canvas.width, h = canvas.height;
  const [form, line] = parts(a, w, h);
  g.clearRect(0, 0, w, h);
  g.globalAlpha = 0.86 * wash;
  g.drawImage(form, 0, 0);
  g.globalAlpha = 1;
  if (ink > 0) g.drawImage(line, 0, 0, w * ink, h, 0, 0, w * ink, h);
}

const kept = new Map<string, [HTMLCanvasElement, HTMLCanvasElement]>();
/** The colours, and the outline round them: the animal's own shape in ink, spread a little, with the shape cut out. */
function parts(a: Animal, w: number, h: number): [HTMLCanvasElement, HTMLCanvasElement] {
  const key = `${a.id} ${w} ${h}`;
  const have = kept.get(key);
  if (have) return have;
  // Drawn once small to see how much room it really takes, then again to fill the page.
  const [x0, y0, x1, y1] = bounds(a);
  const s = Math.min((w * 0.88) / (x1 - x0), (h * 0.88) / (y1 - y0));
  const form = sheet(w, h);
  form.translate(w / 2 - ((x0 + x1) / 2) * s, h / 2 - ((y0 + y1) / 2) * s);
  drawAnimal(form, a.id, s, 1, POSE);
  const line = sheet(w, h), pen = Math.max(1.5, w * 0.007);
  for (let i = 0; i < 12; i++) {
    const at = (i / 12) * Math.PI * 2;
    line.drawImage(form.canvas, Math.cos(at) * pen, Math.sin(at) * pen);
  }
  line.globalCompositeOperation = 'source-in';
  line.fillStyle = '#39424e';
  line.fillRect(0, 0, w, h);
  line.globalCompositeOperation = 'destination-out';
  line.drawImage(form.canvas, 0, 0);
  const both: [HTMLCanvasElement, HTMLCanvasElement] = [form.canvas, line.canvas];
  if (kept.size > 40) kept.clear();
  kept.set(key, both);
  return both;
}

/** The box an animal fills in this pose, in its own lengths from its middle. */
function bounds(a: Animal): [number, number, number, number] {
  const n = 200, unit = 80, g = sheet(n, n);
  g.translate(n / 2, n / 2);
  drawAnimal(g, a.id, unit, 1, POSE);
  const px = g.getImageData(0, 0, n, n).data;
  let x0 = n, y0 = n, x1 = 0, y1 = 0;
  for (let i = 0; i < n * n; i++) {
    if (px[i * 4 + 3] < 40) continue;
    const x = i % n, y = Math.floor(i / n);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
  }
  return x1 > x0 ? [x0, y0, x1, y1].map((v) => (v - n / 2) / unit) as [number, number, number, number] : [-0.5, -0.3, 0.5, 0.3];
}
