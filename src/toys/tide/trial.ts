/**
 * The tide trial's place, player and clock (decisions entry 143): one coral flat off Cooktown on the real tide,
 * fished with the game's own fishing scene and reducers. Everything here lives in memory. It is not a `Store`, saves
 * nothing, and is gone when the page closes, because the page shares its origin with Andy's save.
 *
 * The four waters go through the region's `water` list, the river's flood pulse: this place's list is rewritten to
 * the tide's state as it changes, so the zones and the fish follow with no new rules.
 */
import type { Content } from '../../content/assemble';
import { Location, Occurrence, Region, type WaterLevel } from '../../content/schema';
import type { FishPhase, SceneStore } from '../../scenes/fishing';
import { type InPool, whoIsOut } from '../../sim/pools';
import { hashSeed } from '../../sim/rng';
import { COOKTOWN_TIDE, type TideNow, type Turn, tideReader } from '../../sim/tide';
import { formatClock, localTime, sunInfo } from '../../sim/time';
import type { Ctx, GameEvent } from '../../state/actions';
import { type GameState, newGame } from '../../state/state';
import { ANIMALS, POOL_IDS, type PoolId, animal } from './animals';
import { HORIZON, RIM, type View, poolAt } from './flat';
import { PoolLook } from './pool';

export const PLACE = 'tide-flat';
export const TZ = 'Australia/Brisbane';
const HOUR = 3600e3, DAY = 24 * HOUR;
/** Metres above the chart's zero: a low under this uncovers the outer pool. About a third of them do. */
export const VERY_LOW = 0.83;
/** The sun's height (`sunInfo`) below which a low counts as after dark: about a quarter of an hour past sunset. */
export const AFTER_DARK = -0.2;

const STAND_IN = [{ title: 'Stand-in for the tide trial: not a record of where this fish lives', supports: 'nothing' }];

/** Who takes a bait in each water: fish the game already has, standing in for the reef's own. */
const FISH: [speciesId: string, zones: string[], rarity: 'common' | 'uncommon' | 'rare', minCm?: number][] = [
  // the pools: small and quick
  ['abudefduf-saxatilis', ['pools'], 'common'], ['thalassoma-bifasciatum', ['pools'], 'common'], ['haemulon-flavolineatum', ['pools'], 'common'],
  ['holocentrus-adscensionis', ['pools'], 'common'], ['lutjanus-apodus', ['pools', 'low-edge'], 'common'],
  // the edge at low water
  ['caranx-ruber', ['low-edge', 'over', 'deep-edge'], 'common'], ['balistes-vetula', ['low-edge', 'over'], 'uncommon'], ['lachnolaimus-maximus', ['low-edge', 'over', 'deep-edge'], 'uncommon'],
  // coming in: few and big
  ['caranx-hippos', ['new-water'], 'uncommon', 75], ['trachinotus-falcatus', ['new-water'], 'uncommon', 65], ['sphyraena-barracuda', ['new-water'], 'uncommon', 95],
  // all over the flat
  ['albula-vulpes', ['over', 'last-water'], 'common'], ['gerres-cinereus', ['over', 'last-water'], 'common'], ['lutjanus-analis', ['deep-edge'], 'common'],
  // waiting where it pours out
  ['centropomus-undecimalis', ['gutter'], 'common', 55], ['caranx-hippos', ['gutter'], 'common', 55], ['lutjanus-analis', ['gutter'], 'common', 50],
  ['sphyraena-barracuda', ['gutter'], 'common', 80], ['sphyraena-barracuda', ['over'], 'uncommon', 80],
];

/** Who only passes by, to be looked at: these never take a bait. */
const PASSING: typeof FISH = [
  ['ginglymostoma-cirratum', ['new-water'], 'common'], ['chelonia-mydas', ['over', 'deep-edge'], 'common'], ['hypanus-americanus', ['new-water', 'over'], 'uncommon'],
];

