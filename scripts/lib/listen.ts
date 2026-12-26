/**
 * Looking at sound without hearing it: measurements, WAV files and pictures, for `scripts/sound-check.ts` and the
 * sound tests. Nothing here ships with the game.
 */
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { makeRng } from '../../src/sim/rng';
import { type Job, jobsFor, make, nameOf } from '../../src/sound/bank';
import { type Sound, channels, mix, peakOf, silence } from '../../src/sound/dsp';
import { PHONE_HZ, loudness } from '../../src/sound/level';
import { BACKGROUNDS, type BackgroundId } from '../../src/sound/places';
import { type Cue, perform } from '../../src/sound/score';

/** In place, radix 2. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    const wr = Math.cos(a);
    const wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const p = i + k;
        const q = p + len / 2;
        const xr = re[q] * cr - im[q] * ci;
        const xi = re[q] * ci + im[q] * cr;
        re[q] = re[p] - xr;
        im[q] = im[p] - xi;
        re[p] += xr;
        im[p] += xi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

export const mono = (s: Sound): Float32Array => s.left.map((v, i) => (v + s.right[i]) / 2);

/** Power in each frequency bin, averaged over the whole sound. */
export function spectrum(x: Float32Array, size = 4096): Float64Array {
  const out = new Float64Array(size / 2);
  const hop = size / 2;
  for (let at = 0; at === 0 || at + hop < x.length; at += hop) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let i = 0; i < size; i++) re[i] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
    fft(re, im);
    for (let i = 0; i < size / 2; i++) out[i] += re[i] ** 2 + im[i] ** 2;
  }
  return out;
}

/** The pitch with half the energy above it and half below, counting only what a phone plays when `from` is set. */
export function middle(s: Sound, from = 20): number {
  const p = spectrum(mono(s));
  const hz = s.rate / 2 / p.length;
  let total = 0;
  for (let i = Math.ceil(from / hz); i < p.length; i++) total += p[i];
  let sum = 0;
  for (let i = Math.ceil(from / hz); i < p.length; i++) if ((sum += p[i]) >= total / 2) return i * hz;
  return 0;
}

/** How much of the energy is where a phone's speaker plays. */
export function onPhoneShare(s: Sound): number {
  const p = spectrum(mono(s));
  const hz = s.rate / 2 / p.length;
  let above = 0;
  let total = 0;
  p.forEach((v, i) => { total += v; if (i * hz >= PHONE_HZ) above += v; });
  return total ? above / total : 0;
}

/** Loudness in short steps, in decibels: 5 ms unless told otherwise. */
export function envelope(x: Float32Array, rate: number, step = 0.005): number[] {
  const n = Math.round(step * rate);
  const out: number[] = [];
  for (let i = 0; i < x.length; i += n) {
    let sum = 0;
    const end = Math.min(x.length, i + n);
    for (let j = i; j < end; j++) sum += x[j] ** 2;
    out.push(10 * Math.log10(sum / (end - i) + 1e-12));
  }
  return out;
}

/** Seconds until a sound first reaches a tenth of its peak: what a finger feels as lag. */
export function startsAt(s: Sound): number {
  const p = peakOf(s) / 10;
  for (let i = 0; i < s.left.length; i++) if (Math.abs(s.left[i]) >= p || Math.abs(s.right[i]) >= p) return i / s.rate;
  return Infinity;
}

/** Seconds from its first tenth of a percent of energy to its last 1%: how long it seems to go on. */
export function heardFor(s: Sound): number {
  const x = mono(s);
  let total = 0;
  for (const v of x) total += v * v;
  let sum = 0;
  let from = -1;
  for (let i = 0; i < x.length; i++) {
    sum += x[i] ** 2;
    if (from < 0 && sum > total * 0.001) from = i;
    if (sum > total * 0.99) return (i - from) / s.rate;
  }
  return 0;
}

/** One channel run through an echo. */
function through(x: Float32Array, h: Float32Array): Float32Array {
  let size = 1024;
  while (size < h.length * 2) size *= 2;
  const hop = size - h.length;
  const hr = new Float64Array(size);
  const hi = new Float64Array(size);
  hr.set(h);
  fft(hr, hi);
  const out = new Float32Array(x.length);
  for (let at = 0; at < x.length; at += hop) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let i = 0; i < hop; i++) re[i] = x[at + i] ?? 0;
    fft(re, im);
    // conjugated, so that a second forward transform comes back the right way round
    for (let i = 0; i < size; i++) {
      const r = re[i] * hr[i] - im[i] * hi[i];
      im[i] = -(re[i] * hi[i] + im[i] * hr[i]);
      re[i] = r;
    }
    fft(re, im);
    for (let i = 0; i < size && at + i < out.length; i++) out[at + i] += re[i] / size;
  }
  return out;
}

