/**
 * The sound trial's page (src/toys/sound/, decisions entry 148) and the soundboard it plays through: nothing the page
 * loads can reach the save, the old sounds are the game's own, and the soundboard starts, stops and recovers.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Soundboard } from '../src/platform/soundboard';
import { EFFECTS, type Job, nameOf } from '../src/sound/bank';
import { BACKGROUNDS } from '../src/sound/places';
import { FISH, type Mark, type One, type Place, SECTIONS, notes } from '../src/toys/sound/list';
import { story } from '../src/toys/sound/story';
import { content } from './helpers';

const root = join(import.meta.dirname, '..');
const items = SECTIONS.flatMap((s) => s.items);

describe('the page and the save', () => {
  /** Every module the page runs, as in tests/tide-trial.test.ts, and the worker, which is not imported but started. */
  function loaded(entry: string): Set<string> {
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/^\s*(?:import|export)\s+(type\s+)?([^'"]*?from\s+)?['"](\.[^'"]+)['"]/gm)) {
        const names = m[2]?.match(/\{([^}]*)\}/)?.[1];
        if (m[1] || (names && names.split(',').every((n) => !n.trim() || n.trim().startsWith('type ')))) continue;
        const base = join(dirname(file), m[3]);
        const hit = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find((p) => existsSync(p) && /\.tsx?$/.test(p));
        if (hit) visit(hit);
      }
      for (const m of src.matchAll(/new URL\('([^']+\.ts)', import\.meta\.url\)/g)) visit(join(dirname(file), m[1]));
    };
    visit(entry);
    return seen;
  }

  it('loads neither the store, the save storage nor the game\'s interface', () => {
    const files = [...loaded(join(root, 'src/toys/sound/main.ts'))].map((f) => relative(root, f));
    expect(files).toContain('src/platform/audio.ts');
    expect(files).toContain('src/platform/soundWorker.ts');
    expect(files).toContain('src/sound/places.ts');
    expect(files.filter((f) => /^src\/(ui|state|scenes)\/|storage|^src\/main/.test(f))).toEqual([]);
    for (const f of files) expect(readFileSync(join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''), f).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie/);
  });

  it('is loaded by nothing in the game', () => {
    const game = [...loaded(join(root, 'src/main.tsx'))].map((f) => relative(root, f));
    expect(game).toContain('src/platform/audio.ts');
    expect(game.filter((f) => /^src\/(sound|toys)\/|sound(board|Worker)/.test(f))).toEqual([]);
    expect(readFileSync(join(root, 'index.html'), 'utf8')).not.toContain('sound.html');
  });
});

describe('what is on the page', () => {
  it('numbers everything once, in order', () => {
    expect(items.map((i) => i.n)).toEqual(items.map((_, i) => i + 1));
    expect(new Set(items.map((i) => i.name)).size).toBe(items.length);
  });

  it('plays the old backgrounds just as the game does', () => {
    const usual = Number(/const SURF = ([\d.]+)/.exec(readFileSync(join(root, 'src/scenes/engine.ts'), 'utf8'))![1]);
    for (const p of items.filter((i): i is Place => i.kind === 'place')) {
      expect(p.surf, p.name).toBe(content.locations[p.at].scene.surf ?? usual);
      expect(p.name).toContain(content.locations[p.at].name);
    }
  });

  it('gives a sound a fish makes the fish\'s weight', () => {
    for (const i of items.filter((x): x is One => x.kind === 'one')) expect(!!i.fish, i.name).toBe('fish' in EFFECTS[i.now]);
  });

  it('turns the marks into short plain text', () => {
    const none = notes(new Map(), 'Foot.');
    expect(none.split('\n').slice(0, 3)).toEqual(['Sound trial', 'Good: none', 'Bad: none']);
    const all = notes(new Map(items.map((i): [number, Mark] => [i.n, i.n % 2 ? 'good' : 'bad'])), 'Foot.').split('\n');
    expect(all[1]).toMatch(/^Good: 1 Cast; 3 Nibble; /);
    expect(all[2]).toMatch(/^Bad: 2 Lure lands; 4 Bite; /);
    expect(all.slice(3)).toEqual(['Not marked: none', 'Foot.']);
  });
});

