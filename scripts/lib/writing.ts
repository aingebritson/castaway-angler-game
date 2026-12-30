/**
 * The writing lint (improvement spec, work package 5; docs/WRITING.md). It
 * gathers every line a person, the castaway or the earlier castaway says or
 * writes, and reports what a writing review needs: words and rhythm per
 * speaker, likely sayings, phrases and short sentences shared between speakers, names the player
 * cannot know yet when a line can show, and errands outside their length.
 *
 * Pure: content in, report out. `npm run lint:writing` prints it; `npm run
 * validate` prints its summary.
 */
import type { Content } from '../../src/content/assemble';
import { type Beat, type Cond, type Said, dailyTemplates, sayOf } from '../../src/content/schema';

/**
 * On since package 10, when the Cayes and the Rio were both rewritten: every
 * finding but the likely sayings (a person judges those) fails the build.
 */
export const WRITING_STRICT = true;

/** Who the castaway is, and who wrote the pages in the bottles. */
export const CASTAWAY = 'me';
export const EARLIER = 'pages';

/** What the line's conditions guarantee the player has seen by the time it shows. */
export interface Known {
  people: Set<string>;
  legends: Set<string>;
  regions: Set<string>;
}

export interface Line {
  speaker: string;
  text: string;
  /** Where the line lives, for the report: "quest alvarez-1 done", "thought tide". */
  where: string;
  known: Known;
  /**
   * The town the line is about: its people are named only once what the line waits on shows the player has met
   * them (decisions entries 129 and 134). Every line has one but the pages and the list, which are not checked.
   */
  home?: string;
  /** Lines that name things for the first time (the pages) are not checked for names. */
  names?: boolean;
  /**
   * The moment of a line heard again and again: a bubble's cue without its detail ("bubble land"), "daily big",
   * "idle", "ready". A line said once has none.
   */
  cue?: string;
}

export interface SpeakerStats {
  speaker: string;
  lines: number;
  words: number;
  sentences: number;
  meanSentence: number;
  sdSentence: number;
  /** Beats over two sentences or 35 words. */
  longBeats: number;
  sayings: number;
}

export interface Shared {
  phrase: string;
  a: { speaker: string; where: string };
  b: { speaker: string; where: string };
}

/** A short sentence of someone's, as they say it. */
export interface Echoed {
  speaker: string;
  where: string;
  sentence: string;
}

export interface Leak {
  speaker: string;
  where: string;
  name: string;
  kind: 'person' | 'legend';
  text: string;
}

export interface WritingReport {
  speakers: SpeakerStats[];
  sayings: { speaker: string; where: string; sentence: string }[];
  /** Between two speakers: an error once WRITING_STRICT is on. */
  shared: Shared[];
  /** The same phrase in two different lines of one speaker. */
  repeats: Shared[];
  /** Whole short sentences two or more people say, or nearly: mostly ordinary talk, for a person to judge. */
  echoes: Echoed[][];
  /** The same between two people on the same cue, where the player hears it over and over: an error. */
  clashes: { cue: string; a: Echoed; b: Echoed }[];
  leaks: Leak[];
  /** Errands whose offer and done scenes together fall outside 60 to 200 words. */
  errands: { quest: string; words: number }[];
  /** Beats over two sentences or 35 words (rule 8). The pages are the other castaway's, and exempt. */
  long: { speaker: string; where: string; text: string }[];
}

const SENTENCE_WORDS = 35;
const ERRAND_WORDS: [number, number] = [60, 200];
const PHRASE = 5;

// ---------- words ----------

const clean = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\{[a-z]+\}/gi, 'N');

