/**
 * The fly toy's scene (decisions entry 136, `docs/FLY-PROTOTYPE.md`): one pool, a few trout, and the cast, the
 * drift, the rise, the strike and the fight. Like the game's fishing scene it keeps its own state, takes touches
 * in canvas pixels and draws on a context it is given (through draw.ts); every rule is in sim/ (the drift in
 * drift.ts, the fight in fight.ts). It keeps nothing between visits and touches no storage.
 *
 * The thumb: drag back and let go to cast, as in the game. While the fly drifts, a quick flick up mends (the hint
 * calls it straightening the line), a tap picks the fly up, and dragging back picks up for a new cast. From the
 * moment a trout starts up to take the fly, a tap hooks it (round two, entry 136). In a fight, hold to reel and
 * slide to steer, as in the game.
 */
import type { Content } from '../../content/assemble';
import type { FlyTuning } from '../../content/schema';
import { HANDS, K, Y_NEAR } from '../../scenes/fishing/types';
import * as D from '../../sim/drift';
import { type FightState, startFight, stepFight } from '../../sim/fight';
import { type Rng, clamp, lerp, range } from '../../sim/rng';

export type Pt = D.Pt;
export type Sfx = 'cast' | 'land' | 'rise' | 'sip' | 'sipSmall' | 'hook' | 'spook' | 'jump' | 'snap' | 'catch' | 'warn' | 'lift' | 'mend';

/** What the page gives the scene: sound and touch feedback. */
export interface ToyHost {
  sfx(id: Sfx): void;
  /** A dragging fly's hiss: 0 silent, 1 full drag. */
  hiss(level: number): void;
  reel(speed: number, tension: number): void;
  buzz(pattern: number | number[]): void;
}

export type Phase = 'idle' | 'aiming' | 'flying' | 'drifting' | 'fight' | 'landed';
export type HatchMode = 'auto' | 'on' | 'off';
type Mode = 'holding' | 'rising' | 'refusing' | 'taken' | 'bolting' | 'away' | 'returning' | 'hooked';

export interface Trout {
  id: string;
  home: Pt;
  lengthCm: number;
  mode: Mode;
  /** Seconds in this mode. */
  t: number;
  /** Seconds left away from the station. */
  away: number;
  /** Where it is drawn, how near the surface (0 on its station, 1 at the top), turned off upstream, and how solid. */
  pos: Pt;
  depth: number;
  turn: number;
  fade: number;
  turnDir: number;
  /** Has it judged this drift's fly yet, when it meets the fly, and the toy's clock when it started up for it. */
  decided: boolean;
  meet: number;
  upAt: number;
  /** Seconds to its next rise to a natural, and a rise to one in progress. */
  natural: number;
  sip: number;
}

export interface Counts {
  casts: number;
  drifts: number;
  /** Drifts not dragging as they reached a trout's window, or never dragged if they reached none (as the bots count). */
  clean: number;
  rises: number;
  refusals: number;
  spooks: number;
  hooks: number;
  landed: number;
  lost: number;
  early: number;
  late: number;
  mends: number;
  nudges: number;
  /** Seconds on the page. */
  seconds: number;
}

export const newCounts = (): Counts => ({
  casts: 0, drifts: 0, clean: 0, rises: 0, refusals: 0, spooks: 0, hooks: 0, landed: 0, lost: 0, early: 0, late: 0, mends: 0, nudges: 0, seconds: 0,
});

export interface Ring {
  p: Pt;
  age: number;
  life: number;
  size: number;
  strong: number;
  /** A flash of light on the water as well as a ring: the cue that a trout is coming up for the fly. */
  flash?: boolean;
}

export interface Fleck {
  p: Pt;
  size: number;
  kind: 'foam' | 'chop' | 'bubble';
}

export interface Dun {
  p: Pt;
  age: number;
  /** Seconds until it flies, and how far into flying it is. */
  flyAt: number;
  up: number;
}

export interface Label {
  text: string;
  p: Pt;
  age: number;
}

/** The horizon: the toy has no painting, so the far bank sits at a fixed height, as a placeholder scene's does. */
export const Y_FAR = 0.2;

