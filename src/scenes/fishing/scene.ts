/**
 * The fishing interaction: one continuous touch. Drag to cast, wait or reel,
 * tap to hook, hold and release to fight. Reads state and sends actions; every
 * rule about what bites and who wins lives in sim/.
 *
 * This file is the scene itself: its state, the screen's geometry, the touch, and the line from the cast to the
 * landing (casting, waiting, the bite, the fight, landing, losing), with the companion's lines. Its other parts
 * are functions of the scene: swimmers.ts (fish to sight-cast to and animals passing), events.ts (water events and
 * a legend's signs) and draw.ts (everything on the canvas). No other module writes the scene's state.
 */
import type { Legendary, Location, Sign, Taker, Zone } from '../../content/schema';
import { vibrate } from '../../platform/audio';
import { type FishBite, RETRIEVE_END, RETRIEVE_PER_S, castRange, spoolOf, strikeRate } from '../../sim/catch';
import { type World, rollTaker, takersFor } from '../../sim/events';
import { type FightState, coverName, startFight, stepFight } from '../../sim/fight';
import { legendsWithSigns } from '../../sim/legends';
import { type Band, waterBands } from '../../sim/water';
import { type Rng, clamp, lerp, makeRng, range } from '../../sim/rng';
import { beginCast, catchCtx, escapedFish, isDark, landFish, landJunk, loseFish, rigOf, rigProblem, rollBite, stolenBait, sunAt, takenFish } from '../../state/actions';
import { companionHere, companionLine, landCues } from '../../state/companions';
import { drawLegend, legendDue, legendHooked, legendTook, legendWitnessed } from '../../state/legends';
import type { Light } from '../light';
import { type Fit, IDENTITY, fitX, fitY } from '../fit';
import { closedWater, whyNoCast } from '../../state/travel';
import { type G, type FinderLine, type FishPhase, type FishingHost, type ShownEvent, type ShownSign, type Swimmer, type Ripple, type Drop, K, Y_NEAR, HANDS } from './types';
import * as draw from './draw';
import * as events from './events';
import * as swim from './swimmers';

/** Seconds a lure takes to come in over the ground between two waters. */
const HOP_S = 0.3;
/** How fast drops of water fall, in screens per second per second. */
const DROP_FALL = 1.6;
/** How far short of a line a cast comes down, as a share of a full cast, so the ring and the splash are plainly on the near side. */
const SHORT_OF_LINE = 0.02;

export class Fishing {
  phase: FishPhase = 'idle';
  t = 0;
  W = 1;
  H = 1;
  yFar: number;
  /** The zones a cast can land in. There are none where all there is to do is look (`lookOnly`). */
  zones: Zone[];
  /**
   * The band of cast distance each water here covers: those zones, in the same order, then any nobody may fish
   * (`Zone.noFishing`), which are there to see. The nearest runs from the feet, wherever its own `minCastRange` is (`zoneAt`).
   */
  bands: Band[];
  /** Where water closed to fishing starts, for a place with other water in front of it: no cast lands past it (decisions entry 193). */
  readonly line: Band | null;
  /** The cast now out would have gone over the line, and stopped short; and whether that has been explained. */
  private stopped = false;
  private lineSaid = false;
  /**
   * Where the water of each band is in the painting, for a place with ground between its waters (`Zone.painted`,
   * decisions entry 152): its near and far edges as distances out from the feet, and its sides on the screen. Null
   * everywhere else, where a cast distance is simply that far out.
   */
  private spans: { near: number; far: number; left: number; right: number }[] | null = null;
  /** The hole the line is let down, on the screen, where that is how this water is fished (`Zone.hole`, decisions entry 153). */
  hole: { x: number; y: number; rx: number; ry: number } | null = null;
  /** When the line last came in: a tap that was meant for the reel does not let it down again. */
  private idleAt = -9;
  /** Water in the painting that cannot be fished now, with why. Worked out once: the scene is made again when it changes. */
  private shut: { zone: Zone; why: string }[] | null = null;
  /** Where each zone's name tag was last drawn while idle, in screen fractions, for taps. */
  zoneTags: { zoneId: string; x: number; y: number; w: number; h: number }[] = [];
  private holding = false;
  private pointerStart: { x: number; y: number; moved: boolean; drop: boolean } | null = null;
  private aim = { power: 0, angle: 0 };
  cast = { x: 0.5, y: 0.6, d: 0.3, angle: 0, zoneId: '' };
  floatPos = { x: 0.5, y: 0.6 };
  flyT = 0;
  flyDur = 0.7;
  private wait = { left: 0, nibbles: 0, nibbleIn: 0, active: true, quietCasts: 0, nibbling: false };
  bob = 0;
  under = 0;
  bite: FishBite | null = null;
  windowLeft = 0;
  fight: FightState | null = null;
  private fightRng: Rng = makeRng(1);
  lure = { d: 0, speed: 0, rate: 0, followed: false };
  /** The lure on its way over the ground between two waters: how far out it left the one behind. */
  private hop: { from: number; t: number } | null = null;
  /** Where on the painting the fish was hooked, for a fight that comes in over ground (`spans`). */
  private hookedAt: { d: number; out: number } | null = null;
  /** The last zone this retrieve has been worked in, for a legend's one chance there. */
  private workedIn = '';
  /** A legend on his way to the lure: he takes once it is in to `at`, and nothing else comes near it. */
  coming: { bite: FishBite; zone: Zone; at: number } | null = null;
  private pendingJunk: string | null = null;
  private landT = 0;
  private landFrom = { x: 0.5, y: 0.6 };
  swimmers: Swimmer[] = [];
  spawnIn = 2;
  ambientIn = 40 + Math.random() * 60;
  ripples: Ripple[] = [];
  drops: Drop[] = [];
  fx: Rng = makeRng((Math.random() * 2 ** 32) >>> 0);
  hooked: Swimmer | null = null;
  jumpT = 0;
  flash = 0;
  hint = '';
  hintT = 0;
  private rodWhip = 0;
  /** What the fish finder shows under each zone, refreshed every few seconds. */
  finder: { at: number; byZone: Record<string, FinderLine> } = { at: -99, byZone: {} };
  /** Water events on show (spec section 11.1), and seconds until each one here shows next. */
  events: ShownEvent[] = [];
  eventNext: Record<string, number> = {};
  /** Events whose first words wait for the line to be idle or waiting. */
  heldWords: string[] = [];
  worldAt: { t: number; w: World | null } = { t: -99, w: null };
  /** The thumb's sideways slide while it holds a fish, -1..1, and where it went down. */
  private steer = 0;
  private steerFrom = 0;
  /** Predators that may take the fish now on the line, and the one that just did, for drawing. */
  private takers: Taker[] = [];
  taken: { x: number; y: number; t: number; shape: string; len: number; dir: number } | null = null;
  /** One that gives warning is coming up behind the fish (`Taker.warnS`): how long it has been there, from which side, and since when the fish has been out of its reach. */
  chase: { taker: Taker; t: number; dir: number; off: number } | null = null;
  /** The companion: seconds since their last line, the last few said, and how long the line has sat quiet. */
  private talk = { since: 30, recent: [] as string[], quiet: 0, arrived: false };
  /** Legends with signs in this water, the signs that can show for this player now, and the ones on show. */
  legends: Legendary[];
  openSigns: { leg: Legendary; sign: Sign }[] = [];
  signsAt = -99;
  shownSigns: ShownSign[] = [];
  /** A legend following the lure in: he comes up behind it, looks, and turns away. */
  follow: { leg: Legendary; sign: Sign; t: number; dir: number; x: number } | null = null;
  /** A legend on the line (spec 12.4): the light and the sound change, and his name goes across the water at his first jump. */
  duel: { leg: Legendary; t: number; named: number; phaseIx: number; first: string | null } | null = null;
  duelFade = 0;
  /** Marks on zone tags: one where a legend is known to live, two when everything known of him holds now. */
  marks: { at: number; byZone: Record<string, number> } = { at: -99, byZone: {} };
  /** How the scene art sits on this screen, for scene data in image coordinates. */
  fit: Fit = IDENTITY;

