/**
 * The fishing interaction: one continuous touch. Drag to cast, wait or reel,
 * tap to hook, hold and release to fight. Reads state and sends actions; every
 * rule about what bites and who wins lives in sim/.
 */
import type { Legendary, Location, Sign, Taker, WaterEvent, Zone } from '../content/schema';
import type { GameAudio } from '../platform/audio';
import { vibrate } from '../platform/audio';
import { type Cruiser, type FishBite, castRange, drawCruiser, finderReadout, legendDimensionHolds, spoolOf, strikeRate } from '../sim/catch';
import { type World, duration, firstWait, nextWait, rollTaker, takersFor, whenWorld } from '../sim/events';
import { type FightState, coverDir, inCover, startFight, stepFight } from '../sim/fight';
import { VIEW_SIGNS, legendsWithSigns, signChance, signShows } from '../sim/legends';
import { type Rng, clamp, lerp, makeRng, range } from '../sim/rng';
import { moonIndex } from '../sim/time';
import { waterLevel } from '../sim/water';
import {
  type Reveal, beginCast, catchCtx, isDark, landFish, landJunk, loseFish, reactToBait, refusal, rigOf, rigProblem, rollBite, sighting,
  stolenBait, sunAt, finderTier, takenFish, waterEventSeen,
} from '../state/actions';
import { companionHere, companionLine, landCues } from '../state/companions';
import { legendAbroad, legendHooked, legendTook, legendWitnessed, signOpen, witnessSign } from '../state/legends';
import type { Store } from '../state/store';
import type { Light } from './light';
import { type Fit, IDENTITY, fitX } from './fit';
import { TOP_DOWN, drawRoller, drawShape, drawSwimmerHead } from './silhouettes';
import { assetImage } from '../platform/assets';

type G = CanvasRenderingContext2D;

export type FishPhase = 'idle' | 'aiming' | 'flying' | 'waiting' | 'bite' | 'fight' | 'retrieve' | 'landing' | 'reelin' | 'reveal';

export interface FishingHost {
  store: Store;
  audio: GameAudio;
  onPhase(phase: FishPhase): void;
  showReveal(reveal: Reveal): void;
  toast(text: string, glyph?: string, tone?: 'good' | 'warn' | 'info'): void;
  /** Open the field guide on what is known of one zone of this water, now, with the bait on the line. */
  askGuide?(zoneId: string): void;
  /** Screen boxes, in canvas pixels, that buttons over the scene take up: zone tags keep out of them. */
  blocked?(): { l: number; t: number; r: number; b: number }[];
  /** A companion says something, in a bubble at the bottom that never blocks a tap. */
  companionSay?(personId: string, text: string): void;
}

/** A water event on show: where it is, and how long it has been there. */
interface ShownEvent {
  def: WaterEvent;
  x: number;
  /** Cast distance of its centre, 0..1. */
  d: number;
  age: number;
  life: number;
  seed: number;
}

/** A sign of a legend on show across the water: a shadow, a jump or a swirl (improvement spec 12.2). */
interface ShownSign {
  leg: Legendary;
  sign: Sign;
  x: number;
  d: number;
  age: number;
  life: number;
  dir: number;
  /** Witnessed: counted, and the castaway has had their thought about it. */
  seen: boolean;
}

/** Seconds each sign stays on the water. */
const SIGN_LIFE: Record<string, number> = { shadow: 5.5, jump: 1.5, swirl: 2.6 };

interface Swimmer extends Cruiser {
  x: number;
  y: number;
  /** Heading in radians, screen space. */
  dir: number;
  speed: number;
  state: 'cruise' | 'approach' | 'flee';
  t: number;
  noticed: boolean;
  /** Tapped on already: one appearance is one sighting, however often it is tapped. */
  looked?: boolean;
  /** Which way it is drawn facing, -1 to 1, eased so a turn reads as a turn and not a flip. */
  face?: number;
  sightingOnly: boolean;
  shape: string;
  zoneId: string;
  wander: number;
}

interface Ripple {
  x: number;
  y: number;
  age: number;
  life: number;
  size: number;
}

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

const K = 1.6; // perspective strength
const Y_NEAR = 0.895;
const HANDS = { x: 0.5, y: 0.93 };

export class Fishing {
  phase: FishPhase = 'idle';
  private t = 0;
  private W = 1;
  private H = 1;
  private yFar: number;
  private zones: Zone[];
  /** Where each zone's name tag was last drawn while idle, in screen fractions, for taps. */
  private zoneTags: { zoneId: string; x: number; y: number; w: number; h: number }[] = [];
  private holding = false;
  private pointerStart: { x: number; y: number; moved: boolean } | null = null;
  private aim = { power: 0, angle: 0 };
  private cast = { x: 0.5, y: 0.6, d: 0.3, angle: 0, zoneId: '' };
  private floatPos = { x: 0.5, y: 0.6 };
  private flyT = 0;
  private flyDur = 0.7;
  private wait = { left: 0, nibbles: 0, nibbleIn: 0, active: true, quietCasts: 0, nibbling: false };
  private bob = 0;
  private under = 0;
  private bite: FishBite | null = null;
  private windowLeft = 0;
  private fight: FightState | null = null;
  private fightRng: Rng = makeRng(1);
  private lure = { d: 0, speed: 0, rate: 0, followed: false };
  private pendingJunk: string | null = null;
  private landT = 0;
  private landFrom = { x: 0.5, y: 0.6 };
  private swimmers: Swimmer[] = [];
  private spawnIn = 2;
  private ambientIn = 40 + Math.random() * 60;
  private ripples: Ripple[] = [];
  private drops: Drop[] = [];
  private fx: Rng = makeRng((Math.random() * 2 ** 32) >>> 0);
  private hooked: Swimmer | null = null;
  private jumpT = 0;
  private flash = 0;
  private hint = '';
  private hintT = 0;
  private rodWhip = 0;
  /** What the fish finder shows under each zone, refreshed every few seconds. */
  private finder: { at: number; text: Record<string, string> } = { at: -99, text: {} };
  /** Water events on show (spec section 11.1), and seconds until each one here shows next. */
  private events: ShownEvent[] = [];
  private eventNext: Record<string, number> = {};
  private worldAt: { t: number; w: World | null } = { t: -99, w: null };
  /** The thumb's sideways slide while it holds a fish, -1..1, and where it went down. */
  private steer = 0;
  private steerFrom = 0;
  /** Predators that may take the fish now on the line, and the one that just did, for drawing. */
  private takers: Taker[] = [];
  private taken: { x: number; y: number; t: number; shape: string; len: number; dir: number } | null = null;
  /** The companion: seconds since their last line, the last few said, and how long the line has sat quiet. */
  private talk = { since: 30, recent: [] as string[], quiet: 0, arrived: false };
  /** Legends with signs in this water, the signs that can show for this player now, and the ones on show. */
  private legends: Legendary[];
  private openSigns: { leg: Legendary; sign: Sign }[] = [];
  private signsAt = -99;
  private shownSigns: ShownSign[] = [];
  /** A legend following the lure in: he comes up behind it, looks, and turns away. */
  private follow: { leg: Legendary; sign: Sign; t: number; dir: number } | null = null;
  /** A legend on the line (spec 12.4): the light and the sound change, and his name goes across the water at his first jump. */
  private duel: { leg: Legendary; t: number; named: number; phaseIx: number; first: string | null } | null = null;
  private duelFade = 0;
  /** Marks on zone tags: one where a legend is known to live, two when everything known of him holds now. */
  private marks: { at: number; byZone: Record<string, number> } = { at: -99, byZone: {} };
  /** How the scene art sits on this screen, for scene data in image coordinates. */
  private fit: Fit = IDENTITY;

  constructor(private loc: Location, horizon: number, private host: FishingHost) {
    this.yFar = horizon + 0.018;
    this.zones = loc.zones.filter((z) => z.cast).sort((a, b) => a.minCastRange - b.minCastRange);
    this.legends = legendsWithSigns(host.store.content.legendaries, loc.id);
  }

  // ---------- geometry ----------

  /** The horizon moves when the screen changes shape or the scene art loads; the fit places scene data. */
  setHorizon(horizon: number, fit?: Fit): void {
    this.yFar = horizon + 0.018;
    if (fit) this.fit = fit;
  }

  /** Screen y (0..1) for a cast distance (0..1). Far water is compressed toward the horizon. */
  private yOf(d: number): number {
    const f = (1 - 1 / (1 + K * d)) / (1 - 1 / (1 + K));
    return Y_NEAR - (Y_NEAR - this.yFar) * f;
  }

  private dOf(y: number): number {
    const f = clamp((Y_NEAR - y) / (Y_NEAR - this.yFar), 0, 0.999);
    const inner = 1 - f * (1 - 1 / (1 + K));
    return clamp((1 / inner - 1) / K, 0, 1);
  }

  private scaleAt(y: number): number {
    return lerp(0.42, 1, clamp((y - this.yFar) / (Y_NEAR - this.yFar), 0, 1));
  }

  private zoneAt(d: number): Zone {
    let z = this.zones[0];
    for (const c of this.zones) if (d >= c.minCastRange) z = c;
    return z;
  }