export class FlyToy {
  phase: Phase = 'idle';
  t = 0;
  W = 1;
  H = 1;
  counts = newCounts();
  hatchMode: HatchMode = 'auto';
  /** The session's own clock for the hatch, so switching back to auto picks up where it was. */
  hatchT = 0;
  flyId: string;
  trout: Trout[] = [];
  drift: D.Drift | null = null;
  /** A trout has the fly: seconds since it closed its mouth on it. */
  take: { trout: Trout; since: number } | null = null;
  /** Did this drift reach a window clean? Null until it reaches one. */
  judged: boolean | null = null;
  fight: FightState | null = null;
  hooked: { trout: Trout; lengthCm: number; weightG: number } | null = null;
  lostAs = '';
  aim = { power: 0, angle: 0 };
  cast = { from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, at: { x: 0, y: 0 }, t: 0, dur: 0.6 };
  rings: Ring[] = [];
  foam: Fleck[] = [];
  duns: Dun[] = [];
  labels: Label[] = [];
  /** A mend in the air: the line lifting and laying back, 1 down to 0. */
  mendT = 0;
  rodWhip = 0;
  jumpT = 0;
  holding = false;
  showWindows = false;
  private steer = 0;
  private steerFrom = 0;
  private gesture: { x: number; y: number; at: number; moved: boolean; used: boolean } | null = null;
  private dunIn = 0;

  constructor(readonly content: Content, readonly f: FlyTuning, readonly host: ToyHost, readonly rng: Rng) {
    this.flyId = D.bestFly(f, true).id;
    this.trout = f.trout.map((s) => this.newTrout(s.id, D.stationOf(s)));
    for (let i = 0; i < 150; i++) this.foam.push(this.newFleck(range(rng, -1, f.pool.lengthM)));
  }

  // ---------- the pool on the screen ----------

  /** Screen y (0..1) for a share of the pool's length, with the game's perspective (`yOf` in the fishing scene). */
  yOf(d: number): number {
    const k = (1 - 1 / (1 + K * d)) / (1 - 1 / (1 + K));
    return Y_NEAR - (Y_NEAR - Y_FAR) * k;
  }

  dOf(y: number): number {
    const k = clamp((Y_NEAR - y) / (Y_NEAR - Y_FAR), -0.8, 0.999);
    return (1 / (1 - k * (1 - 1 / (1 + K))) - 1) / K;
  }

  /** How big things are drawn at this screen y, as the game's scene scales its swimmers. */
  scaleAt(y: number): number {
    return lerp(0.42, 1, clamp((y - Y_FAR) / (Y_NEAR - Y_FAR), 0, 1.4));
  }

  /** Pool metres to screen fractions. */
  toScreen(p: Pt): Pt {
    const y = this.yOf(p.y / this.f.pool.lengthM);
    return { x: 0.5 + (p.x / this.f.pool.viewHalfM) * 0.5 * this.scaleAt(y), y };
  }

  toPool(x: number, y: number): Pt {
    return { x: ((x - 0.5) / (0.5 * this.scaleAt(y))) * this.f.pool.viewHalfM, y: this.dOf(y) * this.f.pool.lengthM };
  }

  /** Pixels per metre at this distance up the pool: across, and along the current. */
  pxm(yM: number): { x: number; y: number } {
    const L = this.f.pool.lengthM;
    const sy = this.yOf(yM / L);
    const e = 0.05;
    return { x: (0.5 * this.scaleAt(sy) * this.W) / this.f.pool.viewHalfM, y: (Math.abs(this.yOf((yM + e) / L) - sy) / e) * this.H };
  }

  // ---------- the session ----------

  hatch(): boolean {
    return this.hatchMode === 'on' || (this.hatchMode === 'auto' && D.hatchOn(this.f, this.hatchT));
  }

  fly(): D.Fly {
    return this.f.flies.find((x) => x.id === this.flyId) ?? this.f.flies[0];
  }

  setFly(id: string): void {
    if (id === this.flyId) return;
    if (this.phase === 'drifting' || this.phase === 'flying') this.endDrift('lift');
    this.flyId = id;
  }

  resetCounts(): void {
    this.counts = newCounts();
  }

  private newTrout(id: string, home: Pt): Trout {
    const sp = this.content.species[this.f.speciesId];
    const len = D.hookedTrout(sp, this.f, this.content.balance, this.rng).lengthCm;
    return {
      id, home, lengthCm: len, mode: 'holding', t: 0, away: 0, pos: { ...home }, depth: 0, turn: 0, fade: 1, turnDir: 1,
      decided: false, meet: 0, upAt: 0, natural: range(this.rng, 1, 6), sip: 0,
    };
  }

