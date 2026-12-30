/**
 * One serialisable game state. Everything the save file holds is here;
 * nothing else persists. Versioned, with migrations.
 */
import type { Grade } from '../sim/catch';
import type { NodeSave, TrapSave } from '../sim/world';
import { inferObs } from './known';

export const SAVE_VERSION = 9;

export interface KeptFish {
  uid: number;
  speciesId: string;
  lengthCm: number;
  weightG: number;
  grade: Grade;
  at: number;
  locationId: string;
  /** Preserved: smoked on the island's rack, or cured in a town's smokehouse. Its price never falls. */
  smoked?: boolean;
  /** Where it was cured: the place whose smokehouse (`Hotspot.cure`) names how. Missing for the island's rack. */
  curedAt?: string;
  /**
   * When its freshness counts from, if not its catch (`at`). A fish already kept when freshness began to count
   * (save version 8, decisions entry 137) counts from the moment the save first loaded with it.
   */
  freshFrom?: number;
  /** Found when it was kept and cleaned, for a kind with white-fleshed fish among it. */
  flesh?: 'white' | 'red';
}

export interface PersonalBest {
  lengthCm: number;
  weightG: number;
  at: number;
  locationId: string;
  rig: string;
}

export interface GuideEntry {
  state: 'rumoured' | 'sighted' | 'caught';
  count: number;
  released: number;
  firstAt?: number;
  pb?: PersonalBest;
  /** Observed grid: "phase:night" -> 'c' caught under that condition, 'r' told by a rumour. */
  cells: Record<string, 'c' | 'r'>;
  rumours: string[];
  donated?: boolean;
  /** Whole observations, for "What do I know?": see src/state/known.ts. Missing on saves from before they were kept. */
  obs?: ObsStore;
}

/** Observations keyed "c|location/zone|phase|month|bait" (or "s|…" for seen, not landed) to [count, longest cm]. "*" marks a field not on record. */
export type ObsStore = Record<string, [count: number, bestCm: number]>;

export type JournalKind = 'story' | 'catch' | 'pb' | 'away' | 'rumour' | 'page' | 'craft' | 'trap' | 'quest' | 'sighting' | 'travel' | 'clue' | 'lesson' | 'thought' | 'letter';

/** What one person has said to the player. */
export interface PersonSave {
  /** When the player last heard anything from this person (decisions entry 135; before it, last opened them); 0 before the first time. */
  lastTalkAt: number;
  /** Scenes heard, in the order first heard: "meet", "remark:<id>", "offer:<quest>", "done:<quest>", "topic:<id>". */
  heard: string[];
  /** The "since" conditions that held as the last talk ended, so a remark or topic can follow from what happened after it. */
  talkHeld: string[];
  /** The same, when the player last left this person's town. Missing until they first leave. */
  visitHeld?: string[];
  /** Their word of the day, once said: the local day and the line, which is their line at the top of their panel that day. Since decisions entry 135 the line is the whole word, a rumour's words with it. */
  daily?: { day: string; line: string };
}

/** A legend's history with this player (improvement spec 12.1). Stages follow from it. */
export interface LegendSave {
  /** When his name was first heard: a page, a person, a letter. Knowing any clue counts too. */
  heardAt?: number;
  /** Signs witnessed, by sign id. */
  signs: Record<string, number>;
  hooked: number;
  lost: number;
  landed: number;
  /** Casts fished for him since he was last on the line: his chance climbs with them. Missing until the first (`castsFor` in legends.ts). */
  casts?: number;
  /** The cast (`stats.casts`) he last had his chance on, so that no cast gives him two. */
  drawnOn?: number;
  /** The choice at the first landing that settled it. Kept ends his story; let go, he is still out there. */
  fate?: 'kept' | 'released';
  /** His first landing, for the wall and the plaque. */
  first?: { lengthCm: number; weightG: number; at: number; locationId: string };
}

export interface JournalEntry {
  id: number;
  at: number;
  kind: JournalKind;
  text: string;
  locationId?: string;
  speciesId?: string;
  pinned?: boolean;
}

export interface RigSave {
  rod: string | null;
  line: string | null;
  reel: string | null;
  hook: string | null;
  bait: string | null;
  lure: string | null;
  float: string | null;
  sinker: string | null;
  method: 'bait' | 'lure';
}

