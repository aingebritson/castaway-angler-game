/**
 * Questions in a talk (`Beat.ask`, decisions entry 196): which answer is right and what is said to it, and the quiz
 * made from the player's own field guide. A question is only a beat until the player picks: the screen then asks here
 * for what comes next. A wrong answer costs nothing, and a lost quiz has another behind it the next day.
 */
import type { Content } from '../content/assemble';
import type { Ask, Beat, Quest, QuestGoal } from '../content/schema';
import { formatLength } from '../sim/catch';
import { type Rng, range } from '../sim/rng';
import { tideWay } from '../sim/tide';
import { tideAt } from '../sim/water';
import { dailySeed } from '../sim/world';
import { type Ctx, type GameEvent, sunAt } from './core';
import { questMet } from './errands';
import type { GameState, QuizSave } from './state';
import { currentQuest, hear, heardBeats, reportBack } from './talk';

type QuizGoal = Extract<QuestGoal, { type: 'quiz' }>;

/** Whether an answer is right (null where the question has no right one), and what is said to it. `tide`: which way it is going at the place asked about. */
export function judge(ask: Ask, pick: number, tide: { way: 'rising' | 'falling'; turning: boolean } | null): { right: boolean | null; reply: Beat[] } {
  const a = ask.answers[pick];
  if (a.tide) {
    const right = !!tide && (tide.turning || tide.way === a.tide);
    return { right, reply: tide?.turning && ask.turn ? ask.turn : right ? a.reply : a.wrong! };
  }
  return { right: ask.answers.some((x) => x.right || x.tide) ? !!a.right : null, reply: a.reply };
}

/** How a bait type is said in an answer. */
const BAIT_SAID: Record<string, string> = {
  crustacean: 'Sand fleas', crab: 'Crab', cutfish: 'Cut fish', fruit: 'Fruit', shrimp: 'Shrimp', squid: 'Squid', livefish: 'Live bait', worm: 'Worms', shellfish: 'Shellfish',
  feather: 'A feather', spoon: 'A spoon', jig: 'A jig', popper: 'A popper', plug: 'A plug', prop: 'A prop bait', fly: 'A fly',
};