  constructor(readonly loc: Location, horizon: number, readonly host: FishingHost) {
    this.yFar = horizon + 0.018;
    this.bands = waterBands(loc.zones);
    this.zones = this.bands.map((b) => b.zone).filter((z) => z.cast);
    this.line = this.zones.length ? this.bands.find((b) => b.zone.noFishing) ?? null : null;
    this.legends = legendsWithSigns(host.store.content.legendaries, loc.id);
    this.placeWaters();
  }

  /** Nothing here can be cast into: no rod and no aim, only what there is to see and sketch (decisions entry 193). */
  get lookOnly(): boolean {
    return !this.zones.length;
  }

  // ---------- geometry ----------

  /** The horizon moves when the screen changes shape or the scene art loads; the fit places scene data. */
  setHorizon(horizon: number, fit?: Fit): void {
    this.yFar = horizon + 0.018;
    if (fit) this.fit = fit;
    this.placeWaters();
  }

  private placeWaters(): void {
    const painted = this.bands.map((b) => b.zone.painted);
    this.spans = painted.length && painted.every((p) => !!p) ? painted.map((p) => ({
      near: this.dOf(fitY(this.fit, p!.near)), far: this.dOf(fitY(this.fit, p!.far)),
      left: Math.max(0.05, fitX(this.fit, p!.left ?? 0)), right: Math.min(0.95, fitX(this.fit, p!.right ?? 1)),
    })) : null;
    const h = this.zones.length === 1 ? this.zones[0].hole : undefined;
    this.hole = h ? { x: fitX(this.fit, h.x), y: fitY(this.fit, h.y), rx: h.rx * this.fit.sx, ry: h.ry * this.fit.sy } : null;
  }

  private bandAt(d: number): number {
    let i = 0;
    for (let k = 1; k < this.bands.length; k++) if (d >= this.bands[k].from) i = k;
    return i;
  }

  /** How far out from the feet a cast distance (0..1) is on the painting: the same, but where the waters have ground between them. */
  out(d: number): number {
    if (!this.spans) return d;
    const i = this.bandAt(d);
    const { from, to } = this.bands[i];
    return lerp(this.spans[i].near, this.spans[i].far, clamp((d - from) / (to - from), 0, 1));
  }

  /** The sides of the water at a cast distance, on the screen. */
  private sidesAt(d: number): [number, number] {
    const s = this.spans?.[this.bandAt(d)];
    return s ? [s.left, s.right] : [0.05, 0.95];
  }

  /** The near and far edges of a zone's water on the screen, where the painting says. */
  edgesOf(zone: Zone | undefined): { near: number; far: number } | null {
    return zone?.painted ? { near: Math.min(Y_NEAR, fitY(this.fit, zone.painted.near)), far: Math.max(this.yFar, fitY(this.fit, zone.painted.far)) } : null;
  }

  /** Water in the painting that cannot be fished now, and why (decisions entry 152). */
  closed(): { zone: Zone; why: string }[] {
    const { store } = this.host;
    this.shut ??= closedWater(store.state, store.ctx(), this.loc.id);
    return this.shut;
  }

  /** Screen y (0..1) for a cast distance (0..1). Far water is compressed toward the horizon. */
  yOf(d: number): number {
    return this.yOut(this.out(d));
  }

  /** Screen y (0..1) for a distance out from the feet, whatever is painted there. */
  private yOut(d: number): number {
    const f = (1 - 1 / (1 + K * d)) / (1 - 1 / (1 + K));
    return Y_NEAR - (Y_NEAR - this.yFar) * f;
  }

  /** The distance out from the feet of a height on the screen. */
  private dOf(y: number): number {
    const f = clamp((Y_NEAR - y) / (Y_NEAR - this.yFar), 0, 0.999);
    const inner = 1 - f * (1 - 1 / (1 + K));
    return clamp((1 / inner - 1) / K, 0, 1);
  }

  scaleAt(y: number): number {
    return lerp(0.42, 1, clamp((y - this.yFar) / (Y_NEAR - this.yFar), 0, 1));
  }

  /** The water at a height on the screen, whether it can be fished or not. */
  private waterAt(y: number): Zone | null {
    if (y < this.yFar || y > Y_NEAR) return null;
    const out = this.dOf(y);
    if (!this.spans) return this.bands[this.bandAt(out)]?.zone ?? null;
    return this.bands[this.spans.findIndex((s) => out >= s.near && out <= s.far)]?.zone ?? null;
  }

  zoneAt(d: number): Zone {
    let z = this.zones[0];
    for (const c of this.zones) if (d >= c.minCastRange) z = c;
    return z;
  }