export interface RackSlot {
  fish: KeptFish;
  startedAt: number;
  /** The place whose rack or smokehouse it hangs in (decisions entry 137). */
  at: string;
}

export interface QuestSave {
  state: 'active' | 'ready' | 'done';
  progress: number;
  /** Species (or places, for `distinctZones`) already counted toward a "distinct" goal. */
  seen?: string[];
  /** The local day a slam is being fished on. */
  day?: string;
  /** When the errand was taken, for one that must be done within hours of it. */
  since?: number;
  /** Kinds seen on this visit in water nobody may fish, for one that wants a kind seen there and then caught. Gone on leaving. */
  sighted?: string[];
  /** When the first of each was caught at each place ("<place>|<kind>"), for two that must be hours apart. */
  times?: Record<string, number>;
  /** Real time stayed at a place on this visit, and when it was last counted, for one that asks for minutes there. Gone on leaving. */
  stayMs?: number;
  stayAt?: number;
  /** A quiz under way: the local day it is for, its questions, how many have been asked and how many got right, and whether it was lost. */
  quiz?: QuizSave;
}

export interface QuizSave {
  day: string;
  list: { text: string; answers: string[]; right: number }[];
  asked: number;
  right: number;
  lost?: boolean;
}

/** What has happened on a region's blackboard (decisions entry 196). Whose each line is follows from the player's bests. */
export interface BoardSave {
  /** When the player first read it. The rival does nothing until they have. */
  openedAt?: number;
  /** The kinds whose lines the player held at the last look, so that a new one can be told. */
  held: string[];
  /** The day, from one morning to the next, on which they first held enough for the rival to want one back. */
  since?: string;
  /** The line he took back, the length he chalked on it, and the day. Once only. */
  back?: { speciesId: string; cm: number; day: string };
  /** Lines rubbed out: the day the reason for it first held. The gap is there from the next morning. */
  rubbed?: Record<string, string>;
  /** The smallest fish taken on a hook in the region. */
  small?: { speciesId: string; lengthCm: number; at: number };
}

export interface OrderSave {
  id: string;
  speciesId: string;
  minCm: number;
  pay: number;
  filled: boolean;
}

export interface GameState {
  v: number;
  seed: number;
  /** Current state of the simulation's random stream. */
  rng: number;
  createdAt: number;
  lastSeen: number;
  locationId: string;
  inventory: Record<string, number>;
  everHeld: Record<string, true>;
  creel: KeptFish[];
  larder: KeptFish[];
  nextUid: number;
  rig: RigSave;
  nodes: Record<string, NodeSave>;
  guide: Record<string, GuideEntry>;
  journal: JournalEntry[];
  nextJournalId: number;
  notes: Record<string, string>;
  recipesKnown: string[];
  /** Lessons learned, in the order they were learned. */
  lessons: string[];
  /** Event counters that lessons wait on: stolen, missed, snapped, longCast, creelFull, cast:<loc>/<zone>. */
  counts: Record<string, number>;
  pagesFound: number;
  traps: TrapSave[];
  rack: RackSlot[];
  flags: Record<string, boolean>;
  visited: Record<string, true>;
  zonesSeen: Record<string, true>;
  stats: {
    casts: number;
    catches: number;
    lost: number;
    castsSinceBottle: number;
    coinsEarned: number;
    playMs: number;
    tagged: number;
  };
  coins: number;
  quests: Record<string, QuestSave>;
  orders: { day: string; portId: string; list: OrderSave[] } | null;
  /** Legends landed at least once, in order. */
  legendariesCaught: string[];
  clues: string[];
  /** Each legend's history, once anything has happened with him. */
  legends: Record<string, LegendSave>;
  /** Casts made in each zone ("<loc>/<zone>") before casts were counted for each legend: old saves only, and a legend being chased is credited with them. */
  castsBefore: Record<string, number>;
  /** Species caught today (local day at the place), for same-day badges. */
  today: { day: string; ids: string[] };
  /** Story thoughts already had. */
  thoughts: string[];
  /** Where the castaway was after the last action, and which goals they have already said out loud. */
  mind: { loc: string; said: string[] } | null;
  /** Counts at the moment each lesson opened, so its triggers follow from what happens next. */
  opened: Record<string, Record<string, number>>;
  /** A lesson whose page is coming up on the next cast, and the words for how it came about. */
  stage: { lesson: string; seen: string } | null;
  /** Days lived, by the local calendar: n is 1 on the first day. */
  days: { key: string; n: number };
  /** Conversations, by person. */
  people: Record<string, PersonSave>;
  /** Letters delivered (and read: the card opens on delivery), by id. */
  letters: Record<string, { at: number }>;
  /** A letter that takes time in the post: when its conditions were first seen to hold. */
  mail?: Record<string, number>;
  /** Each region's blackboard, by region, once the player has been there. */
  boards: Record<string, BoardSave>;
  /** The castaway's own list, by line: when it was written, and which of its marks it has. */
  ownList: Record<string, { at: number; mark?: number }>;
  /** When the player last left, and last came back to, each region. */
  trips: Record<string, { leftAt?: number; backAt?: number }>;
  settings: { sound: boolean; haptics: boolean };
  debug: { timeOffsetMs: number };
}