  private newFleck(y: number): Fleck {
    const { nearBankM, farBankM } = this.f.pool;
    const l = this.f.lanes;
    const r = this.rng.next();
    // Foam gathers along the seams; the tongue has its chop; the slow water a few bubbles.
    if (r < 0.34) {
      const seam = this.rng.next() < 0.5 ? l.tongueFromM : l.tongueToM;
      return { p: { x: seam + (this.rng.next() - 0.5) * l.seamM * 0.9, y }, size: range(this.rng, 0.05, 0.14), kind: 'foam' };
    }
    if (r < 0.72) return { p: { x: range(this.rng, l.tongueFromM, l.tongueToM), y }, size: range(this.rng, 0.2, 0.55), kind: 'chop' };
    return { p: { x: range(this.rng, nearBankM + 0.3, farBankM - 0.3), y }, size: range(this.rng, 0.03, 0.07), kind: 'bubble' };
  }

  // ---------- touch ----------

  pointerDown(px: number, py: number): void {
    this.gesture = { x: px, y: py, at: this.t, moved: false, used: false };
    switch (this.phase) {
      case 'drifting': {
        // A trout coming up for the fly, or holding it: the tap strikes. Anything else picks the fly up on release.
        if (this.take || this.riser()) {
          this.gesture.used = true;
          this.strike();
        }
        break;
      }
      case 'fight':
        this.holding = true;
        this.steerFrom = px;
        this.steer = 0;
        break;
    }
  }

  pointerMove(px: number, py: number): void {
    const g = this.gesture;
    if (!g) return;
    const dx = px - g.x;
    const dy = py - g.y;
    if (Math.hypot(dx, dy) > 14) g.moved = true;
    switch (this.phase) {
      case 'idle':
        if (g.moved && !g.used) this.phase = 'aiming';
        break;
      case 'drifting': {
        if (g.used) break;
        const flick = Math.max(22, this.H * 0.028);
        if (-dy > flick && Math.abs(dx) < -dy * 1.3 && this.t - g.at < 0.4) {
          g.used = true;
          this.doMend();
        } else if (dy > flick) {
          // Dragging back picks the line up for a new cast.
          this.endDrift('lift');
          this.phase = 'aiming';
        }
        break;
      }
      case 'fight':
        if (this.holding) this.steer = clamp((px - this.steerFrom) / (this.W * 0.16), -1, 1);
        break;
    }
    if (this.phase === 'aiming') {
      // The game's slingshot: pull back and the cast goes the other way; dragging forward also works.
      const len = Math.hypot(dx, dy);
      const up = dy > 0 ? { x: -dx, y: -dy } : { x: dx, y: dy };
      this.aim.power = clamp((len - 14) / (this.H * 0.24), 0, 1);
      this.aim.angle = clamp(Math.atan2(up.x, -up.y), -0.95, 0.95);
    }
  }

  pointerUp(_px: number, _py: number): void {
    const g = this.gesture;
    this.gesture = null;
    this.holding = false;
    this.steer = 0;
    switch (this.phase) {
      case 'aiming':
        if (this.aim.power < 0.07) this.phase = 'idle';
        else this.releaseCast();
        break;
      case 'drifting':
        if (g && !g.moved && !g.used) this.endDrift('lift');
        break;
      case 'landed':
        // The thumb that was reeling when the trout came in doesn't let it go.
        if (g && !g.moved && !g.used) this.release();
        break;
    }
  }

  cancelPointer(): void {
    this.gesture = null;
    this.holding = false;
    this.steer = 0;
    if (this.phase === 'aiming') this.phase = 'idle';
  }

  // ---------- casting ----------

  /** Where the cast would land now: screen fractions, and pool metres. */
  target(): { x: number; y: number; at: Pt } {
    const reach = this.f.cast.reachM / this.f.pool.lengthM;
    const d = Math.max(0.05, this.aim.power * reach);
    const y = this.yOf(d);
    const x = clamp(HANDS.x + Math.tan(this.aim.angle) * (HANDS.y - y) * (this.H / this.W), 0.03, 0.97);
    return { x, y, at: this.toPool(x, y) };
  }

