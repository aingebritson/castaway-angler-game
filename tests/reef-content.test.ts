/**
 * What the validator refuses of the errands, questions, sizes and blackboards of decisions entry 196: anything that
 * would leave a player with something they cannot finish, or only at one state of the tide. Each case is a small
 * change to content that passes (tests/made-up-wharf.ts).
 */
import { describe, expect, it } from 'vitest';
import { linesOnWorstDay } from '../src/content/possible';
import { lintWriting, strictErrors } from '../scripts/lib/writing';
import { type Raw, CAY, REEF, REGION } from './made-up';
import { BOARD, CUDA, GRAY, KEEPER, NURSE, TIDE_ASK, YELLOWTAIL, errand, wharf } from './made-up-wharf';

type Change = (raw: Raw, reef: any, cay: any) => void;
const errors = (goal: object | null, change?: Change) => wharf(goal ? [errand(goal)] : [], change).issues.errors.join('\n');
const region = (raw: Raw) => raw['regions.json'].find((r: any) => r.id === REGION) as any;
const answers = (...list: object[]) => ({ type: 'answer', tell: 'Tell them', scene: [{ say: 'Well?', ask: { answers: list } }] });
const YES = { text: 'Yes', reply: 'So it is.', right: true };
const NO = { text: 'No', reply: 'No, no.' };

/** Every kind of errand there is now, once, in a form that can be done. */
const FINE: Record<string, object> = {
  question: answers(YES, NO),
  tide: { type: 'answer', tell: 'Tell them', scene: [TIDE_ASK] },
  open: { ...answers({ text: 'Yes', reply: 'I see.' }, NO), any: true },
  quiz: { type: 'quiz', tell: 'Try me', questions: 5, toWin: 3, open: 'Five of them.', words: { long: ['How long was your {fish}?'], where: ['Where was your {fish}?'], bait: ['What did your {fish} take?'] }, right: ['Right.'], wrong: ['{answer}.'], lost: 'Tomorrow.', later: 'Tomorrow, I said.' },
  board: { type: 'board', regionId: REGION, count: 3 },
  back: { type: 'board', regionId: REGION, back: true },
  seen: { type: 'seen', kinds: 2, locationId: REEF },
  days: { type: 'seen', speciesIds: [NURSE], days: 3 },
  legend: { type: 'seen', legend: 'the-bishop' },
  apart: { type: 'catchAny', count: 2, distinct: true, apart: 6 },
  small: { type: 'catchAny', count: 1, maxCm: 20 },
  limit: { type: 'catch', speciesId: GRAY, limit: 5 },
  cheap: { type: 'deliverFish', count: 1, maxCoins: 5 },
  shown: { type: 'deliverFish', count: 1, giveBack: true },
  undersize: { type: 'release', count: 1, undersize: true },
  stay: { type: 'visit', locationId: CAY, stay: 10 },
  escaped: { type: 'escaped' },
};

describe('content that can be finished', () => {
  it.each(Object.entries(FINE))('passes: %s', (_, goal) => {
    expect(errors(goal)).toBe('');
  });
});

