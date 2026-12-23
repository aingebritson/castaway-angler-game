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
import { COOKTOWN_TIDE, type TideNow, tideReader } from '../../sim/tide';
import { formatClock, localTime } from '../../sim/time';
import type { Ctx, GameEvent } from '../../state/actions';
import { type GameState, newGame } from '../../state/state';
import { type Creature, HORIZON, RIM, type View, creaturesAt } from './flat';

export const PLACE = 'tide-flat';
export const TZ = 'Australia/Brisbane';
const HOUR = 3600e3, DAY = 24 * HOUR;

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
  creatures: Creature[] = [];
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
    if (phase !== 'idle') return;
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
    regions[PLACE].water!.fill(t.state);
    locations[PLACE].scene.surf = { low: 0.35, rising: 0.55, high: 0.7, falling: 0.95 }[t.state];
    if (this.deps.phase() === 'idle') this.creatures = t.state === 'low' ? creaturesAt((t.next.high ? t.last : t.next).at) : [];
  }

  // ---------- moving the clock ----------

  /** Only with the line in: time does not jump under a fish. */
  private go(to: number): boolean {
    if (this.jump || this.deps.phase() !== 'idle') return false;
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

  /** The high or low this water is on its way to, or the one after if it is there already. */
  nextTide(): { high: boolean; at: number } {
    const t = this.tide();
    return t.state === 'low' || t.state === 'rising' ? t.nextHigh : t.nextLow;
  }

  toNextTide(): boolean {
    return this.go(this.offset + this.nextTide().at - this.now());
  }

  // ---------- words ----------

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
