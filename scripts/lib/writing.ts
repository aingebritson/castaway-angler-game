/**
 * The writing lint (improvement spec, work package 5; docs/WRITING.md). It
 * gathers every line a person, the castaway or the earlier castaway says or
 * writes, and reports what a writing review needs: words and rhythm per
 * speaker, likely sayings, phrases shared between speakers, names the player
 * cannot know yet when a line can show, and errands outside their length.
 *
 * Pure: content in, report out. `npm run lint:writing` prints it; `npm run
 * validate` prints its summary.
 */
import type { Content } from '../../src/content/assemble';
import { type Beat, type LessonCond, dailyTemplates } from '../../src/content/schema';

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
  /** Lines that name things for the first time (the pages) are not checked for names. */
  names?: boolean;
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

// ---------- gathering ----------

const known = (k?: { people?: Iterable<string>; legends?: Iterable<string>; regions?: Iterable<string> }): Known => ({ people: new Set(k?.people), legends: new Set(k?.legends), regions: new Set(k?.regions) });

function merge(into: Known, more: Known): Known {
  for (const x of more.people) into.people.add(x);
  for (const x of more.legends) into.legends.add(x);
  for (const x of more.regions) into.regions.add(x);
  return into;
}

/** Legends whose clues these beats say. */
const legendsSaid = (beats: Beat[]) => beats.flatMap((b) => (b.clue ? [b.clue.split(':')[0]] : []));

/** What finishing an errand guarantees: its person and their region, any legend it names, and a place it sent you. */
function afterQuest(content: Content, questId: string, done: boolean): Known {
  const q = content.quests[questId];
  if (!q) return known();
  const p = content.people[q.personId];
  const k = known({ people: [q.personId], regions: [content.locations[p?.locationId]?.regionId].filter(Boolean) as string[] });
  if (!done) return k;
  for (const c of q.reward.clues ?? []) k.legends.add(c.split(':')[0]);
  for (const l of legendsSaid(q.done)) k.legends.add(l);
  if (q.goal.type === 'visit') k.regions.add(content.locations[q.goal.locationId]?.regionId);
  return k;
}