export function newGame(seed: number, now: number): GameState {
  return {
    v: SAVE_VERSION,
    seed,
    rng: seed,
    createdAt: now,
    lastSeen: now,
    locationId: 'beach',
    inventory: {},
    everHeld: {},
    creel: [],
    larder: [],
    nextUid: 1,
    rig: { rod: null, line: null, reel: null, hook: null, bait: null, lure: null, float: null, sinker: null, method: 'bait' },
    nodes: {},
    guide: {},
    journal: [
      {
        id: 1, at: now, kind: 'story', locationId: 'beach',
        text: 'Salt in my mouth, sand in everything. The ship is gone; a few of her timbers are still coming ashore. I am alive, and I am alone, and I am hungry.',
      },
    ],
    nextJournalId: 2,
    notes: {},
    recipesKnown: [],
    lessons: [],
    counts: {},
    pagesFound: 0,
    traps: [],
    rack: [],
    flags: {},
    visited: { beach: true },
    zonesSeen: {},
    stats: { casts: 0, catches: 0, lost: 0, castsSinceBottle: 0, coinsEarned: 0, playMs: 0, tagged: 0 },
    coins: 0,
    quests: {},
    orders: null,
    legendariesCaught: [],
    clues: [],
    legends: {},
    castsBefore: {},
    today: { day: '', ids: [] },
    thoughts: [],
    mind: null,
    opened: {},
    stage: null,
    days: { key: '', n: 0 },
    people: {},
    letters: {},
    boards: {},
    ownList: {},
    trips: {},
    settings: { sound: true, haptics: true },
    debug: { timeOffsetMs: 0 },
  };
}

/** `now`: when the save is loading, for a migration that starts a clock. */
type Migration = (s: Record<string, unknown>, now: number) => void;