  rodTip(): { x: number; y: number } {
    // Over a hole the rod is held above it, so the line hangs straight down.
    let x = this.hole ? this.hole.x + 0.012 : 0.6;
    let y = this.hole ? this.hole.y - 0.062 : 0.735;
    // A lure is worked up and down from the rod, quicker as it is worked faster.
    if (this.hole && this.phase === 'retrieve') y -= 0.022 * this.lure.speed * (0.5 + 0.5 * Math.sin(this.t * 7));
    if (this.hole && this.jumpT > 0) y += 0.008 * Math.sin(this.jumpT * 50) * (1 - this.jumpT / 0.75);
    if (this.phase === 'aiming') {
      x += 0.1 * this.aim.power + 0.05 * Math.sin(this.aim.angle);
      y += 0.07 * this.aim.power;
    }
    x -= 0.09 * this.rodWhip;
    y -= 0.03 * this.rodWhip;
    if (this.phase === 'fight' && this.fight) {
      const f = this.fishPos();
      const pull = clamp(this.fight.tension, 0, 1.2);
      x += (f.x - x) * 0.16 * pull;
      y += (f.y - y) * 0.12 * pull + 0.02 * pull;
    }
    if (this.phase === 'bite') y += 0.012;
    return { x, y };
  }

  fishPos(): { x: number; y: number } {
    const f = this.fight;
    if (!f) return this.floatPos;
    if (this.hole) return this.lineInHole(f.side, this.jumpT > 0 ? 1 - this.jumpT / 0.75 : 0);
    const d = clamp(f.dist * 1.05, 0.015, 0.98);
    // Over ground between two waters it comes in steadily from where it was hooked, rather than from water to water.
    const h = this.hookedAt;
    const out = !h ? d : d <= h.d ? (h.out * d) / h.d : lerp(h.out, Math.max(h.out, 0.98), (d - h.d) / Math.max(0.01, 0.98 - h.d));
    return { x: clamp(0.5 + f.side * 0.34 * (0.35 + 0.65 * f.dist), 0.06, 0.94), y: this.yOut(out) };
  }

  /** Where the line goes into the water of the hole with a fish on it: it swings with the fish below, and jerks when one thrashes. */
  private lineInHole(side: number, thrash: number): { x: number; y: number } {
    const h = this.hole!;
    const x = clamp(0.55 * side + 0.15 * Math.sin(this.t * 3.1) + 0.4 * thrash * Math.sin(this.t * 38), -0.8, 0.8);
    const y = clamp(0.35 * Math.sin(this.t * 1.9 + side * 2) + 0.4 * thrash * Math.sin(this.t * 31), -0.6, 0.6);
    return { x: h.x + x * h.rx, y: h.y + y * h.ry };
  }

  // ---------- input ----------

  rig() {
    return rigOf(this.host.store.state, this.host.store.content);
  }

  dark(): boolean {
    return isDark(this.host.store.state, this.host.store.ctx());
  }

  pointerDown(px: number, py: number): void {
    this.holding = true;
    this.pointerStart = { x: px, y: py, moved: false, drop: !!this.hole && this.phase === 'idle' && this.t - this.idleAt > 0.35 };
    switch (this.phase) {
      case 'idle': {
        // A tap may be a look at a silhouette; a drag is a cast. Decide on move or release.
        break;
      }
      case 'waiting':
        if (this.wait.nibbling) {
          // Struck at a nibble: the fish lets go, but usually comes back.
          this.host.toast('Too soon. Wait for the float to go under.', '⏳', 'warn');
          this.wait.nibbling = false;
          this.wait.left = range(this.fx, 2.5, 6);
          this.host.audio.play('warn');
        } else this.reelIn();
        break;
      case 'bite':
        this.strike();
        break;
      case 'fight':
        // The thumb that holds to reel also steers: where it went down is the middle.
        this.steerFrom = px;
        this.steer = 0;
        break;
      case 'retrieve':
        break;
    }
  }

  pointerMove(px: number, py: number): void {
    const s = this.pointerStart;
    if (!s) return;
    const dx = s.x - px;
    const dy = s.y - py;
    const len = Math.hypot(dx, dy);
    if (len > 14) s.moved = true;
    if (this.phase === 'fight' && this.holding) this.steer = clamp((px - this.steerFrom) / (this.W * 0.16), -1, 1);
    if (this.lookOnly) {
      // A drag is a cast anywhere else. Here it is told why not, once a drag.
      if (s.moved) {
        this.cancelPointer();
        this.explain();
      }
      return;
    }
    if (this.phase === 'idle' && s.moved && !this.hole) {
      const problem = rigProblem(this.host.store.state, this.host.store.content);
      if (problem) {
        this.host.toast(problem, '🎣', 'warn');
        this.pointerStart = null;
        this.holding = false;
        return;
      }
      this.setPhase('aiming');
    }
    if (this.phase === 'aiming') {
      // Slingshot: pull back and the cast goes the other way. Dragging forward also works.
      const up = dy < 0 ? { x: dx, y: dy } : { x: -dx, y: -dy };
      this.aim.power = clamp((len - 14) / (this.H * 0.24), 0, 1);
      this.aim.angle = clamp(Math.atan2(up.x, -up.y), -0.95, 0.95);
    }
  }

  pointerUp(px: number, py: number): void {
    const s = this.pointerStart;
    this.holding = false;
    this.steer = 0;
    this.pointerStart = null;
    if (this.phase === 'aiming') {
      if (this.aim.power < 0.07) this.setPhase('idle');
      else this.releaseCast();
      return;
    }
    if (this.phase === 'idle' && s && (!s.moved || this.hole)) {
      const tag = s.moved ? null : this.tagAt(px / this.W, py / this.H);
      const closed = this.bands.find((b) => b.zone.noFishing && b.zone.id === tag)?.zone;
      if (closed) this.explain(closed);
      else if (tag) this.host.askGuide?.(tag);
      else if (this.hole) {
        if (s.drop) this.letDown();
      } else if (!swim.lookAt(this, px / this.W, py / this.H)) {
        // Nothing swims there. Water nobody may fish says so, rather than nothing happening (decisions entry 149).
        const water = this.waterAt(py / this.H);
        if (this.lookOnly || water?.noFishing) this.explain(water ?? undefined);
      }
    }
  }

  /** Why nothing can be cast into this water, in the castaway's words; or, with none given, into any of it. */
  private explain(zone?: Zone): void {
    const { store } = this.host;
    const why = zone?.noFishing?.why ?? whyNoCast(store.state, store.ctx(), this.loc.id);
    if (!why) return;
    if (this.host.explain) this.host.explain(why);
    else this.host.toast(why, '🎣', 'warn');
  }