function place(): { region: Region; location: Location; occurrences: Occurrence[] } {
  const zone = (id: string, name: string, water: WaterLevel[], outer: boolean, more = {}) =>
    ({ id, name, water, minCastRange: outer ? RIM.split : 0, junkRate: 0, junkTable: 'none', ...more });
  return {
    region: Region.parse({
      id: PLACE, name: 'The reef', order: 99, blurb: '', map: { x: 0, y: 0 }, unlock: [], water: Array(12).fill('low'),
      signature: 'The tide changes the place while you fish it.', arrival: { locationId: PLACE, rig: 'skipper' },
    }),
    location: Location.parse({
      id: PLACE, regionId: PLACE, name: 'The coral flat', kind: 'spot', lat: -15.47, lon: 145.25, tz: TZ, habitat: 'reef', blurb: '',
      zones: [
        zone('pools', 'A pool', ['low'], false),
        zone('low-edge', 'Over the edge', ['low'], true),
        zone('new-water', 'The new water', ['rising'], false),
        zone('over', 'Over the coral', ['high'], false),
        zone('deep-edge', 'Over the edge', ['rising', 'high'], true),
        zone('last-water', 'The last of the water', ['falling'], false),
        zone('gutter', 'Where it pours out', ['falling'], true, { structure: { side: 'both', kind: 'reef', pull: 0.7 } }),
      ],
      sightZones: ['low-edge', 'new-water', 'over', 'gutter'],
      unlock: [], map: { x: 0, y: 0 },
      scene: { background: '', waterPolygon: [[0, HORIZON], [1, HORIZON], [1, 1], [0, 1]], hotspots: [], surf: 0.6 },
    }),
    occurrences: [...FISH, ...PASSING].map(([speciesId, zones, rarity, minCm], i) => Occurrence.parse({
      speciesId, locationId: PLACE, zones, rarity, ...(minCm ? { minCm } : {}),
      phaseMod: { dawn: 1, day: 1, dusk: 1, night: 1 }, monthMod: Array(12).fill(1), methods: i < FISH.length ? ['bait', 'sight'] : ['sight'], affinity: i < FISH.length ? { shrimp: 1 } : {},
      confidence: 'low', sources: STAND_IN,
    })),
  };
}

/** The game's content with the flat added, in memory only, and a rod and hook that suit every fish on it. */
export function trialContent(base: Content): Content {
  const { region, location, occurrences } = place();
  const { items } = base;
  return {
    ...base,
    regions: { ...base.regions, [PLACE]: region },
    locations: { ...base.locations, [PLACE]: location },
    occByLocation: { ...base.occByLocation, [PLACE]: occurrences },
    items: {
      ...items,
      'tide-rod': { ...items['graphite-rod'], id: 'tide-rod', name: 'Rod', rod: { ...items['graphite-rod'].rod!, range: 0.8 } },
      'tide-hook': { ...items['steel-hook'], id: 'tide-hook', name: 'Hook', hook: { minCm: 5, maxCm: 260, sizeShift: 0 } },
    },
  };
}

function player(seed: number, now: number): GameState {
  const s = newGame(seed, now);
  s.rig = { ...s.rig, rod: 'tide-rod', line: 'heavy-mono', reel: 'spinning-reel', hook: 'tide-hook', bait: 'shrimp', float: 'slip-bobber', sinker: null, lure: null, method: 'bait' };
  for (const id of ['tide-rod', 'heavy-mono', 'spinning-reel', 'lantern']) s.inventory[id] = 1;
  for (const id of ['tide-hook', 'shrimp', 'slip-bobber']) s.inventory[id] = 1e6;
  Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true, hasRod: true });
  s.locationId = PLACE;
  s.visited[PLACE] = true;
  return s;
}

/** Holds the trial's player and runs the game's reducers on it, as `Store` does, and keeps nothing. */
class Memory implements SceneStore {
  private listeners = new Set<() => void>();
  constructor(public state: GameState, readonly content: Content, private now: () => number, private onEvents: (e: GameEvent[]) => void) {}

  ctx(): Ctx {
    return { content: this.content, now: this.now(), deviceTz: TZ };
  }
  act<A extends unknown[], R>(fn: (s: GameState, ctx: Ctx, ...args: A) => R, ...args: A): R {
    const draft = structuredClone(this.state);
    const out = fn(draft, this.ctx(), ...args);
    this.state = draft;
    this.changed();
    return out;
  }
  run<A extends unknown[]>(fn: (s: GameState, ctx: Ctx, ...args: A) => GameEvent[], ...args: A): GameEvent[] {
    const events = this.act(fn, ...args);
    this.onEvents(events);
    return events;
  }
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  changed(): void {
    for (const l of this.listeners) l();
  }
}