/** Each entry upgrades a save from version N to N + 1. */
const MIGRATIONS: Record<number, Migration> = {
  1: (s) => {
    s.larder ??= [];
    s.legendariesCaught ??= [];
    s.clues ??= [];
    s.orders ??= null;
    s.quests ??= {};
    s.coins ??= 0;
  },
  3: (s) => {
    // Thoughts arrived in v4: whatever this save would already have thought is marked as thought on load.
    (s.flags as Record<string, boolean>).syncThoughts = true;
  },
  4: (s) => {
    // The specimen kit and Castillo's letters arrived in v5. A save that has donated has done her first
    // errand in all but name: the kit comes by post. A wing already finished was paid and celebrated then.
    const flags = (s.flags ??= {}) as Record<string, boolean>;
    const guide = (s.guide ?? {}) as Record<string, GuideEntry>;
    if (!flags.donated && !Object.values(guide).some((e) => e?.donated)) return;
    const at = typeof s.lastSeen === 'number' ? s.lastSeen : 0;
    const quests = (s.quests ??= {}) as Record<string, QuestSave>;
    quests['castillo-1'] ??= { state: 'done', progress: 1 };
    flags['kit-by-post'] = true;
    const people = (s.people ??= {}) as Record<string, PersonSave>;
    const castillo = (people.castillo ??= { lastTalkAt: at, heard: [], talkHeld: [] });
    for (const k of ['meet', 'offer:castillo-1', 'done:castillo-1']) if (!castillo.heard.includes(k)) castillo.heard.push(k);
    const letters = (s.letters ??= {}) as Record<string, { at: number }>;
    for (const f of Object.keys(flags)) {
      if (!f.startsWith('wing:') || !flags[f]) continue;
      const region = f.slice(5);
      letters[`wing-${region}`] ??= { at };
      castillo.heard.push(`remark:party-${region}`);
    }
  },
  5: (s) => {
    // Package 10 rewrote the river's errands under the same ids (decisions entry 104). A save from before
    // starts them again; what it earned stays (fish, gear, coins, clues, the canoe), and the people still
    // know the player.
    const RIVER = ['raimundo', 'joelma', 'bene', 'prado', 'socorro'];
    const quests = (s.quests ?? {}) as Record<string, QuestSave>;
    for (const id of Object.keys(quests)) if (RIVER.some((p) => id.startsWith(`${p}-`))) delete quests[id];
    const people = (s.people ?? {}) as Record<string, PersonSave>;
    for (const p of RIVER) if (people[p]) people[p].heard = people[p].heard.filter((k) => !/^(offer|done):/.test(k));
  },
  6: (s) => {
    // The Cut's blue water became the open blue of the Drop, outside the reef (decisions entry 127). What the
    // guide knew of fish there moves with them, so a wahoo told of or caught there still has a place; the
    // birds seen there are the same birds. The journal keeps where things happened at the time.
    const FROM = 'the-cut/blue-water';
    const TO = 'the-drop/open-blue';
    for (const e of Object.values((s.guide ?? {}) as Record<string, GuideEntry>)) {
      if (!e) continue;
      const old = e.cells?.[`zone:${FROM}`];
      if (old) {
        delete e.cells[`zone:${FROM}`];
        const cur = e.cells[`zone:${TO}`];
        e.cells[`zone:${TO}`] = cur === 'c' || old === 'c' ? 'c' : 'r';
      }
      if (!e.obs) continue;
      for (const [k, [n, cm]] of Object.entries(e.obs)) {
        const parts = k.split('|');
        if (parts[1] !== FROM) continue;
        delete e.obs[k];
        parts[1] = TO;
        const to = parts.join('|');
        const cur = e.obs[to] ?? [0, 0];
        e.obs[to] = [cur[0] + n, Math.max(cur[1], cm)];
      }
    }
    const seen = s.zonesSeen as Record<string, true> | undefined;
    if (seen) delete seen[FROM];
    const flags = (s.flags ?? {}) as Record<string, boolean>;
    if (flags['event:the-cut/cut-birds']) {
      delete flags['event:the-cut/cut-birds'];
      flags['event:the-drop/drop-birds'] = true;
    }
  },
  7: (s, now) => {
    // Freshness began to count, and towns have smokehouses (decisions entry 137). A fish already in the basket
    // counts as caught today, so nothing drops in price on the first load; a fish on a rack hangs on the island's,
    // the only one there was.
    for (const list of [s.creel, s.larder] as (KeptFish[] | undefined)[]) {
      for (const f of list ?? []) if (f && !f.smoked) f.freshFrom ??= now;
    }
    for (const slot of (s.rack ?? []) as RackSlot[]) if (slot) slot.at ??= 'camp';
  },
  8: (s) => {
    // Casts began to be counted for each legend (decisions entry 146). The ones already made in every water are
    // set aside here, so that a legend being chased is credited with those made in his.
    const before: Record<string, number> = {};
    for (const [k, n] of Object.entries((s.counts ?? {}) as Record<string, number>)) if (k.startsWith('cast:')) before[k.slice(5)] = n;
    s.castsBefore = before;
  },
};

/**
 * Saves from before the guide noted places: an animal seen or lost on the line
 * takes its place from the journal, which always recorded where. Safe to run on every load.
 */
function notePlaces(s: Record<string, unknown>): void {
  const guide = s.guide as Record<string, GuideEntry> | undefined;
  const journal = s.journal as JournalEntry[] | undefined;
  if (!guide || !Array.isArray(journal)) return;
  for (const [id, e] of Object.entries(guide)) {
    if (!e?.cells || e.state === 'rumoured') continue;
    if (Object.entries(e.cells).some(([k, v]) => (k.startsWith('zone:') && v === 'c') || k.startsWith('seen:') || k.startsWith('at:'))) continue;
    // A caught animal with no water on record can only be one recorded by sight alone.
    const key = e.state === 'caught' ? 'at' : 'seen';
    for (const j of journal) if (j.speciesId === id && j.locationId) e.cells[`${key}:${j.locationId}`] = 'c';
  }
}