  /** The zone whose name tag is under a tap, if any. */
  private tagAt(x: number, y: number): string | null {
    const pad = 0.012;
    const t = this.zoneTags.find((r) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad);
    return t?.zoneId ?? null;
  }

  cancelPointer(): void {
    this.holding = false;
    this.steer = 0;
    this.pointerStart = null;
    if (this.phase === 'aiming') this.setPhase('idle');
  }

  // ---------- casting ----------

  /** Where a cast let go now would land. `stopped`: it would have gone over the line, and lands short of it instead. */
  target(): { x: number; y: number; d: number; reach: number; stopped?: boolean } {
    const rig = this.rig();
    let reach = rig ? castRange(rig) : 0.4;
    if (this.dark() && this.zones[1]) reach = Math.min(reach, this.zones[1].minCastRange - 0.02);
    const want = Math.max(0.05, this.aim.power * reach);
    const d = this.line ? Math.min(want, this.line.from - SHORT_OF_LINE) : want;
    const y = this.yOf(d);
    const x = clamp(HANDS.x + Math.tan(this.aim.angle) * (HANDS.y - y) * (this.H / this.W), ...this.sidesAt(d));
    return { x, y, d, reach, stopped: d < want };
  }

  private releaseCast(): void {
    const rig = this.rig();
    if (!rig) return this.setPhase('idle');
    const acc = rig.rod.rod?.accuracy ?? 0.5;
    // Better rods wobble less.
    this.aim.angle += (this.fx.next() - 0.5) * (1 - acc) * 0.3;
    this.aim.power = clamp(this.aim.power * (1 + (this.fx.next() - 0.5) * (1 - acc) * 0.24), 0.05, 1);
    const tg = this.target();
    this.cast = { x: tg.x, y: tg.y, d: tg.d, angle: this.aim.angle, zoneId: this.zoneAt(tg.d).id };
    this.stopped = !!tg.stopped;
    this.flyDur = 0.5 + 0.35 * tg.d;
    this.rodWhip = 1;
    this.host.audio.play('cast');
    this.lineOut();
  }

  /** Let the line straight down the hole: no aim and no throw, and always the same middling cast (`balance.hole`, decisions entry 153). */
  private letDown(): void {
    const { store } = this.host;
    const problem = rigProblem(store.state, store.content);
    if (problem) {
      this.host.toast(problem, '🎣', 'warn');
      return;
    }
    const { depth, dropS } = store.content.balance.hole;
    this.aim = { power: 0.5, angle: 0 };
    this.cast = { x: this.hole!.x, y: this.hole!.y, d: depth, angle: 0, zoneId: this.zones[0].id };
    this.flyDur = dropS;
    this.jumpT = 0;
    this.lineOut();
  }

  /** The line leaves the rod: nothing of the last cast comes with it. */
  private lineOut(): void {
    this.flyT = 0;
    this.bite = null;
    this.hooked = null;
    this.takers = [];
    this.chase = null;
    this.pendingJunk = null;
    this.workedIn = '';
    this.coming = null;
    this.under = 0;
    this.setPhase('flying');
  }

  private landed(): void {
    const { store, audio } = this.host;
    this.floatPos = { x: this.cast.x, y: this.cast.y };
    audio.play('plop');
    this.ripples.push({ x: this.cast.x, y: this.cast.y, age: 0, life: 1.2, size: 0.07 });
    this.splash(this.cast.x, this.cast.y, 6, 0.5);
    const ev = events.eventAt(this, this.cast.x, this.cast.y);
    const plan = store.act(beginCast, this.cast.zoneId, this.aim.power, ev?.def.boost);
    if (!plan) return this.setPhase('idle');
    // Why it came down short: said the first time, and written on the water at every aim (`drawLine`).
    if (this.stopped && !this.lineSaid) {
      this.lineSaid = true;
      this.explain(this.line!.zone);
    }
    if (this.aim.power >= 0.92) this.speak(['cast:long']);
    const rig = this.rig();
    if (rig?.method === 'lure') {
      const c = catchCtx(store.state, store.ctx(), this.cast.zoneId, 'lure');
      if (c) c.boost = ev?.def.boost;
      this.lure = { d: this.cast.d, speed: 0, rate: c ? strikeRate(c) : 0, followed: false };
      this.hop = null;
      this.setPhase('retrieve');
      this.say(this.hole ? 'Hold to work it up. Pulse to slow it down.' : 'Hold to retrieve. Pulse to slow it down.', 4);
    } else {
      this.wait = { left: plan.waitS, nibbles: plan.nibbles, nibbleIn: 0, active: plan.active, quietCasts: this.wait.quietCasts, nibbling: false };
      this.setPhase('waiting');
    }
    swim.spookOrAttract(this);
  }

  private reelIn(): void {
    if (this.phase === 'reelin') return;
    this.landFrom = { ...this.floatPos };
    this.landT = 0;
    this.host.audio.play('tap');
    this.setPhase('reelin');
  }

  // ---------- bites ----------

  private doBite(): void {
    const { store, audio } = this.host;
    const bite = store.act(rollBite, this.cast.zoneId, events.eventAt(this, this.floatPos.x, this.floatPos.y)?.def.boost);
    this.wait.nibbling = false;
    switch (bite.kind) {
      case 'none':
        this.wait.quietCasts++;
        if (this.wait.quietCasts === 2 || this.wait.quietCasts % 6 === 0) {
          this.host.toast('Not a touch. Wrong bait, wrong hour or wrong water.', '🌊');
        }
        this.wait.left = range(this.fx, 10, 18);
        this.wait.nibbles = 0;
        break;
      case 'nibble':
        this.host.toast('Something heavy mouthed the bait and moved on.', '👀');
        this.again();
        break;
      case 'stolen':
        store.run(stolenBait);
        if (this.rig()?.bait) this.again();
        else this.reelIn();
        break;
      case 'junk':
        this.pendingJunk = bite.itemId;
        this.under = 0.6;
        this.host.toast('Something heavy. Not pulling back.', '🪢');
        this.reelIn();
        break;
      case 'fish':
        this.bite = bite;
        this.windowLeft = bite.hookWindowS;
        this.under = 1;
        this.flash = 1;
        this.wait.quietCasts = 0;
        audio.play('bite');
        vibrate(40, store.state.settings.haptics);
        this.splash(this.floatPos.x, this.floatPos.y, 5, 0.4);
        this.ripples.push({ x: this.floatPos.x, y: this.floatPos.y, age: 0, life: 0.8, size: 0.09 });
        this.setPhase('bite');
        break;
    }
  }

