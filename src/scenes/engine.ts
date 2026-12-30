/**
 * The canvas: one render loop, one scene at a time. Draws the location's painting (or the placeholder until it
 * loads), runs the fishing interaction when the scene has castable water.
 */
import type { Location } from '../content/schema';
import { assetImage } from '../platform/assets';
import type { GameAudio } from '../platform/audio';
import { moonPhase } from '../sim/time';
import { has, sunAt } from '../state/actions';
import { Fishing, type FishingHost, type SceneStore } from './fishing';
import { type Fit, IDENTITY, coverFit, sceneHorizon } from './fit';
import { type Light, css, lightFor } from './light';
import { drawPiles } from './piles';
import { type P, paintPlaceholder } from './placeholder';
import { wetMark } from '../sim/tide';
import { backgroundAt, tideAt } from '../sim/water';
import { levelNow, waterNow, whyNoCast, zonesNow } from '../state/travel';
import type { WaterLevel } from '../content/schema';

/** The surf in the ambient sound where a place does not set its own (`scene.surf`). */
const SURF = 0.6;

/** For a prototype page beside the game (src/toys/): its own fishing scene, and a drawn place where there is no painting. The game passes none. */
export interface EngineParts {
  Fishing?: typeof Fishing;
  paint?(p: P, scene: Location['scene']): void;
}

export class Engine {
  fishing: Fishing | null = null;
  paused = false;
  private g: CanvasRenderingContext2D;
  private W = 1;
  private H = 1;
  private raf = 0;
  private last = 0;
  private t = 0;
  private loc: Location | null = null;
  private light: Light | null = null;
  private lightAge = 99;
  private fade = 1;
  /** The last scene fit applied, so applyFit only acts on a change. */
  private fitKey = '';
  /** The wet wood on this place's piles, where it has any (`scene.piles`). */
  private wet: ReturnType<typeof wetMark> | null = null;
  /** The moon's phase, and the water and zones the scene stands on: a change to those rebuilds the fishing. */
  private moon = 0;
  private water: WaterLevel | null = null;
  /** The zones the player can fish now, and all that the date and the water leave open, which the painting follows. */
  private zones: string[] = [];
  private open: string[] = [];
  /** The painting that goes with them. It turns with the tide too, once the line is in. */
  private painting = '';
  /** Nothing can be cast into here, and the player has not been told why since they came or since it closed. */
  private untold = false;
  /** The reason last given, and when it will be off the screen again, on the frame's clock. */
  private told = { why: '', until: 0 };
  /** The water or the zones have changed under a line that is still out: the place changes once it is in (decisions entry 143). */
  private changed = false;