export interface TrialDeps {
  content: Content;
  /** The real clock. */
  now: () => number;
  seed: number;
  /** What the fishing is doing now. */
  phase: () => FishPhase;
  onEvents: (e: GameEvent[]) => void;
}

/** Seconds a jump in time takes to play out, so the water is seen to move. */
const JUMP_S = 2.6;
/** Seconds to go on telling the engine that the water has changed. */
const STIR_S = 0.4;
/** Within this long of a high or low, it is that high or low. */
const AT_TURN = 15 * 60e3;

export class Trial {
  readonly store: Memory;
  /** The tide as the scene shows it. It holds still while a line is out, as the place does. */
  view: View;
  /** The low the place is standing at, or null when the pools are covered. */
  low: Turn | null = null;
  /** The pools standing bare at it, and who is out in them. */
  bare: readonly PoolId[] = POOL_IDS.slice(0, 3);
  out: InPool<PoolId>[] = [];
  /** The pool you are crouched over. The place holds still while you are. */
  looking: PoolLook | null = null;
  /** The notebook: every animal drawn, and the instant of the low it was drawn at. Forgotten when the page closes. */
  readonly drawn: Record<string, number> = {};
  /** A pool tapped while the clock was running, to be looked into when it stops. */
  want: PoolId | 'puddle' | null = null;
  /** Set to cut a jump short: people who ask their phone for less motion get none. */
  still = false;
  private read = tideReader(COOKTOWN_TIDE);
  private offset = 0;
  private stirred = 0;
  private jump: { from: number; to: number; t: number } | null = null;

  constructor(private deps: TrialDeps) {
    const content = trialContent(deps.content);
    this.store = new Memory(player(deps.seed, deps.now()), content, () => this.now(), deps.onEvents);
    const t = this.tide();
    this.view = { fill: t.fill, up: t.next.high, state: t.state };
    this.settle(t);
  }

  now(): number {
    return this.deps.now() + this.offset;
  }

  tide(): TideNow {
    return this.read(this.now());
  }

  /** Time is running: the clock is on its way to somewhere else. */
  get jumping(): boolean {
    return !!this.jump;
  }

  get atNow(): boolean {
    return !this.jump && this.offset === 0;
  }

  /** Move time along and bring the place up to it. Called before every frame. */
  tick(dt: number): void {
    const j = this.jump;
    if (j) {
      j.t = this.still ? 1 : Math.min(1, j.t + dt / JUMP_S);
      const k = j.t * j.t * (3 - 2 * j.t);
      this.offset = j.from + (j.to - j.from) * k;
      if (j.t >= 1) this.jump = null;
    }
    const t = this.tide();
    this.settle(t);
    const phase = this.deps.phase();
    if (phase !== 'idle' || this.looking) return;
    if (j || t.state !== this.view.state) this.stirred = STIR_S;
    this.view = { fill: t.fill, up: t.next.high, state: t.state };
    // The engine looks at the sky and the water every two seconds. A jump or a turn asks it to look now, and asks for
    // long enough to be heard: it takes no notice within a third of a second of its last look.
    if (this.stirred > 0) this.store.changed();
    this.stirred -= dt;
  }

  /** What the content says of the water now, and who is out in the pools. */
  private settle(t: TideNow): void {
    const { regions, locations } = this.store.content;
    if (this.looking) return;
    regions[PLACE].water!.fill(t.state);
    locations[PLACE].scene.surf = { low: 0.35, rising: 0.55, high: 0.7, falling: 0.95 }[t.state];
    if (this.deps.phase() !== 'idle') return;
    const low = t.state === 'low' && !this.jump ? (t.next.high ? t.last : t.next) : null;
    if (low?.at === this.low?.at) return;
    this.low = low;
    this.bare = low && low.m < VERY_LOW ? POOL_IDS : POOL_IDS.slice(0, 3);
    this.out = low ? whoIsOut(ANIMALS, { at: low.at, night: this.dark(low.at), pools: this.bare }, this.drawn, this.deps.seed) : [];
  }

  /** Whether the reef is dark at an instant. */
  dark(at: number): boolean {
    return sunInfo(at, this.store.content.locations[PLACE], TZ, this.store.content.balance).elevation < AFTER_DARK;
  }

  // ---------- the pools ----------