  private again(): void {
    this.wait.left = range(this.fx, 4, 10);
    this.wait.nibbles = Math.floor(range(this.fx, 1, 3.99));
    this.under = 0;
    if (this.phase !== 'waiting') this.setPhase('waiting');
  }

  strike(): void {
    const bite = this.bite;
    if (!bite) return;
    this.host.audio.play('hook');
    vibrate([20, 30, 20], this.host.store.state.settings.haptics);
    this.beginFightOrLand(bite, this.cast.d);
  }

  /** A fish takes the lure as it is worked: a splash, and it hooks itself. */
  private takeLure(bite: FishBite, zoneId: string): void {
    const pos = this.lurePos();
    this.bite = bite;
    this.cast.zoneId = zoneId;
    this.host.audio.play('bite');
    this.splash(pos.x, pos.y, 10, 0.8);
    this.host.audio.reel(0);
    this.strike();
  }

  /**
   * The lure is worked in a zone for the first time this cast. A legend who lives there has his chance now, whatever
   * else may strike (decisions entry 146). If he is coming, he takes somewhere between here and the end of his water.
   */
  private callLegend(zone: Zone): void {
    const { store } = this.host;
    this.workedIn = zone.id;
    if (!legendDue(store.state, store.ctx(), zone.id)) return;
    const bite = store.act(drawLegend, zone.id);
    if (bite) this.coming = { bite, zone, at: range(this.fx, Math.min(this.lure.d, this.endOf(zone)), this.lure.d) };
  }

  /** Where a retrieve is about to leave a zone. */
  private endOf(zone: Zone): number {
    return Math.max(zone.minCastRange, RETRIEVE_END) + 0.01;
  }

  private beginFightOrLand(bite: FishBite, d: number): void {
    const { store } = this.host;
    // A barracuda or a shark hunting here may take the fish on its way in (spec section 11.4).
    const sun = sunAt(store.ctx(), this.loc.id);
    this.takers = takersFor(this.loc, this.cast.zoneId, sun.phase, bite.lengthCm, bite.speciesId, events.world(this));
    if (bite.outcome === 'auto') {
      this.landFrom = { ...this.floatPos };
      this.landT = 0;
      this.setPhase('landing');
      return;
    }
    const species = store.content.species[bite.speciesId];
    const rig = this.rig();
    const reach = rig ? castRange(rig) : 0.5;
    this.fightRng = makeRng((store.state.rng ^ 0x9e3779b9) >>> 0);
    const leg = bite.legendaryId ? store.content.legendaries[bite.legendaryId] : null;
    const zone = this.zones.find((z) => z.id === this.cast.zoneId);
    this.fight = startFight({
      species, ratio: bite.ratio, startDist: clamp(d / Math.max(0.3, reach), 0, 1), greenBonus: rig?.reel?.reel?.greenBonus ?? 0,
      capacity: rig ? spoolOf(rig) : 1, staminaMult: leg?.fight?.staminaMult, structure: zone?.structure, phases: leg?.fight?.phases,
    }, this.fightRng);
    this.steer = 0;
    this.steerFrom = this.holding && this.pointerStart ? this.pointerStart.x : this.W / 2;
    if (leg?.tier === 'named') {
      // A named fish: the one in the story, on the line, and an ordinary fight.
      store.act(legendHooked, leg.id);
      this.host.toast(`${leg.name}, on my line!`, '✨', 'good');
      this.speak([`legend:${leg.id}`], 'always');
    } else if (leg) {
      store.act(legendHooked, leg.id);
      // His first stage is said once the toast naming him has gone.
      this.duel = { leg, t: 0, named: -1, phaseIx: 0, first: leg.fight?.phases?.[0]?.say ?? null };
      this.host.audio.legend(true);
      this.host.toast(`This is no ordinary fish. ${leg.name}?`, '✨', 'good');
      this.speak([`legend:${leg.id}`, 'legend'], 'always');
    }
    // Start the fish where the float was.
    this.fight.dist = clamp(d / 1.05, 0.2, 0.9);
    if (!this.hole) this.fight.side = clamp((this.floatPos.x - 0.5) / (0.34 * (0.35 + 0.65 * this.fight.dist)), -1, 1);
    this.hookedAt = this.spans ? { d: clamp(this.fight.dist * 1.05, 0.015, 0.98), out: this.dOf(this.floatPos.y) } : null;
    this.setPhase('fight');
    // The first few fish that run for cover: say how to turn them.
    const hinted = store.state.counts.coverHint ?? 0;
    if (leg?.fight?.phases?.length) this.hintT = 0;
    else if (this.fight.cover && bite.outcome !== 'overmatched' && hinted < 3) {
      store.act((st) => { st.counts.coverHint = hinted + 1; });
      this.say(`It wants the ${coverName(zone?.structure?.kind)}. Slide your thumb the other way to turn it.`, 5);
    } else this.say(bite.tooBig ? 'It is far too big for this hook…' : bite.outcome === 'overmatched' ? 'It is far too strong…' : 'Hold to reel. Let go when the line runs red.', 4);
  }

  private missed(): void {
    const { store } = this.host;
    if (!this.bite) {
      // Nothing was on: never leave the line stuck waiting for a strike.
      this.setPhase('idle');
      return;
    }
    store.run(loseFish, this.bite, this.cast.zoneId, 'missed');
    this.speak(['bite:missed']);
    this.bite = null;
    this.under = 0;
    if (this.hooked) {
      this.hooked.state = 'flee';
      this.swimmers.push(this.hooked);
      this.hooked = null;
    }
    if (this.rig()?.bait) this.again();
    else this.reelIn();
  }

  private finishFight(): void {
    const { store, audio } = this.host;
    const f = this.fight;
    const bite = this.bite;
    if (!f || !bite) return;
    audio.reel(0);
    if (f.outcome === 'landed') {
      this.endDuel();
      this.landFrom = this.fishPos();
      this.landT = 0.6;
      this.fight = null;
      this.setPhase('landing');
      return;
    }
    const reason = f.outcome === 'snapped' ? 'snapped' : f.outcome === 'spooled' ? 'spooled' : f.outcome === 'cut' ? 'cut' : 'pulled';
    audio.play(reason === 'pulled' ? 'warn' : 'snap');
    vibrate(reason === 'pulled' ? 60 : [80, 40, 120], store.state.settings.haptics);
    const p = this.fishPos();
    this.splash(p.x, p.y, 14, 1);
    store.run(loseFish, bite, this.cast.zoneId, reason, f.cover?.kind);
    this.speak(bite.legendaryId ? [`lost:${bite.legendaryId}`, `lost:${reason}`, 'lost'] : [`lost:${reason}`, 'lost'], bite.legendaryId ? 'always' : true);
    this.endDuel();
    this.fight = null;
    this.bite = null;
    this.hooked = null;
    this.chase = null;
    this.setPhase('idle');
  }

