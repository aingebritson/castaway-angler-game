/**
 * The blackboard, the castaway's own list and the end of the faint lines (decisions entry 196), played through the
 * store on content that is not in the game (tests/made-up-wharf.ts).
 */
import { describe, expect, it } from 'vitest';
import type { FishBite } from '../src/sim/catch';
import { closedIn } from '../src/sim/closures';
import { keepFish, landFish, releaseFish, travel } from '../src/state/actions';
import { boardHeld, boardKeptBy, boardView, openBoard } from '../src/state/boards';
import { listFaint, ownLines } from '../src/state/lists';
import { acceptQuest, goalProgress } from '../src/state/port';
import { migrate, newGame } from '../src/state/state';
import { Store } from '../src/state/store';
import { content } from './helpers';
import { CLOSED_KIND, REEF, REGION } from './made-up';
import { BOARD, CUDA, GRAY, KEEPER, TUNA, YELLOWTAIL, errand, wharf } from './made-up-wharf';
import { fisher } from './stage';

const ID = 'made-up-errand';
const HOUR = 3600e3;
const DAY = 24 * HOUR;
/** Ten in the morning at the reef, in June. */
const START = Date.UTC(2027, 5, 10, 16);

function play(errands: object[] = [], change?: Parameters<typeof wharf>[1], from = START) {
  const { content: c, issues } = wharf(errands, change);
  expect(issues.errors).toEqual([]);
  let now = from;
  const s = fisher(REEF, 'arrival');
  const store = new Store(s, { content: c, now: () => now, deviceTz: 'America/Belize' });
  const said: string[] = [];
  store.onEvent((e) => { if (e.type === 'toast') said.push(e.text); });
  const p = {
    c, store, said,
    /** The state now: every action makes a new one. */
    get s() { return store.state; },
    wait: (ms: number) => { now += ms; store.run(() => []); },
    land: (speciesId: string, lengthCm: number) => store.act(landFish, { kind: 'fish', speciesId, lengthCm, weightG: 500, grade: 'large', ratio: 0.3, outcome: 'fight', rarity: 'common' } as unknown as FishBite, 'gutter'),
    read: () => { store.run(openBoard, REGION); return boardView(store.state, store.ctx(), REGION)!; },
    view: () => boardView(store.state, store.ctx(), REGION)!,
    line: (sp: string) => boardView(store.state, store.ctx(), REGION)!.lines.find((l) => l.speciesId === sp)!,
    held: () => boardHeld(store.state, store.ctx(), REGION),
    rec: () => store.state.boards[REGION],
  };
  if (errands.length) store.run(acceptQuest, ID);
  return p;
}

describe('lines on the blackboard', () => {
  it('hang on the wall of whoever keeps it, all the rival’s to begin with', () => {
    const p = play();
    expect(boardKeptBy(p.store.ctx(), KEEPER)?.regionId).toBe(REGION);
    expect(boardKeptBy(p.store.ctx(), 'tobias')).toBeNull();
    const v = p.read();
    expect(v.lines.map((l) => [l.speciesId, l.name, l.cm, l.mine])).toEqual(BOARD.lines.map((l) => [l.speciesId, 'Rival', l.cm, false]));
    expect(v.held).toBe(0);
    expect(v.smallest).toBeNull();
  });

  it('go to a longer fish, kept or let go', () => {
    const p = play();
    p.read();
    p.store.run(releaseFish, p.land(YELLOWTAIL, 48.3));
    expect(p.line(YELLOWTAIL)).toMatchObject({ mine: false, cm: 50, bestCm: 48.3 });
    expect(p.said.some((x) => x.includes('That line is mine'))).toBe(false);
    p.store.run(releaseFish, p.land(YELLOWTAIL, 53.6));
    expect(p.line(YELLOWTAIL)).toMatchObject({ mine: true, name: 'You', cm: 53.6 });
    expect(p.said.filter((x) => x.includes('That line is mine'))).toHaveLength(1);
    // A better one after it moves the length, and is no new line.
    p.store.run(keepFish, p.land(YELLOWTAIL, 55));
    expect(p.line(YELLOWTAIL).cm).toBe(55);
    expect(p.said.filter((x) => x.includes('That line is mine'))).toHaveLength(1);
  });

  it('count fish caught before the board was ever read, without a word about each', () => {
    const p = play();
    p.land(YELLOWTAIL, 60);
    p.land(CUDA, 120);
    expect(p.read().held).toBe(2);
    expect(p.said.some((x) => x.includes('That line is mine'))).toBe(false);
    expect(p.s.counts[`lines:${REGION}`]).toBe(2);
  });

  it('never include the one that does not change hands, and the keeper says why', () => {
    const p = play();
    p.read();
    p.land(TUNA, 95);
    expect(p.line(TUNA)).toMatchObject({ mine: false, name: 'Rival', cm: 90, bestCm: 95, refused: 'Leave that one alone.' });
    expect(p.held()).toEqual([]);
  });

  it('lose that one the morning after the reason for it', () => {
    const p = play();
    p.read();
    p.store.act((s) => { s.flags.rubItOut = true; });
    expect(p.line(TUNA).gone).toBeUndefined();
    // Still that night at one in the morning, and gone at six.
    p.wait(15 * HOUR);
    expect(p.line(TUNA).gone).toBeUndefined();
    p.wait(5 * HOUR);
    expect(p.line(TUNA).gone).toBe(true);
    expect(p.view().lines).toHaveLength(5);
  });

  it('say when a kind is closed', () => {
    const p = play([], undefined, Date.UTC(2027, 10, 20, 16));
    p.read();
    expect(p.line(CLOSED_KIND).closed).toBe(true);
    expect(p.line(CUDA).closed).toBeUndefined();
  });
});

