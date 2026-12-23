/**
 * The game's fishing scene on a flat with dry ground in it (decisions entry 143). Casting, waiting, the bite and the
 * fight are the game's own; this only says where a cast can land, where a fish can go and what a tap finds.
 */
import type { Location } from '../../content/schema';
import { Fishing, type FishingHost } from '../../scenes/fishing';
import { type Swimmer } from '../../scenes/fishing/types';
import { lenOf } from '../../scenes/fishing/swimmers';
import { clamp } from '../../sim/rng';
import { type Creature, PLUME, RIM, type View, castTo, creatureAt, dOf, fishTo, waterline, yOf } from './flat';
import type { Trial } from './trial';

/** What a tap on the water found. */
export interface Look {
  creature?: Creature;
  fish?: { speciesId: string; lengthCm: number };
}

export function flatFishing(trial: () => Trial, onLook: (l: Look) => void): typeof Fishing {
  return class FlatFishing extends Fishing {
    private down: { x: number; y: number; moved: boolean } | null = null;

    constructor(loc: Location, horizon: number, host: FishingHost) {
      super(loc, horizon, host);
      // Something to see within a few seconds of the water changing, and a big shape passing soon after.
      this.spawnIn = 0.8;
      this.ambientIn = 14 + 10 * this.fx.next();
    }

    /** The tide as this scene stands in it: the picture may be a moment ahead of the zones, and a cast goes by the zones. */
    private view(): View {
      const state = this.zones[0]?.water?.[0] ?? trial().view.state;
      return { ...trial().view, state };
    }

    /** The marker and the cast both go to water: into a pool, past the bare rim, or out from the water's edge. */
    override target(): { x: number; y: number; d: number; reach: number } {
      const t = super.target();
      const s = castTo(t, this.view());
      return { ...t, ...s, y: this.yOf(s.d) };
    }

    override fishPos(): { x: number; y: number } {
      const p = super.fishPos();
      if (!this.fight) return p;
      const s = fishTo({ x: p.x, d: dOf(p.y) }, this.cast, this.view());
      return { x: s.x, y: this.yOf(s.d) };
    }

    // A tap finds what is in the pools as well as what swims.
    override pointerDown(px: number, py: number): void {
      this.down = this.phase === 'idle' ? { x: px, y: py, moved: false } : null;
      super.pointerDown(px, py);
    }

    override pointerMove(px: number, py: number): void {
      if (this.down && Math.hypot(px - this.down.x, py - this.down.y) > 14) this.down.moved = true;
      super.pointerMove(px, py);
    }

    override pointerUp(px: number, py: number): void {
      const tap = this.down && !this.down.moved && this.phase === 'idle';
      this.down = null;
      if (!tap) return super.pointerUp(px, py);
      this.cancelPointer();
      this.look(px / this.W, py / this.H);
    }

    private look(x: number, y: number): void {
      const creature = creatureAt(trial().creatures, x, y);
      if (creature) return onLook({ creature });
      let best: Swimmer | null = null, bestD = Infinity;
      for (const sw of this.swimmers) {
        const d = Math.hypot(sw.x - x, ((sw.y - y) * this.H) / this.W);
        if (d < Math.max(0.08, lenOf(this, sw) * 0.7) && d < bestD) { best = sw; bestD = d; }
      }
      if (!best) return;
      this.ripples.push({ x: best.x, y: best.y, age: 0, life: 0.9, size: 0.09 });
      onLook({ fish: { speciesId: best.speciesId, lengthCm: best.lengthCm } });
    }

    override update(dt: number, W: number, H: number): void {
      super.update(dt, W, H);
      const view = this.view();
      for (const sw of this.swimmers) {
        const outer = sw.zoneId === 'gutter' || sw.zoneId === 'low-edge' || sw.zoneId === 'deep-edge';
        if (view.state === 'high') continue;
        if (outer) {
          // Outside the rim. Where the flat pours out they hold in the run of water and wait.
          sw.y = Math.min(sw.y, yOf(RIM.to + 0.03));
          if (sw.zoneId === 'gutter' && sw.state === 'cruise' && !sw.sightingOnly) {
            const slot = ((sw.wander * 7.3) % 1) * 2 - 1;
            const hx = PLUME.x + slot * PLUME.rx * 0.75 + 0.012 * Math.sin(sw.t * 1.3 + sw.wander);
            const hy = yOf(PLUME.d + ((sw.wander * 3.1) % 1 - 0.5) * PLUME.rd * 1.4);
            const k = clamp(dt * 0.9, 0, 1);
            sw.x += (hx - sw.x) * k;
            sw.y += (hy - sw.y) * k;
            // Nose into the current, swaying: once there, they turn to face it.
            if (Math.abs(hx - sw.x) < 0.05) sw.dir += (Math.sign(Math.cos(sw.dir) || 1) > 0 ? -sw.dir : Math.PI - sw.dir) * k;
          }
        } else {
          // Up on the flat they follow the water's edge, a little way behind it.
          const edge = waterline(clamp(sw.x, 0, 1), view);
          sw.y = Math.min(sw.y, yOf(Math.min(edge + 0.025, RIM.from)));
          if (view.up && sw.state === 'cruise') sw.y += (yOf(Math.min(edge + 0.05 + 0.08 * ((sw.wander * 5.7) % 1), RIM.from)) - sw.y) * clamp(dt * 0.5, 0, 1);
        }
      }
    }
  };
}