describe('content that would leave a player stuck', () => {
  const REFUSED: [string, object | null, string, Change?][] = [
    // Questions.
    ['a question with no right answer', answers(NO, { ...NO, text: 'Never' }), 'could never be done'],
    ['one where any answer will do and one is right', { ...answers(YES, NO), any: true }, 'one is marked right'],
    ['one where every answer is right', answers(YES, { ...YES, text: 'Also yes' }), 'every answer is right'],
    ['two questions in one errand', { type: 'answer', tell: 'Tell them', scene: [...answers(YES, NO).scene, ...answers(YES, NO).scene] }, 'asks 2 questions'],
    ['a tide question with one side missing', { type: 'answer', tell: 'Tell them', scene: [{ say: 'Well?', ask: { answers: [TIDE_ASK.ask.answers[0], NO] } }] }, 'only be answered at one tide'],
    ['a tide question at a place with no tide figures', { type: 'answer', tell: 'Tell them', scene: [{ ...TIDE_ASK, ask: { ...TIDE_ASK.ask, at: 'rio-lagoon' } }] }, 'has no tide figures'],
    ['a quiz that needs more than it asks', { ...FINE.quiz, toWin: 6 }, 'needs 6 right out of 5'],
    ['a quiz that never says which fish', { ...FINE.quiz, words: { long: ['How long was your best?'], where: ['Where was your {fish}?'], bait: ['What did your {fish} take?'] } }, 'put {fish} in it'],
    ['a question in a letter', null, 'nobody is there to answer', (raw) => { raw['letters.json'][0].scene = answers(YES, NO).scene; }],
    // The blackboard.
    ['more lines than can be won on its worst day', { type: 'board', regionId: REGION, count: 4 }, 'only 3 can be won'],
    ['an errand for a board that is not there', { type: 'board', regionId: 'rio-negro' }, 'blackboard'],
    ['a line taken back, where he would take none', { type: 'board', regionId: REGION, back: true }, 'none he would take', (raw) => { for (const l of region(raw).blackboard.lines) delete l.backCm; }],
    ['a line no fish is long enough for', null, 'longer than any', (raw) => { region(raw).blackboard.lines[0].cm = 87; }],
    ['one he could put back past any fish', null, 'longer than any', (raw) => { region(raw).blackboard.lines[0].backCm = 87; }],
    ['a line rubbed out from under the player', null, 'could be holding this one', (raw) => { region(raw).blackboard.lines[0].gone = [[{ type: 'flag', flag: 'x' }]]; }],
    ['a line for a protected kind', null, 'protected kind', (raw) => { region(raw).blackboard.lines[0].speciesId = 'megalops-atlanticus'; }],
    ['too few lines for him ever to take one', null, 'not that many to win', (raw) => { region(raw).blackboard.lines = BOARD.lines.slice(3); }],
    ['a board nobody can get to', null, 'can never be read', (_, reef) => { reef.scene.hotspots = []; }],
    // Animals seen.
    ['a kind that is only seen at one state of the tide', { type: 'seen', speciesIds: [NURSE], locationId: REEF }, 'only be done at high tide', (_, reef) => { reef.zones.find((z: any) => z.id === 'nursery').when = [[{ type: 'tide', states: ['high'] }]]; }],
    ['a kind never seen there', { type: 'seen', speciesIds: [NURSE], locationId: 'the-drop' }, 'can ever be seen'],
    ['more kinds than it names', { type: 'seen', speciesIds: [NURSE], kinds: 2 }, 'asks for 2 kinds out of 1'],
    ['several days in one visit', { type: 'seen', days: 2, oneVisit: true }, 'cannot be one visit'],
    // Catches.
    ['a kind seen past the line that is not on this side of it', { type: 'catch', speciesId: YELLOWTAIL, seenFirst: true, locationId: REEF }, 'no one place has'],
    ['a fish shorter than any', { type: 'catch', speciesId: YELLOWTAIL, maxCm: 12 }, 'ever as short as 12 cm'],
    ['a length between nothing', { type: 'catch', speciesId: YELLOWTAIL, minCm: 40, maxCm: 30 }, 'no length at all'],
    ['more kept than a basket holds', { type: 'catch', speciesId: GRAY, limit: 60 }, 'do not fit in a basket'],
    ['a protected kind kept', { type: 'catch', speciesId: 'epinephelus-striatus', limit: 2 }, 'never kept'],
    // Deliveries, sizes, visits and predators.
    ['a fish cheaper than any', { type: 'deliverFish', speciesId: CUDA, count: 1, maxCoins: 3 }, 'worth as little as 3'],
    ['fish put back, and no word of which', { type: 'release', count: 1 }, 'which fish go back'],
    ['undersized fish where no law gives a size', { type: 'release', count: 1, undersize: true }, 'ever under a legal size', (raw) => { delete region(raw).sizes; }],
    ['a size that no fish reaches', null, 'none grows to 90 cm', (raw) => { region(raw).sizes[0].minCm = 90; }],
    ['a size for a kind that always goes back', null, 'needs no legal size', (raw) => { region(raw).sizes[0].speciesId = 'megalops-atlanticus'; }],
    ['a visit with somebody who is never there', { type: 'visit', locationId: CAY, with: KEEPER }, KEEPER],
    ['a predator that gives no warning', { type: 'escaped' }, 'gives any warning', (_, reef) => { delete reef.takers[0].warnS; }],
    ['one that hunts at one state of the tide', { type: 'escaped' }, 'only be done at high tide', (_, reef) => { reef.takers[0].when = [[{ type: 'tide', states: ['high'] }]]; }],
    // The water and his signs.
    ['piles where there is no tide', null, 'piles show the tide', (raw) => { raw['locations/rio-negro.json'].find((l: any) => l.id === 'rio-lagoon').scene.piles = [{ x: 0.5, y: 0.5, w: 0.05, range: 0.1 }]; }],
    ['a best moon with no moon', null, 'he has no moon', (raw) => { raw['legendaries.json'].find((l: any) => l.id === 'ironjaw').spawn.moonBest = true; }],
    ['a follow that stops at a line that is not there', null, 'can stop at it', (raw) => { raw['legendaries.json'].find((l: any) => l.id === 'ironjaw').signs.find((g: any) => g.kind === 'follow').stops = true; }],
  ];
  it.each(REFUSED)('refuses %s', (_, goal, says, change) => {
    expect(errors(goal, change)).toContain(says);
  });

  it('refuses ids that are not there', () => {
    for (const goal of [
      { type: 'seen', speciesIds: ['nothing'] }, { type: 'seen', legend: 'nobody' }, { type: 'visit', locationId: CAY, with: 'nobody' }, { type: 'escaped', takerId: 'nothing' },
      { type: 'board', regionId: 'nowhere' }, { type: 'release', speciesId: 'nothing', count: 1 },
    ]) expect(errors(goal), JSON.stringify(goal)).toMatch(/nothing|nobody|nowhere/);
  });

  it('counts a blackboard on every day, closed seasons and all', () => {
    const { content: c } = wharf();
    // Four lines change hands, and one of their kinds is closed from November to January.
    expect(linesOnWorstDay(c, REGION).lines).toBe(3);
    expect(linesOnWorstDay(c, REGION).day).toMatch(/-(11|12|01)-/);
  });
});