describe('the rival', () => {
  const three = (p: ReturnType<typeof play>) => { p.land(YELLOWTAIL, 60); p.land(CUDA, 120); p.land(GRAY, 50); };

  it('takes one line back the morning after three are held, once, and it can be won again', () => {
    const p = play([errand({ type: 'board', regionId: REGION, back: true })]);
    p.read();
    three(p);
    expect(p.held()).toHaveLength(3);
    expect(p.rec().back).toBeUndefined();
    p.wait(20 * HOUR);
    const back = p.rec().back!;
    const best = p.s.guide[back.speciesId].pb!.lengthCm;
    expect(back.cm).toBeGreaterThanOrEqual(best + 1);
    expect(back.cm).toBeLessThanOrEqual(best + 3);
    expect(p.held()).toHaveLength(2);
    expect(p.line(back.speciesId)).toMatchObject({ mine: false, back: true, name: 'Rival', cm: back.cm, bestCm: best });
    expect(p.s.counts[`lineBack:${REGION}`]).toBe(1);
    expect(p.s.quests[ID].state).toBe('active');
    p.land(back.speciesId, back.cm + 0.5);
    expect(p.line(back.speciesId).mine).toBe(true);
    expect(p.s.quests[ID].state).toBe('ready');
    // And that is all he does.
    for (let i = 0; i < 10; i++) p.wait(DAY);
    expect(p.held()).toHaveLength(3);
    expect(p.s.counts[`lineBack:${REGION}`]).toBe(1);
  });

  it('does nothing before the board has been read', () => {
    const p = play();
    three(p);
    for (let i = 0; i < 4; i++) p.wait(DAY);
    expect(p.rec().back).toBeUndefined();
    p.read();
    expect(p.view().held).toBe(3);
    p.wait(DAY);
    expect(p.rec().back).toBeDefined();
  });

  it('waits where none of the three fits, and comes for the next one won', () => {
    const p = play();
    p.read();
    // Each at or past the longest he may chalk.
    p.land(YELLOWTAIL, 70);
    p.land(CUDA, 150);
    p.land(GRAY, 60);
    const dice = p.s.rng;
    for (let i = 0; i < 3; i++) p.wait(DAY);
    expect(p.rec().back).toBeUndefined();
    expect(p.s.rng).toBe(dice);
    p.land(CLOSED_KIND, 65);
    p.wait(DAY);
    expect(p.rec().back?.speciesId).toBe(CLOSED_KIND);
  });

  it('leaves alone a kind that is closed or about to be', () => {
    const { content: c } = wharf();
    const season = c.regions[REGION].closures!.find((x) => x.speciesIds.includes(CLOSED_KIND))!;
    expect(closedIn(season, 2027).length).toBeGreaterThan(0);
    const p = play([], undefined, Date.UTC(2027, 9, 22, 16));
    p.read();
    p.land(CLOSED_KIND, 65);
    p.land(CUDA, 150);
    p.land(GRAY, 60);
    for (let i = 0; i < 90; i++) p.wait(DAY);
    expect(p.rec().back).toBeUndefined();
    // Open again from the first of February.
    for (let i = 0; i < 20; i++) p.wait(DAY);
    expect(p.rec().back?.speciesId).toBe(CLOSED_KIND);
  });
});

describe('an errand for lines', () => {
  it('counts the ones held at once', () => {
    const p = play([errand({ type: 'board', regionId: REGION, count: 2 })]);
    const got = () => goalProgress(p.s, p.store.ctx(), p.c.quests[ID]);
    p.land(YELLOWTAIL, 60);
    expect(got()).toBe(1);
    p.land(TUNA, 99);
    expect(got()).toBe(1);
    p.land(CUDA, 120);
    expect(p.s.quests[ID].state).toBe('ready');
  });

  it('counts the ones held before it was taken on', () => {
    const p = play([errand({ type: 'board', regionId: REGION, count: 2 })]);
    p.store.act((s) => { s.quests = {}; });
    p.land(YELLOWTAIL, 60);
    p.land(CUDA, 120);
    p.store.run(acceptQuest, ID);
    expect(p.s.quests[ID].state).toBe('ready');
  });
});