  rodTip(): Pt {
    const tip = this.toScreen(D.rodTip(this.f));
    let { x, y } = tip;
    if (this.phase === 'aiming') {
      x += 0.08 * this.aim.power + 0.04 * Math.sin(this.aim.angle);
      y += 0.06 * this.aim.power;
    }
    x -= 0.06 * this.rodWhip;
    y -= 0.04 * this.rodWhip + 0.03 * Math.sin(Math.PI * this.mendT);
    if (this.phase === 'fight' && this.fight) {
      const p = this.fishPos();
      const pull = clamp(this.fight.tension, 0, 1.2);
      x += (p.x - x) * 0.14 * pull;
      y += (p.y - y) * 0.1 * pull + 0.02 * pull;
    }
    return { x, y };
  }

  private releaseCast(): void {
    const w = this.f.cast.wobble;
    this.aim.angle += (this.rng.next() - 0.5) * w * 0.3;
    this.aim.power = clamp(this.aim.power * (1 + (this.rng.next() - 0.5) * w * 0.24), 0.05, 1);
    const tg = this.target();
    const tip = this.rodTip();
    this.cast = { from: tip, to: { x: tg.x, y: tg.y }, at: tg.at, t: 0, dur: 0.45 + 0.03 * tg.at.y };
    this.rodWhip = 1;
    this.host.sfx('cast');
    this.phase = 'flying';
  }

  private land(): void {
    const { f, counts } = this;
    const at = this.cast.at;
    counts.casts++;
    counts.drifts++;
    this.host.sfx('land');
    this.rings.push({ p: { ...at }, age: 0, life: 0.9, size: 0.25, strong: 0.5 });
    for (const t of this.trout) {
      t.decided = false;
      if (t.mode !== 'holding' && t.mode !== 'refusing') continue;
      if (D.landingSpooks(f, t.home, at, D.bodyM(f, t.lengthCm))) this.spook(t);
    }
    this.drift = D.landFly(f, at);
    this.take = null;
    this.judged = null;
    this.phase = 'drifting';
  }

  /** The drift is over: lifted, picked up for a new cast, or come back to the rod. */
  endDrift(why: 'lift' | 'quiet' = 'quiet'): void {
    if (this.drift) {
      if (this.judged ?? !this.drift.dragged) this.counts.clean++;
      if (why === 'lift') this.host.sfx('lift');
    }
    for (const t of this.trout) if (t.mode === 'rising') this.toHolding(t);
    // A trout that had the fly lets it go and settles back on its station: it can be tried again.
    if (this.take) this.toHolding(this.take.trout);
    this.drift = null;
    this.take = null;
    this.host.hiss(0);
    if (this.phase === 'drifting' || this.phase === 'flying') this.phase = 'idle';
  }

  private doMend(): void {
    const d = this.drift;
    if (!d || this.take) return;
    const r = D.mend(d, this.f);
    this.counts.mends++;
    this.mendT = 1;
    this.host.sfx('mend');
    if (r.nudged) {
      this.counts.nudges++;
      this.rings.push({ p: { ...d.fly }, age: 0, life: 0.5, size: 0.12, strong: 0.5 });
    }
  }

  // ---------- trout ----------

  private spook(t: Trout): void {
    this.counts.spooks++;
    t.mode = 'bolting';
    t.t = 0;
    t.turnDir = this.rng.next() < 0.5 ? -1 : 1;
    this.rings.push({ p: { ...t.pos }, age: 0, life: 0.8, size: 0.35, strong: 0.6 });
    this.host.sfx('spook');
  }

  private toAway(t: Trout): void {
    t.mode = 'away';
    t.t = 0;
    t.away = this.f.spook.awayS;
    t.fade = 0;
  }

  private toHolding(t: Trout): void {
    t.mode = 'holding';
    t.t = 0;
  }

  /** The trout coming up to take the fly, if one is. */
  riser(): Trout | undefined {
    return this.trout.find((t) => t.mode === 'rising');
  }