  private rodTip(): { x: number; y: number } {
    let x = 0.6;
    let y = 0.735;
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

  private fishPos(): { x: number; y: number } {
    const f = this.fight;
    if (!f) return this.floatPos;
    const d = clamp(f.dist * 1.05, 0.015, 0.98);
    return { x: clamp(0.5 + f.side * 0.34 * (0.35 + 0.65 * f.dist), 0.06, 0.94), y: this.yOf(d) };
  }

  // ---------- input ----------

  private rig() {
    return rigOf(this.host.store.state, this.host.store.content);
  }

  private dark(): boolean {
    return isDark(this.host.store.state, this.host.store.ctx());
  }

  pointerDown(px: number, py: number): void {
    this.holding = true;
    this.pointerStart = { x: px, y: py, moved: false };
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
    if (this.phase === 'idle' && s.moved) {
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
    if (this.phase === 'idle' && s && !s.moved) {
      const tag = this.tagAt(px / this.W, py / this.H);
      if (tag) this.host.askGuide?.(tag);
      else this.lookAt(px / this.W, py / this.H);
    }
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

  /** Tap on the water while idle: note a silhouette. */
  private lookAt(x: number, y: number): void {
    let best: Swimmer | null = null;
    let bestD = 1e9;
    for (const sw of this.swimmers) {
      const len = this.lenOf(sw);
      const d = Math.hypot((sw.x - x) * this.W, (sw.y - y) * this.H) / this.W;
      if (d < Math.max(0.07, len * 0.7) && d < bestD) {
        best = sw;
        bestD = d;
      }
    }
    if (best) {
      this.ripples.push({ x: best.x, y: best.y, age: 0, life: 0.9, size: 0.09 });
      if (best.looked) return;
      best.looked = true;
      this.host.store.run(sighting, best.speciesId, best.zoneId);
    }
  }

  // ---------- casting ----------

  private target(): { x: number; y: number; d: number; reach: number } {
    const rig = this.rig();
    let reach = rig ? castRange(rig) : 0.4;
    if (this.dark() && this.zones[1]) reach = Math.min(reach, this.zones[1].minCastRange - 0.02);
    const d = Math.max(0.05, this.aim.power * reach);
    const y = this.yOf(d);
    const x = clamp(HANDS.x + Math.tan(this.aim.angle) * (HANDS.y - y) * (this.H / this.W), 0.05, 0.95);
    return { x, y, d, reach };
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
    this.flyT = 0;
    this.flyDur = 0.5 + 0.35 * tg.d;
    this.rodWhip = 1;
    this.bite = null;
    this.hooked = null;
    this.takers = [];
    this.pendingJunk = null;
    this.under = 0;
    this.host.audio.play('cast');
    this.setPhase('flying');
  }

  private landed(): void {
    const { store, audio } = this.host;
    this.floatPos = { x: this.cast.x, y: this.cast.y };
    audio.play('plop');
    this.ripples.push({ x: this.cast.x, y: this.cast.y, age: 0, life: 1.2, size: 0.07 });
    this.splash(this.cast.x, this.cast.y, 6, 0.5);
    const ev = this.eventAt(this.cast.x, this.cast.y);
    const plan = store.act(beginCast, this.cast.zoneId, this.aim.power, ev?.def.boost);
    if (!plan) return this.setPhase('idle');
    if (this.aim.power >= 0.92) this.speak(['cast:long']);
    const rig = this.rig();
    if (rig?.method === 'lure') {
      const c = catchCtx(store.state, store.ctx(), this.cast.zoneId, 'lure');
      if (c) c.boost = ev?.def.boost;
      this.lure = { d: this.cast.d, speed: 0, rate: c ? strikeRate(c) : 0, followed: false };
      this.setPhase('retrieve');
      this.say('Hold to retrieve. Pulse to slow it down.', 4);
    } else {
      this.wait = { left: plan.waitS, nibbles: plan.nibbles, nibbleIn: 0, active: plan.active, quietCasts: this.wait.quietCasts, nibbling: false };
      this.setPhase('waiting');
    }
    this.spookOrAttract();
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
    const bite = store.act(rollBite, this.cast.zoneId, this.eventAt(this.floatPos.x, this.floatPos.y)?.def.boost);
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

  private strike(): void {
    const bite = this.bite;
    if (!bite) return;
    this.host.audio.play('hook');
    vibrate([20, 30, 20], this.host.store.state.settings.haptics);
    this.beginFightOrLand(bite, this.cast.d);
  }

  private beginFightOrLand(bite: FishBite, d: number): void {
    const { store } = this.host;
    // A barracuda or a shark hunting here may take the fish on its way in (spec section 11.4).
    const sun = sunAt(store.ctx(), this.loc.id);
    this.takers = takersFor(this.loc, this.cast.zoneId, sun.phase, bite.lengthCm, bite.speciesId, this.world());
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
    this.fight.side = clamp((this.floatPos.x - 0.5) / (0.34 * (0.35 + 0.65 * this.fight.dist)), -1, 1);
    this.setPhase('fight');
    // The first few fish that run for cover: say how to turn them.
    const hinted = store.state.counts.coverHint ?? 0;
    if (leg?.fight?.phases?.length) this.hintT = 0;
    else if (this.fight.cover && bite.outcome !== 'overmatched' && hinted < 3) {
      store.act((st) => { st.counts.coverHint = hinted + 1; });
      this.say(`It wants the ${zone?.structure?.kind ?? 'cover'}. Slide your thumb the other way to turn it.`, 5);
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
    store.run(loseFish, bite, this.cast.zoneId, reason);
    this.speak(bite.legendaryId ? [`lost:${bite.legendaryId}`, `lost:${reason}`, 'lost'] : [`lost:${reason}`, 'lost'], bite.legendaryId ? 'always' : true);
    this.endDuel();
    this.fight = null;
    this.bite = null;
    this.hooked = null;
    this.setPhase('idle');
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
    this.landFrom = p;
    this.landT = 0;
    this.setPhase('reelin');
  }

  // ---------- legends ----------

  /** His signs across the water: each can show while the player fishes in view of it, one at a time, never while he is on the line. */
  private updateSigns(dt: number): void {
    for (const sg of this.shownSigns) {
      sg.age += dt;
      const y = this.yOf(sg.d);
      if (sg.sign.kind === 'swirl' && sg.age < sg.life * 0.6 && this.fx.next() < dt * 4) {
        this.ripples.push({ x: sg.x + (this.fx.next() - 0.5) * 0.03, y, age: 0, life: 1.6, size: 0.06 + 0.05 * this.fx.next() });
      }
      if (sg.sign.kind === 'jump' && sg.age - dt < 0.12 && sg.age >= 0.12) this.splash(sg.x, y, 12, 0.9);
      if (sg.sign.kind === 'jump' && sg.age - dt < 1.05 && sg.age >= 1.05) {
        this.splash(sg.x, y, 18, 1.1);
        this.ripples.push({ x: sg.x, y, age: 0, life: 1.8, size: 0.09 });
      }
      // Witnessed once it has been on the water long enough to be seen.
      if (!sg.seen && sg.age > sg.life * 0.5) {
        sg.seen = true;
        this.host.store.run(witnessSign, sg.leg.id, sg.sign.id);
      }
    }
    this.shownSigns = this.shownSigns.filter((sg) => sg.age < sg.life);
    if (!this.legends.length) return;
    if (this.t - this.signsAt > 2) {
      this.signsAt = this.t;
      const { store } = this.host;
      const w = this.world();
      const st = store.state;
      const ctx = store.ctx();
      this.openSigns = this.legends.flatMap((leg) => leg.signs.filter((g) => signShows(g, w) && signOpen(st, ctx, leg.id, g.id)).map((sign) => ({ leg, sign })));
    }
    if (this.shownSigns.length || this.duel || this.phase === 'fight' || this.phase === 'reveal') return;
    for (const o of this.openSigns) {
      if (!VIEW_SIGNS.has(o.sign.kind) || this.fx.next() >= signChance(o.sign, dt)) continue;
      this.showSign(o.leg, o.sign);
      break;
    }
  }

  /** Put a sign on the water, in his zone: far out, even beyond reach. */
  private showSign(leg: Legendary, sign: Sign): void {
    const zi = this.zones.findIndex((z) => z.id === sign.zone);
    if (zi < 0) return;
    const z = this.zones[zi];
    const far = Math.min(this.zones[zi + 1]?.minCastRange ?? 0.97, 0.97);
    const near = Math.max(z.minCastRange, 0.08);
    const d = range(this.fx, near + (far - near) * 0.2, far - (far - near) * 0.15);
    const ow = this.loc.scene.openWater;
    const k = clamp(d, 0, 1);
    const x = ow ? clamp(fitX(this.fit, range(this.fx, lerp(ow.near[0], ow.far[0], k), lerp(ow.near[1], ow.far[1], k))), 0.12, 0.88) : range(this.fx, 0.2, 0.8);
    this.shownSigns.push({ leg, sign, x, d, age: 0, life: SIGN_LIFE[sign.kind] ?? 3, dir: this.fx.next() < 0.5 ? -1 : 1, seen: false });
    if (sign.kind === 'swirl') this.ripples.push({ x, y: this.yOf(d), age: 0, life: 2, size: 0.1 });
  }

  /** A follow: a lure drawn through his water may bring him up behind it, to look and turn away. */
  private updateFollow(dt: number, lureD: number): void {
    if (this.follow) {
      this.follow.t += dt;
      // He turns away at the feet, or when he has seen enough.
      if (this.follow.t > 3.2 || lureD < 0.08) {
        const f = this.follow;
        this.follow = null;
        this.lure.followed = true;
        const p = this.lurePos();
        this.splash(p.x, p.y + 0.01, 8, 0.7);
        this.ripples.push({ x: p.x, y: p.y + 0.012, age: 0, life: 1.4, size: 0.08 });
        this.host.store.run(witnessSign, f.leg.id, f.sign.id);
      }
      return;
    }
    if (this.lure.followed || !this.rig()?.lure || this.lure.speed < 0.15) return;
    const zoneId = this.zoneAt(lureD).id;
    for (const o of this.openSigns) {
      if (o.sign.kind !== 'follow' || o.sign.zone !== zoneId || this.fx.next() >= signChance(o.sign, dt)) continue;
      this.follow = { leg: o.leg, sign: o.sign, t: 0, dir: this.fx.next() < 0.5 ? -1 : 1 };
      return;
    }
  }

  /** A take: fighting a fish in his water, he may take it. Only fish well under his size. */
  private legendTake(dt: number): { leg: Legendary; sign: Sign } | null {
    const bite = this.bite;
    if (!bite || bite.legendaryId || this.duel) return null;
    for (const o of this.openSigns) {
      if (o.sign.kind !== 'takes' || o.sign.zone !== this.cast.zoneId || bite.lengthCm > o.leg.lengthCm * 0.4) continue;
      if (this.fx.next() < signChance(o.sign, dt)) return o;
    }
    return null;
  }

  /** He is off the line, landed or lost: the light and the sea come back. */
  private endDuel(): void {
    if (!this.duel) return;
    this.duel = null;
    this.host.audio.legend(false);
  }

  /** The marks on zone tags: where a legend is known to live, and whether everything known of him holds now. */
  private zoneMarks(): Record<string, number> {
    if (this.t - this.marks.at < 2) return this.marks.byZone;
    const { store } = this.host;
    const st = store.state;
    const ctx = store.ctx();
    const out: Record<string, number> = {};
    for (const leg of Object.values(store.content.legendaries)) {
      if (leg.spawn.locationId !== this.loc.id || !legendAbroad(st, leg.id) || !st.clues.includes(`${leg.id}:where`)) continue;
      const known = leg.clues.map((c) => c.dimension).filter((d) => d !== 'where' && st.clues.includes(`${leg.id}:${d}`));
      const c = catchCtx(st, ctx, leg.spawn.zone, st.rig.method);
      const now = known.length > 0 && !!c && known.every((d) => legendDimensionHolds(leg, d, c));
      out[leg.spawn.zone] = Math.max(out[leg.spawn.zone] ?? 0, now ? 2 : 1);
    }
    this.marks = { at: this.t, byZone: out };
    return out;
  }

  // ---------- water events ----------

  /** The world as events see it, worked out every couple of seconds. */
  private world(): World {
    if (this.t - this.worldAt.t < 2 && this.worldAt.w) return this.worldAt.w;
    const { store } = this.host;
    const ctx = store.ctx();
    const sun = sunAt(ctx, this.loc.id);
    const w: World = { phase: sun.phase, month: sun.local.month, water: waterLevel(store.content, this.loc.regionId, sun.local.month), moon: moonIndex(ctx.now), local: sun.local };
    this.worldAt = { t: this.t, w };
    return w;
  }

  private updateEvents(dt: number): void {
    for (const e of this.events) {
      e.age += dt;
      // spray and rings on the water, so an event can be spotted out of the corner of an eye
      const k = e.def.kind;
      const rate = k === 'boil' ? 5 : k === 'birds' ? 1.6 : k === 'nervous' ? 2 : k === 'tailing' ? 1.2 : k === 'rollers' ? 0.6 : 0;
      if (rate && this.fx.next() < rate * dt) {
        const r = this.eventR(e);
        const x = e.x + (this.fx.next() - 0.5) * r * 1.6;
        const y = this.yOf(e.d) + (this.fx.next() - 0.5) * r * 0.45 * (this.W / this.H);
        if (k === 'boil' || k === 'birds') this.splash(x, y, k === 'boil' ? 4 : 3, k === 'boil' ? 0.6 : 0.35);
        else this.ripples.push({ x, y, age: 0, life: 1, size: k === 'rollers' ? 0.07 : 0.03 });
      }
    }
    this.events = this.events.filter((e) => e.age < e.life);
    if (!this.loc.events.length) return;
    const w = this.world();
    for (const def of this.loc.events) {
      const zi = this.zones.findIndex((z) => z.id === def.zone);
      if (zi < 0 || !whenWorld(def.when, w)) {
        delete this.eventNext[def.id];
        continue;
      }
      if (this.events.some((e) => e.def.id === def.id)) continue;
      this.eventNext[def.id] = (this.eventNext[def.id] ?? firstWait(def, this.fx)) - dt;
      if (this.eventNext[def.id] > 0) continue;
      this.eventNext[def.id] = nextWait(def, this.fx);
      const z = this.zones[zi];
      const far = Math.min(this.zones[zi + 1]?.minCastRange ?? 0.97, 0.97);
      const near = Math.max(z.minCastRange, 0.08);
      const d = range(this.fx, near + (far - near) * 0.25, far - (far - near) * 0.2);
      // Across the screen: in the scene's open water, if the art says where it is, so birds do not work over a pier deck.
      const ow = this.loc.scene.openWater;
      const k = clamp(d, 0, 1);
      const x = ow ? clamp(fitX(this.fit, range(this.fx, lerp(ow.near[0], ow.far[0], k), lerp(ow.near[1], ow.far[1], k))), 0.06, 0.94) : range(this.fx, 0.2, 0.8);
      this.events.push({ def, x, d, age: 0, life: duration(def, this.fx), seed: this.fx.next() * 1000 });
      this.host.store.run(waterEventSeen, def.id);
      if (this.phase !== 'fight') this.speak([`event:${def.id}`, `event:${def.kind}`]);
    }
  }

  /** Screen size of an event's patch of water. */
  private eventR(e: ShownEvent): number {
    return 0.11 * this.scaleAt(this.yOf(e.d));
  }

  /** The event on show at this point of the water, if the bait is in it. */
  private eventAt(x: number, y: number): ShownEvent | null {
    for (const e of this.events) {
      const r = this.eventR(e) * 1.35;
      const dx = (x - e.x) * this.W;
      const dy = (y - this.yOf(e.d)) * this.H;
      if ((dx * dx) / (r * this.W) ** 2 + (dy * dy) / (r * this.W * 0.45) ** 2 <= 1) return e;
    }
    return null;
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
    const text = companionLine(c, cues, this.talk.recent, this.fx);
    if (!text) return null;
    this.talk.since = 0;
    this.talk.recent = [...this.talk.recent.slice(-6), text];
    return { personId: c.personId, text };
  }

  private speak(cues: string[], force: boolean | 'always' = false): void {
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
    this.takers = [];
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

  private setPhase(p: FishPhase): void {
    if (this.phase === p) return;
    this.phase = p;
    this.host.onPhase(p);
  }

  private say(text: string, seconds: number): void {
    this.hint = text;
    this.hintT = seconds;
  }

  // ---------- sight casting ----------

  private lenOf(sw: Cruiser & { y: number }): number {
    return clamp(sw.lengthCm * 0.003 * this.scaleAt(sw.y), 0.045, 0.6);
  }

  private spawn(kinds: Array<'sight' | 'sighting'>, zone: Zone, rare = false): void {
    const { store } = this.host;
    const sun = sunAt(store.ctx(), this.loc.id);
    const c = drawCruiser({ content: store.content, locationId: this.loc.id, zoneId: zone.id, phase: sun.phase, month: sun.local.month, local: sun.local }, this.fx, kinds);
    if (!c) return;
    const sp = store.content.species[c.speciesId];
    const idx = this.zones.indexOf(zone);
    const next = this.zones[idx + 1];
    const d0 = Math.max(zone.minCastRange, 0.06);
    const d1 = Math.min(next ? next.minCastRange : 0.97, 0.97);
    const d = range(this.fx, d0 + (d1 - d0) * 0.1, d1 - (d1 - d0) * 0.1);
    const fromLeft = this.fx.next() < 0.5;
    const top = TOP_DOWN.has(sp.silhouette);
    this.swimmers.push({
      ...c, x: fromLeft ? -0.12 : 1.12, y: this.yOf(d), dir: fromLeft ? range(this.fx, -0.2, 0.2) : Math.PI + range(this.fx, -0.2, 0.2),
      speed: (top ? 0.025 : range(this.fx, 0.035, 0.07)) * (rare ? 1.6 : 1), state: 'cruise', t: 0, noticed: false,
      sightingOnly: sp.kind === 'sighting', shape: sp.silhouette, zoneId: zone.id, wander: this.fx.next() * 10,
    });
  }

  /** The bait has just landed: spook fish it hit, turn fish that saw it. */
  private spookOrAttract(): void {
    const { x, y } = this.floatPos;
    let spooked = false;
    for (const sw of this.swimmers) {
      if (sw.sightingOnly || sw.state !== 'cruise') continue;
      const L = this.lenOf(sw);
      const dist = Math.hypot((x - sw.x) * this.W, (y - sw.y) * this.H) / (L * this.W);
      if (dist < 1) {
        sw.state = 'flee';
        sw.dir += Math.PI * (0.7 + 0.6 * this.fx.next());
        spooked = true;
      }
    }
    if (spooked) {
      this.host.toast('Right on its head. It bolted.', '💨', 'warn');
      for (const sw of this.swimmers) {
        const near = Math.hypot((x - sw.x) * this.W, (y - sw.y) * this.H) / this.W < 0.3;
        if (near && !sw.sightingOnly && sw.state === 'cruise') {
          sw.state = 'flee';
          sw.dir += Math.PI * 0.8;
        }
      }
      return;
    }
    this.noticeCheck(3.6, 1);
  }

  /** Does any cruising fish have the bait ahead of it and close enough to see? */
  private noticeCheck(maxLengths: number, chance: number): void {
    if (this.hooked || this.swimmers.some((s) => s.state === 'approach')) return;
    const { x, y } = this.phase === 'retrieve' ? this.lurePos() : this.floatPos;
    for (const sw of this.swimmers) {
      if (sw.sightingOnly || sw.state !== 'cruise' || sw.noticed) continue;
      const L = this.lenOf(sw) * this.W;
      const vx = (x - sw.x) * this.W;
      const vy = (y - sw.y) * this.H;
      const dist = Math.hypot(vx, vy);
      if (dist > maxLengths * L || dist < 0.6 * L) continue;
      const ahead = (Math.cos(sw.dir) * vx + Math.sin(sw.dir) * vy) / dist;
      if (ahead < 0.25) continue;
      sw.noticed = true;
      if (this.fx.next() > chance) continue;
      sw.state = 'approach';
      sw.t = 0;
      return;
    }
  }

  private arrive(sw: Swimmer): void {
    const { store } = this.host;
    const zoneId = this.phase === 'retrieve' ? this.zoneAt(this.lure.d).id : this.cast.zoneId;
    const r = store.act(reactToBait, zoneId, sw);
    if (r.kind === 'refuse') {
      sw.state = 'flee';
      sw.speed *= 0.6;
      sw.dir += Math.PI * (0.55 + 0.3 * this.fx.next());
      store.run(refusal, sw.speciesId, r.reason, zoneId);
      return;
    }
    this.swimmers = this.swimmers.filter((s) => s !== sw);
    this.hooked = sw;
    this.bite = r.bite;
    this.cast.zoneId = zoneId;
    if (this.phase === 'retrieve') {
      // A lure is moving: the fish hooks itself on the strike.
      this.floatPos = this.lurePos();
      this.host.audio.play('bite');
      this.splash(this.floatPos.x, this.floatPos.y, 10, 0.8);
      this.strike();
      return;
    }
    this.windowLeft = r.bite.hookWindowS;
    this.under = 1;
    this.flash = 1;
    this.host.audio.play('bite');
    vibrate(40, store.state.settings.haptics);
    this.splash(this.floatPos.x, this.floatPos.y, 5, 0.4);
    this.setPhase('bite');
  }

  private lurePos(): { x: number; y: number } {
    const y = this.yOf(this.lure.d);
    return { x: clamp(HANDS.x + Math.tan(this.cast.angle) * (HANDS.y - y) * (this.H / this.W), 0.05, 0.95), y };
  }

  private updateSwimmers(dt: number): void {
    const dark = this.dark();
    if (dark) {
      this.swimmers = [];
      return;
    }
    // residents of the sight zones
    const sightZones = this.zones.filter((z) => this.loc.sightZones.includes(z.id));
    if (sightZones.length) {
      this.spawnIn -= dt;
      const fish = this.swimmers.filter((sw) => !sw.sightingOnly).length;
      if (this.spawnIn <= 0 && fish < 4) {
        // Most cruisers are on the near flat, where they can be cast to.
        const zone = this.fx.next() < 0.7 ? sightZones[0] : sightZones[sightZones.length - 1];
        this.spawn(['sight'], zone);
        this.spawnIn = range(this.fx, 3, 8);
      }
    }
    // The occasional passer-by: a dolphin off the drop-off, a ray on the flat, a shark over the reef.
    // One at a time and minutes apart, so each one is a moment rather than scenery.
    this.ambientIn -= dt;
    if (this.ambientIn <= 0) {
      const zone = this.zones[Math.floor(this.fx.next() * this.zones.length)];
      if (zone && !this.swimmers.some((sw) => sw.sightingOnly)) this.spawn(['sighting'], zone, true);
      this.ambientIn = range(this.fx, 90, 210);
    }
    const bait = this.phase === 'retrieve' ? this.lurePos() : this.floatPos;
    for (const sw of this.swimmers) {
      sw.t += dt;
      sw.face = (sw.face ?? Math.sign(Math.cos(sw.dir))) + (Math.sign(Math.cos(sw.dir)) - (sw.face ?? 0)) * Math.min(1, dt * 3);
      const sc = this.scaleAt(sw.y);
      if (sw.state === 'cruise') {
        sw.dir += Math.sin(sw.t * 0.7 + sw.wander) * 0.25 * dt;
        // keep to the zone's band of water
        const bandTop = this.yOf(0.97);
        if (sw.y < bandTop + 0.02) sw.dir += 0.6 * dt * Math.sign(Math.cos(sw.dir));
        if (sw.y > Y_NEAR - 0.04) sw.dir -= 0.6 * dt * Math.sign(Math.cos(sw.dir));
      } else if (sw.state === 'approach') {
        const vx = (bait.x - sw.x) * this.W;
        const vy = (bait.y - sw.y) * this.H;
        const want = Math.atan2(vy, vx);
        let diff = want - sw.dir;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        sw.dir += clamp(diff, -3 * dt, 3 * dt);
        const dist = Math.hypot(vx, vy) / this.W;
        if (dist < Math.max(0.025, this.lenOf(sw) * 0.5)) {
          if (this.phase === 'waiting' || this.phase === 'retrieve') this.arrive(sw);
          else sw.state = 'cruise';
          continue;
        }
        if (this.phase !== 'waiting' && this.phase !== 'retrieve') sw.state = 'cruise';
      }
      const v = sw.speed * sc * (sw.state === 'flee' ? 4 : sw.state === 'approach' ? 1.8 : 1);
      sw.x += Math.cos(sw.dir) * v * dt;
      sw.y += Math.sin(sw.dir) * v * dt * (this.W / this.H) * 0.6;
    }
    this.swimmers = this.swimmers.filter((s) => s.x > -0.25 && s.x < 1.25 && s.y > this.yFar - 0.02 && s.y < 1.05 && s.t < 90);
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
      d.vy += 1.6 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    this.drops = this.drops.filter((d) => d.age < 0.7);
    this.updateSwimmers(dt);
    this.updateEvents(dt);
    this.updateSigns(dt);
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
        if (this.swimmers.length) this.noticeCheck(2.6, 0.75);
        if (this.swimmers.some((s) => s.state === 'approach')) break; // a fish is coming; hold the blind bite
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
        l.speed += ((this.holding ? 1 : 0) - l.speed) * clamp(dt * 2.4, 0, 1);
        l.d -= l.speed * 0.115 * dt;
        audio.reel(this.holding ? 0.4 + 0.6 * l.speed : 0, 0);
        const pos = this.lurePos();
        this.floatPos = pos;
        if (l.speed > 0.15 && this.fx.next() < dt * 4) this.ripples.push({ x: pos.x, y: pos.y, age: 0, life: 0.5, size: 0.025 });
        const inBand = !!lure && l.speed >= lure.speedBand[0] && l.speed <= lure.speedBand[1];
        this.updateFollow(dt, l.d);
        if (this.follow) {
          // he is behind the lure: nothing else comes near it
        } else if (inBand) {
          if (this.swimmers.length) this.noticeCheck(3, 0.9);
          if (!this.swimmers.some((s) => s.state === 'approach') && this.fx.next() < l.rate * dt) {
            const bite = store.act(rollBite, this.zoneAt(l.d).id, this.eventAt(pos.x, pos.y)?.def.boost);
            if (bite.kind === 'fish') {
              this.bite = bite;
              this.cast.zoneId = this.zoneAt(l.d).id;
              audio.play('bite');
              this.splash(pos.x, pos.y, 10, 0.8);
              audio.reel(0);
              this.strike();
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
          this.host.toast(l.speed > (lure?.speedBand[1] ?? 1) ? 'A shape followed, then fell behind. Too fast?' : 'A shape followed, then lost interest. Too slow?', '👀');
        }
        if (l.d <= 0.035) {
          audio.reel(0);
          this.setPhase('idle');
        }
        break;
      }
      case 'fight': {
        const f = this.fight;
        if (!f) break;
        const wasJumping = f.jumping;
        const steps = Math.max(1, Math.round(dt / (1 / 120)));
        for (let i = 0; i < steps && f.outcome === 'fighting'; i++) stepFight(f, this.holding, dt / steps, this.fightRng, b, this.holding ? this.steer : 0);
        const taker = f.outcome === 'fighting' ? rollTaker(this.takers, dt, this.fx) ?? this.legendTake(dt) : null;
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
        const taker = this.bite && !this.bite.legendaryId ? rollTaker(this.takers, dt, this.fx) : null;
        if (taker) {
          this.takeFish(taker);
          break;
        }
        const k = clamp(this.landT / b.fight.autoLandS, 0, 1);
        this.floatPos = { x: lerp(this.landFrom.x, HANDS.x, k), y: lerp(this.landFrom.y, Y_NEAR + 0.02, k) };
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
        this.floatPos = { x: lerp(this.landFrom.x, HANDS.x, k), y: lerp(this.landFrom.y, Y_NEAR + 0.02, k) };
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

  private splash(x: number, y: number, n: number, power: number): void {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * this.fx.next();
      const v = (0.08 + 0.22 * this.fx.next()) * power;
      this.drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.2, age: 0 });
    }
  }

  // ---------- drawing ----------

  /**
   * Air-breathers seen at the surface rather than under it: dolphins as backs and fins rolling over in a
   * small pod, otters as heads with a wake, a family in a line. A slow cycle that fades in and out with the
   * water rather than popping up and vanishing.
   */
  private drawSurfacer(g: G, L: Light, sw: Swimmer, lenN: number, fade: number): void {
    const { W, H } = this;
    const sp = this.host.store.content.species[sw.speciesId];
    // A wet back reads darker than the animal's colour in the field guide; the boto keeps more of its pink.
    const wet = (hex: string, k: number) => {
      const n = parseInt(hex.slice(1), 16);
      const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k).toString(16).padStart(2, '0'));
      return `#${c.join('')}`;
    };
    const fill = L.shade(wet(sp.tint?.body ?? '#7f8c96', sw.speciesId === 'inia-geoffrensis' ? 0.8 : 0.55));
    const light = `rgba(255,255,255,${0.5 * (1 - 0.6 * L.night)})`;
    const foam = `rgba(255,255,255,${0.75 * (1 - 0.5 * L.night)})`;
    const heading = Math.cos(sw.dir) < 0 ? -1 : 1;
    const otter = sp.silhouette === 'otter';
    const n = Math.floor(sw.wander);
    // The boto mostly travels alone; the others in twos and threes.
    const pod = otter ? 2 + (n % 3) : sw.speciesId === 'inia-geoffrensis' ? 1 + (n % 4 === 0 ? 1 : 0) : 1 + (n % 3);
    const fin = sw.speciesId === 'inia-geoffrensis' ? 0.035 : sw.speciesId === 'sotalia-fluviatilis' ? 0.11 : 0.16;
    for (let i = pod - 1; i >= 0; i--) {
      const t = sw.t + sw.wander - i * (otter ? 0.3 : 0.55);
      const size = lenN * W * (i ? 0.85 : 1);
      g.save();
      g.translate((sw.x - heading * i * lenN * (otter ? 0.85 : 0.6)) * W, sw.y * H + i * lenN * W * 0.12);
      if (heading > 0) g.scale(-1, 1);
      g.scale(size, size);
      g.globalAlpha = fade * (1 - 0.3 * L.night);
      if (otter) {
        const cycle = 9 + (n % 3);
        const c = (((t % cycle) + cycle) % cycle) - (cycle - 1.4);
        drawSwimmerHead(g, t, c > 0 ? c / 1.4 : -1, { fill, light, foam });
      } else {
        const period = 5.2 + (n % 3) * 0.4;
        const up = sw.speciesId === 'inia-geoffrensis' ? 2.1 : 1.6;
        const c = ((t % period) + period) % period;
        if (c < up) {
          drawRoller(g, c / up, { fill, light, foam, fin });
          if (i === 0 && c / up > 0.8 && c / up < 0.86 && this.fx.next() < 0.3) this.ripples.push({ x: sw.x + heading * lenN * 0.3, y: sw.y, age: 0, life: 1.2, size: lenN * 0.5 });
        }
      }
      g.restore();
    }
  }

  /** Things in and under the water: silhouettes, ripples. Drawn before foreground land. */
  drawWater(g: G, L: Light): void {
    const { W, H } = this;
    const content = this.host.store.content;
    const ink = L.night > 0.5 ? 'rgba(4,10,24,' : 'rgba(10,36,48,';
    const drawFish = (shape: string, x: number, y: number, lenN: number, dir: number, alpha: number, t: number, top: boolean, face?: number) => {
      const len = lenN * W;
      g.save();
      g.translate(x * W, y * H);
      // shadow on the bottom, a little below the fish
      if (top) g.rotate(dir + Math.PI);
      else {
        // seen side-on: narrow through a turn rather than flipping in one frame
        const f = face ?? Math.sign(Math.cos(dir));
        g.scale(-(Math.sign(f) || 1) * Math.max(0.15, Math.abs(f)), 1);
        g.rotate(Math.sin(t * 3) * 0.035);
      }
      g.scale(len, len * (top ? 1 : 0.9));
      g.globalAlpha = alpha * 0.25;
      g.translate(0.03, 0.09);
      drawShape(g, shape, { fill: `${ink}1)`, flat: true });
      g.translate(-0.03, -0.09);
      g.globalAlpha = alpha;
      drawShape(g, shape, { fill: `${ink}1)`, flat: true });
      g.restore();
    };
    for (const sw of this.swimmers) {
      const fade = clamp(Math.min(sw.t * 1.5, 1), 0, 1) * (sw.state === 'flee' ? 0.5 : 1);
      const lenN = this.lenOf(sw);
      const sp = content.species[sw.speciesId];
      if (sp.silhouette === 'dolphin' || sp.silhouette === 'otter') {
        this.drawSurfacer(g, L, sw, lenN, fade);
        continue;
      }
      drawFish(sw.shape, sw.x, sw.y, lenN, sw.dir, 0.5 * fade * (1 - 0.4 * L.night), sw.t + sw.wander, TOP_DOWN.has(sw.shape), sw.face);
    }
    // the fish on the line, as a shape under the surface
    if (this.bite && (this.phase === 'fight' || this.phase === 'landing' || this.phase === 'bite') && this.jumpT === 0) {
      const sp = content.species[this.bite.speciesId];
      const p = this.phase === 'bite' ? { x: this.floatPos.x, y: this.floatPos.y + 0.012 } : this.floatPos;
      const lenN = clamp(this.bite.lengthCm * 0.003 * this.scaleAt(p.y), 0.045, 0.6);
      const dir = this.fight ? (this.fight.sideVel >= 0 ? 0 : Math.PI) : Math.PI / 2;
      drawFish(sp.silhouette, p.x, p.y + 0.008, lenN, dir, this.phase === 'bite' ? 0.3 : 0.46, this.t * 2, TOP_DOWN.has(sp.silhouette));
    }
    this.drawEvents(g, L, 'water');
    // a legend's signs under the surface: a long shadow, or the dark heart of a swirl
    for (const sg of this.shownSigns) {
      const y = this.yOf(sg.d);
      const sp = content.species[sg.leg.speciesId];
      const k = sg.age / sg.life;
      const lenN = clamp(sg.leg.lengthCm * 0.003 * this.scaleAt(y), 0.08, 0.6);
      if (sg.sign.kind === 'shadow') {
        const a = (k < 0.25 ? k / 0.25 : k > 0.7 ? (1 - k) / 0.3 : 1) * 0.42 * (1 - 0.3 * L.night);
        drawFish(sp.silhouette, sg.x + sg.dir * (k - 0.5) * 0.05, y, lenN, sg.dir > 0 ? 0 : Math.PI, a, this.t * 0.5, TOP_DOWN.has(sp.silhouette));
      } else if (sg.sign.kind === 'swirl') {
        const a = (k < 0.15 ? k / 0.15 : 1 - k) * 0.32;
        g.fillStyle = `${ink}${a})`;
        g.beginPath();
        g.ellipse(sg.x * W, y * H, lenN * W * 0.32 * (0.6 + k), lenN * W * 0.1 * (0.6 + k), 0, 0, 7);
        g.fill();
      }
    }
    // a legend come up behind the lure: a long shape trailing it in, nose to the hook
    if (this.follow && this.phase === 'retrieve') {
      const f = this.follow;
      const p = this.lurePos();
      const sp = content.species[f.leg.speciesId];
      const len = clamp(f.leg.lengthCm * 0.003 * this.scaleAt(p.y), 0.08, 0.6) * W;
      const a = Math.min(1, f.t / 0.8) * (f.t > 2.6 ? Math.max(0, 1 - (f.t - 2.6) / 0.6) : 1) * 0.42 * (1 - 0.3 * L.night);
      g.save();
      g.translate(p.x * W, (p.y + 0.004) * H);
      g.scale(1, 0.45);
      g.rotate(-Math.PI / 2 + f.dir * 0.18 + Math.sin(this.t * 2.2) * 0.06);
      g.scale(len, len * 0.8);
      g.translate(0.55, 0);
      g.globalAlpha = a;
      drawShape(g, sp.silhouette, { fill: `${ink}1)`, flat: true });
      g.restore();
    }
    // the predator that just took the fish: a lunge through the swirl, and gone
    if (this.taken) {
      const tk = this.taken;
      const k = tk.t / 1.3;
      const alpha = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * 0.6;
      drawFish(tk.shape, tk.x + tk.dir * (k - 0.25) * 0.22, tk.y + 0.006, tk.len, tk.dir > 0 ? 0 : Math.PI, Math.max(0, alpha), this.t * 4, TOP_DOWN.has(tk.shape));
    }
    // ripples
    for (const r of this.ripples) {
      const k = r.age / r.life;
      g.strokeStyle = `rgba(255,255,255,${0.55 * (1 - k) * (1 - 0.4 * L.night)})`;
      g.lineWidth = Math.max(1, H * 0.0022);
      g.beginPath();
      const sc = this.scaleAt(r.y);
      g.ellipse(r.x * W, r.y * H, r.size * W * (0.3 + k) * sc, r.size * W * (0.3 + k) * sc * 0.32, 0, 0, 7);
      g.stroke();
    }
  }

  /** Line, float, rod and gauges. Drawn over everything. */
  drawOver(g: G, L: Light): void {
    const { W, H } = this;
    const rig = this.rig();
    if (!rig) return;
    const b = this.host.store.content.balance;
    const tip = this.rodTip();
    const active = this.phase !== 'idle' && this.phase !== 'aiming' && this.phase !== 'reveal';
    this.drawEvents(g, L, 'air');
    if (this.phase === 'fight' && this.fight?.cover) this.drawCover(g, this.fight);

    if (this.phase === 'aiming') this.drawAim(g, L, tip);
    if (this.phase === 'idle') this.drawZoneTags(g);
    else this.zoneTags = [];

    // where the line meets the water (or the float in the air)
    let end = { ...this.floatPos };
    if (this.phase === 'flying') {
      const k = clamp(this.flyT / this.flyDur, 0, 1);
      const e = 1 - (1 - k) * (1 - k);
      end = { x: lerp(tip.x, this.cast.x, e), y: lerp(tip.y, this.cast.y, e) - Math.sin(Math.PI * k) * (0.1 + 0.16 * this.cast.d) };
    }
    const bobY = this.phase === 'waiting' || this.phase === 'bite' ? Math.sin(this.bob * 2.3) * 0.0035 : 0;

    if (active) {
      const tension = this.fight ? clamp(this.fight.tension, 0, 1) : this.phase === 'landing' || this.phase === 'reelin' ? 0.6 : 0.1;
      const sag = (1 - tension) * 0.07;
      const hot = this.fight && this.fight.tension > b.fight.redAt;
      g.strokeStyle = hot ? `rgba(255,${80 + 60 * Math.sin(this.t * 30)},70,0.95)` : `rgba(250,250,245,${0.75 - 0.3 * L.night})`;
      g.lineWidth = Math.max(1, W * 0.0028);
      g.beginPath();
      g.moveTo(tip.x * W, tip.y * H);
      g.quadraticCurveTo(((tip.x + end.x) / 2) * W, ((tip.y + end.y) / 2 + sag) * H, end.x * W, (end.y + bobY) * H);
      g.stroke();
    }

    // float or lure
    if (active && this.phase !== 'fight' && this.phase !== 'landing') {
      const sc = this.phase === 'flying' ? 0.8 : this.scaleAt(end.y);
      const r = W * 0.022 * Math.max(sc, 0.62);
      const x = end.x * W;
      const y = (end.y + bobY) * H + this.under * r * 1.3;
      if (rig.method === 'lure') {
        g.fillStyle = '#f4f1e6';
        g.beginPath();
        g.ellipse(x, y, r * 1.3, r * 0.45, -0.3, 0, 7);
        g.fill();
        g.fillStyle = '#d24a3a';
        g.beginPath();
        g.arc(x - r, y - r * 0.15, r * 0.35, 0, 7);
        g.fill();
      } else {
        const coconut = rig.float?.id === 'coconut-float';
        g.save();
        g.beginPath();
        g.rect(x - r * 2, y - r * 4, r * 4, r * 4 + (this.phase === 'flying' ? r * 4 : r * 0.25));
        g.clip();
        g.fillStyle = coconut ? '#7a5230' : '#e6e2d6';
        g.beginPath();
        g.ellipse(x, y - r * 0.3, r * 0.8, r, 0, 0, 7);
        g.fill();
        g.fillStyle = coconut ? '#f0e6cc' : '#d8402f';
        g.beginPath();
        g.ellipse(x, y - r * 0.75, r * 0.72, r * 0.55, 0, Math.PI, 0);
        g.fill();
        g.strokeStyle = '#2a2a2a';
        g.lineWidth = Math.max(1, r * 0.16);
        g.beginPath();
        g.moveTo(x, y - r * 1.25);
        g.lineTo(x, y - r * 2.1);
        g.stroke();
        g.restore();
      }
      if (this.phase === 'bite') {
        // unmistakable: the float is gone and the water flashes
        const k = clamp(this.windowLeft / Math.max(0.1, this.bite?.hookWindowS ?? 1), 0, 1);
        g.strokeStyle = `rgba(255,255,255,${0.9})`;
        g.lineWidth = W * 0.008;
        g.beginPath();
        g.arc(x, y - r * 3.6, r * 2.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
        g.stroke();
        g.fillStyle = '#fff';
        g.font = `800 ${Math.round(r * 3)}px ui-rounded, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('!', x, y - r * 3.5);
      }
    }

    // a leaping fish
    if (this.jumpT > 0 && this.bite) {
      const sp = this.host.store.content.species[this.bite.speciesId];
      const k = this.jumpT / 0.75;
      const p = this.floatPos;
      const lenN = clamp(this.bite.lengthCm * 0.003 * this.scaleAt(p.y), 0.06, 0.6);
      g.save();
      g.translate(p.x * W, (p.y - Math.sin(Math.PI * k) * lenN * 0.9 * (W / H)) * H);
      g.rotate(-1.1 + k * 2.2);
      g.scale(lenN * W, lenN * W);
      drawShape(g, sp.silhouette, { fill: L.shade(sp.tint?.body ?? '#aab'), accent: sp.tint?.accent ? L.shade(sp.tint.accent) : undefined });
      g.restore();
    }

    // a legend clearing the water far out
    for (const sg of this.shownSigns) {
      if (sg.sign.kind !== 'jump') continue;
      const k = clamp((sg.age - 0.12) / 0.93, 0, 1);
      if (k <= 0 || k >= 1) continue;
      const sp = this.host.store.content.species[sg.leg.speciesId];
      const y = this.yOf(sg.d);
      const lenN = clamp(sg.leg.lengthCm * 0.003 * this.scaleAt(y), 0.08, 0.6);
      g.save();
      // Far out, so a low arc: a long body clearing the water by about its own depth.
      g.translate((sg.x + sg.dir * (k - 0.5) * lenN * 0.8) * W, (y - Math.sin(Math.PI * k) * lenN * 0.28 * (W / H)) * H);
      g.rotate(-sg.dir * (0.9 - 1.8 * k));
      g.scale((sg.dir > 0 ? -1 : 1) * lenN * W, lenN * W);
      drawShape(g, sp.silhouette, { fill: L.shade(sp.tint?.body ?? '#aab'), accent: sp.tint?.accent ? L.shade(sp.tint.accent) : undefined });
      g.restore();
    }

    // spray
    g.fillStyle = `rgba(255,255,255,${0.85 - 0.3 * L.night})`;
    for (const d of this.drops) {
      g.globalAlpha = 1 - d.age / 0.7;
      g.beginPath();
      g.arc(d.x * W, d.y * H, W * 0.005, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;

    this.drawRod(g, L, tip, rig.rod.id, !!rig.reel);

    if (this.duelFade > 0.01) this.drawDuel(g);
    if (this.flash > 0) {
      g.fillStyle = `rgba(255,255,255,${this.flash * 0.18})`;
      g.fillRect(0, 0, W, H);
    }
    if (this.phase === 'fight' && this.fight) this.drawTension(g, this.fight);
    if (this.phase === 'retrieve') this.drawLureGauge(g);
    if (this.hintT > 0 && this.hint) this.drawHint(g, this.hint, Math.min(1, this.hintT));
  }

  private drawRod(g: G, L: Light, tip: { x: number; y: number }, rodId: string, reel: boolean): void {
    const { W, H } = this;
    const butt = { x: 0.93, y: 1.04 };
    const bend = this.fight ? clamp(this.fight.tension, 0, 1.2) * 0.07 : this.phase === 'bite' ? 0.03 : 0;
    // The joint between the stiff butt section and the bending top.
    const cx = (butt.x + tip.x) / 2 + 0.05 + bend;
    const cy = (butt.y + tip.y) / 2 - 0.03 - bend * 0.6;
    const col = rodId.includes('bamboo') ? '#c2a85c' : rodId.includes('old') ? '#6e5540' : rodId.includes('glass') ? '#8a6a3a' : '#3d4a56';
    const ink = L.shade('#2a2420');
    // the bending top: a tapered blank, outlined like the painted art, with its guides
    const mid = { x: (cx * 0.5 + tip.x * 0.5 + bend * 0.2), y: (cy * 0.5 + tip.y * 0.5 - bend * 0.3) };
    const at = (k: number) => ({
      x: (1 - k) * (1 - k) * cx + 2 * (1 - k) * k * mid.x + k * k * tip.x,
      y: (1 - k) * (1 - k) * cy + 2 * (1 - k) * k * mid.y + k * k * tip.y,
    });
    g.lineCap = 'round';
    const N = 8;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) {
        const a = at(i / N);
        const b = at((i + 1) / N);
        const w = lerp(0.0085, 0.0032, i / N) * W;
        g.strokeStyle = pass === 0 ? ink : L.shade(col);
        g.lineWidth = pass === 0 ? w + Math.max(1.2, W * 0.0028) : w;
        g.beginPath();
        g.moveTo(a.x * W, a.y * H);
        g.lineTo(b.x * W, b.y * H);
        g.stroke();
      }
    }
    g.fillStyle = L.shade('#d8d2c4');
    g.strokeStyle = ink;
    g.lineWidth = Math.max(1, W * 0.002);
    for (const k of [0.25, 0.55, 0.82]) {
      const p = at(k);
      g.beginPath();
      g.arc(p.x * W, p.y * H, W * 0.0042, 0, 7);
      g.fill();
      g.stroke();
    }
    // the butt section: painted art when there is some, lined up along the frame's diagonal
    const art = assetImage(`rod/${rodId}`);
    if (art && art.width) {
      const dx = (cx - butt.x) * W;
      const dy = (cy - butt.y) * H;
      const S = art.width;
      g.save();
      g.translate(butt.x * W, butt.y * H);
      g.rotate(Math.atan2(dy, dx) + (3 * Math.PI) / 4);
      const k = Math.hypot(dx, dy) / (S * Math.SQRT2);
      g.scale(k, k);
      g.filter = L.night > 0.3 ? `brightness(${1 - 0.55 * L.night})` : 'none';
      g.drawImage(art, -S, -S, S, S);
      g.restore();
    } else {
      const cpx = butt.x * 0.55 + cx * 0.45;
      const cpy = butt.y * 0.55 + cy * 0.45;
      const blank = () => {
        g.beginPath();
        g.moveTo(butt.x * W, butt.y * H);
        g.quadraticCurveTo(cpx * W, cpy * H, cx * W, cy * H);
        g.stroke();
      };
      g.strokeStyle = ink;
      g.lineWidth = W * 0.016 + Math.max(1.5, W * 0.003);
      blank();
      g.strokeStyle = L.shade(col);
      g.lineWidth = W * 0.016;
      blank();
      // a lighter stripe down the blank, from the upper-left light
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = W * 0.004;
      g.save();
      g.translate(-W * 0.003, -W * 0.002);
      blank();
      g.restore();
      // the grip, and a reel below it when there is one
      const gp = (k: number) => ({ x: butt.x + (cx - butt.x) * k, y: butt.y + (cy - butt.y) * k });
      // the bottom of the section sits under the toolbar: the grip runs up into view, the reel above it
      const g0 = gp(0.02);
      const g1 = gp(0.6);
      g.strokeStyle = ink;
      g.lineWidth = W * 0.026 + Math.max(1.5, W * 0.003);
      g.beginPath();
      g.moveTo(g0.x * W, g0.y * H);
      g.lineTo(g1.x * W, g1.y * H);
      g.stroke();
      g.strokeStyle = L.shade(rodId.includes('old') || rodId.includes('bamboo') ? '#8b6b4a' : '#c9a77a');
      g.lineWidth = W * 0.026;
      g.stroke();
      if (reel) {
        const r = gp(0.7);
        g.fillStyle = L.shade('#5d6670');
        g.strokeStyle = ink;
        g.lineWidth = Math.max(1.2, W * 0.0025);
        g.beginPath();
        g.ellipse(r.x * W + W * 0.018, r.y * H + W * 0.01, W * 0.03, W * 0.022, -0.6, 0, 7);
        g.fill();
        g.stroke();
      }
    }
    if (L.torch) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const r = W * (0.75 + 0.02 * Math.sin(this.t * 11));
      const grad = g.createRadialGradient(0.5 * W, 0.9 * H, 0, 0.5 * W, 0.9 * H, r);
      grad.addColorStop(0, `rgba(255,170,80,${0.34 * L.night})`);
      grad.addColorStop(0.5, `rgba(255,150,70,${0.12 * L.night})`);
      grad.addColorStop(1, 'rgba(255,150,70,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      g.restore();
    }
  }

  /**
   * Water events, painted where they happen: birds wheeling and diving, a boil of white water, tails on the flat,
   * a dark school, backs rolling, a nervous patch. `air` is what shows above the surface (the birds).
   */
  private drawEvents(g: G, L: Light, layer: 'water' | 'air'): void {
    const { W, H } = this;
    const hash = (n: number) => {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const dim = 1 - 0.45 * L.night;
    for (const e of this.events) {
      const kind = e.def.kind;
      if ((layer === 'air') !== (kind === 'birds')) continue;
      const y = this.yOf(e.d);
      const sc = this.scaleAt(y);
      const cx = e.x * W;
      const cy = y * H;
      const r = this.eventR(e) * W;
      const a = clamp(Math.min(e.age / 1.5, (e.life - e.age) / 2, 1), 0, 1) * dim;
      const t = e.age;
      g.save();
      switch (kind) {
        case 'birds': {
          // Terns and boobies wheeling over the bait, one now and then folding up and dropping in.
          const n = 8;
          g.lineCap = 'round';
          for (let i = 0; i < n; i++) {
            const ph = t * 0.9 + (i * Math.PI * 2) / n + e.seed;
            let bx = cx + Math.cos(ph) * r * 1.25;
            let by = cy - H * 0.06 * Math.max(0.7, sc) - Math.sin(ph) * r * 0.25 - (i % 3) * H * 0.016 * Math.max(0.7, sc);
            const k = ((t + i * 1.37 + e.seed) % 4.2) / 4.2;
            const diving = k > 0.82;
            if (diving) {
              const q = (k - 0.82) / 0.18;
              bx = lerp(bx, cx + (hash(e.seed + i) - 0.5) * r, q);
              by = lerp(by, cy, q * q);
            }
            const span = W * 0.03 * Math.max(0.75, sc) * (diving ? 0.55 : 1);
            const flap = diving ? -0.2 : Math.sin(t * 11 + i * 1.7) * 0.5;
            g.strokeStyle = `rgba(28,30,36,${0.9 * a})`;
            g.lineWidth = Math.max(1.8, W * 0.0048);
            g.beginPath();
            g.moveTo(bx - span, by - span * (0.25 + flap * 0.5));
            g.quadraticCurveTo(bx - span * 0.45, by - span * (0.45 + flap * 0.3), bx, by);
            g.quadraticCurveTo(bx + span * 0.45, by - span * (0.45 + flap * 0.3), bx + span, by - span * (0.25 + flap * 0.5));
            g.stroke();
          }
          break;
        }
        case 'boil': {
          // White water: the bait bursting out ahead of whatever is under it.
          for (let i = 0; i < 6; i++) {
            const slot = Math.floor(t * 1.6 + hash(e.seed + i) * 3);
            const q = (t * 1.6 + hash(e.seed + i) * 3) % 1;
            const px = cx + (hash(e.seed + i * 13 + slot) - 0.5) * r * 1.7;
            const py = cy + (hash(e.seed + i * 29 + slot) - 0.5) * r * 0.5;
            const rr = r * (0.12 + 0.2 * q);
            g.fillStyle = `rgba(255,255,255,${0.55 * (1 - q) * a})`;
            g.beginPath();
            g.ellipse(px, py, rr, rr * 0.36, 0, 0, 7);
            g.fill();
          }
          break;
        }
        case 'tailing': {
          // Tails up on the flat, waving as the fish root for crabs head down.
          for (let i = 0; i < 3; i++) {
            const up = Math.sin(t * 1.3 + i * 2.1 + e.seed);
            if (up < 0.15) continue;
            const px = cx + (hash(e.seed + i * 7) - 0.5) * r * 1.6 + Math.sin(t * 0.25 + i) * r * 0.2;
            const py = cy + (hash(e.seed + i * 11) - 0.5) * r * 0.45;
            const h = r * 0.38 * Math.min(1, (up - 0.15) * 3);
            const w = h * 0.55;
            g.translate(px, py);
            g.rotate(Math.sin(t * 5 + i) * 0.25);
            g.fillStyle = `rgba(28,40,46,${0.75 * a})`;
            g.beginPath();
            g.moveTo(-w * 0.15, 0);
            g.lineTo(-w, -h);
            g.quadraticCurveTo(0, -h * 0.55, w, -h);
            g.lineTo(w * 0.15, 0);
            g.closePath();
            g.fill();
            g.setTransform(1, 0, 0, 1, 0, 0);
          }
          break;
        }
        case 'school': {
          // A dark cloud of fish under the surface, drifting, now and then a flank turning silver.
          const drift = Math.sin(t * 0.15 + e.seed) * r * 0.25;
          const shade = g.createRadialGradient(cx + drift, cy, 0, cx + drift, cy, r);
          shade.addColorStop(0, `rgba(10,30,40,${0.3 * a})`);
          shade.addColorStop(1, 'rgba(10,30,40,0)');
          g.fillStyle = shade;
          g.beginPath();
          g.ellipse(cx + drift, cy, r * 1.1, r * 0.36, 0, 0, 7);
          g.fill();
          for (let i = 0; i < 36; i++) {
            const px = cx + drift + (hash(e.seed + i) - 0.5) * r * 1.8 + Math.sin(t * 0.7 + i) * r * 0.12;
            const py = cy + (hash(e.seed + i * 7) - 0.5) * r * 0.5 + Math.cos(t * 0.9 + i) * r * 0.04;
            const glint = Math.sin(t * 4 + i * 1.3) > 0.94;
            g.fillStyle = glint ? `rgba(240,244,248,${0.9 * a})` : `rgba(12,30,40,${0.6 * a})`;
            g.beginPath();
            g.ellipse(px, py, r * 0.09, r * 0.028, 0.1, 0, 7);
            g.fill();
          }
          break;
        }
        case 'rollers': {
          // A back breaks the surface in a slow arc, fin and all, and goes down again.
          const cyc = (t + e.seed) / 3.2;
          const q = (cyc % 1) / 0.4;
          if (q <= 1) {
            const px = cx + (hash(Math.floor(cyc) + e.seed) - 0.5) * r * 1.3;
            const wb = r * 0.55;
            const hb = wb * 0.3 * Math.sin(Math.PI * q);
            g.fillStyle = `rgba(150,162,172,${0.9 * a})`;
            g.beginPath();
            g.ellipse(px, cy, wb, hb, 0, Math.PI, 0);
            g.fill();
            if (q > 0.3 && q < 0.75) {
              g.fillStyle = `rgba(40,48,56,${0.85 * a})`;
              g.beginPath();
              g.moveTo(px - wb * 0.05, cy - hb * 0.9);
              g.lineTo(px + wb * 0.18, cy - hb * 0.9 - wb * 0.32);
              g.lineTo(px + wb * 0.25, cy - hb * 0.85);
              g.closePath();
              g.fill();
            }
          }
          break;
        }
        case 'nervous': {
          // Nervous water: a patch where the surface shivers over a school just under it.
          g.lineCap = 'round';
          g.lineWidth = Math.max(1.3, W * 0.0036);
          for (let i = 0; i < 28; i++) {
            const px = cx + (hash(e.seed + i) - 0.5) * r * 1.8;
            const py = cy + (hash(e.seed + i * 5) - 0.5) * r * 0.5 + Math.sin(t * 9 + i * 2.3) * r * 0.02;
            const l = r * 0.11 * (0.6 + 0.4 * Math.sin(t * 3 + i));
            g.strokeStyle = i % 3 ? `rgba(16,40,52,${0.6 * a})` : `rgba(255,255,255,${0.7 * a})`;
            g.beginPath();
            g.moveTo(px - l, py);
            g.quadraticCurveTo(px, py - l * 0.25, px + l, py);
            g.stroke();
          }
          break;
        }
      }
      g.restore();
    }
  }

  /** The cover a fish is running for: the water on that side warms toward red as it gets in, with its name. */
  private drawCover(g: G, f: FightState): void {
    const { W, H } = this;
    const dir = coverDir(f);
    if (!dir || !f.cover) return;
    const k = inCover(f);
    const warn = clamp((k - 0.35) / 0.45, 0, 1);
    const danger = f.coverTime > 0;
    const top = this.yFar * H;
    const bottom = Y_NEAR * H;
    const x0 = dir < 0 ? 0 : W;
    const x1 = dir < 0 ? W * 0.26 : W * 0.74;
    const grad = g.createLinearGradient(x0, 0, x1, 0);
    const pulse = danger ? 0.12 * (1 + Math.sin(this.t * 14)) : 0;
    grad.addColorStop(0, `rgba(205,62,44,${0.12 + 0.34 * warn + pulse})`);
    grad.addColorStop(1, 'rgba(205,62,44,0)');
    g.fillStyle = grad;
    g.fillRect(Math.min(x0, x1), top, Math.abs(x1 - x0), bottom - top);
    const p = this.fishPos();
    const label = f.cover.kind[0].toUpperCase() + f.cover.kind.slice(1);
    const fs = Math.round(Math.max(11, W * 0.03));
    g.font = `700 ${fs}px ui-rounded, system-ui, sans-serif`;
    g.textBaseline = 'middle';
    g.textAlign = dir < 0 ? 'left' : 'right';
    g.fillStyle = `rgba(255,255,255,${0.55 + 0.4 * warn})`;
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 5;
    g.fillText(danger ? `${label}!` : label, dir < 0 ? W * 0.03 : W * 0.97, clamp(p.y * H, top + fs, bottom - fs));
    g.shadowBlur = 0;
  }

  /** With a fish finder aboard, each zone label says how many kinds are below right now, and how many are new. */
  private finderText(): Record<string, string> {
    if (this.t - this.finder.at < 3) return this.finder.text;
    const { store } = this.host;
    const s = store.state;
    const text: Record<string, string> = {};
    if (finderTier(s, store.content) > 0) {
      const sun = sunAt(store.ctx(), this.loc.id);
      for (const z of this.zones) {
        const r = finderReadout({ content: store.content, locationId: this.loc.id, zoneId: z.id, phase: sun.phase, month: sun.local.month, local: sun.local }, (id) => s.guide[id]?.state === 'caught');
        text[z.id] = r.kinds ? ` · finder: ${r.kinds} kind${r.kinds > 1 ? 's' : ''} below${r.unknown ? `, ${r.unknown} new` : ''}` : ' · finder: nothing below';
      }
    }
    this.finder = { at: this.t, text };
    return text;
  }

  private drawAim(g: G, L: Light, tip: { x: number; y: number }): void {
    const { W, H } = this;
    const tg = this.target();
    const rig = this.rig();
    const reach = rig ? castRange(rig) : 0;
    const small = Math.round(Math.max(11, W * 0.03));
    g.font = `600 ${small}px ui-rounded, system-ui, sans-serif`;
    g.textBaseline = 'bottom';
    // zone bands: what is in reach, and what is not yet
    for (const z of this.zones) {
      const y = this.yOf(Math.max(z.minCastRange, 0.001)) * H;
      const inReach = tg.reach >= z.minCastRange;
      if (z.minCastRange > 0) {
        g.strokeStyle = `rgba(255,255,255,${inReach ? 0.4 : 0.22})`;
        g.setLineDash([W * 0.02, W * 0.02]);
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(W, y);
        g.stroke();
        g.setLineDash([]);
      }
      g.textAlign = 'left';
      g.fillStyle = `rgba(255,255,255,${inReach ? 0.8 : 0.45})`;
      const why = reach < z.minCastRange ? ' · out of range' : ' · too dark';
      g.fillText(z.name + (inReach ? '' : why) + (this.finderText()[z.id] ?? ''), W * 0.04, y - 3);
    }
    // flight path
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = Math.max(1.5, W * 0.005);
    g.setLineDash([W * 0.012, W * 0.02]);
    g.beginPath();
    g.moveTo(tip.x * W, tip.y * H);
    g.quadraticCurveTo(((tip.x + tg.x) / 2) * W, (Math.min(tip.y, tg.y) - 0.12 - 0.1 * tg.d) * H, tg.x * W, tg.y * H);
    g.stroke();
    g.setLineDash([]);
    // landing marker
    const sc = this.scaleAt(tg.y);
    const pulse = 1 + 0.08 * Math.sin(this.t * 8);
    g.strokeStyle = '#fff';
    g.lineWidth = Math.max(2, W * 0.006);
    g.beginPath();
    g.ellipse(tg.x * W, tg.y * H, W * 0.05 * sc * pulse, W * 0.018 * sc * pulse, 0, 0, 7);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fill();
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.font = `700 ${Math.round(small * 1.1)}px ui-rounded, system-ui, sans-serif`;
    const label = this.zoneAt(tg.d).name;
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 6;
    g.fillText(label, clamp(tg.x, 0.2, 0.8) * W, tg.y * H - W * 0.035);
    g.shadowBlur = 0;
    void L;
  }

  /**
   * While idle, each zone's name sits on its water as a small tag. Tapping one
   * opens the guide on what is known of that water, now, with this bait.
   * Not until the first few casts are made: the scene stays clear while the player learns to cast.
   */
  private drawZoneTags(g: G): void {
    this.zoneTags = [];
    if (!this.host.askGuide || this.host.store.state.stats.casts < 4) return;
    const { W, H } = this;
    const fs = Math.round(Math.max(11, W * 0.028));
    const blocked = this.host.blocked?.() ?? [];
    const marks = this.zoneMarks();
    g.save();
    g.font = `600 ${fs}px ui-rounded, system-ui, sans-serif`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    this.zones.forEach((z, i) => {
      const far = this.zones[i + 1]?.minCastRange ?? 1;
      const y = this.yOf((z.minCastRange + far) / 2) * H;
      const mark = marks[z.id] ? ` ${'✦'.repeat(marks[z.id])}` : '';
      const text = `${z.name}${mark} ›`;
      const w = g.measureText(text).width + fs * 1.2;
      const h = fs * 1.9;
      // From the left edge, stepping past any button in the way; no tag if there is no room.
      let x = W * 0.03;
      for (let k = 0; k < 4; k++) {
        const hit = blocked.find((r) => x < r.r && x + w > r.l && y - h / 2 < r.b && y + h / 2 > r.t);
        if (!hit) break;
        x = hit.r + 6;
      }
      if (x + w > W * 0.97 || blocked.some((r) => x < r.r && x + w > r.l && y - h / 2 < r.b && y + h / 2 > r.t)) return;
      g.fillStyle = 'rgba(12,24,34,0.38)';
      g.beginPath();
      g.roundRect(x, y - h / 2, w, h, h / 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.88)';
      g.fillText(text, x + fs * 0.6, y);
      this.zoneTags.push({ zoneId: z.id, x: x / W, y: (y - h / 2) / H, w: w / W, h: h / H });
    });
    g.restore();
  }

  private gaugeFrame(g: G, y: number, h: number): { x: number; w: number } {
    const { W } = this;
    const w = W * 0.78;
    const x = (W - w) / 2;
    g.fillStyle = 'rgba(12,24,34,0.55)';
    g.beginPath();
    g.roundRect(x - 8, y - 8, w + 16, h + 16, 12);
    g.fill();
    return { x, w };
  }

  private drawTension(g: G, f: FightState): void {
    const { W, H } = this;
    const b = this.host.store.content.balance.fight;
    const y = H * 0.135;
    const h = Math.max(14, H * 0.02);
    const shake = f.tension > b.redAt ? (this.fx.next() - 0.5) * 6 : 0;
    g.save();
    g.translate(shake, 0);
    const { x, w } = this.gaugeFrame(g, y, h + H * 0.03);
    const max = 1.1;
    const seg = (from: number, to: number, color: string) => {
      g.fillStyle = color;
      g.fillRect(x + (w * from) / max, y, (w * (to - from)) / max, h);
    };
    const yellowAt = b.yellowAt + 0.1 * f.greenBonus;
    seg(0, b.greenAt, '#5b7f95');
    seg(b.greenAt, yellowAt, '#4fc27a');
    seg(yellowAt, b.redAt, '#f0c341');
    seg(b.redAt, max, '#e2513f');
    // needle
    const nx = x + (w * clamp(f.tension, 0, max)) / max;
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(nx, y + h * 0.2);
    g.lineTo(nx - h * 0.5, y - h * 0.55);
    g.lineTo(nx + h * 0.5, y - h * 0.55);
    g.fill();
    g.fillRect(nx - 1.5, y, 3, h);
    // snap and slack warnings fill up
    if (f.redTime > 0) {
      g.fillStyle = `rgba(255,255,255,${0.35 + 0.3 * Math.sin(this.t * 25)})`;
      g.fillRect(x + (w * b.redAt) / max, y, ((w * (max - b.redAt)) / max) * clamp(f.redTime / b.snapS, 0, 1), h);
    }
    if (f.slackTime > 0.3) {
      g.fillStyle = `rgba(255,255,255,${0.3 + 0.25 * Math.sin(this.t * 14)})`;
      g.fillRect(x, y, ((w * b.greenAt) / max) * clamp(f.slackTime / b.slackS, 0, 1), h);
    }
    // line out: the fish working its way in (left) or out (right)
    const ly = y + h + H * 0.016;
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(x, ly, w, 3);
    g.fillStyle = '#fff';
    const fx = x + w * clamp(f.dist / f.capacity, 0, 1);
    g.beginPath();
    g.moveTo(fx - 9, ly + 1.5);
    g.lineTo(fx + 3, ly - 5);
    g.lineTo(fx + 3, ly + 8);
    g.fill();
    g.beginPath();
    g.moveTo(fx + 3, ly + 1.5);
    g.lineTo(fx + 10, ly - 4);
    g.lineTo(fx + 10, ly + 7);
    g.fill();
    g.font = `600 ${Math.round(Math.max(10, W * 0.026))}px ui-rounded, system-ui, sans-serif`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fillText('landed', x, ly + 14);
    g.textAlign = 'right';
    g.fillText('gone', x + w, ly + 14);
    g.restore();
  }

  private drawLureGauge(g: G): void {
    const { W, H } = this;
    const lure = this.rig()?.lure?.lure;
    if (!lure) return;
    const y = H * 0.135;
    const h = Math.max(14, H * 0.02);
    const { x, w } = this.gaugeFrame(g, y, h);
    g.fillStyle = '#5b7f95';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#4fc27a';
    g.fillRect(x + w * lure.speedBand[0], y, w * (lure.speedBand[1] - lure.speedBand[0]), h);
    const nx = x + w * clamp(this.lure.speed, 0, 1);
    g.fillStyle = '#fff';
    g.fillRect(nx - 2, y - 4, 4, h + 8);
    g.font = `600 ${Math.round(Math.max(10, W * 0.026))}px ui-rounded, system-ui, sans-serif`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillText('slow', x + 4, y + h / 2);
    g.textAlign = 'right';
    g.fillText('fast', x + w - 4, y + h / 2);
  }

  /** A legend on the line: the light closes in, and at his first jump his name is written across the water. */
  private drawDuel(g: G): void {
    const { W, H } = this;
    const a = this.duelFade;
    const v = g.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.22, W / 2, H * 0.55, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(10,18,40,0)');
    v.addColorStop(1, `rgba(10,18,40,${0.62 * a})`);
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    g.fillStyle = `rgba(30,50,90,${0.14 * a})`;
    g.fillRect(0, 0, W, H);
    const d = this.duel;
    if (!d || d.named < 0 || d.named > 4.5) return;
    const k = d.named;
    const fs = Math.round(Math.min(W * 0.11, 64));
    const y = this.yOf(0.5) * H;
    g.save();
    g.globalAlpha = (k < 0.8 ? k / 0.8 : k > 3.3 ? Math.max(0, 1 - (k - 3.3) / 1.2) : 1) * 0.92;
    g.font = `italic 600 ${fs}px Georgia, 'Times New Roman', serif`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff8e6';
    g.shadowColor = 'rgba(0,0,0,0.55)';
    g.shadowBlur = fs * 0.3;
    // written out letter by letter, as if the water were writing it
    const name = d.leg.name;
    const shown = Math.min(name.length, Math.floor((k / 1.2) * name.length) + 1);
    let x = W / 2 - g.measureText(name).width / 2;
    for (let i = 0; i < shown; i++) {
      g.fillText(name[i], x, y + Math.sin(this.t * 2 + i * 0.7) * fs * 0.04);
      x += g.measureText(name[i]).width;
    }
    g.restore();
  }

  private drawHint(g: G, text: string, alpha: number): void {
    const { W, H } = this;
    g.save();
    g.globalAlpha = alpha;
    g.font = `600 ${Math.round(Math.max(13, W * 0.037))}px ui-rounded, system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // Wrap to the screen: a long hint takes two or three lines rather than running off the edges.
    const max = W - 56;
    const lines: string[] = [];
    for (const word of text.split(' ')) {
      const last = lines[lines.length - 1];
      if (last !== undefined && g.measureText(`${last} ${word}`).width <= max) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    const lh = Math.round(Math.max(13, W * 0.037) * 1.3);
    const tw = Math.max(...lines.map((l) => g.measureText(l).width));
    const top = H * 0.225 - (lh * lines.length) / 2;
    g.fillStyle = 'rgba(12,24,34,0.6)';
    g.beginPath();
    g.roundRect(W / 2 - tw / 2 - 14, top - 9, tw + 28, lh * lines.length + 18, 16);
    g.fill();
    g.fillStyle = '#fff';
    lines.forEach((l, i) => g.fillText(l, W / 2, top + lh * (i + 0.5)));
    g.restore();
  }
}