  constructor(private canvas: HTMLCanvasElement, private store: SceneStore, private audio: GameAudio, private host: Omit<FishingHost, 'store' | 'audio'>, private parts: EngineParts = {}) {
    this.g = canvas.getContext('2d', { alpha: false })!;
    this.resize();
    store.subscribe(() => { if (this.lightAge > 0.3) this.lightAge = 99; });
    window.addEventListener('resize', this.resize);
    window.addEventListener('orientationchange', this.resize);
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.cancel);
  }

  private pos(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  private down = (e: PointerEvent) => {
    e.preventDefault();
    this.audio.unlock();
    if (this.paused) return;
    if (!this.fishing) return this.sayWhy();
    this.canvas.setPointerCapture?.(e.pointerId);
    this.fishing.pointerDown(...this.pos(e));
  };
  private move = (e: PointerEvent) => {
    if (this.paused || !this.fishing) return;
    this.fishing.pointerMove(...this.pos(e));
  };
  private up = (e: PointerEvent) => {
    if (!this.fishing) return;
    this.fishing.pointerUp(...this.pos(e));
  };
  private cancel = () => this.fishing?.cancelPointer();

  resize = (): void => {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.W = Math.max(1, r.width);
    this.H = Math.max(1, r.height);
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  setLocation(locationId: string): void {
    const loc = this.store.content.locations[locationId];
    if (!loc || loc === this.loc) return;
    this.fishing?.reset();
    this.loc = loc;
    this.build();
    this.fitKey = '';
    this.host.onPhase('idle');
    this.lightAge = 99;
    this.fade = 1;
  }

  start(): void {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    const loop = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0, (ts - this.last) / 1000));
      this.last = ts;
      this.frame(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  destroy(): void {
    this.stop();
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('orientationchange', this.resize);
  }

  /** The fishing interaction for this place as the water stands now: the flood pulse can add or take away zones. */
  private build(): void {
    const loc = this.loc!;
    const ctx = this.store.ctx();
    this.changed = false;
    this.water = waterNow(ctx, loc.regionId);
    const now = { ...loc, zones: zonesNow(ctx, loc.id, this.store.state) };
    this.zones = now.zones.map((z) => z.id);
    this.open = zonesNow(ctx, loc.id).map((z) => z.id);
    this.painting = backgroundAt(loc, levelNow(ctx, loc.id), this.open);
    const castable = now.zones.some((z) => z.cast);
    this.untold = !castable;
    // Starts on the placeholder's horizon; frame() refits it once the art has loaded. Water nobody may fish has a scene
    // too, to look at (`Fishing.lookOnly`), while water that is only shut for now has none.
    this.fishing = castable || now.zones.some((z) => z.noFishing)
      ? new (this.parts.Fishing ?? Fishing)(now, sceneHorizon(loc.scene, null), { store: this.store, audio: this.audio, explain: (why) => this.explain(why), ...this.host }) : null;
  }

  /** With no water here to cast into, say why. */
  private sayWhy(): void {
    this.untold = false;
    const why = this.loc && whyNoCast(this.store.state, this.store.ctx(), this.loc.id);
    if (why) this.explain(why);
  }

  /** Why nothing can be cast here. The same words are not said again while they are still up. */
  private explain(why: string): void {
    if (why === this.told.why && this.last < this.told.until) return;
    const ms = this.host.toast(why, '🎣', 'warn');
    this.told = { why, until: this.last + (ms ?? 0) };
  }

  /**
   * Scene data is in image coordinates; map it onto this screen. Moves the
   * fishing horizon and publishes the fit as CSS variables, which place the
   * hotspot buttons. Runs every frame but only acts when the fit changes
   * (resize, art finished loading, new location).
   */
  private applyFit(fit: Fit | null): void {
    const f = fit ?? IDENTITY;
    const key = fit ? `${f.ox.toFixed(4)} ${f.oy.toFixed(4)} ${f.sx.toFixed(4)} ${f.sy.toFixed(4)}` : 'none';
    if (key === this.fitKey || !this.loc) return;
    this.fitKey = key;
    const style = this.canvas.parentElement?.style;
    if (style) for (const k of ['ox', 'oy', 'sx', 'sy'] as const) style.setProperty(`--fit-${k}`, String(f[k]));
    this.fishing?.setHorizon(sceneHorizon(this.loc.scene, fit), f);
  }

  private frame(dt: number): void {
    const { g, W, H } = this;
    const loc = this.loc;
    if (!loc) return;
    this.t += dt;
    this.lightAge += dt;
    const s = this.store.state;
    if (!this.light || this.lightAge > 2) {
      const ctx = this.store.ctx();
      const sun = sunAt(ctx, loc.id);
      const torch = sun.phase === 'night' && (has(s, 'torch') || has(s, 'lantern')) && loc.zones.some((z) => z.cast || z.noFishing);
      this.light = lightFor(sun, torch);
      this.moon = moonPhase(ctx.now);
      const tide = loc.scene.piles ? tideAt(this.store.content, loc.id, ctx.now) : null;
      this.wet = tide && wetMark(tide, ctx.now, this.store.content.balance.errands.turnMin);
      this.lightAge = 0;
      this.audio.ambient(loc.scene.surf ?? SURF, this.light.night);
      // the month turned (or the debug clock moved): the river may have risen or fallen
      // or the date moved a seasonal zone (a lake's ice, a river mouth's opening)
      const water: WaterLevel | null = waterNow(ctx, loc.regionId);
      const ids = (who?: typeof s) => zonesNow(ctx, loc.id, who).map((z) => z.id);
      const open = ids();
      this.changed = water !== this.water || ids(s).join() !== this.zones.join() || open.join() !== this.open.join() || backgroundAt(loc, levelNow(ctx, loc.id), open) !== this.painting;
    }
    // Only with the line in: a rebuild ends a cast or a fight halfway through.
    if (this.changed && (!this.fishing || this.fishing.phase === 'idle')) {
      this.fishing?.reset();
      this.build();
      this.fitKey = '';
    }
    // On arriving, once the title, the map or a card is out of the way.
    if (this.untold && !this.paused) this.sayWhy();
    const L = this.light;

    g.globalAlpha = 1;
    const bg = assetImage(this.painting);
    this.applyFit(bg ? coverFit(W, H, bg.width, bg.height) : null);
    if (bg) {
      // real art: cover-fit, then shade for the hour
      const k = Math.max(W / bg.width, H / bg.height);
      g.drawImage(bg, (W - bg.width * k) / 2, (H - bg.height * k) / 2, bg.width * k, bg.height * k);
      g.save();
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = css(L.tint);
      g.fillRect(0, 0, W, H);
      g.restore();
    } else (this.parts.paint ?? paintPlaceholder)({ g, W, H, t: this.t, L, moon: this.moon }, loc.scene);
    if (this.wet && loc.scene.piles) drawPiles(g, W, H, bg ? coverFit(W, H, bg.width, bg.height) : IDENTITY, loc.scene.piles, this.wet, L);

    if (this.fishing) {
      if (!this.paused) this.fishing.update(dt, W, H);
      this.fishing.drawWater(g, L);
    }
    this.fishing?.drawOver(g, L);

    // a little vignette to seat the interface
    const v = g.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, 'rgba(0,0,0,0.28)');
    v.addColorStop(0.14, 'rgba(0,0,0,0)');
    v.addColorStop(0.86, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.34)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);

    if (this.fade > 0) {
      this.fade = Math.max(0, this.fade - dt * 2.4);
      g.fillStyle = `rgba(8,16,24,${this.fade})`;
      g.fillRect(0, 0, W, H);
    }
  }
}