/**
 * Saves from before conversations were kept: a person the player has already
 * met is not met again, and the errands they offered and closed are heard.
 * Safe to run on every load: it only fills in people with no record.
 */
function notePeople(s: Record<string, unknown>): void {
  const flags = (s.flags ?? {}) as Record<string, boolean>;
  const quests = (s.quests ?? {}) as Record<string, { state: string }>;
  const people = (s.people ??= {}) as Record<string, PersonSave>;
  const seen = new Set(Object.keys(flags).filter((k) => k.startsWith('met:') && flags[k]).map((k) => k.slice(4)));
  for (const q of Object.keys(quests)) seen.add(q.replace(/-\d+$/, ''));
  for (const id of seen) {
    if (people[id]) continue;
    const heard = ['meet'];
    for (const [q, save] of Object.entries(quests)) {
      if (q.replace(/-\d+$/, '') !== id) continue;
      heard.push(`offer:${q}`);
      if (save.state === 'done') heard.push(`done:${q}`);
    }
    people[id] = { lastTalkAt: typeof s.lastSeen === 'number' ? s.lastSeen : 0, heard, talkHeld: [] };
  }
}

/** Flags the port's introductions follow, recovered from what an older save already shows. */
function noteHistory(s: Record<string, unknown>): void {
  const flags = (s.flags ?? {}) as Record<string, boolean>;
  const guide = (s.guide ?? {}) as Record<string, GuideEntry>;
  const stats = (s.stats ?? {}) as { coinsEarned?: number };
  if (s.flags && (stats.coinsEarned ?? 0) > 0) flags.sold = true;
  if (s.flags && Object.values(guide).some((e) => e?.donated)) flags.donated = true;
  // Legends landed before people counted them.
  const counts = (s.counts ??= {}) as Record<string, number>;
  for (const id of (s.legendariesCaught ?? []) as string[]) counts[`landed:${id}`] ||= 1;
  // Legends landed before they were remembered: caught once per save then, so their story ended there.
  const legends = (s.legends ??= {}) as Record<string, LegendSave>;
  for (const id of (s.legendariesCaught ?? []) as string[]) {
    legends[id] ??= { signs: {}, hooked: 1, lost: counts[`lost:${id}`] ?? 0, landed: 1, fate: 'kept' };
  }
}

/** Bring any older save up to the current shape. Throws on a save from the future. */
export function migrate(raw: unknown, now: number): GameState {
  if (!raw || typeof raw !== 'object') throw new Error('Save is not an object');
  const s = raw as Record<string, unknown>;
  let v = typeof s.v === 'number' ? s.v : 1;
  if (v > SAVE_VERSION) throw new Error(`Save is from a newer version (${v}) of the game`);
  while (v < SAVE_VERSION) {
    MIGRATIONS[v]?.(s, now);
    v++;
  }
  s.v = SAVE_VERSION;
  notePlaces(s);
  noteHistory(s);
  notePeople(s);
  for (const e of Object.values((s.guide ?? {}) as Record<string, GuideEntry>)) if (e?.cells) inferObs(e);
  // Fill any field a newer build added, without touching what the save holds.
  const fresh = newGame(typeof s.seed === 'number' ? s.seed : 1, now) as unknown as Record<string, unknown>;
  for (const k of Object.keys(fresh)) {
    if (s[k] === undefined) s[k] = fresh[k];
    else if (fresh[k] && typeof fresh[k] === 'object' && !Array.isArray(fresh[k]) && s[k] && typeof s[k] === 'object') {
      s[k] = { ...(fresh[k] as object), ...(s[k] as object) };
    }
  }
  return s as unknown as GameState;
}

/** Save code: base64 of the JSON, with a short prefix so a wrong paste is caught early. */
const PREFIX = 'CA1.';

export function encodeSave(s: GameState): string {
  const json = JSON.stringify(s);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return PREFIX + btoa(bin);
}

export function decodeSave(code: string, now: number): GameState {
  const trimmed = code.trim();
  if (!trimmed.startsWith(PREFIX)) throw new Error('That does not look like a Castaway Angler save code');
  const bin = atob(trimmed.slice(PREFIX.length));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return migrate(JSON.parse(new TextDecoder().decode(bytes)), now);
}