  private decide(t: Trout, d: D.Drift): void {
    t.decided = true;
    const dragging = D.isDragging(d);
    this.judged ??= !dragging;
    const v = D.decideRise(this.f, this.fly(), this.hatch(), dragging, this.rng);
    if (v === 'ignore') return;
    t.meet = D.meetIn(d, t.home);
    t.t = 0;
    if (v === 'take') {
      this.counts.rises++;
      t.mode = 'rising';
      t.upAt = this.t;
      // The cue, before it reaches the fly: a flash and a bold ring where it breaks from its station, a sound and a
      // buzz. A trout coming up only to look gets none of it.
      this.rings.push({ p: { x: t.pos.x, y: t.pos.y + 0.3 }, age: 0, life: 1.1, size: 0.7, strong: 1, flash: true });
      this.host.sfx('rise');
      this.host.buzz([40, 50, 40]);
    } else {
      this.counts.refusals++;
      t.mode = 'refusing';
      t.turnDir = this.rng.next() < 0.5 ? -1 : 1;
    }
  }

  private updateTrout(t: Trout, dt: number): void {
    t.t += dt;
    t.sip = Math.max(0, t.sip - dt * 1.6);
    const fly = this.drift?.fly;
    const ease = (to: Pt, k: number) => {
      t.pos.x += (to.x - t.pos.x) * clamp(k * dt, 0, 1);
      t.pos.y += (to.y - t.pos.y) * clamp(k * dt, 0, 1);
    };
    switch (t.mode) {
      case 'holding': {
        t.depth += (0 - t.depth) * clamp(dt * 3, 0, 1);
        t.turn += (0 - t.turn) * clamp(dt * 3, 0, 1);
        t.fade = Math.min(1, t.fade + dt);
        ease(t.home, 2);
        // Feeding on the naturals: often in a hatch, now and then outside one.
        t.natural -= dt;
        if (t.natural <= 0) {
          const hatch = this.hatch();
          t.natural = hatch ? range(this.rng, 5, 14) : range(this.rng, 35, 80);
          t.sip = 1;
          this.rings.push({ p: { x: t.home.x, y: t.home.y + 0.25 }, age: 0, life: 1.6, size: 0.4, strong: 0.7 });
          this.host.sfx('sipSmall');
        }
        break;
      }
      case 'rising': {
        // Up through the water to meet the fly.
        const k = clamp(t.t / t.meet, 0, 1);
        t.depth = k;
        if (fly) ease({ x: fly.x, y: fly.y - 0.15 }, 2.5 + 3 * k);
        if (t.t >= t.meet && this.drift && !this.take) {
          const p = { ...this.drift.fly };
          t.mode = 'taken';
          t.t = 0;
          this.take = { trout: t, since: 0 };
          this.rings.push({ p, age: 0, life: 1.8, size: 0.55, strong: 1 });
          this.host.sfx('sip');
          this.host.buzz(25);
        }
        break;
      }
      case 'taken': {
        // Turning down with it, slowly enough to see until it lets go.
        const k = clamp(t.t / this.f.strike.lateS, 0, 1);
        t.depth = 1 - k * k;
        t.turn = Math.sin(clamp(t.t / 0.5, 0, 1) * Math.PI) * 0.25 * t.turnDir;
        break;
      }
      case 'refusing': {
        // Comes up under it, looks, and turns away; at once if the fly is picked up. It goes back on its station.
        const look = t.meet + 0.5;
        if (!fly && t.t < look) t.t = look;
        if (t.t < t.meet) {
          t.depth = 0.8 * (t.t / t.meet);
          if (fly) ease({ x: fly.x, y: fly.y - 0.3 }, 3);
        } else if (t.t < look) {
          t.depth = 0.8;
          if (fly) ease({ x: fly.x, y: fly.y - 0.35 }, 4);
        } else {
          const k = clamp((t.t - look) / 0.9, 0, 1);
          t.turn = Math.sin(k * Math.PI) * 1.25 * t.turnDir;
          t.depth = 0.8 * (1 - k);
          ease(t.home, 1.5);
          if (k >= 1) this.toHolding(t);
        }
        break;
      }
      case 'bolting': {
        const k = clamp(t.t / 0.9, 0, 1);
        t.pos.y += 7 * dt;
        t.pos.x += t.turnDir * 1.2 * dt;
        t.turn = t.turnDir * 0.4;
        t.fade = 1 - k;
        if (k >= 1) this.toAway(t);
        break;
      }
      case 'away':
        t.away -= dt;
        if (t.away <= 0) {
          Object.assign(t, this.newTrout(t.id, t.home), { mode: 'returning', fade: 0, t: 0 });
        }
        break;
      case 'returning':
        t.fade = clamp(t.t / 1.5, 0, 1);
        if (t.fade >= 1) this.toHolding(t);
        break;
      case 'hooked':
        break;
    }
  }