function shuffled<T>(rng: Rng, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type Sort = keyof QuizGoal['words'];
const SORTS: Sort[] = ['long', 'where', 'bait'];

/** The right answer to one sort of question about a kind the player has caught, and two wrong ones that nothing in the guide or the water supports; or null where there are not enough. */
function facts(s: GameState, content: Content, sort: Sort, speciesId: string, rng: Rng): { right: string; wrong: string[] } | null {
  const e = s.guide[speciesId];
  const sp = content.species[speciesId];
  const known = (prefix: string, how: ('c' | 'r')[] = ['c']) => Object.entries(e.cells).filter(([k, v]) => k.startsWith(prefix) && how.includes(v)).map(([k]) => k.slice(prefix.length));
  if (sort === 'long') {
    if (!e.pb || !sp.lengthWeight) return null;
    // One well under it and one well over, or both the same side: far enough off that nobody who was there would mix them up.
    const off = shuffled(rng, [range(rng, 0.55, 0.7), range(rng, 0.76, 0.86), range(rng, 1.18, 1.3), range(rng, 1.4, 1.6)]).slice(0, 2);
    return { right: formatLength(e.pb.lengthCm), wrong: off.map((f) => formatLength(e.pb!.lengthCm * f)) };
  }
  if (sort === 'where') {
    const caught = [...new Set(known('zone:').map((z) => z.split('/')[0]))].filter((l) => content.locations[l]);
    const maybe = new Set([...known('zone:', ['c', 'r']).map((z) => z.split('/')[0]), ...known('seen:'), ...content.occurrences.filter((o) => o.speciesId === speciesId).map((o) => o.locationId)]);
    const not = Object.keys(s.visited).filter((l) => content.locations[l]?.zones.some((z) => z.cast) && !maybe.has(l));
    if (!caught.length || not.length < 2) return null;
    return { right: content.locations[shuffled(rng, caught)[0]].name, wrong: shuffled(rng, not).slice(0, 2).map((l) => content.locations[l].name) };
  }
  const took = known('bait:').filter((b) => BAIT_SAID[b]);
  const eats = new Set([...known('bait:', ['c', 'r']), ...content.occurrences.filter((o) => o.speciesId === speciesId).flatMap((o) => Object.keys(o.affinity).filter((t) => o.affinity[t] > 0))]);
  const not = Object.keys(BAIT_SAID).filter((b) => !eats.has(b));
  if (!took.length || not.length < 2) return null;
  return { right: BAIT_SAID[shuffled(rng, took)[0]], wrong: shuffled(rng, not).slice(0, 2).map((b) => BAIT_SAID[b]) };
}

/**
 * A quiz from the player's field guide: up to `questions` of them, about as many different kinds as there are, with the
 * sorts of question taken in turn. Fewer where the guide is thin, and none where nothing has been caught.
 */
export function makeQuiz(s: GameState, content: Content, g: QuizGoal, rng: Rng): QuizSave['list'] {
  const kinds = shuffled(rng, Object.keys(s.guide).filter((id) => s.guide[id].state === 'caught' && content.species[id] && content.species[id].kind !== 'sighting').sort());
  const list: QuizSave['list'] = [];
  const used = new Set<string>();
  for (let round = 0; round < SORTS.length && list.length < g.questions; round++) {
    for (const [i, id] of kinds.entries()) {
      if (list.length >= g.questions) break;
      // Each kind starts on a different sort of question, and takes the first it has an answer for that it has not been asked.
      for (let k = 0; k < SORTS.length; k++) {
        const sort = SORTS[(i + round + k) % SORTS.length];
        if (used.has(`${id}:${sort}`)) continue;
        const f = facts(s, content, sort, id, rng);
        if (!f || new Set([f.right, ...f.wrong]).size < 3) continue;
        used.add(`${id}:${sort}`);
        const answers = shuffled(rng, [f.right, ...f.wrong]);
        const words = g.words[sort][list.length % g.words[sort].length];
        list.push({ text: words.replace('{fish}', content.species[id].commonName.toLowerCase()), answers, right: answers.indexOf(f.right) });
        break;
      }
    }
  }
  return list;
}

/** How many of these questions must be right: as many as the errand says, or the same share of a shorter quiz. */
export const quizNeeds = (g: QuizGoal, asked: number): number => Math.ceil(g.toWin * Math.min(1, asked / g.questions));

/** A question of the quiz, as a beat. What is said to each answer comes once it is picked. */
const quizBeat = (q: QuizSave['list'][number]): Beat => ({ say: q.text, ask: { answers: q.answers.map((text) => ({ text, reply: [] })) } });

/** The errand of theirs that is waiting for an answer, and the button for it. */
export function tellNow(s: GameState, ctx: Ctx, personId: string): { quest: Quest; label: string } | null {
  const cur = currentQuest(s, ctx.content, personId, ctx);
  const g = cur?.quest.goal;
  return cur?.save?.state === 'active' && (g?.type === 'answer' || g?.type === 'quiz') ? { quest: cur.quest, label: g.tell } : null;
}

const dayThere = (ctx: Ctx, personId: string): string => sunAt(ctx, ctx.content.people[personId].locationId).local.dayKey;

/** The player goes to answer: the question is asked, or the quiz begins, or goes on from where it was left. */
export function tell(s: GameState, ctx: Ctx, personId: string): GameEvent[] {
  const now = tellNow(s, ctx, personId);
  if (!now) return [];
  const g = now.quest.goal;
  const save = s.quests[now.quest.id];
  const key = `ask:${now.quest.id}`;
  if (g.type === 'answer') return [hear(s, ctx, personId, key, g.scene)];
  if (g.type !== 'quiz') return [];
  const day = dayThere(ctx, personId);
  const fresh = save.quiz?.day !== day;
  if (fresh) save.quiz = { day, list: makeQuiz(s, ctx.content, g, dailySeed(s.seed, key, day)), asked: 0, right: 0 };
  const quiz = save.quiz!;
  if (quiz.lost || !quiz.list.length) return [hear(s, ctx, personId, key, [{ say: g.later }])];
  return [hear(s, ctx, personId, key, [...(fresh ? g.open : []), quizBeat(quiz.list[quiz.asked])])];
}

/**
 * The player picks an answer: the beats that come next. `at` is the question's place in its scene, as it is in content.
 * `replay`: the scene is one heard before, played again, and nothing is granted or handed in.
 */
export function answer(s: GameState, ctx: Ctx, personId: string, key: string, at: number, pick: number, replay = false): Beat[] {
  const [kind, id] = key.split(':');
  const quest = kind === 'ask' ? ctx.content.quests[id] : undefined;
  if (quest?.goal.type === 'quiz') return replay ? [] : quizAnswer(s, ctx, quest.id, quest.goal, pick);
  const ask = heardBeats(ctx.content, personId, key)?.[at]?.ask;
  if (!ask?.answers[pick]) return [];
  const place = ask.at ?? ctx.content.people[personId]?.locationId ?? s.locationId;
  const t = tideAt(ctx.content, place, ctx.now);
  const { right, reply } = judge(ask, pick, t && tideWay(t, ctx.now, ctx.content.balance.errands.turnMin));
  const { flag } = ask.answers[pick];
  // One left unanswered, with the game shut on it, can still be answered by hearing it again: until then no answer to it is on record.
  if (flag && (!replay || !ask.answers.some((a) => a.flag && s.flags[a.flag]))) s.flags[flag] = true;
  if (replay) return reply;
  if (quest?.goal.type === 'answer' && (quest.goal.any || right)) questMet(s, ctx, quest.id, true);
  return reply;
}

function quizAnswer(s: GameState, ctx: Ctx, questId: string, g: QuizGoal, pick: number): Beat[] {
  const quiz = s.quests[questId]?.quiz;
  const q = quiz?.list[quiz.asked];
  if (!quiz || !q || quiz.lost || s.quests[questId].state !== 'active') return [];
  const right = pick === q.right;
  const said = right ? g.right[quiz.asked % g.right.length] : g.wrong[quiz.asked % g.wrong.length].replace('{answer}', q.answers[q.right]);
  quiz.asked++;
  if (right) quiz.right++;
  const next = quiz.list[quiz.asked];
  if (next) return [{ say: said }, quizBeat(next)];
  if (quiz.right >= quizNeeds(g, quiz.list.length)) {
    questMet(s, ctx, questId, true);
    return [{ say: said }];
  }
  quiz.lost = true;
  return [{ say: said }, ...g.lost];
}

/** The talk is over. An errand that was a question, now answered, is handed in there and then: its giver has just heard it. */
export function afterAsk(s: GameState, ctx: Ctx, personId: string, key: string): GameEvent[] {
  const [kind, id] = key.split(':');
  const type = kind === 'ask' ? ctx.content.quests[id]?.goal.type : undefined;
  return (type === 'answer' || type === 'quiz') && s.quests[id]?.state === 'ready' ? reportBack(s, ctx, personId) : [];
}
