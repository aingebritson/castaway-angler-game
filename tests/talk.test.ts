/**
 * Conversations (improvement spec, work package 3): everything people say is
 * a scene of beats; remarks notice what has happened, topics wait to be asked,
 * letters arrive in town, and knowledge is said, never only toasted. Since
 * decisions entry 135 talk is chosen: opening a person plays only a first
 * meeting and the errand after it, and the rest waits behind their buttons.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { arriveInCayes, content, ctxAt } from './helpers';
import { assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import { Beat, type Cond, Person, Quest, type Letter, type Remark, type Topic } from '../src/content/schema';
import { weightFor } from '../src/sim/catch';
import { type Ctx, type GameEvent, keepFish, recordCatch, travel } from '../src/state/actions';
import { holds } from '../src/state/conditions';
import { acceptQuest, turnIn } from '../src/state/port';
import { nextGoal } from '../src/state/goals';
import { type GameState, migrate, newGame } from '../src/state/state';
import {
  type SceneMsg, ask, checkLetters, doorOf, hasNews, hearOffer, heardBeats, heardLabel, leaving, lineNow, newsFor, opening, parting, remarkNow, reportBack,
  stampFor, topicsNow, whatsNew, whoIsAt,
} from '../src/state/talk';

const NOW = Date.parse('2027-03-10T15:00:00Z');
const DAY = 86_400_000;
const ctx: Ctx = ctxAt(NOW, 'America/Chicago');
const at = (now: number): Ctx => ({ ...ctx, now });

const GRUNT = 'haemulon-plumierii';
// Delphine's remarks and topics are cleared, so only what a test gives her is said (and her errands' offers).
const DELPHINE = 'delphine';
const delphine = content.people[DELPHINE];
const letters = [...content.letters];

beforeEach(() => {
  delphine.remarks = [];
  delphine.topics = [];
  content.letters.length = 0;
});
afterEach(() => {
  delphine.remarks = [];
  delphine.topics = [];
  content.letters.splice(0, content.letters.length, ...letters);
});

const arrive = () => arriveInCayes(ctx);

function land(s: GameState, speciesId: string, lengthCm: number, zone = 'pilings', c: Ctx = ctx) {
  const sp = content.species[speciesId];
  const r = recordCatch(s, c, { kind: 'fish', speciesId, lengthCm, weightG: weightFor(sp, lengthCm, null), grade: 'average', percentile: 0.5, ratio: 0.5, outcome: 'fight', hookWindowS: 1 }, zone, 'rod');
  keepFish(s, c, r);
}

const say = (text: string): Beat[] => [{ say: text }];
const remark = (id: string, when: Cond[][], priority = 0, once = true): Remark => ({ id, when, scene: say(id), once, priority });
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
  it('a first meeting plays by itself, and the first errand straight after it', () => {
    const s = arrive();
    expect(keys(opening(s, ctx, 'alvarez'))).toEqual(['meet', 'offer:alvarez-1']);
    expect(s.people.alvarez.heard).toEqual(['meet', 'offer:alvarez-1']);
    // Not taken: it stays on his panel, to take or leave, and is not told again.
    expect(keys(opening(s, ctx, 'alvarez'))).toEqual([]);
    expect(keys(hearOffer(s, ctx, 'alvarez'))).toEqual([]);
  });

  it('a first errand that waits on something does not follow the meeting, and lights up once it holds', () => {
    const s = arrive();
    travel(s, ctx, 'porto-mariua');
    // Socorro's first errand waits until the player has met Joelma (decisions entry 134).
    expect(keys(opening(s, ctx, 'socorro'))).toEqual(['meet']);
    expect(newsFor(s, ctx, 'socorro').offer).toBe(false);
    s.people.joelma = { lastTalkAt: NOW, heard: ['meet'], talkHeld: [] };
    expect(newsFor(s, ctx, 'socorro').offer).toBe(true);
    expect(keys(opening(s, ctx, 'socorro'))).toEqual([]);
    expect(keys(hearOffer(s, ctx, 'socorro'))).toEqual(['offer:socorro-1']);
  });

  it('opening a shop plays nothing after the meeting', () => {
    const s = arrive();
    opening(s, ctx, DELPHINE);
    delphine.remarks = [remark('waiting', [[]], 3)];
    delphine.topics = [{ id: 'ironjaw', label: 'Old Ironjaw', when: [[]], scene: say('A big one.') }];
    // A remark and a topic waiting, and her next errand once the first is reported: none of it plays unasked.
    s.quests['delphine-1'] = { state: 'done', progress: 3 };
    for (let i = 0; i < 3; i++) expect(keys(opening(s, at(NOW + i * DAY), DELPHINE))).toEqual([]);
    for (const id of ['alvarez', 'marisol', 'tobias', 'reyes', 'castillo']) {
      opening(s, ctx, id);
      expect(keys(opening(s, at(NOW + DAY), id)), id).toEqual([]);
    }
    expect(newsFor(s, ctx, DELPHINE)).toMatchObject({ offer: true, remark: true, topics: ['ironjaw'] });
  });

  it('"What\'s new?" drains the remarks best first, and goes dark when none is left', () => {
    const s = arrive();
    opening(s, ctx, DELPHINE);
    delphine.remarks = [remark('low', [[]], 0), remark('high', [[]], 5), remark('mid', [[]], 2), remark('not-yet', [[{ type: 'flag', flag: 'later' }]], 9)];
    const asked: string[] = [];
    while (newsFor(s, ctx, DELPHINE).remark) asked.push(...keys(whatsNew(s, ctx, DELPHINE)));
    expect(asked).toEqual(['remark:high', 'remark:mid', 'remark:low']);
    expect(whatsNew(s, ctx, DELPHINE)).toEqual([]);
    // One that holds later is new then.
    s.flags.later = true;
    expect(keys(whatsNew(s, ctx, DELPHINE))).toEqual(['remark:not-yet']);
  });

  it('a remark that may be said again is new again on a later day', () => {
    const s = arrive();
    opening(s, ctx, DELPHINE);
    delphine.remarks = [remark('always', [[{ type: 'flag', flag: 'chatty' }]], -1, false)];
    expect(remarkNow(s, ctx, DELPHINE)).toBeNull();
    s.flags.chatty = true;
    expect(keys(whatsNew(s, ctx, DELPHINE))).toEqual(['remark:always']);
    expect(whatsNew(s, ctx, DELPHINE)).toEqual([]);
    expect(keys(whatsNew(s, at(NOW + DAY), DELPHINE))).toEqual(['remark:always']);
    expect(whatsNew(s, at(NOW + DAY), DELPHINE)).toEqual([]);
  });

  it('after the meeting, a remark waits behind "What\'s new?"', () => {
    const s = arrive();
    delphine.remarks = [remark('hello-again', [[]])];
    expect(keys(opening(s, ctx, DELPHINE))).toEqual(['meet', 'offer:delphine-1']);
    expect(newsFor(s, ctx, DELPHINE).remark).toBe(true);
    expect(keys(whatsNew(s, ctx, DELPHINE))).toEqual(['remark:hello-again']);
  });

  it('"since we last talked" notices only what happened after a talk', () => {
    const caught: Cond = { type: 'caught', species: GRUNT };
    delphine.remarks = [remark('new-grunt', [[{ type: 'since', last: 'talk', cond: caught }]])];
    // Caught before the first talk: old news by the next one.
    const before = arrive();
    travel(before, ctx, 'town-pier');
    land(before, GRUNT, 24);
    travel(before, ctx, 'port-esperanza');
    opening(before, ctx, DELPHINE);
    parting(before, ctx, DELPHINE, NOW);
    expect(remarkNow(before, ctx, DELPHINE)).toBeNull();
    // Caught after it: something to say.
    const after = arrive();
    opening(after, ctx, DELPHINE);
    parting(after, ctx, DELPHINE, NOW);
    expect(remarkNow(after, ctx, DELPHINE)).toBeNull();
    travel(after, ctx, 'town-pier');
    land(after, GRUNT, 24);
    travel(after, ctx, 'port-esperanza');
    expect(keys(whatsNew(after, ctx, DELPHINE))).toEqual(['remark:new-grunt']);
  });

  it('a shop opened only to trade is not a talk; a talk ends as the player closes them', () => {
    const caught = (species: string): Cond => ({ type: 'since', last: 'talk', cond: { type: 'caught', species } });
    const BONEFISH = 'albula-vulpes';
    delphine.topics = [
      { id: 'your-grunt', label: 'Your grunt', when: [[caught(GRUNT)]], scene: say('Grunts!') },
      { id: 'your-bonefish', label: 'Your bonefish', when: [[caught(BONEFISH)]], scene: say('A ghost!') },
    ];
    const s = arrive();
    opening(s, ctx, DELPHINE);
    parting(s, ctx, DELPHINE, NOW);
    expect(s.people[DELPHINE].lastTalkAt).toBe(NOW);
    travel(s, ctx, 'town-pier');
    land(s, GRUNT, 24);
    land(s, BONEFISH, 50);
    travel(s, ctx, 'port-esperanza');
    // Opened and closed with nothing heard: still news, and the talk is still the last one.
    const later = at(NOW + 3_600_000);
    opening(s, later, DELPHINE);
    parting(s, later, DELPHINE, later.now);
    expect(s.people[DELPHINE].lastTalkAt).toBe(NOW);
    expect(topicsNow(s, later, DELPHINE).map((t) => t.id)).toEqual(['your-grunt', 'your-bonefish']);
    // Asking one leaves the other to ask while they talk; closing them ends the talk.
    ask(s, later, DELPHINE, 'your-grunt');
    expect(topicsNow(s, later, DELPHINE).map((t) => t.id)).toEqual(['your-grunt', 'your-bonefish']);
    parting(s, later, DELPHINE, later.now);
    expect(topicsNow(s, later, DELPHINE)).toEqual([]);
  });

  it('"since your last visit" counts from leaving town, for people you have met', () => {
    const caught: Cond = { type: 'caught', species: GRUNT };
    delphine.remarks = [remark('grunt-while-away', [[{ type: 'since', last: 'visit', cond: caught }]])];
    const s = arrive();
    opening(s, ctx, DELPHINE);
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
    opening(s, ctx, 'alvarez');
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
    // The closing scene can be read again.
    expect(heardLabel(content, 'alvarez', 'done:alvarez-1')).toMatch(/done$/);
    expect(heardBeats(content, 'alvarez', 'done:alvarez-1')).toBe(content.quests['alvarez-1'].done);
  });

  it('after "Report back" the ending plays, and the next errand waits to be asked for', () => {
    const s = arrive();
    opening(s, ctx, 'alvarez');
    acceptQuest(s, ctx, 'alvarez-1');
    travel(s, ctx, 'town-pier');
    for (let i = 0; i < 5; i++) land(s, GRUNT, 24);
    travel(s, ctx, 'port-esperanza');
    expect(newsFor(s, ctx, 'alvarez').report).toBe(true);
    expect(lineNow(s, ctx, 'alvarez').line).toBe(content.people.alvarez.ready);
    expect(keys(reportBack(s, ctx, 'alvarez'))).toEqual(['done:alvarez-1']);
    expect(s.quests['alvarez-1'].state).toBe('done');
    expect(newsFor(s, ctx, 'alvarez')).toMatchObject({ report: false, offer: true });
    expect(keys(opening(s, ctx, 'alvarez'))).toEqual([]);
    expect(keys(hearOffer(s, ctx, 'alvarez'))).toEqual(['offer:alvarez-2']);
    expect(newsFor(s, ctx, 'alvarez').offer).toBe(false);
    // Nothing to report: nothing happens.
    expect(reportBack(s, ctx, 'alvarez')).toEqual([]);
  });

  it('a clue is said in a beat and stamped with the legend', () => {
    const q = content.quests['marisol-2'];
    const beat = q.done.find((b) => b.clue)!;
    expect(beat.clue).toBe('ironjaw:bait');
    expect(stampFor(newGame(1, NOW), content, beat)).toBe(`${content.legendaries.ironjaw.name}: bait`);
  });
});

describe('the dot: something not yet heard', () => {
  it('lights for a meeting, an errand to hear or report, a remark waiting and a topic not yet asked, and goes out as each is heard', () => {
    const s = arrive();
    expect(newsFor(s, ctx, DELPHINE)).toEqual({ meet: true, offer: true, report: false, remark: false, topics: [] });
    opening(s, ctx, DELPHINE);
    // Met, and her first errand told: nothing new until something is.
    expect(newsFor(s, ctx, DELPHINE)).toEqual({ meet: false, offer: false, report: false, remark: false, topics: [] });
    expect(hasNews(s, ctx, DELPHINE)).toBe(false);

    delphine.topics = [{ id: 'ironjaw', label: 'Old Ironjaw', when: [[]], scene: say('A big one.') }];
    expect(newsFor(s, ctx, DELPHINE).topics).toEqual(['ironjaw']);
    expect(hasNews(s, ctx, DELPHINE)).toBe(true);
    ask(s, ctx, DELPHINE, 'ironjaw');
    expect(hasNews(s, ctx, DELPHINE)).toBe(false);

    delphine.remarks = [remark('hm', [[]])];
    expect(hasNews(s, ctx, DELPHINE)).toBe(true);
    whatsNew(s, ctx, DELPHINE);
    expect(hasNews(s, ctx, DELPHINE)).toBe(false);

    // Her errand, taken, then met: one to report.
    acceptQuest(s, ctx, 'delphine-1');
    expect(hasNews(s, ctx, DELPHINE)).toBe(false);
    s.quests['delphine-1'].state = 'ready';
    expect(newsFor(s, ctx, DELPHINE).report).toBe(true);
    expect(hasNews(s, ctx, DELPHINE)).toBe(true);
    reportBack(s, ctx, DELPHINE);
    // And the next one to hear.
    expect(newsFor(s, ctx, DELPHINE)).toMatchObject({ report: false, offer: true });
    hearOffer(s, ctx, DELPHINE);
    expect(hasNews(s, ctx, DELPHINE)).toBe(false);
  });

  it('the town goal rings the door of whoever has an errand to tell, one not yet heard first', () => {
    const s = arrive();
    s.quests['alvarez-1'] = { state: 'done', progress: 5 };
    s.people.alvarez = { lastTalkAt: NOW, heard: ['meet', 'offer:alvarez-1', 'done:alvarez-1'], talkHeld: [] };
    expect(nextGoal(s, ctx)).toMatchObject({ text: 'Someone in town may have another errand.', where: 'port-esperanza', hs: 'boatyard' });
    hearOffer(s, ctx, 'alvarez');
    const next = nextGoal(s, ctx)!;
    expect(next.hs).not.toBe('boatyard');
    const who = whoIsAt(content, content.locations['port-esperanza'].scene.hotspots.find((h) => h.id === next.hs)!)!;
    expect(newsFor(s, ctx, who).offer).toBe(true);
    // Every errand told and none taken: back to the first of them.
    for (const p of Object.values(content.people)) if (doorOf(s, ctx, p.id)) opening(s, ctx, p.id);
    for (const p of Object.values(content.people)) if (doorOf(s, ctx, p.id)) hearOffer(s, ctx, p.id);
    expect(nextGoal(s, ctx)?.hs).toBe('boatyard');
  });

  it('a door is read as the person behind it: a person, the market, the museum, a shop\'s keeper', () => {
    const hs = Object.fromEntries(content.locations['port-esperanza'].scene.hotspots.map((h) => [h.id, h]));
    expect(whoIsAt(content, hs.market)).toBe(DELPHINE);
    expect(whoIsAt(content, hs.tackle)).toBe('marisol');
    expect(whoIsAt(content, hs.boatyard)).toBe('alvarez');
    expect(whoIsAt(content, hs.tobias)).toBe('tobias');
    expect(whoIsAt(content, hs.museum)).toBe('castillo');
    expect(whoIsAt(content, hs.board)).toBeUndefined();
    // Only an open door counts: the market opens with Alvarez's first errand.
    const s = arrive();
    expect(doorOf(s, ctx, DELPHINE)).toBeNull();
    expect(doorOf(s, ctx, 'alvarez')).toEqual({ locationId: 'port-esperanza', hotspotId: 'boatyard' });
    acceptQuest(s, ctx, 'alvarez-1');
    expect(doorOf(s, ctx, DELPHINE)).toEqual({ locationId: 'port-esperanza', hotspotId: 'market' });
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
    // Any one of a list will do.
    expect(holds({ type: 'carrying', items: ['skiff', 'raft'] }, s, ctx)).toBe(true);
    expect(holds({ type: 'carrying', items: ['skiff', 'sloop'] }, s, ctx)).toBe(false);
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
    const away: Cond = { type: 'away', days: 3 };
    expect(holds(away, s, ctx, scope)).toBe(false);
    travel(s, ctx, 'porto-mariua');
    expect(holds(away, s, at(NOW + 2 * DAY), scope)).toBe(false);
    expect(holds(away, s, at(NOW + 4 * DAY), scope)).toBe(true);
    travel(s, at(NOW + 4 * DAY), 'port-esperanza');
    expect(holds(away, s, at(NOW + 30 * DAY), scope)).toBe(true);
    // A short hop away and back: the last trip is what counts.
    travel(s, at(NOW + 31 * DAY), 'porto-mariua');
    travel(s, at(NOW + 32 * DAY), 'port-esperanza');
    expect(holds(away, s, at(NOW + 32 * DAY), scope)).toBe(false);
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
    expect(keys(opening(m, ctx, 'alvarez'))).toEqual([]);
    expect(newsFor(m, ctx, 'alvarez').offer).toBe(false);
  });
});

it('errands written as plain lines still parse into scenes', () => {
  const q = Quest.parse({ ...JSON.parse(JSON.stringify(readContentFiles()['quests.json']))[0] });
  expect(Array.isArray(q.offer) && Array.isArray(q.done)).toBe(true);
});