/** A background as the page plays it: the bed over and over, and everything its score calls for, with the echo. */
export function playPlace(place: BackgroundId, seconds: number, seed = 1, rate = 24000): { sound: Sound; cues: Cue[]; ms: number; bytes: number } {
  const t0 = performance.now();
  const made = new Map<string, Sound>(jobsFor(place, rate, seed).map((j: Job) => [nameOf(j), make(j)]));
  const ms = performance.now() - t0;
  let bytes = 0;
  for (const s of made.values()) bytes += channels(s).length * s.left.length * 4;
  const out = silence(seconds, rate);
  const wet = silence(seconds, rate);
  const bed = made.get(nameOf({ of: 'bed', place, rate }))!;
  for (let at = 0; at < out.left.length; at += bed.left.length) mix(out, bed, at / rate);
  const cues = perform(BACKGROUNDS[place], makeRng(seed))(seconds);
  for (const c of cues) {
    const s = made.get(nameOf({ of: 'voice', place, id: c.voice, take: c.take, rate }))!;
    mix(out, s, c.at, c.gain, c.pan, c.speed);
    if (c.echo) mix(wet, s, c.at, c.gain * c.echo, 0, c.speed);
  }
  const h = made.get(nameOf({ of: 'echo', place, rate }))!;
  mix(out, { rate, left: through(wet.left, h.left), right: through(wet.right, h.right) }, 0);
  return { sound: out, cues, ms, bytes };
}

export function report(name: string, s: Sound): string {
  const f = (v: number, d = 1, w = 7) => v.toFixed(d).padStart(w);
  return `${name.padEnd(26)}${f(s.left.length / s.rate, 2)}s heard${f(heardFor(s), 2)}s start${f(startsAt(s) * 1000, 1)}ms peak${f(peakOf(s), 2, 6)}  phone${f(loudness(s))}dB phones${f(loudness(s, 'headphones'))}dB  mid${f(middle(s), 0, 6)}Hz (phone${f(middle(s, PHONE_HZ), 0, 6)}Hz)  >400Hz${f(onPhoneShare(s) * 100, 0, 4)}%`;
}

export function wav(path: string, s: Sound): void {
  const n = s.left.length;
  const b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(s.rate, 24); b.writeUInt32LE(s.rate * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  const q = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 32767);
  for (let i = 0; i < n; i++) { b.writeInt16LE(q(s.left[i]), 44 + i * 4); b.writeInt16LE(q(s.right[i]), 46 + i * 4); }
  writeFileSync(path, b);
}

export function readWav(b: Buffer): Sound {
  const rate = b.readUInt32LE(24);
  const n = (b.length - 44) / 4;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  for (let i = 0; i < n; i++) { left[i] = b.readInt16LE(44 + i * 4) / 32767; right[i] = b.readInt16LE(46 + i * 4) / 32767; }
  return { rate, left, right };
}

const HEAT = [[8, 12, 22], [36, 28, 84], [116, 32, 108], [200, 64, 72], [246, 136, 40], [252, 222, 120], [255, 255, 235]];

