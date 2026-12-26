/**
 * Plays the sounds made in `src/sound/` through Web Audio: single sounds, the reel for as long as it turns, and a
 * place's background for as long as you stay. It is meant to take over from `audio.ts` if the sound trial is liked.
 *
 * On an iPhone sound may only start from a touch, a phone call stops it, and afterwards its clock can stay stuck though
 * it says it is running. So `touch` is called on every touch: it starts sound, wakes it, or makes it afresh.
 */
import { makeRng } from '../sim/rng';
import { EFFECTS, type EffectId, type Job, jobsFor, make, nameOf } from '../sound/bank';
import { type Sound, channels, ease } from '../sound/dsp';
import { BACKGROUNDS, type BackgroundId } from '../sound/places';
import { type Cue, perform } from '../sound/score';

/** Samples a second. Backgrounds need nothing above 12 kHz, and at half the rate take half the memory. */
export const EFFECT_RATE = 48000;
export const PLACE_RATE = 24000;
/** How far ahead a background is queued, and how often the queue is topped up, in seconds. */
const AHEAD = 3;
const TOP_UP = 0.5;

/** Makes sounds one after another in a worker or, where there is none, between frames. */
export function maker(): (job: Job) => Promise<{ sound: Sound; ms: number }> {
  if (typeof Worker === 'undefined') {
    let last: Promise<unknown> = Promise.resolve();
    return (job) => {
      const next = last.then(() => new Promise<void>((r) => setTimeout(r, 0))).then(() => {
        const t = performance.now();
        return { sound: make(job), ms: performance.now() - t };
      });
      last = next;
      return next;
    };
  }
  const worker = new Worker(new URL('./soundWorker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, (r: { sound: Sound; ms: number }) => void>();
  let count = 0;
  worker.onmessage = ({ data }: MessageEvent<{ n: number; sound: Sound; ms: number }>) => {
    waiting.get(data.n)?.(data);
    waiting.delete(data.n);
  };
  return (job) => new Promise((done) => {
    waiting.set(++count, done);
    worker.postMessage({ n: count, job });
  });
}

interface Loop { gain: GainNode; source: AudioBufferSourceNode }

export class Soundboard {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private echo: ConvolverNode | null = null;
  private stuck = false;
  private readonly bank = new Map<string, AudioBuffer>();
  private readonly making = new Map<string, Promise<AudioBuffer>>();
  private readonly lastTake = new Map<string, number>();
  private loops: Partial<Record<'reel' | 'drag' | 'strain', Loop>> = {};
  private here: { id: BackgroundId; gain: GainNode; bed: AudioBufferSourceNode; timer: ReturnType<typeof setInterval> } | null = null;
  /** The place asked for, which may still be being made. */
  private wanted: BackgroundId | null = null;
  /** Milliseconds spent making sounds, for the trial's notes. */
  spent = 0;

  constructor(private readonly makeSound = maker()) {}

  /** Call on every touch. Says whether sound had to be made afresh. */
  touch(): boolean {
    const afresh = this.stuck;
    if (this.stuck) this.scrap();
    if (!this.ctx) this.start();
    const ctx = this.ctx;
    if (!ctx) return false;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    // A clock that says it runs and doesn't: noticed now, put right on the next touch.
    const was = ctx.currentTime;
    setTimeout(() => {
      if (this.ctx === ctx && ctx.state === 'running' && ctx.currentTime === was && !document.hidden) this.stuck = true;
    }, 500);
    return afresh;
  }

  private start(): void {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.out = this.ctx.createGain();
    this.out.connect(this.ctx.destination);
    if (this.wanted) void this.place(this.wanted);
  }

  private scrap(): void {
    this.leave(0);
    this.loops = {};
    this.echo = null;
    this.stuck = false;
    // the next one may run at another rate (headphones come and go), and an echo has to match it
    this.drop((name) => !name.startsWith('echo:'));
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  hush(): void {
    void this.ctx?.suspend().catch(() => {});
  }

  wake(): void {
    void this.ctx?.resume().catch(() => {});
  }

  /** Makes a sound if it isn't made yet. An `AudioBuffer` belongs to no context, so it can be made before the first touch and outlives a call. */
  need(job: Job): Promise<AudioBuffer> {
    const name = nameOf(job);
    const have = this.bank.get(name);
    if (have) return Promise.resolve(have);
    let on = this.making.get(name);
    if (!on) {
      on = this.makeSound(job).then(({ sound, ms }) => {
        this.spent += ms;
        const ch = channels(sound);
        const b = new AudioBuffer({ length: sound.left.length, sampleRate: sound.rate, numberOfChannels: ch.length });
        ch.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i));
        // unless it was let go of while it was being made
        if (this.making.get(name) === on) {
          this.bank.set(name, b);
          this.making.delete(name);
        }
        return b;
      });
      this.making.set(name, on);
    }
    return on;
  }

  private takes(id: EffectId, kg?: number): Job[] {
    return Array.from({ length: EFFECTS[id].takes }, (_, take) => ({ of: 'effect' as const, id, take, kg, rate: id === 'music' ? PLACE_RATE : EFFECT_RATE }));
  }

  /** Makes an effect ready, every take of it. `kg` is the fish's weight, for the sounds a fish makes. */
  ready(id: EffectId, kg?: number): Promise<unknown> {
    return Promise.all(this.takes(id, kg).map((j) => this.need(j)));
  }

  /** Lets go of everything `keep` turns down. */
  drop(keep: (name: string) => boolean): void {
    for (const m of [this.bank, this.making]) for (const name of [...m.keys()]) if (!keep(name)) m.delete(name);
  }

  /** Bytes of sound held. */
  get held(): number {
    let n = 0;
    for (const b of this.bank.values()) n += b.length * b.numberOfChannels * 4;
    return n;
  }

  /** Plays one take, never the same one twice running, a hair faster or slower each time. Gives a way to stop it. */
  play(id: EffectId, opts: { kg?: number; gain?: number } = {}): () => void {
    let stop = () => {};
    let stopped = false;
    const jobs = this.takes(id, opts.kg);
    const last = this.lastTake.get(id);
    const made = jobs.map((_, i) => i).filter((i) => this.bank.has(nameOf(jobs[i])));
    const choice = made.length ? made : [0];
    const fresh = choice.length > 1 ? choice.filter((i) => i !== last) : choice;
    const take = fresh[Math.floor(Math.random() * fresh.length)];
    this.lastTake.set(id, take);
    const go = (b: AudioBuffer) => {
      const { ctx } = this;
      if (!ctx || stopped) return;
      const g = ctx.createGain();
      g.gain.value = opts.gain ?? 1;
      const src = ctx.createBufferSource();
      src.buffer = b;
      if (jobs.length > 1) src.playbackRate.value = 0.98 + 0.04 * Math.random();
      src.connect(g).connect(this.out);
      // a little of it comes back off the place you are in
      if (this.echo) {
        const send = ctx.createGain();
        send.gain.value = 0.3;
        g.connect(send).connect(this.echo);
      }
      src.start();
      stop = () => {
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
        src.stop(ctx.currentTime + 0.15);
      };
    };
    const have = this.bank.get(nameOf(jobs[take]));
    if (have) go(have);
    else void this.need(jobs[take]).then(go);
    return () => { stopped = true; stop(); };
  }

  /**
   * The line, for as long as it moves: `reel` 0 to 1 is how fast it comes in, `run` how fast the fish takes it out
   * against the drag, `tension` how near it is to breaking. All three at 0 is silence.
   */
  line(reel: number, run: number, tension: number): void {
    const { ctx } = this;
    if (!ctx) return;
    const set = (id: 'reel' | 'drag' | 'strain', gain: number, speed: number) => {
      let l = this.loops[id];
      if (!l) {
        const b = this.bank.get(nameOf(this.takes(id)[0]));
        if (!b || gain <= 0) return;
        l = { gain: ctx.createGain(), source: ctx.createBufferSource() };
        l.gain.gain.value = 0;
        l.source.buffer = b;
        l.source.loop = true;
        l.source.playbackRate.value = speed;
        l.source.connect(l.gain).connect(this.out);
        l.source.start();
        this.loops[id] = l;
      }
      l.gain.gain.setTargetAtTime(gain, ctx.currentTime, gain > 0 ? 0.025 : 0.04);
      if (gain > 0) l.source.playbackRate.setTargetAtTime(speed, ctx.currentTime, 0.05);
    };
    set('reel', reel > 0 ? 0.75 + 0.5 * tension : 0, (0.55 + 0.9 * reel) * (1 - 0.28 * tension));
    set('drag', run > 0 ? 0.35 + 0.65 * run : 0, 0.5 + 0.9 * run);
    set('strain', 1.25 * ease(0.3, 1, tension), 0.82 + 0.5 * tension);
  }

  /** Goes to a place, or with null leaves it. Resolves once its background is playing. */
  async place(id: BackgroundId | null): Promise<void> {
    this.wanted = id;
    if (this.here && this.here.id !== id) this.leave(0.35);
    const { ctx } = this;
    if (!id || !ctx || this.here) return;
    const jobs = jobsFor(id, PLACE_RATE).map((j) => (j.of === 'echo' ? { ...j, rate: ctx.sampleRate } : j));
    // only one place is held at a time
    this.drop((name) => name.startsWith('effect:') || jobs.some((j) => nameOf(j) === name));
    const made = new Map<string, AudioBuffer>();
    await Promise.all(jobs.map(async (j) => made.set(nameOf(j), await this.need(j))));
    if (this.wanted !== id || this.ctx !== ctx || this.here) return;
    this.enter(ctx, id, made);
  }

  private enter(ctx: AudioContext, id: BackgroundId, made: Map<string, AudioBuffer>): void {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 1);
    gain.connect(this.out);
    const echo = ctx.createConvolver();
    echo.normalize = false;
    echo.buffer = made.get(nameOf({ of: 'echo', place: id, rate: 0 }))!;
    echo.connect(this.out);
    this.echo = echo;
    const bed = ctx.createBufferSource();
    bed.buffer = made.get(nameOf({ of: 'bed', place: id, rate: 0 }))!;
    bed.loop = true;
    bed.connect(gain);
    bed.start();
    const from = ctx.currentTime + 0.1;
    const next = perform(BACKGROUNDS[id], makeRng(Math.floor(Math.random() * 2 ** 32)));
    const queue = () => next(ctx.currentTime - from + AHEAD).forEach((c) => this.cue(ctx, id, c, from, gain, echo, made));
    queue();
    this.here = { id, gain, bed, timer: setInterval(queue, TOP_UP * 1000) };
  }

  private cue(ctx: AudioContext, place: BackgroundId, c: Cue, from: number, gain: GainNode, echo: ConvolverNode, made: Map<string, AudioBuffer>): void {
    const src = ctx.createBufferSource();
    src.buffer = made.get(nameOf({ of: 'voice', place, id: c.voice, take: c.take, rate: 0 }))!;
    src.playbackRate.value = c.speed;
    const g = ctx.createGain();
    g.gain.value = c.gain;
    const pan = ctx.createStereoPanner();
    pan.pan.value = c.pan;
    src.connect(g).connect(pan).connect(gain);
    if (c.echo) {
      const send = ctx.createGain();
      send.gain.value = c.echo;
      g.connect(send).connect(echo);
    }
    src.start(Math.max(ctx.currentTime, from + c.at));
  }

  private leave(fade: number): void {
    const { here, echo, ctx } = this;
    if (!here || !ctx) return;
    clearInterval(here.timer);
    here.gain.gain.cancelScheduledValues(ctx.currentTime);
    here.gain.gain.setTargetAtTime(0, ctx.currentTime, Math.max(0.01, fade / 3));
    here.bed.stop(ctx.currentTime + fade + 0.4);
    setTimeout(() => { here.gain.disconnect(); echo?.disconnect(); }, fade * 1000 + 400);
    this.here = null;
    this.echo = null;
  }
}