  /**
   * What takes the fish in this slice of the fight, if anything does. A predator that gives warning does not take it
   * yet: it comes up behind, with nothing else, and has the fish only if that is still on the line when its time is up.
   */
  private hunted(dt: number): Taker | { leg: Legendary; sign: Sign } | null {
    if (this.chase) {
      this.chase.t += dt;
      return this.chase.t >= this.chase.taker.warnS! ? this.chase.taker : null;
    }
    const t = rollTaker(this.takers, dt, this.fx) ?? events.legendTake(this, dt);
    if (!t || 'leg' in t || !t.warnS) return t;
    this.chase = { taker: t, t: 0, dir: this.fishPos().x < 0.5 ? 1 : -1, off: 0 };
    this.say(this.hole ? 'Something is coming up under it. Get it in!' : 'A shadow, coming up behind it. Get it in!', Math.min(4, t.warnS));
    this.host.audio.play('warn');
    vibrate([40, 60, 40], this.host.store.state.settings.haptics);
    return null;
  }

  /** A predator took the fish on the line: a lunge, a swirl, and the front half comes back. A legend's take is a sign of him. */
  private takeFish(t: Taker | { leg: Legendary; sign: Sign }): void {
    const { store, audio } = this.host;
    const bite = this.bite;
    if (!bite) return;
    const p = this.phase === 'fight' ? this.fishPos() : { ...this.floatPos };
    const leg = 'leg' in t ? t.leg : null;
    const sp = store.content.species[leg ? leg.speciesId : (t as Taker).speciesId];
    const len = clamp((leg ? leg.lengthCm : sp.lengthCm.common) * 0.003 * this.scaleAt(p.y), 0.08, 0.6);
    this.taken = { x: p.x, y: p.y, t: 0, shape: sp.silhouette, len, dir: this.fx.next() < 0.5 ? -1 : 1 };
    audio.reel(0);
    audio.play('snap');
    vibrate([60, 30, 90], store.state.settings.haptics);
    this.splash(p.x, p.y, 22, 1.4);
    this.ripples.push({ x: p.x, y: p.y, age: 0, life: 1.4, size: 0.12 });
    if (leg) store.run(legendTook, bite, this.cast.zoneId, leg.id, (t as { sign: Sign }).sign.id);
    else store.run(takenFish, bite, this.cast.zoneId, (t as Taker).speciesId);
    this.speak(['taken', 'lost'], true);
    this.fight = null;
    this.bite = null;
    this.hooked = null;
    this.takers = [];
    this.chase = null;
    this.landFrom = p;
    this.landT = 0;
    this.setPhase('reelin');
  }

  // ---------- legends ----------

  /** He is off the line, landed or lost: the light and the sea come back. */
  private endDuel(): void {
    if (!this.duel) return;
    this.duel = null;
    this.host.audio.legend(false);
  }

  // ---------- the companion ----------

  /**
   * A line from whoever is fishing beside the player, for the first cue they have words for. At most one every
   * forty seconds; `force` for the moments that matter (arriving, a trophy or record, a loss, a legend).
   */
  private companionLine(cues: string[], force: boolean | 'always' = false): { personId: string; text: string } | null {
    const { store } = this.host;
    // One line every forty seconds; the moments that matter may come sooner, but never on top of the last. A legend
    // hooked, landed or lost is always worth a word.
    if (force !== 'always' && this.talk.since < (force ? 12 : 40)) return null;
    const c = companionHere(store.state, store.ctx(), this.cast.zoneId || undefined);
    if (!c) return null;
    const text = companionLine(c, cues, this.talk.recent, this.fx, store.state, store.ctx());
    if (!text) return null;
    this.talk.since = 0;
    this.talk.recent = [...this.talk.recent.slice(-6), text];
    return { personId: c.personId, text };
  }

  speak(cues: string[], force: boolean | 'always' = false): void {
    const line = this.companionLine(cues, force);
    if (line) this.host.companionSay?.(line.personId, line.text);
  }

  private finishLanding(): void {
    const { store, audio } = this.host;
    const bite = this.bite;
    this.bite = null;
    this.hooked = null;
    if (!bite) return this.setPhase('idle');
    const reveal = store.act(landFish, bite, this.cast.zoneId);
    if (this.chase) store.run(escapedFish, bite, this.cast.zoneId, this.chase.taker.speciesId);
    this.chase = null;
    const big = !!reveal.legendaryId || reveal.grade === 'trophy' || reveal.grade === 'record';
    const leg = reveal.legendaryId ? store.content.legendaries[reveal.legendaryId] : null;
    const cues = landCues(reveal.speciesId, reveal.grade, reveal.isNew);
    const said = this.companionLine(leg ? [`land:${leg.id}`, ...(leg.tier === 'legend' ? ['legend'] : []), ...cues] : cues, leg ? 'always' : big);
    if (said) reveal.companion = said;
    // Someone was there when he came in: what they said on the card need not be said again in town.
    if (said && leg) store.act(legendWitnessed, leg.id, said.personId);
    audio.play(reveal.legendaryId || reveal.grade === 'trophy' || reveal.grade === 'record' ? 'trophy' : reveal.isNew ? 'new' : 'catch');
    vibrate(reveal.isNew ? [30, 40, 30, 40, 60] : 30, store.state.settings.haptics);
    this.setPhase('reveal');
    this.host.showReveal(reveal);
  }

  /** The UI has dealt with the reveal card. */
  afterReveal(): void {
    if (this.phase === 'reveal') this.setPhase('idle');
  }

  /** Leaving the scene or opening a menu mid-cast: quietly wind in. */
  reset(): void {
    this.host.audio.reel(0);
    this.endDuel();
    this.follow = null;
    this.coming = null;
    this.takers = [];
    this.chase = null;
    this.steer = 0;
    this.fight = null;
    this.bite = null;
    this.hooked = null;
    this.pendingJunk = null;
    this.holding = false;
    this.pointerStart = null;
    if (this.phase !== 'reveal') this.setPhase('idle');
  }