function fromCond(content: Content, c: LessonCond): Known {
  const regionOfLoc = (l?: string) => (l ? content.locations[l]?.regionId : undefined);
  switch (c.type) {
    case 'quest':
      return afterQuest(content, c.quest, c.done);
    case 'clue':
      return known({ legends: [c.id.split(':')[0]] });
    case 'letter': {
      const l = content.letters.find((x) => x.id === c.id);
      return known({ people: l ? [l.from] : [], legends: l ? legendsSaid(l.scene) : [] });
    }
    case 'visited':
    case 'caught':
      return known({ regions: [c.region ?? regionOfLoc(c.location)].filter(Boolean) as string[] });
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
function fromWhen(content: Content, base: Known, when: LessonCond[][]): Known {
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
  const out: Line[] = [];
  const regionOf = (personId: string) => content.locations[content.people[personId]?.locationId]?.regionId;
  const self = (personId: string) => known({ people: [personId], regions: [regionOf(personId)].filter(Boolean) as string[] });
  // A scene that says a legend's clue is where that legend is named: it may use the name.
  const scene = (personId: string, beats: Beat[], where: string, given: Known) => {
    const k = merge(merge(known(), given), known({ legends: legendsSaid(beats) }));
    for (const b of beats) {
      const speaker = b.think !== undefined ? CASTAWAY : b.who ?? personId;
      out.push({ speaker, text: (b.say ?? b.think)!, where, known: k });
    }
  };

  for (const p of Object.values(content.people)) {
    const base = self(p.id);
    scene(p.id, p.meet, `person ${p.id} meet`, base);
    p.idle.forEach((t) => out.push({ speaker: p.id, text: t, where: `person ${p.id} idle`, known: base }));
    if (p.ready) out.push({ speaker: p.id, text: p.ready, where: `person ${p.id} ready`, known: base });
    // Word-of-the-day templates, with their slots as plain words.
    if (p.daily) {
      const plain = (t: string) => t.replace(/\{(\w+)\}/g, (_, k: string) => k.toLowerCase());
      for (const [kind, list] of [...dailyTemplates(p.daily), ['rumour', p.daily.rumour] as [string, string[]]]) {
        list.forEach((t, i) => out.push({ speaker: p.id, text: plain(t), where: `person ${p.id} daily ${kind} ${i + 1}`, known: base }));
      }
    }
    for (const r of p.remarks) scene(p.id, r.scene, `person ${p.id} remark ${r.id}`, fromWhen(content, base, r.when));
    for (const t of p.topics) {
      const k = fromWhen(content, base, t.when);
      scene(p.id, t.scene, `person ${p.id} topic ${t.id}`, k);
      if (t.again) out.push({ speaker: p.id, text: t.again, where: `person ${p.id} topic ${t.id} again`, known: k });
    }
    // An errand comes after the ones before it in the chain.
    const before = known();
    for (const q of content.questsByPerson[p.id] ?? []) {
      // …and after whatever it waits on.
      const offer = merge(merge(known(), q.when ? fromWhen(content, base, q.when) : base), before);
      scene(p.id, q.offer, `quest ${q.id} offer`, offer);
      // A fish taken to someone else: they speak when it changes hands.
      if (q.handover && q.goal.type === 'deliverFish' && q.goal.to) {
        scene(q.goal.to, q.handover, `quest ${q.id} handover`, merge(merge(known(), offer), known({ people: [q.goal.to] })));
      }
      scene(p.id, q.done, `quest ${q.id} done`, merge(merge(known(), offer), afterQuest(content, q.id, true)));
      merge(before, afterQuest(content, q.id, true));
    }
  }
  for (const s of Object.values(content.shops)) {
    if (!s.keeper) continue;
    const said = new Set<string>();
    for (const e of s.stock) for (const t of [e.lockedNote, e.priceNote]) if (t) said.add(t);
    said.forEach((t) => out.push({ speaker: s.keeper!, text: t, where: `shop ${s.id}`, known: self(s.keeper!) }));
  }
  // A companion's bubbles while the player fishes beside them.
  for (const c of content.companions) {
    const k = c.when ? fromWhen(content, self(c.personId), c.when) : self(c.personId);
    for (const [cue, list] of Object.entries(c.lines)) {
      // A cue for a legend or named fish is said once he is on the line, and by then his name is known:
      // a legend writes it on the water at the duel, and a named fish bites only once heard of.
      const id = cue.split(':')[1];
      const kc = id && content.legendaries[id] ? merge(known({ people: k.people, legends: k.legends, regions: k.regions }), known({ legends: [id] })) : k;
      list.forEach((t) => out.push({ speaker: c.personId, text: t, where: `companion ${c.id} ${cue}`, known: kc }));
    }
  }
  for (const l of content.letters) scene(l.from, l.scene, `letter ${l.id}`, fromWhen(content, self(l.from), l.when));
  // What the castaway thinks the first time a water event shows.
  for (const loc of Object.values(content.locations)) {
    for (const e of loc.events) out.push({ speaker: CASTAWAY, text: e.first, where: `event ${loc.id}/${e.id}`, known: known({ regions: [loc.regionId] }) });
  }
  for (const th of content.thoughts) {
    const k = fromWhen(content, known({ regions: [th.regionId] }), th.when);
    th.lines.forEach((t) => out.push({ speaker: CASTAWAY, text: t, where: `thought ${th.id}`, known: k }));
  }
  // A legend's signs and story, in the castaway's words. A sign's first words come before his name may be known;
  // its taught words and his story come after.
  for (const leg of Object.values(content.legendaries)) {
    const region = content.locations[leg.spawn.locationId]?.regionId;
    const base = known({ regions: region ? [region] : [] });
    const named = merge(known({ regions: region ? [region] : [] }), known({ legends: [leg.id] }));
    for (const g of leg.signs) {
      const k = g.after ? fromWhen(content, base, g.after) : base;
      g.first.forEach((t) => out.push({ speaker: CASTAWAY, text: t, where: `legend ${leg.id} sign ${g.id}`, known: k }));
      if (g.taught) out.push({ speaker: CASTAWAY, text: g.taught, where: `legend ${leg.id} sign ${g.id} taught`, known: named });
    }
    const st = leg.story;
    if (st) {
      const lines = [...st.lost.flat(), st.landed, st.keep, st.release, ...(st.kept ?? []), ...st.released, ...st.again].filter((t): t is string => !!t);
      lines.forEach((t) => out.push({ speaker: CASTAWAY, text: t, where: `legend ${leg.id} story`, known: named }));
    }
    for (const p of leg.fight?.phases ?? []) if (p.say) out.push({ speaker: CASTAWAY, text: p.say, where: `legend ${leg.id} fight`, known: named });
  }
  for (const r of Object.values(content.regions)) {
    if (r.voyage) out.push({ speaker: CASTAWAY, text: r.voyage, where: `region ${r.id} voyage`, known: known({ regions: [r.id] }) });
    if (r.townGoal) out.push({ speaker: CASTAWAY, text: r.townGoal, where: `region ${r.id} town goal`, known: known({ regions: [r.id] }) });
  }
  // The pages are where the island's legend is first named: their names are not checked.
  for (const pg of content.pages) out.push({ speaker: EARLIER, text: pg.text, where: `page ${pg.id}`, known: known({ regions: ['castaway-island'] }), names: false });
  // His list, read from the tin in the Cayes, names the legends it lists.
  for (const leg of Object.values(content.legendaries)) {
    if (leg.list) out.push({ speaker: EARLIER, text: leg.list.line, where: `list ${leg.id}`, known: known({ regions: ['belize-cayes'] }), names: false });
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
      // People of a town the player has been to are about; it is the far ones nobody can know of yet.
      if (l.known.regions.has(region)) continue;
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

  return { speakers, sayings, shared, repeats, leaks, errands, long };
}

/** What fails the build once WRITING_STRICT is on: everything the lint finds but the likely sayings. */
export function strictErrors(r: WritingReport): string[] {
  return [
    ...r.shared.map((x) => `"${x.phrase}" is said by both ${x.a.speaker} (${x.a.where}) and ${x.b.speaker} (${x.b.where})`),
    ...r.repeats.map((x) => `"${x.phrase}" is said twice by ${x.a.speaker} (${x.a.where} and ${x.b.where})`),
    ...r.leaks.map((x) => `${x.name} is named by ${x.speaker} in ${x.where} before the player can know the name`),
    ...r.errands.map((x) => `errand ${x.quest} runs ${x.words} words, outside ${ERRAND_WORDS.join(' to ')}`),
    ...r.long.map((x) => `${x.speaker} in ${x.where}: a beat over two sentences or ${SENTENCE_WORDS} words`),
  ];
}

/** One line for `npm run validate`. */
export function writingSummary(r: WritingReport): string {
  return `writing: ${r.speakers.length} speakers; ${r.shared.length} phrases shared between speakers, ${r.repeats.length} repeated by one, ${r.sayings.length} likely sayings, ${r.leaks.length} names shown too early, ${r.errands.length} errands outside ${ERRAND_WORDS.join(' to ')} words, ${r.long.length} long beats (npm run lint:writing)`;
}
