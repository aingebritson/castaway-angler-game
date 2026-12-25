/**
 * One look into a tide pool (decisions entry 145): what is in it, what is hiding, and what a finger does. No drawing
 * and no browser here, so a person's taps can be tried on it in a test.
 *
 * Lengths are in screens: `x` runs along the pool, 0..WIDE, where 1 is the width of the screen, and `y` is 0..1 down
 * it. The player sees one screen's width from `left`.
 *
 * Two rules matter more than the rest. Whatever hides comes back out, with no clock on it. And a tap on something in
 * sight always counts: it is settled when the finger goes down, so a slow tap, one a little off, or one that slides
 * is never taken for movement.
 */
import { clamp, makeRng } from '../../sim/rng';
import type { Animal, PoolId } from './animals';

export const WIDE = 2;
/** How far a finger may slide and still be tapping: on an animal, and on bare water. Pixels. */
const SLIP_ON = 30, SLIP_OFF = 11;
/** How far outside an animal's body a tap still finds it. Pixels, so it is a thumb's width on any phone. */
const REACH = 30;
/** How long a shy one stays in sight once you move before it bolts, so it can be glimpsed. Seconds. */
const NERVE = 0.22;
/** How long after something is gone a tap where it was still draws it: about how late a thumb is. Seconds. */
const LATE = 0.45;

/** Six places in a pool, three along and two down, not quite in rows. A rock overhangs some of them. */
const ACROSS = [0.47, 1.0, 1.53];
const PLACES = [[0.27, 0.56], [0.315, 0.6], [0.255, 0.54]];
export interface Rock { x: number; y: number; w: number; h: number; seed: number }

/** An animal in the pool, and how far out of hiding it is. */
export interface Resident {
  a: Animal;
  /** Where it goes when out, and where it hides. */
  at: { x: number; y: number };
  den: { x: number; y: number };
  /** Which way it faces: 1 left, -1 right. */
  face: 1 | -1;
  /** 0 hidden, 1 right out. A little of it shows on the way. */
  out: number;
  /** Seconds since anything frightened it. */
  quiet: number;
  /** Seconds it has had you moving over it. */
  nerve: number;
  /** Where it was when last in sight, and how long ago: a tap that comes a moment late still finds it. */
  seen: { x: number; y: number; ago: number };
  t: number;
}

/** The small fish every pool has: not in the notebook, and the first sign that the water is settling. */
export interface Fry { x: number; y: number; dir: number; fear: number; seed: number }

export class PoolLook {
  /** The left edge of the screen along the pool. */
  left = (WIDE - 1) / 2;
  /** Seconds since you crouched, and since you last moved. */
  age = 0;
  still = 0;
  /** 0 ruffled, 1 flat calm: how clearly you see in. */
  calm = 0;
  residents: Resident[];
  rocks: Rock[] = [];
  fry: Fry[];
  ripples: { x: number; y: number; age: number }[] = [];
  /** Something to say about a tap that found nobody, for a moment. */
  private note = 0;
  private W = 375;
  private H = 812;
  private press: { id: number; x: number; y: number; from: number; on: Resident | null; dragging: boolean } | null = null;

  constructor(readonly pool: PoolId, readonly low: number, animals: readonly Animal[], seed: number) {
    const rng = makeRng(seed);
    const cols = [0, 1, 2].sort(() => rng.next() - 0.5);
    const top = rng.next() < 0.5 ? 0 : 1;
    const taken = new Map<string, Animal>();
    this.residents = animals.map((a, i) => {
      const col = cols[i % 3], row = (top + i) % 2;
      taken.set(`${col}${row}`, a);
      const cx = ACROSS[col] + (rng.next() - 0.5) * 0.06, y = PLACES[col][row];
      const face = rng.next() < 0.5 ? 1 : -1;
      const den = a.hides === 'ledge' ? { x: cx, y } : a.hides === 'swims' ? { x: cx, y: y - 0.02 } : { x: cx, y: y + 0.09 };
      return { a, den, at: a.hides === 'ledge' ? { x: cx - face * 0.03, y: y + 0.095 } : a.hides === 'swims' ? { x: cx, y: y + 0.11 } : den, face, out: 1, quiet: 0, nerve: 0, seen: { x: -9, y: 0, ago: 9 }, t: rng.next() * 20 } as Resident;
    });
    for (const [c, x] of ACROSS.entries()) {
      for (const [r, y] of PLACES[c].entries()) {
        const a = taken.get(`${c}${r}`);
        // Hiding places the player can see, more than are in use.
        const needed = a?.hides === 'ledge' || a?.hides === 'swims';
        const me = this.residents.find((q) => q.a === a);
        if (needed || (!a && rng.next() < 0.7)) this.rocks.push({ x: needed ? me!.den.x : x + (rng.next() - 0.5) * 0.14, y, w: needed ? 0.42 : 0.28 + 0.16 * rng.next(), h: 0.08 + 0.02 * rng.next(), seed: 1 + Math.floor(rng.next() * 1e4) });
      }
    }
    this.fry = Array.from({ length: 9 }, () => ({ x: 0.15 + rng.next() * (WIDE - 0.3), y: 0.3 + rng.next() * 0.42, dir: rng.next() * 6.28, fear: 1, seed: rng.next() * 1000 }));
  }