  get busy(): boolean {
    return this.phase !== 'idle' && this.phase !== 'aiming';
  }

  setPhase(p: FishPhase): void {
    if (this.phase === p) return;
    this.phase = p;
    if (p === 'idle') this.idleAt = this.t;
    this.host.onPhase(p);
  }

  private say(text: string, seconds: number): void {
    this.hint = text;
    this.hintT = seconds;
  }

  /** Where the lure is on the screen: how far it has come in, along the line of the cast. */
  lurePos(): { x: number; y: number } {
    const { d } = this.lure;
    if (this.hole) return this.lineInHole(0, 0);
    const k = this.hop ? clamp(this.hop.t / HOP_S, 0, 1) : 1;
    const y = this.hop ? this.yOut(lerp(this.hop.from, this.out(d), k)) - 0.02 * Math.sin(Math.PI * k) : this.yOf(d);
    const sides: [number, number] = this.hop ? [0.05, 0.95] : this.sidesAt(d);
    return { x: clamp(HANDS.x + Math.tan(this.cast.angle) * (HANDS.y - y) * (this.H / this.W), ...sides), y };
  }

  // ---------- update ----------

  update(dt: number, W: number, H: number): void {
    this.W = W;
    this.H = H;
    this.t += dt;
    const { store, audio } = this.host;
    const b = store.content.balance;
    this.rodWhip = Math.max(0, this.rodWhip - dt * 3);
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.hintT = Math.max(0, this.hintT - dt);
    this.bob += dt;
    for (const r of this.ripples) r.age += dt;
    this.ripples = this.ripples.filter((r) => r.age < r.life);
    for (const d of this.drops) {
      d.age += dt;
      d.vy += DROP_FALL * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    this.drops = this.drops.filter((d) => d.age < 0.7 && !(this.hole && d.vy > 0 && d.y > this.hole.y));
    swim.updateSwimmers(this, dt);
    events.updateEvents(this, dt);
    events.updateSigns(this, dt);
    this.duelFade += ((this.duel ? 1 : 0) - this.duelFade) * clamp(dt * (this.duel ? 0.7 : 1.2), 0, 1);
    if (this.duel) {
      this.duel.t += dt;
      if (this.duel.named >= 0) this.duel.named += dt;
      if (this.duel.first && this.duel.t > 3.4) {
        this.say(this.duel.first, 4);
        this.duel.first = null;
      }
    }
    if (this.taken) {
      this.taken.t += dt;
      if (this.taken.t > 1.3) this.taken = null;
    }
    this.talk.since += dt;
    if (!this.talk.arrived && this.t > 2.5) {
      this.talk.arrived = true;
      this.speak(['arrive'], true);
    }
    if (this.phase === 'waiting') {
      this.talk.quiet += dt;
      if (this.talk.quiet > 28) {
        this.talk.quiet = 0;
        this.speak(['wait']);
      }
    } else if (this.phase !== 'idle') this.talk.quiet = 0;

    switch (this.phase) {
      case 'flying':
        this.flyT += dt;
        if (this.flyT >= this.flyDur) this.landed();
        break;
      case 'waiting': {
        const w = this.wait;
        if (this.swimmers.length) swim.noticeCheck(this, 'waiting');
        if (swim.arriving(this)) break; // a fish is about to take; hold the blind bite for that last moment
        if (!w.nibbling) {
          w.left -= dt;
          if (w.left <= 0) {
            if (w.nibbles > 0 && w.active) {
              w.nibbling = true;
              w.nibbleIn = 0.1;
            } else this.doBite();
          }
        } else {
          w.nibbleIn -= dt;
          if (w.nibbleIn <= 0) {
            if (w.nibbles > 0) {
              w.nibbles--;
              w.nibbleIn = range(this.fx, 0.45, 1.05);
              this.under = 0.35;
              audio.play('nibble');
              vibrate(8, store.state.settings.haptics);
              this.ripples.push({ x: this.floatPos.x, y: this.floatPos.y, age: 0, life: 0.6, size: 0.035 });
            } else this.doBite();
          }
        }
        this.under = Math.max(0, this.under - dt * 1.6);
        break;
      }
      case 'bite':
        this.windowLeft -= dt;
        if (this.windowLeft <= 0) this.missed();
        break;
      case 'retrieve': {
        const l = this.lure;
        const lure = this.rig()?.lure?.lure;
        if (this.hop) {
          // Over the gravel, out of the water: nothing can take it, and it has not come in through any (entry 152).
          this.hop.t += dt;
          this.floatPos = this.lurePos();
          if (this.hop.t >= HOP_S) this.hop = null;
          break;
        }
        const left = { band: this.bandAt(l.d), out: this.out(l.d) };
        l.speed += ((this.holding ? 1 : 0) - l.speed) * clamp(dt * 2.4, 0, 1);
        l.d -= l.speed * RETRIEVE_PER_S * dt;
        if (this.spans && this.bandAt(l.d) !== left.band) {
          this.hop = { from: left.out, t: 0 };
          break;
        }
        audio.reel(this.holding ? 0.4 + 0.6 * l.speed : 0, 0);
        const pos = this.lurePos();
        this.floatPos = pos;
        if (l.speed > 0.15 && this.fx.next() < dt * 4) this.ripples.push({ x: pos.x, y: pos.y, age: 0, life: 0.5, size: 0.025 });
        const inBand = !!lure && l.speed >= lure.speedBand[0] && l.speed <= lure.speedBand[1];
        if (inBand && this.workedIn !== this.zoneAt(l.d).id && !this.coming) this.callLegend(this.zoneAt(l.d));
        const c = this.coming;
        if (c) {
          // He takes as it is worked, or at the last of his water however it is moving. Any follow becomes the take.
          if (l.d <= c.at && (inBand || l.d <= this.endOf(c.zone))) {
            this.coming = null;
            this.follow = null;
            this.takeLure(c.bite, c.zone.id);
          }
          break;
        }
        events.updateFollow(this, dt, l.d);
        if (this.follow) {
          // he is behind the lure: nothing else comes near it
        } else if (inBand) {
          if (this.swimmers.length) swim.noticeCheck(this, 'retrieve');
          if (!swim.arriving(this) && this.fx.next() < l.rate * dt) {
            const bite = store.act(rollBite, this.zoneAt(l.d).id, events.eventAt(this, pos.x, pos.y)?.def.boost);
            if (bite.kind === 'fish') {
              this.takeLure(bite, this.zoneAt(l.d).id);
              break;
            } else if (bite.kind === 'junk') {
              this.pendingJunk = bite.itemId;
              audio.reel(0);
              this.reelIn();
              break;
            }
          }
        } else if (!l.followed && l.rate > 0 && l.speed > 0.2 && l.d < this.cast.d * 0.6 && this.fx.next() < dt * 0.25) {
          l.followed = true;
          const fast = l.speed > (lure?.speedBand[1] ?? 1);
          if (this.hole) this.host.toast(`A bump on the line, then nothing. Too ${fast ? 'fast' : 'slow'}?`, '👀');
          else this.host.toast(fast ? 'A shape followed, then fell behind. Too fast?' : 'A shape followed, then lost interest. Too slow?', '👀');
        }
        if (l.d <= RETRIEVE_END) {
          audio.reel(0);
          // Home from water that is not at the feet: the last of the line comes in over whatever lies between.
          if (this.hole || (this.spans && this.spans[0].near > 0.12)) this.reelIn();
          else this.setPhase('idle');
        }
        break;
      }
      case 'fight': {
        const f = this.fight;
        if (!f) break;
        const wasJumping = f.jumping;
        const steps = Math.max(1, Math.round(dt / (1 / 120)));
        for (let i = 0; i < steps && f.outcome === 'fighting'; i++) stepFight(f, this.holding, dt / steps, this.fightRng, b, this.holding ? this.steer : 0);
        const taker = f.outcome === 'fighting' ? this.hunted(dt) : null;
        if (taker) {
          this.takeFish(taker);
          break;
        }
        audio.reel(this.holding ? 0.5 : 0, clamp(f.tension, 0, 1));
        const p = this.fishPos();
        this.floatPos = p;
        if (this.duel && f.phaseIx !== this.duel.phaseIx) {
          this.duel.phaseIx = f.phaseIx;
          const say = f.phases?.[f.phaseIx]?.say;
          if (say) this.say(say, 4);
          this.splash(p.x, p.y, 12, 1);
        }
        if (this.duel && f.jumping && !wasJumping && this.duel.named < 0) this.duel.named = 0;
        if (f.jumping && !wasJumping) {
          this.jumpT = 0.001;
          audio.play('jump');
          this.splash(p.x, p.y, 16, 1.2);
          vibrate(30, store.state.settings.haptics);
        }
        if (this.jumpT > 0) {
          this.jumpT += dt;
          if (this.hole && this.fx.next() < dt * 14) this.splash(p.x, p.y, 3, 1);
          if (this.jumpT > 0.75) {
            this.jumpT = 0;
            this.splash(p.x, p.y, 12, 1);
          }
        }
        if (f.surge > 1 && this.fx.next() < dt * 10) this.splash(p.x, p.y, 2, 0.6);
        if (this.fx.next() < dt * 3) this.ripples.push({ x: p.x, y: p.y, age: 0, life: 0.7, size: 0.04 });
        if (f.tension > b.fight.redAt && this.fx.next() < dt * 8) vibrate(12, store.state.settings.haptics);
        if (f.outcome !== 'fighting') this.finishFight();
        break;
      }
      case 'landing': {
        this.landT += dt;
        // The fish is as good as in, so one that gives warning is too late for it.
        if (this.chase) this.chase.off += dt;
        const taker = this.bite && !this.bite.legendaryId ? rollTaker(this.takers.filter((t) => !t.warnS), dt, this.fx) : null;
        if (taker) {
          this.takeFish(taker);
          break;
        }
        const k = clamp(this.landT / b.fight.autoLandS, 0, 1);
        // Up a hole the fish stays out of sight below, and the line in the water, until it is on the ice.
        this.floatPos = this.hole ? this.lineInHole(0, 0) : { x: lerp(this.landFrom.x, HANDS.x, k), y: lerp(this.landFrom.y, Y_NEAR + 0.02, k) };
        audio.reel(0.9, 0.2);
        if (this.fx.next() < dt * 12) this.splash(this.floatPos.x, this.floatPos.y, 2, 0.5);
        if (k >= 1) {
          audio.reel(0);
          this.finishLanding();
        }
        break;
      }
      case 'reelin': {
        this.landT += dt;
        const k = clamp(this.landT / 0.55, 0, 1);
        // Up from a hole to the rod, not in across the snow.
        const to = this.hole ? this.rodTip() : { x: HANDS.x, y: Y_NEAR + 0.02 };
        this.floatPos = { x: lerp(this.landFrom.x, to.x, k), y: lerp(this.landFrom.y, to.y, k) };
        if (k >= 1) {
          const junk = this.pendingJunk;
          this.pendingJunk = null;
          this.setPhase('idle');
          if (junk) store.run(landJunk, junk);
        }
        break;
      }
    }
  }

  splash(x: number, y: number, n: number, power: number): void {
    if (this.hole) return this.slop(n, power);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * this.fx.next();
      const v = (0.08 + 0.22 * this.fx.next()) * power;
      this.drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.2, age: 0 });
    }
  }

  /** Water slopping about in the hole: it rises no higher than the painted rim stands over the water, and falls back inside. */
  private slop(n: number, power: number): void {
    const h = this.hole!;
    for (let i = 0; i < n; i++) {
      const from = 1.3 * (this.fx.next() - 0.5);
      const to = 1.5 * (this.fx.next() - 0.5);
      const mid = (from + to) / 2;
      const rise = 1.6 * h.ry * (0.35 + 0.65 * this.fx.next()) * Math.min(1, power) * (1 - mid * mid);
      // Thrown up at this speed it rises that far, and is back at the water in 2 × up / DROP_FALL seconds.
      const up = Math.sqrt(2 * DROP_FALL * rise);
      this.drops.push({ x: h.x + from * h.rx, y: h.y, vx: ((to - from) * h.rx * DROP_FALL) / (2 * up), vy: -up, age: 0 });
    }
    if (n > 8) this.ripples.push({ x: h.x, y: h.y, age: 0, life: 0.7, size: 0.13 });
  }

  // ---------- drawing ----------

  /** Drawn by draw.ts: the water and what is in it. */
  drawWater(g: G, L: Light): void {
    draw.drawWater(this, g, L);
  }

  /** Drawn by draw.ts: the rod, the line and what is over the water. */
  drawOver(g: G, L: Light): void {
    draw.drawOver(this, g, L);
  }
}
