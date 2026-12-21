/**
 * The fly toy's own sounds, synthesised as the game's are: the river, the hiss of a dragging fly, the call of a
 * trout starting up for the fly, the sip of a rise, a mend and the line coming off the water. The rest (the cast, the hook, the reel, a jump, a snap, the
 * catch) are the game's own, from `platform/audio.ts`. Browser code, used only by the toy's page.
 */
export class FlySound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private hissGain: GainNode | null = null;
  private level = 0;

  /** Call from a touch. Safe to call again. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0.9;
    this.out.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // The river: steady, low, with a little movement in it.
    const river = ctx.createBufferSource();
    river.buffer = this.noise;
    river.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 650;
    const rg = ctx.createGain();
    rg.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.27;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 140;
    lfo.connect(lfoAmt).connect(lp.frequency);
    river.connect(lp).connect(rg).connect(this.out);
    river.start();
    lfo.start();

    // A dragging fly: a thin hiss, held while it drags.
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noise;
    hiss.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3600;
    bp.Q.value = 1.4;
    this.hissGain = ctx.createGain();
    this.hissGain.gain.value = 0;
    hiss.connect(bp).connect(this.hissGain).connect(this.out);
    hiss.start(0, 0.5);
  }

  suspend(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  hiss(level: number): void {
    if (!this.ctx || !this.hissGain || Math.abs(level - this.level) < 0.02) return;
    this.level = level;
    this.hissGain.gain.setTargetAtTime(level > 0 ? 0.02 + 0.09 * level : 0, this.ctx.currentTime, 0.05);
  }

  private tone(freq: number, dur: number, gain: number, slideTo?: number, delay = 0, type: OscillatorType = 'sine'): void {
    const ctx = this.ctx;
    if (!ctx || !this.out) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.out);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  private burst(dur: number, freq: number, gain: number, q = 0.8, sweepTo?: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.out || !this.noise) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t0);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.out);
    src.start(t0, Math.random());
    src.stop(t0 + dur + 0.05);
  }

  /** A trout starting up for the fly: a bright rising note over a little splash, plain over the river. */
  rise(): void {
    this.tone(440, 0.22, 0.32, 990, 0, 'triangle');
    this.tone(660, 0.18, 0.16, 1320, 0.07, 'sine');
    this.burst(0.2, 1500, 0.1, 1, 700);
  }

  /** A trout taking the fly: a soft, deep sip. */
  sip(): void {
    this.tone(180, 0.18, 0.35, 60);
    this.burst(0.16, 900, 0.12, 1.2, 300, 0.02);
  }

  /** A trout taking a natural, out on the pool. */
  sipSmall(): void {
    this.tone(260, 0.1, 0.08, 120);
    this.burst(0.1, 1100, 0.04, 1.2, 500);
  }

  /** The fly landing: hardly a sound. */
  land(): void {
    this.burst(0.08, 2400, 0.05, 1.5);
  }

  mend(): void {
    this.burst(0.22, 700, 0.1, 0.9, 1800);
  }

  /** The line peeling off the water. */
  lift(): void {
    this.burst(0.28, 2600, 0.12, 0.8, 900);
  }
}