describe('the writing check', () => {
  const lines = (goal: object, change?: Change) => strictErrors(lintWriting(wharf([errand(goal)], change).content)).filter((x) => !x.includes('outside 60 to 200')).join('\n');

  it('reads answers, replies, quizzes, the board and the list', () => {
    // Names nobody could know yet, one in each place where words can now be.
    const NAME = 'Ironjaw';
    const wrong: [string, object, Change?][] = [
      ['reply', answers(YES, { ...NO, reply: `Ask ${NAME} about it.` })],
      ['answer', answers(YES, { ...NO, text: `${NAME} would know` })],
      ['quiz', { ...FINE.quiz, later: `Go and see ${NAME} until then.` }],
      ['quiz lost', { ...FINE.quiz, lost: `Go and see ${NAME} until then.` }],
      ['blackboard', FINE.question, (raw) => { region(raw).blackboard.lines[4].never = `That one belongs to ${NAME}.`; }],
      ['own list', FINE.question, (raw) => { raw['lists.json'] = { own: { title: 'My list', lines: [{ id: 'one', text: `Find ${NAME}.`, written: [[{ type: 'flag', flag: 'launched' }]], marks: [] }] } } as never; }],
    ];
    for (const [where, goal, change] of wrong) expect(lines(goal, change), where).toContain(where);
    expect(lines(FINE.question)).toBe('');
  });
});
