/**
 * A question inside a talk, and the quiz made from the player's own field guide (decisions entry 196): which answer is
 * right, what a wrong one costs, and that the errand behind it is done when whoever asked has heard. On content that
 * is not in the game (tests/made-up-wharf.ts).
 */
import { describe, expect, it } from 'vitest';
import type { Beat, Quest } from '../src/content/schema';
import { formatLength } from '../src/sim/catch';
import { makeRng } from '../src/sim/rng';
import { tideWay } from '../src/sim/tide';
import { tideAt } from '../src/sim/water';
import { afterAsk, answer, judge, makeQuiz, quizNeeds, tell, tellNow } from '../src/state/questions';
import { acceptQuest, questReady } from '../src/state/port';
import { type GameState, newGame } from '../src/state/state';
import { Store } from '../src/state/store';
import { type SceneMsg, heardBeats, heardLabel, opening } from '../src/state/talk';
import { content, ctxAt } from './helpers';
import { REEF, REGION, whenTide } from './made-up';
import { CUDA, GRAY, KEEPER, TIDE_ASK, YELLOWTAIL, errand, wharf } from './made-up-wharf';
import { fisher } from './stage';

const ID = 'made-up-errand';
const KEY = `ask:${ID}`;
const DAY = 24 * 3600e3;
const START = Date.UTC(2027, 5, 10, 16);

function play(goal: object, change?: Parameters<typeof wharf>[1], from = START) {
  const { content: c, issues } = wharf([errand(goal)], change);
  expect(issues.errors).toEqual([]);
  let now = from;
  const s = fisher(REEF, 'arrival');
  const store = new Store(s, { content: c, now: () => now, deviceTz: 'America/Belize' });
  const scenes: SceneMsg[] = [];
  store.onEvent((e) => { if (e.type === 'scene') scenes.push(e.scene); });
  store.run(opening, KEEPER);
  store.run(acceptQuest, ID);
  scenes.length = 0;
  return {
    c, store, scenes,
    get save() { return store.state.quests[ID]; },
    goTo: (t: number) => { now = t; },
    /** The button, and the beats it plays. */
    ask: () => { store.run(tell, KEEPER); return scenes.at(-1)!.beats; },
    pick: (at: number, i: number, replay = false) => store.act(answer, KEEPER, KEY, at, i, replay),
    close: () => store.run(afterAsk, KEEPER, KEY),
  };
}
const say = (beats: Beat[]) => beats.map((b) => b.say).join(' ');

describe('a question with a fixed answer', () => {
  const goal = { type: 'answer', tell: 'I have an answer', scene: [{ say: 'Well?' }, { say: 'Which is it?', ask: { answers: [{ text: 'This', reply: 'No.' }, { text: 'That', right: true, reply: 'Yes.' }] } }] };

  it('costs nothing to get wrong, and is handed in as it is got right', () => {
    const p = play(goal);
    expect(tellNow(p.store.state, p.store.ctx(), KEEPER)?.label).toBe('I have an answer');
    const beats = p.ask();
    expect(beats).toHaveLength(2);
    expect(say(p.pick(1, 0))).toBe('No.');
    p.close();
    expect(p.save.state).toBe('active');
    const coins = p.store.state.coins;
    p.ask();
    expect(say(p.pick(1, 1))).toBe('Yes.');
    // Done at once, and nobody has to be told: they have just heard it.
    expect(p.save.state).toBe('ready');
    expect(p.store.state.journal.some((e) => e.text.includes('will want to hear'))).toBe(false);
    p.close();
    expect(p.save.state).toBe('done');
    expect(p.store.state.coins).toBe(coins + 5);
    expect(p.scenes.at(-1)!.key).toBe(`done:${ID}`);
    expect(tellNow(p.store.state, p.store.ctx(), KEEPER)).toBeNull();
  });

  it('can still be reported if the game was shut before the talk closed', () => {
    const p = play(goal);
    p.ask();
    p.pick(1, 1);
    expect(questReady(p.store.state, p.c.quests[ID], p.store.ctx())).toBe(true);
  });

  it('can be heard again, and answering it then hands nothing in', () => {
    const p = play(goal);
    p.ask();
    expect(heardLabel(p.c, KEEPER, KEY)).toBe('“Made up”: asked');
    expect(heardBeats(p.c, KEEPER, KEY)).toHaveLength(2);
    expect(say(p.pick(1, 1, true))).toBe('Yes.');
    expect(p.save.state).toBe('active');
  });
});