  /** Crouch over a pool, if it is bare. */
  look(pool: PoolId): PoolLook | null {
    if (this.jump || this.looking || !this.low || !this.bare.includes(pool) || this.deps.phase() !== 'idle') return null;
    const here = this.out.filter((o) => o.pool === pool).map((o) => animal(o.id));
    this.looking = new PoolLook(pool, this.low.at, here, hashSeed(`${pool} ${Math.round(this.low.at / 60e3)}`, this.deps.seed));
    return this.looking;
  }

  /** Get up. True if the water moved on while you looked. */
  stand(): boolean {
    this.looking = null;
    return this.tide().state !== 'low';
  }

  /** Draw an animal in the notebook. True if it was not there yet. */
  draw(id: string): boolean {
    if (id in this.drawn || !this.looking) return false;
    this.drawn[id] = this.looking.low;
    return true;
  }

  get found(): number {
    return Object.keys(this.drawn).length;
  }

  /** Whether a pool still has somebody in it who is not in the notebook. */
  unmet(pool: PoolId): boolean {
    return this.out.some((o) => o.pool === pool && !(o.id in this.drawn));
  }

  /** A tap on the flat while the clock runs: it waits, and counts when the clock stops. */
  tapWhileRunning(x: number, y: number): void {
    if (this.jump) this.want = poolAt(x, y, this.lowAt(this.deps.now() + this.jump.to) ?? POOL_IDS.slice(0, 3)) ?? this.want;
  }

  /** The pools bare at an instant, or null if the water is not low then. */
  private lowAt(at: number): readonly PoolId[] | null {
    const t = this.read(at);
    if (t.state !== 'low') return null;
    return (t.next.high ? t.last : t.next).m < VERY_LOW ? POOL_IDS : POOL_IDS.slice(0, 3);
  }

  // ---------- moving the clock ----------

  /** Only with the line in: time does not jump under a fish. */
  private go(to: number): boolean {
    if (this.jump || this.looking || this.deps.phase() !== 'idle') return false;
    this.want = null;
    this.jump = { from: this.offset, to, t: 0 };
    return true;
  }

  hourOn(): boolean {
    return this.go(this.offset + HOUR);
  }

  sameTimeTomorrow(): boolean {
    return this.go(this.offset + DAY);
  }

  backToNow(): boolean {
    return this.go(0);
  }

  /** The next high or low to go to: past the one the water is standing at, so it is always a different one. */
  ahead(high: boolean): Turn {
    const t = this.tide();
    const next = high ? t.nextHigh : t.nextLow;
    if (t.state !== (high ? 'high' : 'low') || next !== t.next) return next;
    const after = this.read((high ? t.nextLow : t.nextHigh).at + 1);
    return high ? after.nextHigh : after.nextLow;
  }

  to(high: boolean): boolean {
    return this.go(this.offset + this.ahead(high).at - this.now());
  }

  // ---------- words ----------

  /** What the next low will be like: "3:51 am, dark, very low". */
  lowAhead(): string {
    const low = this.ahead(false);
    return `${this.clock(low.at)}${this.dark(low.at) ? ', dark' : ''}${low.m < VERY_LOW ? ', very low' : ''}`;
  }

  clock(at: number): string {
    return formatClock(localTime(at, TZ));
  }

  /** "Wednesday, 1:15 pm" at the reef. */
  day(): string {
    const l = localTime(this.now(), TZ);
    return `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][l.weekday]}, ${formatClock(l)}`;
  }

  /** What the water is doing, in one plain line. */
  water(): string {
    const t = this.tide(), now = this.now();
    const high = this.clock(t.nextHigh.at), low = this.clock(t.nextLow.at);
    const near = [t.last, t.next].find((x) => Math.abs(x.at - now) < AT_TURN);
    if (near) {
      const after = near === t.last ? t.next : t.next.high ? t.nextLow : t.nextHigh;
      return near.high ? `As high as it gets. Low at ${this.clock(after.at)}.` : `As low as it gets. High at ${this.clock(after.at)}.`;
    }
    switch (t.state) {
      case 'low': return t.next.high ? `Low, and just starting to rise. High at ${high}.` : `Nearly all gone out. Low at ${low}, rising after.`;
      case 'rising': return `Coming in. High at ${high}, falling after.`;
      case 'high': return t.next.high ? `Nearly full. High at ${high}, falling after.` : `Full, and just starting to fall. Low at ${low}.`;
      case 'falling': return `Going out. Low at ${low}, rising after.`;
    }
  }
}