/** A page of sounds: each a waveform over a spectrogram (100 Hz to 14 kHz, low at the bottom), with a line at 400 Hz. */
export async function picture(path: string, items: readonly { name: string; sound: Sound }[], opts: { width?: number; seconds?: number; cols?: number } = {}): Promise<void> {
  const cols = opts.cols ?? 2;
  const W = opts.width ?? 560;
  const WAVE = 46;
  const SPEC = 150;
  const H = WAVE + SPEC + 26;
  const rows = Math.ceil(items.length / cols);
  const px = Buffer.alloc(W * cols * H * rows * 3, 20);
  const total = W * cols;
  const dot = (x: number, y: number, c: readonly number[]) => { const i = (y * total + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
  const labels: string[] = [];
  const LOW = 100;
  const HIGH = 14000;
  items.forEach(({ name, sound }, k) => {
    const x0 = (k % cols) * W;
    const y0 = Math.floor(k / cols) * H;
    const x = mono(sound);
    const len = Math.round((opts.seconds ?? x.length / sound.rate) * sound.rate);
    const peak = peakOf(sound) || 1;
    const size = 1024;
    const w = W - 8;
    let top = 1e-12;
    const colsOf: Float64Array[] = [];
    for (let c = 0; c < w; c++) {
      const a = Math.floor((c / w) * len);
      const b = Math.max(a + 1, Math.floor(((c + 1) / w) * len));
      let lo = 0;
      let hi = 0;
      for (let i = a; i < b; i++) { const v = x[i] ?? 0; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      const mid = y0 + 20 + WAVE / 2;
      for (let y = Math.round(mid - (hi / peak) * (WAVE / 2)); y <= Math.round(mid - (lo / peak) * (WAVE / 2)); y++) dot(x0 + c, y, [120, 200, 220]);
      const re = new Float64Array(size);
      const im = new Float64Array(size);
      for (let i = 0; i < size; i++) re[i] = (x[a - size / 2 + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
      fft(re, im);
      const p = new Float64Array(SPEC);
      for (let y = 0; y < SPEC; y++) {
        const f = LOW * (HIGH / LOW) ** (1 - y / SPEC);
        const bin = Math.min(size / 2 - 1, (f * size) / sound.rate);
        const j = Math.floor(bin);
        p[y] = (re[j] ** 2 + im[j] ** 2) * (1 - bin + j) + (re[j + 1] ** 2 + im[j + 1] ** 2) * (bin - j);
        top = Math.max(top, p[y]);
      }
      colsOf.push(p);
    }
    colsOf.forEach((p, c) => p.forEach((v, y) => {
      const u = Math.max(0, 1 + (10 * Math.log10(v / top + 1e-12)) / 70) * (HEAT.length - 1);
      const i = Math.min(HEAT.length - 2, Math.floor(u));
      dot(x0 + c, y0 + 22 + WAVE + y, HEAT[i].map((a, n) => a + (HEAT[i + 1][n] - a) * (u - i)));
    }));
    const line = y0 + 22 + WAVE + Math.round(SPEC * (1 - Math.log(PHONE_HZ / LOW) / Math.log(HIGH / LOW)));
    for (let c = 0; c < w; c += 6) dot(x0 + c, line, [255, 255, 255]);
    labels.push(`<text x="${x0 + 4}" y="${y0 + 14}">${name} · ${(len / sound.rate).toFixed(2)} s</text>`);
  });
  const svg = `<svg width="${total}" height="${H * rows}"><style>text{font:13px sans-serif;fill:#fff}</style>${labels.join('')}</svg>`;
  await sharp(px, { raw: { width: total, height: H * rows, channels: 3 } }).composite([{ input: Buffer.from(svg) }]).png().toFile(path);
}

/** Loudness of each third of an octave from 315 Hz to 8 kHz, every 10 ms, in decibels. */
function bands(x: Float32Array, rate: number): number[][] {
  const size = rate > 30000 ? 1024 : 512;
  const hop = Math.round(rate * 0.01);
  const edges = Array.from({ length: 15 }, (_, i) => 315 * 2 ** (i / 3));
  const out: number[][] = [];
  for (let at = 0; at + size <= Math.max(x.length, size); at += hop) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let i = 0; i < size; i++) re[i] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
    fft(re, im);
    out.push(edges.map((f) => {
      const lo = Math.max(1, Math.round((f / 2 ** (1 / 6)) * (size / rate)));
      const hi = Math.max(lo + 1, Math.round(f * 2 ** (1 / 6) * (size / rate)));
      let e = 0;
      for (let k = lo; k < hi && k < size / 2; k++) e += re[k] ** 2 + im[k] ** 2;
      return 10 * Math.log10(e / size + 1e-14);
    }));
  }
  return out;
}

/**
 * How far a short sound stands above a background in the band where it stands out most, in decibels, on a phone:
 * against the background at its median and at its loud moments (the loudest tenth). An ear wants a few decibels.
 */
export function standsOut(cue: Sound, behind: Sound): { hz: number; median: number; loud: number } {
  if (cue.rate !== behind.rate) throw new Error('same rate, please');
  const a = bands(mono(cue), cue.rate);
  const b = bands(mono(behind), behind.rate);
  let best = { hz: 0, median: -Infinity, loud: -Infinity };
  for (let k = 0; k < a[0].length; k++) {
    const hz = 315 * 2 ** (k / 3);
    if (hz < PHONE_HZ) continue;
    const top = Math.max(...a.map((r) => r[k]));
    const sorted = b.map((r) => r[k]).sort((p, q) => p - q);
    const loud = top - sorted[Math.floor(sorted.length * 0.9)];
    if (loud > best.loud) best = { hz, median: top - sorted[Math.floor(sorted.length / 2)], loud };
  }
  return best;
}