describe('a question with no right answer', () => {
  const goal = {
    type: 'answer', tell: 'About that line', any: true,
    scene: [{ say: 'Did you measure it?', ask: { answers: [{ text: 'It was longer', flag: 'toldThem', reply: 'I see.' }, { text: 'I never measured it', flag: 'keptQuiet', reply: 'Fair enough.' }] } }],
  };

  it('is done by either, and remembers which', () => {
    for (const [i, flag, other] of [[0, 'toldThem', 'keptQuiet'], [1, 'keptQuiet', 'toldThem']] as const) {
      const p = play(goal);
      p.ask();
      p.pick(0, i);
      expect(p.store.state.flags[flag]).toBe(true);
      expect(p.store.state.flags[other]).toBeUndefined();
      expect(p.save.state).toBe('ready');
      // Heard again and answered the other way, what was said stands.
      p.pick(0, 1 - i, true);
      expect(p.store.state.flags[other]).toBeUndefined();
    }
  });

  it('judges nobody', () => {
    const { ask } = goal.scene[0] as any;
    expect(judge({ answers: ask.answers.map((a: any) => ({ ...a, reply: [{ say: a.reply }] })) }, 0, null).right).toBeNull();
  });
});

describe('a question the tide answers', () => {
  const goal = { type: 'answer', tell: 'I have looked', scene: [TIDE_ASK] };
  const way = (p: ReturnType<typeof play>, t: number) => tideWay(tideAt(p.c, REEF, t)!, t, p.c.balance.errands.turnMin);
  /** The first moment from here with the tide going this way, near a turn or well clear of one. */
  const when = (p: ReturnType<typeof play>, dir: 'rising' | 'falling', near: boolean) => {
    let t = START;
    while (way(p, t).way !== dir || way(p, t).turning !== near) t += 5 * 60e3;
    return t;
  };

  it('is right by its slope, and the other answer is told where to look', () => {
    for (const [dir, right] of [['rising', 0], ['falling', 1]] as const) {
      const p = play(goal);
      p.goTo(when(p, dir, false));
      p.ask();
      expect(say(p.pick(0, 1 - right))).toBe(right ? 'Look at the pile again.' : 'Is the wood wet above the water?');
      expect(p.save.state).toBe('active');
      expect(say(p.pick(0, right))).toBe(right ? 'Out it goes.' : 'In it is.');
      expect(p.save.state).toBe('ready');
    }
  });

  it('takes either answer within twenty minutes of a turn', () => {
    for (const i of [0, 1]) for (const dir of ['rising', 'falling'] as const) {
      const p = play(goal);
      p.goTo(when(p, dir, true));
      p.ask();
      expect(say(p.pick(0, i))).toBe('It is on the turn. Either will do.');
      expect(p.save.state).toBe('ready');
    }
  });

  it('can be answered at every state of the tide', () => {
    for (const state of ['low', 'rising', 'high', 'falling'] as const) {
      const p = play(goal);
      const t = whenTide(state, START);
      p.goTo(t);
      p.ask();
      p.pick(0, way(p, t).way === 'rising' ? 0 : 1);
      expect(p.save.state, state).toBe('ready');
    }
  });
});

const QUIZ = {
  type: 'quiz', tell: 'Try me', questions: 5, toWin: 3, open: 'Five questions, all yours.',
  words: { long: ['How long was your best {fish}?'], where: ['Where have you caught a {fish}?'], bait: ['What did a {fish} take for you?'] },
  right: ['That is right.'], wrong: ['No. {answer}.'], lost: 'Not this time. Come back tomorrow.', later: 'Tomorrow, I said.',
};

/** A field guide with these kinds caught at the pier on shrimp, and enough places visited to be wrong about. */
function known(s: GameState, kinds: string[]): void {
  for (const l of ['town-pier', 'patch-reef', 'rocky-point', 'the-spit', 'rio-lagoon']) s.visited[l] = true;
  kinds.forEach((id, i) => {
    s.guide[id] = { state: 'caught', cells: { 'zone:town-pier/pilings': 'c', 'bait:shrimp': 'c' }, count: 1, pb: { lengthCm: 30 + i * 7, weightG: 500 } } as never;
  });
}