  /** Where an animal is now, in screens along and down. */
  place(r: Resident): { x: number; y: number } {
    // The ones under a rock put their noses out early.
    const e = r.a.hides === 'ledge' ? Math.pow(r.out, 0.8) : ease(r.out);
    let x = r.den.x + (r.at.x - r.den.x) * e, y = r.den.y + (r.at.y - r.den.y) * e;
    // A little life once out, slow enough to put a thumb on.
    if (r.out > 0.9) {
      const k = (r.out - 0.9) * 10;
      if (r.a.id === 'triggerfish') { x += k * 0.13 * Math.sin(r.t * 0.5); y += k * 0.02 * Math.sin(r.t * 0.83); }
      if (r.a.id === 'epaulette') x += k * 0.07 * Math.sin(r.t * 0.32);
      if (r.a.id === 'hermit') x += k * 0.05 * Math.sin(r.t * 0.28);
      if (r.a.id === 'star') x += k * 0.012 * Math.sin(r.t * 0.05);
    }
    return { x, y };
  }

  /** Which way it is going, for the ones that turn about. */
  facing(r: Resident): 1 | -1 {
    const speed = { triggerfish: 0.5, epaulette: 0.32, hermit: 0.28 }[r.a.id as 'hermit'];
    if (!speed || r.out < 0.9) return r.face;
    return Math.cos(r.t * speed) > 0 ? -1 : 1;
  }

  /** Any of it is in view, a nose or a tail included. */
  onScreen(r: Resident): boolean {
    const { x } = this.place(r), part = r.a.size * 0.42;
    return x > this.left - part && x < this.left + 1 + part;
  }

  /** Can be seen, and so tapped. The ones that shut or lie still are always there to see. */
  inSight(r: Resident): boolean {
    return this.onScreen(r) && (r.a.hides === 'stays' || r.a.hides === 'shuts' || r.out > 0.06);
  }

  update(dt: number, W: number, H: number): void {
    this.W = W;
    this.H = H;
    this.age += dt;
    this.still += dt;
    this.note -= dt;
    const moving = this.still < 0.12;
    this.calm = clamp(this.calm + (moving ? -dt * 4 : dt / 1.3), 0, 1);
    for (const r of this.residents) {
      r.t += dt;
      r.quiet += dt;
      r.seen = this.inSight(r) ? { ...this.place(r), ago: 0 } : { ...r.seen, ago: r.seen.ago + dt };
      if (moving && r.a.shy && this.onScreen(r)) {
        r.nerve += dt;
        if (r.nerve > NERVE) r.quiet = 0;
      } else r.nerve = 0;
      if (r.a.hides === 'stays') continue;
      // It looks out first, and then comes.
      const want = r.quiet >= r.a.after ? 1 : r.quiet >= r.a.after * 0.55 ? 0.24 : 0;
      const pace = want > r.out ? (r.a.hides === 'sand' ? 0.6 : 1) : -3.4;
      r.out = pace > 0 ? Math.min(want, r.out + pace * dt) : Math.max(want, r.out + pace * dt);
    }
    for (const f of this.fry) {
      const scared = this.age < 0.5 || (moving && f.x > this.left && f.x < this.left + 1);
      f.fear = clamp(f.fear + (scared ? dt * 5 : -dt * 0.8), 0, 1);
      f.dir += (Math.sin(this.age * 0.9 + f.seed) * 0.8 + Math.sin(this.age * 0.37 + f.seed * 2) * 0.6) * dt;
      const v = 0.03 + 0.5 * f.fear * f.fear;
      f.x += Math.cos(f.dir) * v * dt;
      f.y += (Math.sin(f.dir) * v * dt * W) / H;
      if (f.x < 0.14 || f.x > WIDE - 0.14 || f.y < 0.26 || f.y > 0.75) {
        f.dir = Math.atan2(((0.5 - f.y) * H) / W, WIDE / 2 - f.x) + (Math.sin(f.seed) * 0.5);
        f.x = clamp(f.x, 0.13, WIDE - 0.13);
        f.y = clamp(f.y, 0.25, 0.76);
      }
    }
    for (const q of this.ripples) q.age += dt;
    this.ripples = this.ripples.filter((q) => q.age < 1);
  }