/** Lowercase words, apostrophes kept inside words. */
export function words(s: string): string[] {
  return clean(s).toLowerCase().match(/[a-zà-ÿ0-9]+(?:'[a-zà-ÿ]+)*/g) ?? [];
}

/** Sentences, split after . ! ? or … when followed by a space or the end. Quotes stay with their sentence. */
export function sentences(s: string): string[] {
  return clean(s)
    .split(/(?<=[.!?…]["')]?)\s+/)
    .map((x) => x.trim())
    .filter((x) => words(x).length > 0);
}

const PAST = new Set(['was', 'were', 'had', 'did', 'came', 'went', 'said', 'told', 'got', 'took', 'made', 'saw', 'found']);
const PRONOUNS = new Set(['i', "i'm", "i've", "i'll", "i'd", 'me', 'my', 'mine', 'myself', 'you', "you're", "you've", "you'll", 'your', 'yours', 'we', "we're", 'us', 'our', 'he', "he's", 'him', 'his', 'she', "she's", 'her', 'hers', 'they', "they're", 'them', 'their']);
/** Openers that make a general claim on their own. */
const ALWAYS = /^["']?(every|everyone|everything|nothing|nobody|never|always|whoever|all)\b/i;
/** Determiners that make one only with a general noun after them: "The sea keeps…", "A fish wants…". */
const DETERMINERS = new Set(['the', 'a', 'an', 'no', 'any']);
const GENERIC = new Set([
  'sea', 'water', 'tide', 'tides', 'river', 'fish', 'fisherman', 'fishermen', 'angler', 'anglers', 'hook', 'line', 'rod', 'bait', 'lure', 'wind', 'moon',
  'sky', 'ocean', 'boat', 'net', 'man', 'men', 'woman', 'people', 'world', 'life', 'patience', 'luck', 'gear', 'knot', 'cast', 'sun', 'weather', 'harbour',
]);
const VERBS = new Set(['is', 'are', 'will', 'can', 'never', 'always', 'does', 'do', 'want', 'keep', 'eat', 'take', 'come', 'go', 'know', 'give', 'bite', 'wait', 'run', 'follow', 'love', 'forget', 'remember', 'need', 'find', 'hold', 'break', 'lie', 'live', 'pay', 'make', 'tell', 'listen']);
/** "That is the one" and "There is a…" point at something particular. */
const POINTING = new Set(['that', 'this', 'it', "it's", 'there', 'here', 'those', 'these']);

/**
 * A likely saying: a short general statement in the present tense, with nobody
 * and nowhere in it ("The sea…", "Every…", "A … is a …"). For a person to
 * judge, so it errs towards listing.
 */
export function isSaying(sentence: string): boolean {
  const t = sentence.trim();
  const w = words(t);
  if (w.length < 4 || w.length > 14 || /[?!]["']?$/.test(t)) return false;
  if (w.some((x) => PRONOUNS.has(x) || PAST.has(x) || /\d/.test(x))) return false;
  // A name or a place after the first word makes it about something in particular.
  if (clean(t).split(/\s+/).slice(1).some((x) => /^["'(]?\p{Lu}/u.test(x))) return false;
  if (ALWAYS.test(t) && !/^["']?all right\b/i.test(t)) return true;
  // A general noun near the start, with a verb straight after it: "The sea keeps its books."
  if (DETERMINERS.has(w[0]) || GENERIC.has(w[0])) {
    for (let i = 0; i < Math.min(4, w.length - 1); i++) {
      if (GENERIC.has(w[i]) && (VERBS.has(w[i + 1]) || /[^s']s$/.test(w[i + 1]))) return true;
    }
  }
  // "A … is a …": the shape of a definition.
  return !POINTING.has(w[0]) && / (is|are) (a|an|the) /i.test(t);
}

const STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'for', 'with', 'it', "it's", 'is', 'was', 'be', 'been', 'i', 'you', 'he', 'she', 'we',
  'they', 'that', 'this', 'there', 'what', 'if', 'as', 'by', 'from', 'not', 'no', 'so', 'me', 'my', 'your', 'his', 'her', 'our', 'their', 'them', 'him', 'us',
  'are', 'were', 'will', 'would', 'can', 'do', 'does', 'did', 'have', 'has', 'had', 'then', 'than', 'when', 'up', 'out', 'one', 'all', 'just', 'its', 'too',
]);

/** The longest run of words two lines share, if it is at least PHRASE long and not all small words. */
export function sharedRun(a: string[], b: string[]): string | null {
  let best = 0;
  let end = 0;
  const prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let diag = 0;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j];
      prev[j] = a[i - 1] === b[j - 1] ? diag + 1 : 0;
      if (prev[j] > best) {
        best = prev[j];
        end = i;
      }
      diag = up;
    }
  }
  if (best < PHRASE) return null;
  const run = a.slice(end - best, end);
  return run.every((x) => STOP.has(x)) ? null : run.join(' ');
}

/** What a sentence can open or close with and still be the same sentence: "Now that's a fish", "Ê, that's a fish!" */
const FILLER = new Set(['now', 'well', 'so', 'and', 'but', 'oh', 'ah', 'eh', 'ê', 'hey', 'yes', 'no', 'pois', 'é', 'boy', 'kid']);
/** Fewer words than this is too little to belong to anyone: "Good fish.", "Show me." */
const ECHO = 3;

/** A line's sentences, split at colons and semicolons too, each with its words but the fillers at either end. */
function clauses(s: string): { sentence: string; key: string[] }[] {
  return sentences(s)
    .flatMap((x) => x.split(/(?<=[:;])\s+/))
    .map((sentence) => {
      const w = words(sentence);
      const from = w.findIndex((x) => !FILLER.has(x));
      return { sentence, key: from < 0 ? [] : w.slice(from, w.length - [...w].reverse().findIndex((x) => !FILLER.has(x))) };
    })
    .filter((c) => c.key.length >= ECHO);
}

/**
 * Whether two sentences are the same, or of four words and more with one word changed, added or left out. What
 * a near one shares must be more than small words: "I don't know" is not "I don't care".
 */
export function echoes(a: string[], b: string[]): boolean {
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  let j = 0;
  while (j < n - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const apart = Math.max(a.length, b.length) - i - j;
  if (apart === 0) return true;
  return apart === 1 && n > ECHO && [...a.slice(0, i), ...a.slice(a.length - j)].some((x) => !STOP.has(x));
}

/** The short sentences two speakers share, in groups, and those that clash on one cue. */
function sharedSentences(lines: Line[]): Pick<WritingReport, 'echoes' | 'clashes'> {
  // One entry for each sentence of each speaker, however many places they say it in.
  const said = new Map<string, Echoed & { key: string[]; cues: Set<string>; group: number }>();
  for (const l of lines) {
    for (const { sentence, key } of clauses(l.text)) {
      const id = `${l.speaker}|${key.join(' ')}`;
      const e = said.get(id) ?? { speaker: l.speaker, where: l.where, sentence, key, cues: new Set<string>(), group: said.size };
      if (l.cue) e.cues.add(l.cue);
      said.set(id, e);
    }
  }
  const all = [...said.values()];
  // Two that echo are the same once at most one word is left out of each.
  const byKey = new Map<string, number[]>();
  all.forEach((e, i) => {
    const keys = new Set([e.key.join(' '), ...e.key.map((_, x) => e.key.filter((__, y) => y !== x).join(' '))]);
    keys.forEach((k) => byKey.set(k, [...(byKey.get(k) ?? []), i]));
  });
  const pairs = new Set<string>();
  for (const idx of byKey.values()) for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) pairs.add(`${idx[x]},${idx[y]}`);
  const strip = ({ speaker, where, sentence }: Echoed): Echoed => ({ speaker, where, sentence });
  const clashes: WritingReport['clashes'] = [];
  const linked = new Set<number>();
  for (const pair of pairs) {
    const [i, j] = pair.split(',').map(Number);
    const [a, b] = [all[i], all[j]];
    if (a.speaker === b.speaker || !echoes(a.key, b.key)) continue;
    const from = b.group;
    for (const e of all) if (e.group === from) e.group = a.group;
    linked.add(i).add(j);
    for (const cue of a.cues) if (b.cues.has(cue)) clashes.push({ cue, a: strip(a), b: strip(b) });
  }
  const groups = new Map<number, Echoed[]>();
  for (const i of linked) groups.set(all[i].group, [...(groups.get(all[i].group) ?? []), strip(all[i])]);
  return { echoes: [...groups.values()], clashes };
}

// ---------- gathering ----------

const known = (k?: { people?: Iterable<string>; legends?: Iterable<string>; regions?: Iterable<string> }): Known => ({ people: new Set(k?.people), legends: new Set(k?.legends), regions: new Set(k?.regions) });
const copy = (k: Known): Known => known(k);

function merge(into: Known, more: Known): Known {
  for (const x of more.people) into.people.add(x);
  for (const x of more.legends) into.legends.add(x);
  for (const x of more.regions) into.regions.add(x);
  return into;
}

// ---------- who the town makes you meet first ----------

type DoorKind = 'market' | 'museum' | 'board' | 'person';

interface Door {
  /** Whose conversation it opens, or '' for a board or a market with nobody at it. */
  person: string;
  kind: DoorKind;
  regionId: string;
  when?: Cond[][];
}

/** Every hotspot that opens a conversation (a person's own, their market or museum, a shop they keep), and the boards. */
function doors(content: Content): Door[] {
  const out: Door[] = [];
  for (const loc of Object.values(content.locations)) {
    for (const h of loc.scene.hotspots) {
      const ref = h.kind === 'shop' ? content.shops[h.ref ?? '']?.keeper : ['npc', 'market', 'museum'].includes(h.kind) ? h.ref : undefined;
      const person = ref && content.people[ref] ? ref : '';
      const kind: DoorKind | null = h.kind === 'market' || h.kind === 'museum' || h.kind === 'board' ? h.kind : person ? 'person' : null;
      if (kind) out.push({ person, kind, regionId: loc.regionId, when: h.when });
    }
  }
  return out;
}

/**
 * Flags the game sets at one kind of hotspot only (state/port.ts, state/museum.ts): a sale at a market, an order
 * filled at a board, a gift to the museum (in person, or by the kit the curator sends). With a region after the
 * colon, in that region's town.
 */
const FLAG_DOORS: Record<string, DoorKind> = { sold: 'market', filledOrder: 'board', donated: 'museum' };

/**
 * The people of one town a player can meet without ever meeting `without`. A door opens once one of its groups
 * can hold among the people met so far: an errand needs its person met, and a flag in FLAG_DOORS needs its kind
 * of door open. Anything else is taken to be possible.
 */
function meetable(content: Content, all: Door[], regionId: string, without: string): Set<string> {
  const order = content.regions[regionId]?.order ?? 0;
  const town = all.filter((d) => d.regionId === regionId);
  const met = new Set<string>();
  const usable = (d: Door) => !d.person || d.person !== without;
  const ok = (c: Cond, inside: Set<DoorKind>): boolean => {
    if (c.type === 'quest') return met.has(content.quests[c.quest]?.personId ?? '');
    if (c.type === 'met') return met.has(c.person);
    if (c.type === 'flag') {
      const [name, region] = c.flag.split(':');
      const kind = FLAG_DOORS[name];
      if (!kind) return true;
      // Set in another town; with no region, in a town passed through earlier, if one has that kind of door.
      if (region && region !== regionId) return true;
      if (!region && all.some((d) => d.kind === kind && (content.regions[d.regionId]?.order ?? 0) < order)) return true;
      // A door that waits on its own flag is not a way in.
      return !inside.has(kind) && town.some((d) => d.kind === kind && usable(d) && opens(d, new Set([...inside, kind])));
    }
    return true;
  };
  const opens = (d: Door, inside = new Set<DoorKind>([d.kind])): boolean => !d.when || d.when.some((g) => g.every((c) => ok(c, inside)));
  for (let changed = true; changed; ) {
    changed = false;
    for (const d of town) {
      if (!d.person || met.has(d.person) || !usable(d) || !opens(d)) continue;
      met.add(d.person);
      changed = true;
    }
  }
  return met;
}

const metFirstCache = new WeakMap<Content, Map<string, Set<string>>>();

/** For each person, the people of their town the player must have met before their door can first open. */
export function metFirst(content: Content): Map<string, Set<string>> {
  const hit = metFirstCache.get(content);
  if (hit) return hit;
  const all = doors(content);
  const out = new Map<string, Set<string>>();
  for (const p of Object.values(content.people)) {
    const regionId = content.locations[p.locationId]?.regionId;
    const before = new Set<string>();
    for (const q of Object.values(content.people)) {
      if (q.id === p.id || content.locations[q.locationId]?.regionId !== regionId) continue;
      if (!meetable(content, all, regionId, q.id).has(p.id)) before.add(q.id);
    }
    out.set(p.id, before);
  }
  metFirstCache.set(content, out);
  return out;
}

const soldByCache = new WeakMap<Content, Map<string, string>>();

/**
 * Items one person sells and nothing else gives: holding one means the player has been to their counter. An item
 * named anywhere in the content but a shop's stock, a condition or an errand's goal might come some other way,
 * so it is left out.
 */
export function soldOnlyBy(content: Content): Map<string, string> {
  const hit = soldByCache.get(content);
  if (hit) return hit;
  const keeper = new Map<string, Set<string>>();
  for (const sh of Object.values(content.shops)) {
    for (const e of sh.stock) {
      if (!keeper.has(e.item)) keeper.set(e.item, new Set());
      keeper.get(e.item)!.add(sh.keeper ?? '');
    }
  }
  const elsewhere = new Set<string>();
  const walk = (o: unknown, skip: boolean): void => {
    if (typeof o === 'string') {
      if (!skip && keeper.has(o)) elsewhere.add(o);
    } else if (Array.isArray(o)) for (const x of o) walk(x, skip);
    else if (o && typeof o === 'object') {
      const r = o as Record<string, unknown>;
      // A condition or an errand's goal asks for an item; a shop's stock line sells it. Neither gives it.
      const asks = typeof r.type === 'string' && ('item' in r || 'quest' in r);
      for (const [k, v] of Object.entries(r)) walk(v, skip || asks || (k === 'item' && 'price' in r) || k === 'requiresItem' || k === 'id');
    }
  };
  const { shops: _s, items: _i, questsByPerson: _q, ...rest } = content as unknown as Record<string, unknown>;
  walk(rest, false);
  for (const it of Object.values(content.items)) walk({ ...it, id: undefined }, false);
  const out = new Map<string, string>();
  for (const [item, by] of keeper) {
    const [only] = [...by];
    if (by.size === 1 && only && content.people[only] && !elsewhere.has(item)) out.set(item, only);
  }
  soldByCache.set(content, out);
  return out;
}

/** Meeting someone: them, and whoever their town makes you meet before them. */
const meeting = (content: Content, personId: string): Known => known({ people: [personId, ...(metFirst(content).get(personId) ?? [])] });

/** The one person behind a flag: at the only door of its kind in a town (FLAG_DOORS), or in whatever alone rewards it. */
function flagPerson(content: Content, flag: string): string | undefined {
  const [name, region] = flag.split(':');
  const kind = FLAG_DOORS[name];
  if (kind) {
    const all = doors(content).filter((d) => d.kind === kind);
    // With no region: the first town that has such a door, where the first one must have happened.
    const first = Math.min(...all.map((d) => content.regions[d.regionId]?.order ?? Infinity));
    const town = all.filter((d) => (region ? d.regionId === region : content.regions[d.regionId]?.order === first));
    const people = new Set(town.map((d) => d.person));
    return people.size === 1 ? [...people][0] || undefined : undefined;
  }
  const by = new Set<string>();
  for (const q of Object.values(content.quests)) if (q.reward.flags?.includes(flag)) by.add(q.personId);
  for (const p of Object.values(content.people)) for (const t of p.topics) if (t.reward?.flags?.includes(flag)) by.add(p.id);
  for (const l of content.letters) if (l.reward?.flags?.includes(flag)) by.add('');
  for (const l of content.lessons) if (l.unlocks.flags.includes(flag)) by.add('');
  return by.size === 1 ? [...by][0] || undefined : undefined;
}

/**
 * Whose door a line opens with: each of its groups holds a whole group of that person's door, so it shows as their
 * hotspot appears. A town introduces each person this way, with a thought that says how (decisions entries 86, 88).
 */
function opensWith(content: Content, when: Cond[][]): string[] {
  const key = (c: Cond) => JSON.stringify(c.type === 'quest' ? { ...c, done: c.done ?? false } : c);
  const has = (group: Cond[], door: Cond[]) => door.length > 0 && door.every((c) => group.some((x) => key(x) === key(c)));
  return [...new Set(doors(content).filter((d) => d.person && d.when?.some((g) => when.length > 0 && when.every((w) => has(w, g)))).map((d) => d.person))];
}

/** People some words name. */
const namedInText = (content: Content, text: string): string[] =>
  Object.values(content.people).filter((p) => personNames(p.name).some((n) => mentions(text, n))).map((p) => p.id);

/**
 * People a scene names: once it has been heard, the player knows them by name. The lint has already held the scene
 * itself to the people the player knew, or met as it played, so a name in it is a name the player has heard.
 */
const namedIn = (content: Content, beats: Beat[]): string[] => namedInText(content, beats.map((b) => b.say ?? b.think ?? '').join(' '));

/** Legends whose clues these beats say. */
const legendsSaid = (beats: Beat[]) => beats.flatMap((b) => (b.clue ? [b.clue.split(':')[0]] : []));

const afterCache = new WeakMap<Content, Map<string, Known | null>>();

/**
 * How far an errand has gone, for what it guarantees: `offered` as its offer plays, `taken` once that offer has been
 * heard, `handed` as the done scene plays, and `done` once that has been heard too.
 */
type Stage = 'offered' | 'taken' | 'handed' | 'done';

/**
 * What an errand guarantees. Offered: its person and their region, the errands before it in their chain, and
 * whatever it waited on (`Quest.when`). Taken: whoever its offer names. Handed in: any legend it names, a place it
 * sent you, whoever a fish was handed to. Done: whoever its done scene names.
 */
function afterQuest(content: Content, questId: string, stage: Stage): Known {
  const key = `${questId}|${stage}`;
  let cache = afterCache.get(content);
  if (!cache) afterCache.set(content, (cache = new Map()));
  // Null while it is being worked out: errands that wait on each other guarantee nothing more of each other.
  if (cache.has(key)) return copy(cache.get(key) ?? known());
  cache.set(key, null);
  const k = afterQuestOf(content, questId, stage);
  cache.set(key, k);
  return copy(k);
}

function afterQuestOf(content: Content, questId: string, stage: Stage): Known {
  const q = content.quests[questId];
  if (!q) return known();
  const p = content.people[q.personId];
  const k = merge(meeting(content, q.personId), known({ regions: [content.locations[p?.locationId]?.regionId].filter(Boolean) as string[] }));
  const chain = content.questsByPerson[q.personId] ?? [];
  for (const before of chain.slice(0, chain.findIndex((x) => x.id === q.id))) merge(k, afterQuest(content, before.id, 'done'));
  if (q.when) merge(k, fromWhen(content, known(), q.when));
  if (stage === 'offered') return k;
  for (const id of namedIn(content, q.offer)) k.people.add(id);
  if (stage === 'taken') return k;
  if (stage === 'done') for (const id of namedIn(content, q.done)) k.people.add(id);
  for (const c of q.reward.clues ?? []) k.legends.add(c.split(':')[0]);
  for (const l of legendsSaid(q.done)) k.legends.add(l);
  if (q.goal.type === 'visit') k.regions.add(content.locations[q.goal.locationId]?.regionId);
  // A fish handed to someone, or a topic heard from them: the player has met them.
  if (q.goal.type === 'deliverFish' && q.goal.to) merge(k, meeting(content, q.goal.to));
  if (q.goal.type === 'heard') merge(k, meeting(content, q.goal.personId));
  return k;
}

/** `regionId`: where a `boat` condition is judged, for one that opens a place. */
function fromCond(content: Content, c: Cond, regionId?: string): Known {
  const regionOfLoc = (l?: string) => (l ? content.locations[l]?.regionId : undefined);
  switch (c.type) {
    case 'quest':
      return afterQuest(content, c.quest, c.done ? 'done' : 'taken');
    case 'met':
      return meeting(content, c.person);
    case 'held':
    case 'carrying': {
      const by = c.item ? soldOnlyBy(content).get(c.item) : undefined;
      return by ? meeting(content, by) : known();
    }
    case 'clue':
      return known({ legends: [c.id.split(':')[0]] });
    case 'letter': {
      const l = content.letters.find((x) => x.id === c.id);
      return known({ people: l ? [l.from, ...namedIn(content, l.scene)] : [], legends: l ? legendsSaid(l.scene) : [] });
    }
    case 'visited': {
      // To have been there, the player met what opens the place and its region.
      const there = c.region ?? regionOfLoc(c.location);
      const k = known({ regions: [there].filter(Boolean) as string[] });
      for (const u of [...(content.regions[there ?? '']?.unlock ?? []), ...(c.location ? content.locations[c.location]?.unlock ?? [] : [])]) merge(k, fromCond(content, u, there));
      return k;
    }
    case 'boat': {
      // A boat of that tier for these waters, where one person sells every such boat and nothing else gives one.
      if (!regionId) return known();
      const only = soldOnlyBy(content);
      const boats = Object.values(content.items).filter((it) => it.boat && it.boat.tier >= c.tier && (!it.boat.waters || it.boat.waters.includes(regionId)));
      const by = new Set(boats.map((it) => only.get(it.id) ?? ''));
      const [one] = [...by];
      return by.size === 1 && one ? meeting(content, one) : known();
    }
    case 'caught':
      return known({ regions: [c.region ?? regionOfLoc(c.location)].filter(Boolean) as string[] });
    case 'flag': {
      const by = flagPerson(content, c.flag);
      return by ? meeting(content, by) : known();
    }
    case 'at':
      return known({ regions: [regionOfLoc(c.location)].filter(Boolean) as string[] });
    case 'since':
      return fromCond(content, c.cond);
    case 'count': {
      // "landed:<legend>", "lost:<legend>" and the like: the player has had the legend on the line.
      const [kind, id] = c.key.split(':');
      return known({ legends: ['landed', 'lost', 'hooked', 'kept', 'released'].includes(kind) && content.legendaries[id] ? [id] : [] });
    }
    case 'legend':
      // Any stage but seen means his name is known: a shadow alone has no name.
      return known({ legends: c.stage === 'seen' || !content.legendaries[c.id] ? [] : [c.id] });
    case 'pages': {
      // The pages found by then, and every legend they name.
      const read = content.pages.filter((p) => p.order <= c.min).map((p) => p.text).join(' ');
      return known({ legends: Object.values(content.legendaries).filter((l) => legendNames(l.name).some((n) => mentions(read, n))).map((l) => l.id) });
    }
    default:
      return known();
  }
}

/** What holds whichever group of conditions let the line show: what every group guarantees, on top of the base. */
function fromWhen(content: Content, base: Known, when: Cond[][]): Known {
  const groups = when.length ? when : [[]];
  const each = groups.map((g) => g.reduce((k, c) => merge(k, fromCond(content, c)), merge(known(), base)));
  const all = each[0];
  for (const k of each.slice(1)) {
    for (const x of [...all.people]) if (!k.people.has(x)) all.people.delete(x);
    for (const x of [...all.legends]) if (!k.legends.has(x)) all.legends.delete(x);
    for (const x of [...all.regions]) if (!k.regions.has(x)) all.regions.delete(x);
  }
  return all;
}

/** Every line in the game that someone says or writes, with what its conditions guarantee. */
export function gatherLines(content: Content): Line[] {
  // Worked out afresh each time: the tests change the content between runs.
  afterCache.delete(content);
  const out: Line[] = [];
  const regionOf = (personId: string) => content.locations[content.people[personId]?.locationId]?.regionId;
  // A person speaks once their door has opened: by then the player has met whoever their town puts first.
  const self = (personId: string) => merge(meeting(content, personId), known({ regions: [regionOf(personId)].filter(Boolean) as string[] }));
  // A line from a list may wait on conditions of its own (decisions entry 134).
  const at = (k: Known, l: Said) => (typeof l === 'string' ? k : fromWhen(content, k, l.when));
  const say = (speaker: string, l: Said, where: string, k: Known, home: string | undefined, cue?: string) => out.push({ speaker, text: sayOf(l), where, known: at(k, l), home, cue });
  // A scene that says a legend's clue is where that legend is named: it may use the name. Its people are those of
  // the speaker's own town, held to who the player has met (decisions entries 129 and 134).
  const scene = (personId: string, beats: Beat[], where: string, given: Known) => {
    const k = merge(merge(known(), given), known({ legends: legendsSaid(beats) }));
    for (const b of beats) {
      const speaker = b.think !== undefined ? CASTAWAY : b.who ?? personId;
      out.push({ speaker, text: (b.say ?? b.think)!, where, known: k, home: regionOf(personId) });
      // A question's answers are the castaway's, and what is said to each is a scene of its own (decisions entry 196).
      for (const a of b.ask?.answers ?? []) {
        out.push({ speaker: CASTAWAY, text: a.text, where: `${where} answer`, known: k, home: regionOf(personId) });
        for (const reply of [a.reply, a.wrong ?? []]) scene(personId, reply, `${where} reply`, k);
      }
      scene(personId, b.ask?.turn ?? [], `${where} reply`, k);
    }
  };
  const done = (quest: string): Cond => ({ type: 'quest', quest, done: true });

  for (const p of Object.values(content.people)) {
    const base = self(p.id);
    const home = regionOf(p.id);
    scene(p.id, p.meet, `person ${p.id} meet`, base);
    p.idle.forEach((t) => say(p.id, t, `person ${p.id} idle`, base, home, 'idle'));
    if (p.ready) out.push({ speaker: p.id, text: p.ready, where: `person ${p.id} ready`, known: base, home, cue: 'ready' });
    // Word-of-the-day templates, with their slots as plain words.
    if (p.daily) {
      const plain = (t: string) => t.replace(/\{(\w+)\}/g, (_, k: string) => k.toLowerCase());
      for (const [kind, list] of dailyTemplates(p.daily)) {
        list.forEach((t, i) => out.push({ speaker: p.id, text: plain(t), where: `person ${p.id} daily ${kind} ${i + 1}`, known: base, home, cue: `daily ${kind}` }));
      }
      p.daily.rumour.forEach((t, i) => say(p.id, typeof t === 'string' ? plain(t) : { ...t, say: plain(t.say) }, `person ${p.id} daily rumour ${i + 1}`, base, home, 'daily rumour'));
    }
    for (const r of p.remarks) scene(p.id, r.scene, `person ${p.id} remark ${r.id}`, fromWhen(content, base, r.when));
    for (const t of p.topics) {
      const k = fromWhen(content, base, t.when);
      scene(p.id, t.scene, `person ${p.id} topic ${t.id}`, k);
      if (t.again) out.push({ speaker: p.id, text: t.again, where: `person ${p.id} topic ${t.id} again`, known: k, home });
    }
    const chain = content.questsByPerson[p.id] ?? [];
    chain.forEach((q, i) => {
      // An errand comes after the ones before it in the chain, and after whatever it waits on.
      const offer = afterQuest(content, q.id, 'offered');
      // A scene that plays just as someone's door opens is the town introducing them (decisions entries 86, 88
      // and 134): the next offer as an errand is handed in, or the done scene of the errand that opens it.
      const prev = chain[i - 1];
      if (prev) for (const id of opensWith(content, (q.when ?? [[]]).map((g) => [...g, done(prev.id)]))) offer.people.add(id);
      scene(p.id, q.offer, `quest ${q.id} offer`, offer);
      // A fish taken to someone else: they speak when it changes hands.
      if (q.handover && q.goal.type === 'deliverFish' && q.goal.to) {
        scene(q.goal.to, q.handover, `quest ${q.id} handover`, merge(merge(known(), offer), known({ people: [q.goal.to] })));
      }
      const taken = afterQuest(content, q.id, 'taken');
      if (q.goal.type === 'answer') scene(p.id, q.goal.scene, `quest ${q.id} question`, taken);
      if (q.goal.type === 'quiz') {
        const g = q.goal;
        scene(p.id, g.open, `quest ${q.id} quiz open`, taken);
        scene(p.id, g.lost, `quest ${q.id} quiz lost`, taken);
        for (const t of [...Object.values(g.words).flat(), ...g.right, ...g.wrong, g.later]) out.push({ speaker: p.id, text: t, where: `quest ${q.id} quiz`, known: taken, home });
      }
      // The done scene knows the offer, but not its own names: it may not introduce anyone in passing.
      const after = merge(merge(known(), offer), afterQuest(content, q.id, 'handed'));
      for (const id of opensWith(content, [[done(q.id)]])) after.people.add(id);
      scene(p.id, q.done, `quest ${q.id} done`, after);
    });
  }
  for (const s of Object.values(content.shops)) {
    if (!s.keeper) continue;
    const said = new Map<string, Known>();
    for (const e of s.stock) {
      // An entry kept off the shelf until a flag is set shows its notes only once it is.
      const k = e.requiresFlag ? merge(self(s.keeper), fromCond(content, { type: 'flag', flag: e.requiresFlag })) : self(s.keeper);
      for (const t of [e.lockedNote, e.priceNote]) {
        if (!t) continue;
        const was = said.get(t);
        if (!was) said.set(t, k);
        // The same note on two entries: only what both guarantee.
        else for (const f of ['people', 'legends', 'regions'] as const) for (const x of [...was[f]]) if (!k[f].has(x)) was[f].delete(x);
      }
    }
    said.forEach((k, t) => out.push({ speaker: s.keeper!, text: t, where: `shop ${s.id}`, known: k, home: regionOf(s.keeper!) }));
  }
  // A companion's bubbles while the player fishes beside them.
  for (const c of content.companions) {
    const k = c.when ? fromWhen(content, self(c.personId), c.when) : self(c.personId);
    for (const [cue, list] of Object.entries(c.lines)) {
      // A cue for a legend or named fish is said once he is on the line, and by then his name is known:
      // a legend writes it on the water at the duel, and a named fish bites only once heard of.
      const id = cue.split(':')[1];
      const kc = id && content.legendaries[id] ? merge(copy(k), known({ legends: [id] })) : k;
      list.forEach((t) => say(c.personId, t, `companion ${c.id} ${cue}`, kc, regionOf(c.personId), `bubble ${cue.split(':')[0]}`));
    }
  }
  for (const l of content.letters) scene(l.from, l.scene, `letter ${l.id}`, fromWhen(content, self(l.from), l.when));
  // What the castaway thinks the first time a water event shows.
  for (const loc of Object.values(content.locations)) {
    const here = known({ regions: [loc.regionId] });
    for (const e of loc.events) out.push({ speaker: CASTAWAY, text: e.first, where: `event ${loc.id}/${e.id}`, known: here, home: loc.regionId });
    // Why a place, or one of its zones, is closed: for want of something, or by the season (decisions entry 149).
    const whys = (unlock: readonly Cond[], where: string) => {
      for (const u of unlock) if (u.type === 'carrying' && u.why) out.push({ speaker: CASTAWAY, text: u.why, where, known: here, home: loc.regionId });
    };
    whys(loc.unlock, `location ${loc.id} unlock`);
    for (const z of loc.zones) {
      whys(z.unlock ?? [], `zone ${loc.id}/${z.id} unlock`);
      for (const l of z.closed ?? []) say(CASTAWAY, l, `zone ${loc.id}/${z.id} closed`, here, loc.regionId);
      if (z.noFishing) say(CASTAWAY, z.noFishing.why, `zone ${loc.id}/${z.id} no fishing`, here, loc.regionId);
    }
  }
  for (const th of content.thoughts) {
    const k = merge(fromWhen(content, known({ regions: [th.regionId] }), th.when), known({ people: opensWith(content, th.when) }));
    th.lines.forEach((t) => out.push({ speaker: CASTAWAY, text: t, where: `thought ${th.id}`, known: k, home: th.regionId }));
  }
  // A legend's signs and story, in the castaway's words, in his own water: whatever opens it has happened (a boat
  // only one person sells, say). A sign's first words come before his name may be known; its taught words and his
  // story come after. The landing card shows his lore above its own lines, so they may name whoever the lore names;
  // the thoughts that follow are the castaway's own, and wait on a meeting where they need one.
  for (const leg of Object.values(content.legendaries)) {
    const region = content.locations[leg.spawn.locationId]?.regionId;
    const base = merge(known({ regions: region ? [region] : [] }), fromCond(content, { type: 'visited', location: leg.spawn.locationId }));
    const named = merge(copy(base), known({ legends: [leg.id] }));
    const card = merge(copy(named), known({ people: namedInText(content, leg.lore) }));
    for (const g of leg.signs) {
      const k = g.after ? fromWhen(content, base, g.after) : base;
      g.first.forEach((t) => out.push({ speaker: CASTAWAY, text: t, where: `legend ${leg.id} sign ${g.id}`, known: k, home: region }));
      if (g.taught) out.push({ speaker: CASTAWAY, text: g.taught, where: `legend ${leg.id} sign ${g.id} taught`, known: named, home: region });
    }
    const st = leg.story;
    if (st) {
      for (const t of [st.landed, st.keep, st.release]) if (t) out.push({ speaker: CASTAWAY, text: t, where: `legend ${leg.id} card`, known: card, home: region });
      for (const t of [...st.lost.flat(), ...(st.kept ?? []), ...st.released, ...st.again]) say(CASTAWAY, t, `legend ${leg.id} story`, named, region);
    }
    for (const p of leg.fight?.phases ?? []) if (p.say) out.push({ speaker: CASTAWAY, text: p.say, where: `legend ${leg.id} fight`, known: named, home: region });
  }
  for (const r of Object.values(content.regions)) {
    if (r.voyage) out.push({ speaker: CASTAWAY, text: r.voyage, where: `region ${r.id} voyage`, known: known({ regions: [r.id] }), home: r.id });
    if (r.townGoal) out.push({ speaker: CASTAWAY, text: r.townGoal, where: `region ${r.id} town goal`, known: known({ regions: [r.id] }), home: r.id });
  }
  // The pages are where the island's legend is first named: their names are not checked.
  for (const pg of content.pages) out.push({ speaker: EARLIER, text: pg.text, where: `page ${pg.id}`, known: known({ regions: ['castaway-island'] }), names: false });
  // His list, read from the tin in the Cayes, names the legends it lists.
  for (const leg of Object.values(content.legendaries)) {
    if (leg.list) out.push({ speaker: EARLIER, text: leg.list.line, where: `list ${leg.id}`, known: known({ regions: ['belize-cayes'] }), names: false });
  }
  // The castaway's own list: their lines, whatever is marked against any, and those other people wrote on it.
  for (const l of content.lists.own?.lines ?? []) {
    const k = fromWhen(content, known(), l.written);
    out.push({ speaker: l.hand ? `hand ${l.hand}` : CASTAWAY, text: l.text, where: `own list ${l.id}`, known: k });
    for (const m of l.marks) out.push({ speaker: CASTAWAY, text: m.text, where: `own list ${l.id} mark`, known: fromWhen(content, k, m.when) });
  }
  // What the keeper of a blackboard says of a line that stays as it is.
  for (const r of Object.values(content.regions)) for (const l of r.blackboard?.lines ?? []) {
    const { keeper } = r.blackboard!;
    if (l.never && content.people[keeper]) out.push({ speaker: keeper, text: l.never, where: `region ${r.id} blackboard`, known: self(keeper), home: r.id });
  }
  // The way to a region runs through the ones before it.
  const order = (r: string) => content.regions[r]?.order ?? -1;
  for (const l of out) {
    const top = Math.max(-1, ...[...l.known.regions].map(order));
    for (const r of Object.values(content.regions)) if (r.order < top) l.known.regions.add(r.id);
  }
  return out;
}

// ---------- names ----------

const TITLES = new Set(['Mr', 'Mrs', 'Ms', 'Dr', 'Old', 'Seu', 'Dona', 'Dom', 'The', 'the']);

/** The words a person is called by: every part of their name but the title. */
export function personNames(name: string): string[] {
  return name.split(/\s+/).filter((w) => !TITLES.has(w));
}

const COMMON = new Set(['Gold', 'Man', 'One', 'King', 'Queen', 'Lady', 'Boss']);

/** The words a legend is called by: "Ironjaw", "Bishop", but "Old Gold", since a common word alone is not a name. */
export function legendNames(name: string): string[] {
  const rest = name.split(/\s+/).filter((w) => !TITLES.has(w)).join(' ');
  return !rest || COMMON.has(rest) ? [name] : [rest];
}

const mentions = (text: string, name: string) => new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(clean(text));

// ---------- the report ----------

export function lintWriting(content: Content): WritingReport {
  const lines = gatherLines(content);
  const allNames = [
    ...Object.values(content.people).flatMap((p) => personNames(p.name)),
    ...Object.values(content.legendaries).flatMap((l) => legendNames(l.name)),
  ];

  // Speakers: words, rhythm, long beats, sayings.
  const bySpeaker = new Map<string, Line[]>();
  for (const l of lines) bySpeaker.set(l.speaker, [...(bySpeaker.get(l.speaker) ?? []), l]);
  const sayings: WritingReport['sayings'] = [];
  const speakers: SpeakerStats[] = [];
  const long: WritingReport['long'] = [];
  for (const [speaker, ls] of bySpeaker) {
    const lens: number[] = [];
    let longBeats = 0;
    let n = 0;
    for (const l of ls) {
      const ss = sentences(l.text);
      ss.forEach((s) => lens.push(words(s).length));
      if (l.speaker !== EARLIER && (ss.length > 2 || words(l.text).length > SENTENCE_WORDS)) {
        longBeats++;
        long.push({ speaker: l.speaker, where: l.where, text: l.text });
      }
      for (const s of ss) {
        if (!isSaying(s)) continue;
        sayings.push({ speaker, where: l.where, sentence: s });
        n++;
      }
    }
    const total = lens.reduce((a, b) => a + b, 0);
    const mean = lens.length ? total / lens.length : 0;
    const sd = lens.length ? Math.sqrt(lens.reduce((a, b) => a + (b - mean) ** 2, 0) / lens.length) : 0;
    speakers.push({ speaker, lines: ls.length, words: total, sentences: lens.length, meanSentence: mean, sdSentence: sd, longBeats, sayings: n });
  }
  speakers.sort((a, b) => b.words - a.words);

  // Shared phrases: every pair of different lines, once per text.
  const distinct: Line[] = [];
  const seen = new Set<string>();
  for (const l of lines) {
    const key = `${l.speaker}|${l.text}`;
    if (!seen.has(key)) {
      seen.add(key);
      distinct.push(l);
    }
  }
  const tokens = distinct.map((l) => words(l.text));
  const grams = distinct.map((_, i) => {
    const set = new Set<string>();
    for (let j = 0; j + PHRASE <= tokens[i].length; j++) set.add(tokens[i].slice(j, j + PHRASE).join(' '));
    return set;
  });
  const byGram = new Map<string, number[]>();
  grams.forEach((set, i) => set.forEach((g) => byGram.set(g, [...(byGram.get(g) ?? []), i])));
  const pairs = new Set<string>();
  for (const idx of byGram.values()) {
    for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) pairs.add(`${idx[x]},${idx[y]}`);
  }
  const shared: Shared[] = [];
  const repeats: Shared[] = [];
  for (const pair of pairs) {
    const [i, j] = pair.split(',').map(Number);
    const phrase = sharedRun(tokens[i], tokens[j]);
    if (!phrase) continue;
    const a = distinct[i];
    const b = distinct[j];
    const hit = { phrase, a: { speaker: a.speaker, where: a.where }, b: { speaker: b.speaker, where: b.where } };
    (a.speaker === b.speaker ? repeats : shared).push(hit);
  }

  // Names the player cannot know yet when the line shows.
  const leaks: Leak[] = [];
  for (const l of lines) {
    if (l.names === false) continue;
    for (const p of Object.values(content.people)) {
      if (p.id === l.speaker || l.known.people.has(p.id)) continue;
      const region = content.locations[p.locationId]?.regionId;
      // People of a town the player has passed through are about. In the line's own town, a person is named
      // only once its conditions show the player has met them (decisions entry 129).
      if (l.known.regions.has(region) && region !== l.home) continue;
      for (const n of personNames(p.name)) if (mentions(l.text, n)) leaks.push({ speaker: l.speaker, where: l.where, name: p.name, kind: 'person', text: l.text });
    }
    for (const leg of Object.values(content.legendaries)) {
      if (l.known.legends.has(leg.id)) continue;
      for (const n of legendNames(leg.name)) if (mentions(l.text, n)) leaks.push({ speaker: l.speaker, where: l.where, name: leg.name, kind: 'legend', text: l.text });
    }
  }

  const errands: WritingReport['errands'] = [];
  for (const q of Object.values(content.quests)) {
    const n = [...q.offer, ...q.done].reduce((a, b) => a + words(b.say ?? b.think ?? '').length, 0);
    if (n < ERRAND_WORDS[0] || n > ERRAND_WORDS[1]) errands.push({ quest: q.id, words: n });
  }

  return { speakers, sayings, shared, repeats, ...sharedSentences(lines), leaks, errands, long };
}

/** What fails the build once WRITING_STRICT is on: everything the lint finds but what a person judges, the likely sayings and the short sentences people share. */
export function strictErrors(r: WritingReport): string[] {
  return [
    ...r.shared.map((x) => `"${x.phrase}" is said by both ${x.a.speaker} (${x.a.where}) and ${x.b.speaker} (${x.b.where})`),
    ...r.repeats.map((x) => `"${x.phrase}" is said twice by ${x.a.speaker} (${x.a.where} and ${x.b.where})`),
    ...r.clashes.map((x) => `${x.a.speaker} ("${x.a.sentence}", ${x.a.where}) and ${x.b.speaker} ("${x.b.sentence}", ${x.b.where}) say the same thing on the same cue, ${x.cue}`),
    ...r.leaks.map((x) => `${x.name} is named by ${x.speaker} in ${x.where} before the player can know the name`),
    ...r.errands.map((x) => `errand ${x.quest} runs ${x.words} words, outside ${ERRAND_WORDS.join(' to ')}`),
    ...r.long.map((x) => `${x.speaker} in ${x.where}: a beat over two sentences or ${SENTENCE_WORDS} words`),
  ];
}

/** One line for `npm run validate`. */
export function writingSummary(r: WritingReport): string {
  return `writing: ${r.speakers.length} speakers; ${r.shared.length} phrases shared between speakers, ${r.repeats.length} repeated by one, ${r.clashes.length} short sentences shared on one cue, ${r.echoes.length} shared elsewhere, ${r.sayings.length} likely sayings, ${r.leaks.length} names shown too early, ${r.errands.length} errands outside ${ERRAND_WORDS.join(' to ')} words, ${r.long.length} long beats (npm run lint:writing)`;
}