describe('a whole catch', () => {
  for (const { name, kg } of FISH) {
    it(`goes in order for a ${name.toLowerCase()} fish, and is over in half a minute`, () => {
      for (const lands of [true, false]) {
        const { moments, seconds } = story(kg, lands);
        const plays = moments.flatMap((m) => m.play ?? []);
        expect(plays.slice(0, 6)).toEqual(['cast', 'plop', 'nibble', 'nibble', 'bite', 'hook']);
        expect(plays.slice(-2)).toEqual(lands ? ['landing', 'tune'] : [plays.at(-2), 'snap']);
        expect(plays).toContain('run');
        expect(plays).toContain('jump');
        expect(moments.every((m, i) => i === 0 || m.at >= moments[i - 1].at)).toBe(true);
        expect(seconds).toBeGreaterThan(moments.at(-1)!.at + 1);
        expect(seconds).toBeLessThan(30);
        // the line is let go of before the end
        expect(moments.filter((m) => m.line).at(-1)!.line).toEqual([0, 0]);
      }
    });
  }
});

// ---------- the soundboard, on a stand-in for Web Audio ----------

class Param { value = 1; setTargetAtTime(v: number) { this.value = v; } setValueAtTime(v: number) { this.value = v; } linearRampToValueAtTime(v: number) { this.value = v; } cancelScheduledValues() {} }
class Node {
  gain = new Param(); pan = new Param(); playbackRate = new Param();
  buffer: Buffer | null = null; loop = false; normalize = true; started: number | null = null; stopped = false; to: Node[] = [];
  connect(n: Node) { this.to.push(n); return n; }
  disconnect() { this.to = []; }
  start(at = 0) { this.started = at; }
  stop() { this.stopped = true; }
}
class Buffer { length: number; sampleRate: number; numberOfChannels: number; constructor(o: { length: number; sampleRate: number; numberOfChannels: number }) { this.length = o.length; this.sampleRate = o.sampleRate; this.numberOfChannels = o.numberOfChannels; } copyToChannel() {} }
let contexts: Ctx[] = [];
class Ctx {
  static stuck = false;
  state = 'suspended'; sampleRate = 48000; destination = new Node(); sources: Node[] = [];
  private readonly from = Date.now();
  private readonly stuck = Ctx.stuck;
  constructor() { contexts.push(this); }
  get currentTime() { return this.stuck || this.state !== 'running' ? 0 : (Date.now() - this.from) / 1000; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
  createGain() { return new Node(); }
  createConvolver() { return new Node(); }
  createStereoPanner() { return new Node(); }
  createBufferSource() { const n = new Node(); this.sources.push(n); return n; }
}

describe('the soundboard', () => {
  let made: string[] = [];
  const board = () => new Soundboard((job: Job) => {
    made.push(nameOf(job));
    const left = new Float32Array(job.rate / 10);
    return new Promise((r) => { setTimeout(() => r({ sound: { rate: job.rate, left, right: left }, ms: 1 }), 5); });
  });
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    contexts = [];
    made = [];
    Ctx.stuck = false;
    vi.useFakeTimers();
    vi.stubGlobal('window', { AudioContext: Ctx });
    vi.stubGlobal('document', { hidden: false });
    vi.stubGlobal('AudioBuffer', Buffer);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts nothing until it is touched, and then one context for good', async () => {
    const b = board();
    b.play('tap');
    await wait(50);
    expect(contexts).toHaveLength(0);
    for (let i = 0; i < 5; i++) { b.touch(); await wait(600); }
    expect(contexts).toHaveLength(1);
    expect(contexts[0].state).toBe('running');
  });