  // ---------- one finger ----------

  /** The animal in sight nearest a point on the screen, if it is within a thumb of one. */
  under(px: number, py: number): Resident | null {
    let best: Resident | null = null, bestK = 1;
    for (const r of this.residents) {
      if (!this.inSight(r) && r.seen.ago > LATE) continue;
      const { x, y } = this.inSight(r) ? this.place(r) : r.seen;
      const half = (r.a.size * this.W) / 2;
      const k = Math.hypot((px - (x - this.left) * this.W) / (half + REACH), (py - y * this.H) / (half * r.a.tall + REACH));
      if (k <= bestK) { best = r; bestK = k; }
    }
    return best;
  }

  down(id: number, px: number, py: number): void {
    if (this.press) return;
    this.press = { id, x: px, y: py, from: this.left, on: this.under(px, py), dragging: false };
  }

  move(id: number, px: number, py: number): void {
    const p = this.press;
    if (!p || p.id !== id) return;
    if (!p.dragging) {
      if (Math.hypot(px - p.x, py - p.y) <= (p.on ? SLIP_ON : SLIP_OFF)) return;
      // The pool moves from where the finger is now, so it does not jump.
      Object.assign(p, { dragging: true, x: px, y: py });
    }
    const to = clamp(p.from - (px - p.x) / this.W, 0, WIDE - 1);
    if (Math.abs(to - this.left) > 0.0015) this.still = 0;
    this.left = to;
  }

  /** The animal this tap was on, or null if it was on nothing, or was a drag. */
  up(id: number, px: number, py: number): Resident | null {
    const p = this.press;
    if (!p || p.id !== id) return null;
    this.press = null;
    if (p.dragging) return null;
    const on = p.on ?? this.under(px, py);
    if (!on) {
      this.ripples.push({ x: this.left + px / this.W, y: py / this.H, age: 0 });
      if (this.fry.some((f) => f.fear < 0.5 && Math.hypot((f.x - this.left) * this.W - px, f.y * this.H - py) < 26)) this.note = 2.6;
    }
    return on;
  }

  cancel(): void {
    this.press = null;
  }

  // ---------- words ----------

  /** The one line above the pool. `drawn` says what is in the notebook already. */
  says(drawn: (id: string) => boolean, first: boolean): string {
    const left = this.residents.filter((r) => !drawn(r.a.id));
    if (this.note > 0) return 'Only small fish. Every pool has some.';
    if (this.age < 2.6 && first) return 'Your shadow sent them all into hiding. Hold still.';
    if (this.still < 0.9) return 'Hold still.';
    const seen = left.filter((r) => this.onScreen(r));
    const plain = seen.find((r) => !r.a.hidden && r.out > 0.85);
    if (plain) return 'Tap it to draw it.';
    if (!left.length) return 'That is everyone in this pool.';
    if (seen.some((r) => r.a.hidden) && this.still > 4) return 'One of these rocks is not a rock.';
    if (seen.length || this.still < 2.4) return 'Hold still.';
    return this.residents.some((r) => this.inSight(r)) ? 'There is somebody else in this pool. Drag to look along it.' : 'Nobody here. Drag to look along the pool.';
  }
}

export const ease = (k: number): number => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