  // ---------- the strike and the fight ----------

  private say(text: string, p: Pt): void {
    this.labels.push({ text, p: { ...p }, age: 0 });
  }

  strike(): void {
    const d = this.drift;
    const who = this.take?.trout ?? this.riser();
    if (!d || !who) return;
    this.rodWhip = 0.6;
    const verdict = D.strikeAt(this.f, this.t - who.upAt, this.take ? this.take.since : null);
    if (verdict === 'hooked') {
      if (!this.take) {
        // Struck as it came up: it has the fly as the line comes tight.
        this.rings.push({ p: { ...d.fly }, age: 0, life: 1.8, size: 0.55, strong: 1 });
        this.host.sfx('sip');
      }
      this.take = null;
      this.beginFight(who);
      return;
    }
    if (verdict === 'early') {
      this.counts.early++;
      this.say('Too quick', d.fly);
    } else {
      this.counts.late++;
      this.say('Too late', d.fly);
    }
    this.host.sfx('warn');
    // A missed strike leaves the trout where it was, to try again.
    this.take = null;
    this.toHolding(who);
    this.endDrift();
  }

  private beginFight(t: Trout): void {
    const { f, content } = this;
    const sp = content.species[f.speciesId];
    const h = D.hookedTrout(sp, f, content.balance, this.rng, t.lengthCm);
    this.counts.hooks++;
    t.mode = 'hooked';
    this.hooked = { trout: t, lengthCm: h.lengthCm, weightG: h.weightG };
    this.fight = startFight({ species: sp, ratio: h.ratio, startDist: clamp(t.home.y / f.cast.reachM, 0, 1), capacity: f.rig.capacity }, this.rng);
    // Start the fish where it took, as the game does.
    const at = this.toScreen(t.pos);
    this.fight.dist = clamp(t.pos.y / f.pool.lengthM / 1.05, 0.2, 0.9);
    this.fight.side = clamp((at.x - 0.5) / (0.34 * (0.35 + 0.65 * this.fight.dist)), -1, 1);
    this.drift = null;
    this.host.hiss(0);
    this.host.sfx('hook');
    this.host.buzz([20, 30, 20]);
    this.steer = 0;
    this.steerFrom = this.gesture?.x ?? this.W / 2;
    this.holding = !!this.gesture;
    this.phase = 'fight';
  }

  /** Where the fish on the line is, on the screen: as the game places it. */
  fishPos(): Pt {
    const f = this.fight;
    if (!f) return { x: 0.5, y: 0.6 };
    const d = clamp(f.dist * 1.05, 0.015, 0.98);
    return { x: clamp(0.5 + f.side * 0.34 * (0.35 + 0.65 * f.dist), 0.06, 0.94), y: this.yOf(d) };
  }

  private finishFight(): void {
    const f = this.fight!;
    const h = this.hooked!;
    this.host.reel(0, 0);
    // The thumb still down from the fight must not start a cast.
    if (this.gesture) this.gesture.used = true;
    if (f.outcome === 'landed') {
      this.counts.landed++;
      this.host.sfx('catch');
      this.fight = null;
      this.phase = 'landed';
      return;
    }
    this.counts.lost++;
    this.lostAs = f.outcome === 'snapped' ? 'Snapped the tippet' : f.outcome === 'spooled' ? 'Ran out of line' : f.outcome === 'cut' ? 'Cut off' : 'Threw the hook';
    const p = this.fishPos();
    this.say(this.lostAs, this.toPool(p.x, p.y));
    this.host.sfx(f.outcome === 'pulled' ? 'warn' : 'snap');
    this.host.buzz(f.outcome === 'pulled' ? 60 : [80, 40, 120]);
    this.toAway(h.trout);
    this.fight = null;
    this.hooked = null;
    this.phase = 'idle';
  }

  release(): void {
    if (this.hooked) this.toAway(this.hooked.trout);
    this.hooked = null;
    this.phase = 'idle';
  }

