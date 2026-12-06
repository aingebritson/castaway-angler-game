/**
 * Conversations (improvement spec, work package 3): everything people say is
 * a scene of beats; remarks notice what has happened, topics wait to be asked,
 * letters arrive in town, and knowledge is said, never only toasted.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { loadContentNode, readContentFiles } from '../src/content/loadNode';
import { Beat, Person, Quest, type LessonCond, type Letter, type Remark, type Topic } from '../src/content/schema';
import { weightFor } from '../src/sim/catch';
import { type Ctx, type GameEvent, addItem, keepFish, recordCatch, travel } from '../src/state/actions';
import { holds } from '../src/state/lessons';
import { acceptQuest, turnIn } from '../src/state/port';
import { type GameState, migrate, newGame } from '../src/state/state';
import { type SceneMsg, ask, checkLetters, heardBeats, heardLabel, leaving, remarkNow, stampFor, talk, topicsNow } from '../src/state/talk';

const { content } = loadContentNode();
const NOW = Date.parse('2027-03-10T15:00:00Z');
const DAY = 86_400_000;
const ctx: Ctx = { content, now: NOW, deviceTz: 'America/Chicago' };
const at = (now: number): Ctx => ({ ...ctx, now });

const GRUNT = 'haemulon-plumierii';
// Delphine's remarks and topics are cleared, so only what a test gives her is said (and her first errand's offer).
const DELPHINE = 'delphine';
const delphine = content.people[DELPHINE];

afterEach(() => {
  delphine.remarks = [];
  delphine.topics = [];
  content.letters.length = 0;
});

function arrive(): GameState {
  const s = newGame(11, NOW);
  s.flags.launched = true;
  s.flags.hasRod = true;
  for (const id of ['bamboo-rod', 'braided-line', 'bone-hook', 'raft']) addItem(s, id, 1);
  s.rig = { ...s.rig, rod: 'bamboo-rod', line: 'braided-line', hook: 'bone-hook' };
  travel(s, ctx, 'port-esperanza');
  return s;
}

function land(s: GameState, speciesId: string, lengthCm: number, zone = 'pilings', c: Ctx = ctx) {
  const sp = content.species[speciesId];
  const r = recordCatch(s, c, { kind: 'fish', speciesId, lengthCm, weightG: weightFor(sp, lengthCm, null), grade: 'average', percentile: 0.5, ratio: 0.5, outcome: 'fight', hookWindowS: 1 }, zone, 'rod');
  keepFish(s, c, r);
}

const say = (text: string): Beat[] => [{ say: text }];
const remark = (id: string, when: LessonCond[][], priority = 0, once = true): Remark => ({ id, when, scene: say(id), once, priority });
const scenes = (events: GameEvent[]): SceneMsg[] => events.flatMap((e) => (e.type === 'scene' ? [e.scene] : []));
const keys = (events: GameEvent[]) => scenes(events).map((x) => x.key);

describe('scenes in content', () => {
  it('a plain line is a scene of one beat', () => {
    const raw = (readContentFiles()['people.json'] as { id: string }[]).find((x) => x.id === DELPHINE);
    const p = Person.parse({ ...raw, meet: 'Hello.', remarks: undefined });
    expect(p.meet).toEqual([{ say: 'Hello.' }]);
    expect(p.remarks).toEqual([]);
    expect(content.quests['alvarez-1'].offer.length).toBeGreaterThan(0);
  });

  it('a beat says or thinks, and a thought has no speaker or stamp', () => {
    expect(Beat.safeParse({ say: 'a', think: 'b' }).success).toBe(false);
    expect(Beat.safeParse({ think: 'b', who: 'me' }).success).toBe(false);
    expect(Beat.safeParse({ think: 'b', rumour: 'snook-lights' }).success).toBe(false);
    expect(Beat.safeParse({ say: 'a', rumour: 'snook-lights', clue: 'ironjaw:bait' }).success).toBe(false);
    expect(Beat.safeParse({ say: 'a', who: 'me' }).success).toBe(true);
  });

  it('every errand says each rumour and clue it grants', () => {
    for (const q of Object.values(content.quests)) {
      for (const r of q.reward.rumours ?? []) expect(q.done.some((b) => b.rumour === r), `${q.id} ${r}`).toBe(true);
      for (const c of q.reward.clues ?? []) expect(q.done.some((b) => b.clue === c), `${q.id} ${c}`).toBe(true);
    }
  });
});

describe('the validator', () => {
  const errorsWith = (change: (files: Record<string, any>) => void) => {
    const files = readContentFiles() as Record<string, any>;
    change(files);
    return assembleContent(files).issues.errors;
  };

  it('passes the content as it is', () => {
    expect(errorsWith(() => {})).toEqual([]);
  });

  it('refuses a rumour granted but not said', () => {
    const errs = errorsWith((f) => { f['quests.json'].find((q: any) => q.id === 'alvarez-1').done = 'Good.'; });
    expect(errs.some((e) => e.includes('alvarez-1') && e.includes('snook-lights') && e.includes('not said'))).toBe(true);
  });

  it('refuses ids that do not exist in remarks, topics and letters', () => {
    const errs = errorsWith((f) => {
      const p = f['people.json'].find((x: any) => x.id === DELPHINE);
      p.remarks = [{ id: 'r', when: [[{ type: 'caught', species: 'no-such-fish' }]], scene: 'Hm.' }];
      p.topics = [{ id: 't', label: 'T', when: [[{ type: 'letter', id: 'no-such-letter' }]], scene: [{ say: 'Hm.', who: 'nobody' }] }];
      f['letters.json'] = [{ id: 'l', from: 'nobody', when: [[{ type: 'visited', region: 'atlantis' }]], scene: 'Dear you.' }];
    });
    expect(errs.some((e) => e.includes('remark r') && e.includes('no-such-fish'))).toBe(true);
    expect(errs.some((e) => e.includes('topic t') && e.includes('no-such-letter'))).toBe(true);
    expect(errs.some((e) => e.includes('topic t') && e.includes('unknown speaker'))).toBe(true);
    expect(errs.some((e) => e.includes('letter l') && e.includes('missing person'))).toBe(true);
    expect(errs.some((e) => e.includes('letter l') && e.includes('atlantis'))).toBe(true);
  });

  it('refuses a letter that grants what it does not say, and "since" where no one is talking', () => {
    const errs = errorsWith((f) => {
      f['letters.json'] = [{ id: 'l', from: 'alvarez', when: [[]], scene: 'Dear you.', reward: { rumours: ['snook-lights'] } }];
      f['thoughts.json'][0].when[0].push({ type: 'since', last: 'talk', cond: { type: 'flag', flag: 'x' } });
    });
    expect(errs.some((e) => e.includes('letter l') && e.includes('not said'))).toBe(true);
    expect(errs.some((e) => e.startsWith('thought') && e.includes('"since"'))).toBe(true);
  });
});

describe('talking to people', () => {
  it('the first meeting plays once, then the errand on offer', () => {
    const s = arrive();
    expect(keys(talk(s, ctx, 'alvarez'))).toEqual(['meet', 'offer:alvarez-1']);
    expect(keys(talk(s, ctx, 'alvarez'))).toEqual([]);
    expect(s.people.alvarez.heard).toEqual(['meet', 'offer:alvarez-1']);
  });

  it('remarks play by priority, one per visit, and once only unless told otherwise', () => {
    const s = arrive();
    talk(s, ctx, DELPHINE);
    delphine.remarks = [remark('low', [[]], 0), remark('high', [[]], 5), remark('always', [[{ type: 'flag', flag: 'chatty' }]], -1, false)];
    expect(keys(talk(s, ctx, DELPHINE))).toEqual(['remark:high']);
    expect(keys(talk(s, ctx, DELPHINE))).toEqual(['remark:low']);
    expect(keys(talk(s, ctx, DELPHINE))).toEqual([]);
    s.flags.chatty = true;
    expect(keys(talk(s, ctx, DELPHINE))).toEqual(['remark:always']);
    expect(keys(talk(s, ctx, DELPHINE))).toEqual(['remark:always']);
    // Handing in an errand plays its own scene; no remark after it in the same visit.
    expect(keys(talk(s, ctx, DELPHINE, { remarks: false }))).toEqual([]);
  });

  it('the first meeting takes the visit: a remark waits for the next', () => {
    const s = arrive();
    delphine.remarks = [remark('hello-again', [[]])];
    expect(keys(talk(s, ctx, DELPHINE)).filter((k) => !k.startsWith('offer:'))).toEqual(['meet']);
    expect(keys(talk(s, ctx, DELPHINE))).toEqual(['remark:hello-again']);
  });

  it('"since we last talked" notices only what happened after', () => {
    const caught: LessonCond = { type: 'caught', species: GRUNT };
    delphine.remarks = [remark('new-grunt', [[{ type: 'since', last: 'talk', cond: caught }]])];
    // Caught before the first talk: old news by the next one.
    const before = arrive();
    travel(before, ctx, 'town-pier');
    land(before, GRUNT, 24);
    travel(before, ctx, 'port-esperanza');
    talk(before, ctx, DELPHINE);
    expect(remarkNow(before, ctx, DELPHINE)).toBeNull();
    // Caught after it: something to say.
    const after = arrive();
    talk(after, ctx, DELPHINE);
    expect(remarkNow(after, ctx, DELPHINE)).toBeNull();
    travel(after, ctx, 'town-pier');
    land(after, GRUNT, 24);
    travel(after, ctx, 'port-esperanza');
    expect(keys(talk(after, ctx, DELPHINE))).toEqual(['remark:new-grunt']);
  });

  it('"since your last visit" counts from leaving town, for people you have met', () => {
    const caught: LessonCond = { type: 'caught', species: GRUNT };
    delphine.remarks = [remark('grunt-while-away', [[{ type: 'since', last: 'visit', cond: caught }]])];
    const s = arrive();
    talk(s, ctx, DELPHINE);
    travel(s, ctx, 'town-pier');
    expect(s.people[DELPHINE].visitHeld).toEqual([]);
    land(s, GRUNT, 24);
    travel(s, ctx, 'port-esperanza');
    expect(remarkNow(s, ctx, DELPHINE)?.id).toBe('grunt-while-away');
    leaving(s, ctx, 'port-esperanza');
    expect(remarkNow(s, ctx, DELPHINE)).toBeNull();
  });

  it('topics wait for their condition, and asked again give the short answer', () => {
    const s = arrive();
    const t: Topic = { id: 'ironjaw', label: 'Old Ironjaw', when: [[{ type: 'flag', flag: 'named' }]], scene: say('A big one.'), again: 'I told you.' };
    delphine.topics = [t];
    expect(topicsNow(s, ctx, DELPHINE)).toEqual([]);
    s.flags.named = true;
    expect(topicsNow(s, ctx, DELPHINE).map((x) => x.id)).toEqual(['ironjaw']);
    expect(scenes(ask(s, ctx, DELPHINE, 'ironjaw'))[0]).toMatchObject({ key: 'topic:ironjaw', beats: say('A big one.') });
    expect(scenes(ask(s, ctx, DELPHINE, 'ironjaw'))[0]).toMatchObject({ key: 'again:ironjaw', beats: say('I told you.') });
    expect(s.people[DELPHINE].heard).toEqual(['topic:ironjaw']);
  });

  it('handing in an errand says its rumour in a beat with a stamp, and toasts only the coins', () => {
    const s = arrive();
    talk(s, ctx, 'alvarez');
    acceptQuest(s, ctx, 'alvarez-1');
    travel(s, ctx, 'town-pier');
    for (let i = 0; i < 5; i++) land(s, GRUNT, 24);
    travel(s, ctx, 'port-esperanza');
    const events = turnIn(s, ctx, 'alvarez-1');
    const [scene] = scenes(events);
    expect(scene.key).toBe('done:alvarez-1');
    const beat = scene.beats.find((b) => b.rumour === 'snook-lights')!;
    // Said in Alvarez's own words, not the guide's.
    expect(beat.say).not.toBe(content.rumours['snook-lights'].text);
    expect(beat.say).toMatch(/snook/);
    expect(stampFor(s, content, beat)).toBe('Field guide: a fish not yet caught, where and when');
    const toasts = events.flatMap((e) => (e.type === 'toast' ? [e.text] : []));
    expect(toasts).toEqual([`${content.people.alvarez.name} pays you 40 coins.`]);
    expect(s.guide['centropomus-undecimalis'].rumours).toContain('snook-lights');
    // The next errand is offered at once, and the closing scene can be read again.
    expect(keys(talk(s, ctx, 'alvarez', { remarks: false }))).toEqual(['offer:alvarez-2']);
    expect(heardLabel(content, 'alvarez', 'done:alvarez-1')).toMatch(/done$/);
    expect(heardBeats(content, 'alvarez', 'done:alvarez-1')).toBe(content.quests['alvarez-1'].done);
  });

  it('a clue is said in a beat and stamped with the legend', () => {
    const q = content.quests['marisol-2'];
    const beat = q.done.find((b) => b.clue)!;
    expect(beat.clue).toBe('ironjaw:bait');
    expect(stampFor(newGame(1, NOW), content, beat)).toBe(`${content.legendaries.ironjaw.name}: bait`);
  });
});

describe('letters', () => {
  const letter = (over: Partial<Letter> = {}): Letter => ({ id: 'from-alvarez', from: 'alvarez', when: [[{ type: 'flag', flag: 'write' }]], scene: say('Come back soon.'), ...over });

  it('wait for a town, arrive once, and are read on delivery', () => {
    content.letters.push(letter({ reward: { coins: 5 } }));
    const s = arrive();
    s.flags.write = true;
    travel(s, ctx, 'town-pier');
    expect(checkLetters(s, ctx)).toEqual([]);
    travel(s, ctx, 'port-esperanza');
    const events = checkLetters(s, ctx);
    expect(scenes(events)[0]).toMatchObject({ key: 'letter:from-alvarez', letter: true });
    expect(s.letters['from-alvarez']).toEqual({ at: NOW });
    expect(s.journal.at(-1)!.kind).toBe('letter');
    expect(s.coins).toBeGreaterThanOrEqual(5);
    expect(holds({ type: 'letter', id: 'from-alvarez' }, s, ctx)).toBe(true);
    expect(checkLetters(s, ctx)).toEqual([]);
  });

  it('arrive in any town, one at a time, granting what they say', () => {
    content.letters.push(letter({ when: [[]], scene: [{ say: content.rumours['snook-lights'].text, rumour: 'snook-lights' }] }), letter({ id: 'second', when: [[]] }));
    const s = arrive();
    travel(s, ctx, 'porto-mariua');
    expect(keys(checkLetters(s, ctx))).toEqual(['letter:from-alvarez']);
    expect(s.guide['centropomus-undecimalis'].rumours).toContain('snook-lights');
    expect(keys(checkLetters(s, ctx))).toEqual(['letter:second']);
  });
});

describe('the shared condition language', () => {
  it('caught: species, place and grade', () => {
    const s = arrive();
    travel(s, ctx, 'town-pier');
    land(s, GRUNT, 20);
    const sp = content.species[GRUNT];
    expect(holds({ type: 'caught', species: GRUNT }, s, ctx)).toBe(true);
    expect(holds({ type: 'caught', species: GRUNT, location: 'town-pier' }, s, ctx)).toBe(true);
    expect(holds({ type: 'caught', species: GRUNT, location: 'the-cut' }, s, ctx)).toBe(false);
    expect(holds({ type: 'caught', species: GRUNT, region: 'belize-cayes' }, s, ctx)).toBe(true);
    expect(holds({ type: 'caught', species: GRUNT, region: 'rio-negro' }, s, ctx)).toBe(false);
    expect(holds({ type: 'caught', species: GRUNT, grade: 'trophy' }, s, ctx)).toBe(false);
    land(s, GRUNT, sp.lengthCm.max);
    expect(holds({ type: 'caught', species: GRUNT, grade: 'trophy' }, s, ctx)).toBe(true);
    expect(holds({ type: 'caught', species: 'megalops-atlanticus' }, s, ctx)).toBe(false);
  });

  it('carrying, visited and clue', () => {
    const s = arrive();
    expect(holds({ type: 'carrying', species: GRUNT }, s, ctx)).toBe(false);
    travel(s, ctx, 'town-pier');
    land(s, GRUNT, 24);
    expect(holds({ type: 'carrying', species: GRUNT }, s, ctx)).toBe(true);
    expect(holds({ type: 'carrying', item: 'raft' }, s, ctx)).toBe(true);
    expect(holds({ type: 'visited', location: 'town-pier' }, s, ctx)).toBe(true);
    expect(holds({ type: 'visited', region: 'rio-negro' }, s, ctx)).toBe(false);
    s.clues.push('ironjaw:bait');
    expect(holds({ type: 'clue', id: 'ironjaw:bait' }, s, ctx)).toBe(true);
    expect(holds({ type: 'clue', id: 'ironjaw' }, s, ctx)).toBe(true);
    expect(holds({ type: 'clue', id: 'ironjaw:where' }, s, ctx)).toBe(false);
  });

  it('away: so far while gone, and the whole trip once back', () => {
    const s = arrive();
    const scope = { personId: 'alvarez' };
    const away: LessonCond = { type: 'away', days: 3 };
    expect(holds(away, s, ctx, undefined, scope)).toBe(false);
    travel(s, ctx, 'porto-mariua');
    expect(holds(away, s, at(NOW + 2 * DAY), undefined, scope)).toBe(false);
    expect(holds(away, s, at(NOW + 4 * DAY), undefined, scope)).toBe(true);
    travel(s, at(NOW + 4 * DAY), 'port-esperanza');
    expect(holds(away, s, at(NOW + 30 * DAY), undefined, scope)).toBe(true);
    // A short hop away and back: the last trip is what counts.
    travel(s, at(NOW + 31 * DAY), 'porto-mariua');
    travel(s, at(NOW + 32 * DAY), 'port-esperanza');
    expect(holds(away, s, at(NOW + 32 * DAY), undefined, scope)).toBe(false);
  });
});

describe('older saves', () => {
  it('remember who has been met and what errands were heard', () => {
    const s = arrive() as unknown as Record<string, any>;
    delete s.people;
    delete s.letters;
    delete s.trips;
    s.flags['met:alvarez'] = true;
    s.quests = { 'alvarez-1': { state: 'done', progress: 5 }, 'alvarez-2': { state: 'active', progress: 0 } };
    const m = migrate(JSON.parse(JSON.stringify(s)), NOW);
    expect(m.people.alvarez.heard).toEqual(['meet', 'offer:alvarez-1', 'done:alvarez-1', 'offer:alvarez-2']);
    expect(m.letters).toEqual({});
    expect(m.trips).toEqual({});
    expect(keys(talk(m, ctx, 'alvarez'))).toEqual([]);
  });
});

it('errands written as plain lines still parse into scenes', () => {
  const q = Quest.parse({ ...JSON.parse(JSON.stringify(readContentFiles()['quests.json']))[0] });
  expect(Array.isArray(q.offer) && Array.isArray(q.done)).toBe(true);
});