  it('wakes on a touch after a phone call', async () => {
    const b = board();
    b.touch();
    await wait(600);
    contexts[0].state = 'interrupted';
    b.touch();
    expect(contexts[0].state).toBe('running');
  });

  it('makes everything afresh when the clock is stuck, keeping the sounds and the place', async () => {
    const b = board();
    void b.ready('tap');
    Ctx.stuck = true;
    b.touch();
    void b.place('forestDay');
    await wait(700);
    const before = [...made];
    Ctx.stuck = false;
    expect(b.touch()).toBe(true);
    await wait(700);
    expect(contexts.map((c) => c.state)).toEqual(['closed', 'running']);
    expect(contexts[1].sources.some((s) => s.loop && s.started !== null)).toBe(true);
    // only the echo depends on the context, so only it is made again
    expect(made.slice(before.length)).toEqual(['echo:forestDay:::']);
    expect(b.touch()).toBe(false);
  });

  it('never plays the same take twice running', async () => {
    const b = board();
    b.touch();
    void b.ready('nibble');
    await wait(50);
    const [ctx] = contexts;
    for (let i = 0; i < 40; i++) b.play('nibble');
    const played = ctx.sources.map((s) => s.buffer);
    expect(new Set(played).size).toBe(EFFECTS.nibble.takes);
    for (let i = 1; i < played.length; i++) expect(played[i]).not.toBe(played[i - 1]);
  });

  it('can be stopped before the sound is even made', async () => {
    const b = board();
    b.touch();
    b.play('music')();
    await wait(50);
    expect(contexts[0].sources).toHaveLength(0);
  });

  it('is silent when the line is still', async () => {
    const b = board();
    b.touch();
    for (const id of ['reel', 'drag', 'strain'] as const) void b.ready(id);
    await wait(50);
    b.line(0, 0, 0);
    expect(contexts[0].sources).toHaveLength(0);
    b.line(0.5, 1, 1);
    expect(contexts[0].sources).toHaveLength(3);
    b.line(0, 0, 0);
    for (const s of contexts[0].sources) expect(s.to[0].gain.value).toBe(0);
  });

  it('queues a place a few seconds ahead, and lets all of it go on leaving', async () => {
    const b = board();
    b.touch();
    void b.place('beachDay');
    await wait(60_000);
    const { sources } = contexts[0];
    const waves = sources.filter((s) => !s.loop);
    expect(waves.length).toBeGreaterThan(6);
    for (const s of waves) expect(s.started).toBeLessThan(contexts[0].currentTime + 4);
    void b.place('forestNight');
    await wait(2000);
    expect(sources.filter((s) => s.loop).map((s) => s.stopped)).toEqual([true, false]);
    void b.place(null);
    await wait(2000);
    const n = sources.length;
    await wait(20_000);
    expect(sources).toHaveLength(n);
    expect(sources.filter((s) => s.loop).every((s) => s.stopped)).toBe(true);
  });

  it('ends up in the last place asked for, however quickly they change', async () => {
    const b = board();
    b.touch();
    for (const p of Object.keys(BACKGROUNDS) as (keyof typeof BACKGROUNDS)[]) void b.place(p);
    void b.place('beachNight');
    await wait(3000);
    const beds = contexts[0].sources.filter((s) => s.loop && !s.stopped);
    expect(beds).toHaveLength(1);
    void b.place('forestDay');
    void b.place(null);
    await wait(3000);
    expect(contexts[0].sources.filter((s) => s.loop && !s.stopped)).toHaveLength(0);
  });

  it('lets go of sounds it is told to, even ones still being made', async () => {
    const b = board();
    void b.ready('splash', 3);
    b.drop(() => false);
    await wait(50);
    expect(b.held).toBe(0);
    void b.ready('splash', 3);
    await wait(50);
    expect(b.held).toBe(EFFECTS.splash.takes * 4800 * 4);
  });
});