  // ---------- the frame ----------

  update(dt: number, W: number, H: number): void {
    this.W = W;
    this.H = H;
    this.t += dt;
    this.hatchT += dt;
    this.counts.seconds += dt;
    const { f } = this;
    const hatch = this.hatch();
    this.rodWhip = Math.max(0, this.rodWhip - dt * 3);
    this.mendT = Math.max(0, this.mendT - dt * 2.5);
    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter((r) => r.age < r.life);
    for (const l of this.labels) l.age += dt;
    this.labels = this.labels.filter((l) => l.age < 1.6);
    for (const p of this.foam) {
      p.p.y -= D.laneSpeed(f, p.p.x) * dt;
      if (p.p.y < -1.5) Object.assign(p, this.newFleck(f.pool.lengthM + range(this.rng, 0, 1)));
    }
    // Duns on the water in a hatch, riding the lanes until they fly.
    this.dunIn -= dt;
    if (hatch && this.dunIn <= 0 && this.duns.length < 40) {
      this.dunIn = range(this.rng, 0.25, 0.9);
      this.duns.push({ p: { x: range(this.rng, f.pool.nearBankM + 0.5, f.pool.farBankM - 0.5), y: range(this.rng, f.pool.lengthM * 0.35, f.pool.lengthM) }, age: 0, flyAt: range(this.rng, 3, 14), up: 0 });
    }
    for (const u of this.duns) {
      u.age += dt;
      if (u.age > u.flyAt) u.up += dt;
      else u.p.y -= D.laneSpeed(f, u.p.x) * dt;
    }
    this.duns = this.duns.filter((u) => u.up < 1.4 && u.p.y > -0.5);
    for (const t of this.trout) this.updateTrout(t, dt);
    if (this.jumpT > 0) {
      this.jumpT += dt;
      if (this.jumpT > 0.75) this.jumpT = 0;
    }

    switch (this.phase) {
      case 'flying':
        this.cast.t += dt;
        if (this.cast.t >= this.cast.dur) this.land();
        break;
      case 'drifting': {
        const d = this.drift;
        if (!d) break;
        if (this.take) {
          this.take.since += dt;
          if (this.take.since > D.spitAfter(f)) {
            // Not struck in time: he lets go of it.
            this.counts.late++;
            this.say('Spat it', d.fly);
            this.endDrift();
          }
          break;
        }
        const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
        for (let i = 0; i < steps; i++) D.stepDrift(d, f, dt / steps);
        if (D.isDragging(d) && this.rng.next() < dt * (4 + 10 * d.drag)) this.rings.push({ p: { ...d.fly }, age: 0, life: 0.6, size: 0.1, strong: 0.35 });
        this.host.hiss(D.isDragging(d) ? Math.max(d.drag, d.twitch > 0 ? 0.5 : 0) : 0);
        for (const t of this.trout) {
          if (t.mode === 'holding' && !t.decided && D.inWindow(f, t.home, d.fly)) this.decide(t, d);
        }
        const out = d.fly.y < f.pool.rodYM + 1.2 || d.fly.y > f.pool.lengthM || d.t > 45;
        if (out && !this.trout.some((t) => t.mode === 'rising')) this.endDrift();
        break;
      }
      case 'fight': {
        const fs = this.fight;
        if (!fs) break;
        const b = this.content.balance;
        const wasJumping = fs.jumping;
        const steps = Math.max(1, Math.round(dt / (1 / 120)));
        for (let i = 0; i < steps && fs.outcome === 'fighting'; i++) stepFight(fs, this.holding, dt / steps, this.rng, b, this.holding ? this.steer : 0);
        this.host.reel(this.holding ? 0.5 : 0, clamp(fs.tension, 0, 1));
        if (fs.jumping && !wasJumping) {
          this.jumpT = 0.001;
          this.host.sfx('jump');
          this.host.buzz(30);
        }
        const p = this.fishPos();
        if (this.rng.next() < dt * 3) this.rings.push({ p: this.toPool(p.x, p.y), age: 0, life: 0.7, size: 0.2, strong: 0.5 });
        if (fs.tension > b.fight.redAt && this.rng.next() < dt * 8) this.host.buzz(12);
        if (fs.outcome !== 'fighting') this.finishFight();
        break;
      }
    }
  }
}