describe('the quiz', () => {
  const setUp = (kinds = [YELLOWTAIL, GRAY, CUDA]) => {
    const p = play(QUIZ);
    known(p.store.state, kinds);
    return p;
  };
  /** Play today's quiz, right or wrong at each question. */
  const run = (p: ReturnType<typeof play>, right: (i: number) => boolean) => {
    p.ask();
    let said: Beat[] = [];
    for (let i = 0; i < p.save.quiz!.list.length; i++) {
      const q = p.save.quiz!.list[i];
      said = p.pick(-1, right(i) ? q.right : (q.right + 1) % 3);
    }
    return said;
  };

  it('asks five, three answers each, and nothing twice', () => {
    const p = setUp();
    const beats = p.ask();
    expect(say(beats)).toContain('Five questions, all yours.');
    const { list } = p.save.quiz!;
    expect(list).toHaveLength(5);
    expect(new Set(list.map((q) => q.text)).size).toBe(5);
    for (const q of list) {
      expect(new Set(q.answers).size).toBe(3);
      expect(q.text).not.toContain('{');
    }
    expect(beats.at(-1)!.ask!.answers.map((a) => a.text)).toEqual(list[0].answers);
  });

  it('is won with three right, and handed in there and then', () => {
    const p = setUp();
    const said = run(p, (i) => i < 3);
    expect(p.save.state).toBe('ready');
    // The last was wrong, and the right one is said.
    expect(say(said)).toBe(`No. ${p.save.quiz!.list[4].answers[p.save.quiz!.list[4].right]}.`);
    p.close();
    expect(p.save.state).toBe('done');
  });

  it('is lost with two, costs nothing, and there is another the next day', () => {
    const p = setUp();
    const coins = p.store.state.coins;
    expect(say(run(p, (i) => i < 2))).toContain('Not this time. Come back tomorrow.');
    expect(p.save).toMatchObject({ state: 'active', quiz: { lost: true } });
    expect(p.store.state.coins).toBe(coins);
    const first = p.save.quiz!.list;
    expect(say(p.ask())).toBe('Tomorrow, I said.');
    expect(p.pick(-1, 0)).toEqual([]);
    p.goTo(START + DAY);
    expect(say(p.ask())).toContain('Five questions');
    expect(p.save.quiz!.list).not.toEqual(first);
    run(p, () => true);
    expect(p.save.state).toBe('ready');
  });

  it('left halfway, goes on from there', () => {
    const p = setUp();
    p.ask();
    p.pick(-1, p.save.quiz!.list[0].right);
    const again = p.ask();
    expect(again).toHaveLength(1);
    expect(again[0].say).toBe(p.save.quiz!.list[1].text);
    expect(p.save.quiz).toMatchObject({ asked: 1, right: 1 });
  });

  it('asks what a thin field guide has, and needs the same share of it', () => {
    const p = setUp([YELLOWTAIL]);
    p.ask();
    const n = p.save.quiz!.list.length;
    expect(n).toBe(3);
    expect(quizNeeds(p.c.quests[ID].goal as never, n)).toBe(2);
    expect([5, 4, 3, 2, 1].map((x) => quizNeeds(QUIZ as never, x))).toEqual([3, 3, 2, 2, 1]);
  });

  it('with nothing caught at all, asks nothing and loses nothing', () => {
    const p = setUp([]);
    expect(say(p.ask())).toBe('Tomorrow, I said.');
    expect(p.save.state).toBe('active');
    expect(p.save.quiz!.lost).toBeUndefined();
  });

  it('every wrong answer is one the field guide and the water both say no to', () => {
    const s = newGame(1, START);
    const ctx = ctxAt(START);
    // Everything the game has, caught somewhere it lives on something it takes.
    for (const l of Object.keys(content.locations)) s.visited[l] = true;
    const homes: Record<string, Set<string>> = {};
    for (const o of content.occurrences) (homes[o.speciesId] ??= new Set()).add(content.locations[o.locationId].name);
    for (const o of content.occurrences) {
      const bait = Object.keys(o.affinity).find((t) => o.affinity[t] > 0);
      if (!bait || content.species[o.speciesId].kind === 'sighting') continue;
      s.guide[o.speciesId] = { state: 'caught', cells: { [`zone:${o.locationId}/${o.zones[0]}`]: 'c', [`bait:${bait}`]: 'c' }, count: 1, pb: { lengthCm: content.species[o.speciesId].lengthCm.common, weightG: 100 } } as never;
    }
    const goal = { ...QUIZ, questions: 10 } as unknown as Extract<Quest['goal'], { type: 'quiz' }>;
    let seen = 0;
    for (let seed = 1; seed <= 60; seed++) for (const q of makeQuiz(s, ctx.content, goal, makeRng(seed))) {
      const sp = Object.values(content.species).find((x) => q.text.includes(` ${x.commonName.toLowerCase()}`) && (q.text.endsWith(`${x.commonName.toLowerCase()}?`) || q.text.includes(`${x.commonName.toLowerCase()} take`)))!;
      const wrong = q.answers.filter((_, i) => i !== q.right);
      if (q.text.startsWith('Where')) for (const w of wrong) expect(homes[sp.id].has(w), `${q.text} ${w}`).toBe(false);
      if (q.text.startsWith('How long')) {
        expect(q.answers[q.right]).toBe(formatLength(s.guide[sp.id].pb!.lengthCm));
        // Far enough off that nobody who was there would mix them up.
        const cm = (t: string) => parseFloat(t) * (t.endsWith(' m') ? 100 : 1);
        for (const w of wrong) expect(Math.abs(cm(w) / cm(q.answers[q.right]) - 1)).toBeGreaterThan(0.12);
      }
      seen++;
    }
    expect(seen).toBeGreaterThan(500);
  });
});

it('questions belong to somebody in the region they are asked in', () => {
  const { content: c } = wharf([errand({ type: 'answer', tell: 'I have looked', scene: [TIDE_ASK] })]);
  expect(c.locations[c.people[KEEPER].locationId].regionId).toBe(REGION);
});