describe('the smallest fish', () => {
  it('has a line of its own once there is a reason for it, and counts from the first fish', () => {
    const p = play();
    p.read();
    p.store.run(releaseFish, p.land(GRAY, 13.2));
    p.store.act((s) => { s.flags.smallest = true; });
    expect(p.view().smallest).toMatchObject({ name: 'Rival', cm: 10, mine: false, bestCm: 13.2 });
    p.land('harengula-jaguana', 9.9);
    expect(p.view().smallest).toMatchObject({ name: 'You', cm: 9.9, mine: true, speciesId: 'harengula-jaguana' });
    p.land('harengula-jaguana', 12);
    expect(p.view().smallest).toMatchObject({ cm: 9.9 });
    // It is not one of the lines he takes back, or an errand counts.
    expect(p.held()).toEqual([]);
  });

  it('is only for fish from this region', () => {
    const p = play();
    p.store.act((s) => { s.flags.smallest = true; });
    p.store.run(travel, 'rocky-point');
    p.land('harengula-jaguana', 7);
    expect(p.view().smallest?.mine).toBe(false);
  });
});

const LISTS = {
  own: {
    title: 'My list',
    lines: [
      { id: 'tin', text: 'Open the tin.', written: [[{ type: 'flag', flag: 'launched' }]], marks: [{ when: [[{ type: 'flag', flag: 'opened' }]], text: 'Done.' }] },
      { id: 'swim', text: 'Swim.', hand: 2, written: [[{ type: 'flag', flag: 'met' }]], marks: [{ when: [[{ type: 'flag', flag: 'swam' }]], text: 'Swam.' }, { when: [[{ type: 'flag', flag: 'paddled' }]], text: 'To the knees.' }] },
    ],
  },
  faintUntil: [[{ type: 'flag', flag: 'noMore' }]],
};

describe('the castaway’s own list', () => {
  const setUp = (from = START) => play([], (raw) => { raw['lists.json'] = structuredClone(LISTS) as never; }, from);

  it('is written and marked as things happen, in the order it is given', () => {
    const p = setUp();
    expect(ownLines(p.s, p.c)).toEqual([]);
    p.wait(0);
    expect(ownLines(p.s, p.c)).toEqual([{ id: 'tin', text: 'Open the tin.' }]);
    expect(p.said).toContain('A new line on my list.');
    p.store.act((s) => { s.flags.met = true; s.flags.opened = true; });
    expect(ownLines(p.s, p.c)).toEqual([{ id: 'tin', text: 'Open the tin.', mark: 'Done.' }, { id: 'swim', text: 'Swim.', hand: 2 }]);
    expect(p.said).toContain('I marked a line on my list.');
  });

  it('keeps a mark, and changes it only for a better one', () => {
    const p = setUp();
    const mark = () => ownLines(p.s, p.c).find((l) => l.id === 'swim')?.mark;
    p.store.act((s) => { s.flags.met = true; s.flags.paddled = true; });
    expect(mark()).toBe('To the knees.');
    p.store.act((s) => { delete s.flags.paddled; });
    expect(mark()).toBe('To the knees.');
    p.store.act((s) => { s.flags.swam = true; });
    expect(mark()).toBe('Swam.');
    p.store.act((s) => { delete s.flags.swam; s.flags.paddled = true; });
    expect(mark()).toBe('Swam.');
  });

  it('the other list promises more until content says otherwise', () => {
    const p = setUp();
    expect(listFaint(p.s, p.store.ctx())).toBe(true);
    p.store.act((s) => { s.flags.noMore = true; });
    expect(listFaint(p.s, p.store.ctx())).toBe(false);
    // The game as it is says nothing of the kind.
    expect(content.lists).toEqual({});
    const now = new Store(newGame(1, START), { content, now: () => START, deviceTz: 'America/Belize' });
    now.state.flags.noMore = true;
    expect(listFaint(now.state, now.ctx())).toBe(true);
    expect(ownLines(now.state, content)).toEqual([]);
  });
});

it('a save from before any of this loads with an empty board and an empty list', () => {
  const old = JSON.parse(JSON.stringify(newGame(1, START)));
  delete old.boards;
  delete old.ownList;
  const s = migrate(old, START);
  expect(s.boards).toEqual({});
  expect(s.ownList).toEqual({});
});
