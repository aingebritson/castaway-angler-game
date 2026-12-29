/**
 * The writing lint (improvement spec, work package 5; docs/WRITING.md): it
 * finds sayings, phrases two speakers share, and names a line uses before the
 * player can know them.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { loadContentNode } from '../src/content/loadNode';
import { type Beat, type Cond, type Remark, type Said, sayOf } from '../src/content/schema';
import { CASTAWAY, WRITING_STRICT, echoes, gatherLines, isSaying, legendNames, lintWriting, personNames, sentences, sharedRun, soldOnlyBy, strictErrors, words } from '../scripts/lib/writing';

const { content } = loadContentNode();
const delphine = content.people.delphine;
// What a test plants, put back afterwards.
const restore: (() => void)[] = [];
const plant = <T extends object, K extends keyof T>(o: T, k: K, v: T[K]) => {
  const was = o[k];
  restore.push(() => (o[k] = was));
  o[k] = v;
};
afterEach(() => {
  delphine.remarks = [];
  for (const f of restore.splice(0).reverse()) f();
});

const remark = (text: string, when: Cond[][] = [[]]): Remark => ({ id: 'test', when, scene: [{ say: text }], once: true, priority: 0 });

describe('words and sentences', () => {
  it('splits sentences after a stop, keeping a closing quote with its sentence', () => {
    expect(sentences('Ten fish. I counted. “Then so am I.” Done?')).toEqual(['Ten fish.', 'I counted.', '"Then so am I."', 'Done?']);
    expect(words('Don’t say “never”, Tobias.')).toEqual(["don't", 'say', 'never', 'tobias']);
  });

  it('calls people and legends by what is particular in their names', () => {
    expect(personNames('Old Tobias')).toEqual(['Tobias']);
    expect(personNames('Dr Imani Reyes')).toEqual(['Imani', 'Reyes']);
    expect(legendNames('Old Ironjaw')).toEqual(['Ironjaw']);
    expect(legendNames('The Bishop')).toEqual(['Bishop']);
    expect(legendNames('Old Gold')).toEqual(['Old Gold']);
  });
});

describe('likely sayings', () => {
  it('lists short general claims', () => {
    for (const s of ['The sea keeps its books.', 'Every fish released is a fish that can be counted.', 'Tide waits for nobody, and nobody waits for the tide.', 'Nothing dead and nothing slow.', 'A lure is a lie with a hook in it.']) {
      expect(isSaying(s), s).toBe(true);
    }
  });

  it('leaves out particular things, people, the past and questions', () => {
    for (const s of ['A dog snapper takes crab and small fish.', 'That is the one.', 'I have decided they are doing it on purpose.', 'The Cut runs hard on the ebb.', 'Is the sea loud tonight?', 'The sea was flat all week.', 'All right: a long cane with a line on it.']) {
      expect(isSaying(s), s).toBe(false);
    }
  });
});

describe('shared phrases', () => {
  it('finds the longest run of five words or more', () => {
    expect(sharedRun(words('I will tell you about the black ones'), words('Sit down. I will tell you about the river.'))).toBe('i will tell you about the');
    expect(sharedRun(words('tell you about the fish'), words('I will tell you about it'))).toBeNull();
    // Small words alone are not a phrase anyone owns.
    expect(sharedRun(words('and then it was in the boat'), words('so then it was in the water'))).toBeNull();
  });

  it('reports a phrase two people share, and a phrase one person repeats', () => {
    const tobias = content.quests['tobias-1'].offer[0].say!;
    delphine.remarks = [remark(`Tobias always says it. ${tobias}`)];
    const r = lintWriting(content);
    expect(r.shared.some((x) => [x.a.speaker, x.b.speaker].sort().join() === 'delphine,tobias')).toBe(true);
    expect(WRITING_STRICT).toBe(true);
    expect(strictErrors(r).some((e) => e.includes('delphine') && e.includes('tobias'))).toBe(true);
  });
});

describe('short sentences people share (decisions entry 192)', () => {
  const same = (a: string, b: string) => echoes(words(a), words(b));
  const augie = content.companions.find((c) => c.personId === 'augie')!;
  const bubble = (cue: string, text: string) => plant(augie, 'lines', { ...augie.lines, [cue]: [text, ...(augie.lines[cue as 'land'] ?? [])] });
  const between = (a: string, b: string) => (x: { speaker: string }[]) => [a, b].every((id) => x.some((e) => e.speaker === id));

  it('the same sentence, or one of four words and more with one word changed', () => {
    expect(same('Mind my coffee.', 'Mind my coffee!')).toBe(true);
    expect(same('You let him go.', 'You let her go.')).toBe(true);
    expect(same('Lost a big one?', 'You lost a big one?')).toBe(true);
    // Two words apart, too short to be near, or alike only in their small words.
    expect(same('You let him go.', 'You kept her.')).toBe(false);
    expect(same('Mind my coffee.', 'Mind my hat.')).toBe(false);
    expect(same('And it was for the best.', 'And it was for the boat.')).toBe(false);
  });

  // The three Andy heard in play, as they were.
  it.each([
    ['land', 'In the boat. Mind my coffee.', 'bubble land', 'Mind my coffee.'],
    ['land:large', 'Now that’s a fish. Write the time down.', 'bubble land', "Now that's a fish."],
  ])('fails two companions who say the same thing as a fish lands (%s)', (cue, text, on, sentence) => {
    bubble(cue, text);
    const r = lintWriting(content);
    expect(r.clashes.map((x) => [x.cue, x.a.speaker, x.b.speaker].join())).toEqual([`${on},raimundo,augie`]);
    expect(r.clashes[0].b.sentence).toBe(sentence);
    expect(strictErrors(r).filter((e) => e.includes('on the same cue'))).toHaveLength(1);
  });

  it('fails two daily openers for the same tide', () => {
    const marlys = content.people.marlys.daily!;
    plant(marlys, 'big', [...marlys.big!, 'New moon, big water: Mud Bay goes bare.']);
    expect(lintWriting(content).clashes.map((x) => [x.cue, x.a.speaker, x.b.speaker].join())).toEqual(['daily big,tobias,marlys']);
  });

  it('only lists one shared on another cue, or said once', () => {
    bubble('wait', 'Mind my coffee.');
    delphine.remarks = [remark('You let him go.')];
    const r = lintWriting(content);
    expect(r.echoes.some(between('raimundo', 'augie'))).toBe(true);
    expect(r.echoes.some(between('delphine', 'socorro'))).toBe(true);
    expect(r.clashes).toEqual([]);
    expect(strictErrors(r)).toEqual([]);
  });

  it('leaves alone what one person says in two places', () => {
    // Raimundo's bubbles are the same on all five of his waters: one entry for each sentence, and never a group of one person.
    for (const g of lintWriting(content).echoes) {
      expect(new Set(g.map((e) => e.speaker)).size).toBeGreaterThan(1);
      expect(new Set(g.map((e) => `${e.speaker} ${e.sentence}`)).size).toBe(g.length);
    }
  });
});

describe('names shown too early', () => {
  const leaks = () => lintWriting(content).leaks.filter((x) => x.speaker === 'delphine');

  it('a legend named before anything has named it', () => {
    delphine.remarks = [remark('They say Old Gold has been seen again.')];
    expect(leaks().map((x) => x.name)).toEqual(['Old Gold']);
    delphine.remarks = [remark('They say Old Gold has been seen again.', [[{ type: 'clue', id: 'old-gold' }]])];
    expect(leaks()).toEqual([]);
    // Every way the line can show must name it.
    delphine.remarks = [remark('They say Old Gold has been seen again.', [[{ type: 'clue', id: 'old-gold' }], [{ type: 'flag', flag: 'x' }]])];
    expect(leaks().map((x) => x.name)).toEqual(['Old Gold']);
  });

  it('a person from a region the player has not reached', () => {
    delphine.remarks = [remark('Raimundo writes from the river.')];
    expect(leaks().map((x) => x.name)).toEqual(['Seu Raimundo']);
    delphine.remarks = [remark('Raimundo writes from the river.', [[{ type: 'visited', region: 'rio-negro' }]])];
    expect(leaks()).toEqual([]);
  });

  it('a person of the speaker’s own town, until the line’s conditions show they have been met (decisions entry 129)', () => {
    // Andy's playtest: Delphine named Tobias and Reyes before he had met either.
    const said = 'You saw Old Ironjaw? Tobias told Reyes and Reyes told me.';
    const seen: Cond = { type: 'legend', id: 'ironjaw', stage: 'heard' };
    delphine.remarks = [remark(said, [[seen]])];
    expect(leaks().map((x) => x.name).sort()).toEqual(['Dr Imani Reyes', 'Old Tobias']);
    // Met, or one of their errands taken: either shows it.
    delphine.remarks = [remark(said, [[seen, { type: 'met', person: 'tobias' }, { type: 'quest', quest: 'reyes-1', done: false }]])];
    expect(leaks()).toEqual([]);
    // Every way the line can show must show it.
    delphine.remarks = [remark(said, [[seen, { type: 'met', person: 'tobias' }, { type: 'met', person: 'reyes' }], [seen]])];
    expect(leaks().map((x) => x.name).sort()).toEqual(['Dr Imani Reyes', 'Old Tobias']);
  });

  it('the town’s doors: whoever must be met before the speaker’s own door opens is known', () => {
    // Delphine's market waits on Alvarez's first errand; the river's people all wait on Raimundo's.
    delphine.remarks = [remark('Alvarez sent you, eh-heh.')];
    expect(leaks()).toEqual([]);
    const meet = (id: string) => [...gatherLines(content).find((l) => l.where === `person ${id} meet`)!.known.people].sort();
    expect(meet('tobias')).toEqual(['alvarez', 'marisol', 'tobias']);
    expect(meet('bene')).toEqual(['bene', 'raimundo']);
    // A sale needs the market and a gift the museum: the curator waits on Tobias's trophy errand.
    expect(meet('castillo')).toEqual(['alvarez', 'castillo', 'marisol', 'tobias']);
    // In Homer, Kit and Augie are both open from the start, and Marlys waits on Augie's first errand (entry 134).
    expect(meet('marlys')).toEqual(['augie', 'marlys']);
  });

  it('a thought that comes as a door opens may name who is behind it: the town introduces itself (entries 86, 88)', () => {
    const coins = gatherLines(content).find((l) => l.where === 'thought first-coins' && l.text.includes('Marisol'))!;
    expect(coins.known.people.has('marisol')).toBe(true);
    // A thought that tells what someone said waits for them.
    expect(content.thoughts.find((t) => t.id === 'a-ticket-north')!.when[0]).toContainEqual({ type: 'met', person: 'bene' });
  });

  it('an item only one person sells means the player has been to their counter', () => {
    expect(soldOnlyBy(content).get('sloop')).toBe('alvarez');
    expect(soldOnlyBy(content).get('alaska-passage')).toBe('joelma');
    // Line is sold in more than one place, and rigs name it: no one person.
    expect(soldOnlyBy(content).has('mono-line')).toBe(false);
  });

  it('a scene that says a clue may name its legend, and later regions know the earlier ones', () => {
    expect(lintWriting(content).leaks).toEqual([]);
    const rio = gatherLines(content).find((l) => l.speaker === CASTAWAY && l.where === 'thought never-leave')!;
    expect([...rio.known.regions].sort()).toEqual(['belize-cayes', 'castaway-island', 'rio-negro']);
  });
});

describe('every kind of line (decisions entry 134)', () => {
  const at = (where: string) => lintWriting(content).leaks.filter((x) => x.where === where).map((x) => x.name).sort();
  const line = (where: string, has: string) => gatherLines(content).find((l) => l.where === where && l.text.includes(has))!;
  const meets = (...ids: string[]): Cond[][] => [ids.map((person) => ({ type: 'met' as const, person }))];

  it('a meeting, an idle line and a daily opener hold to who the player has met; a line in a list may wait', () => {
    plant(delphine, 'meet', [...delphine.meet, { say: 'Tobias says hello.' }]);
    expect(at('person delphine meet')).toEqual(['Old Tobias']);
    plant(delphine, 'idle', [...delphine.idle, 'Reyes was in this morning.']);
    expect(at('person delphine idle')).toEqual(['Dr Imani Reyes']);
    plant(delphine, 'idle', [...delphine.idle.slice(0, -1), { say: 'Reyes was in this morning.', when: meets('reyes') }]);
    expect(at('person delphine idle')).toEqual([]);
    const tobias = content.people.tobias.daily!;
    plant(tobias, 'rumour', tobias.rumour.map(sayOf));
    expect(at('person tobias daily rumour 3')).toEqual(['Delphine']);
  });

  it('an errand’s done scene may not introduce anyone in passing: the errand waits instead (Delphine’s fourth)', () => {
    expect(at('quest delphine-4 done')).toEqual([]);
    plant(content.quests['delphine-4'], 'when', undefined);
    expect(at('quest delphine-4 done')).toEqual(['Dr Imani Reyes', 'Marisol', 'Old Tobias']);
    const one = content.quests['delphine-1'];
    plant(one, 'done', [...one.done, { say: 'Reyes wants a word.' } as Beat]);
    expect(at('quest delphine-1 done')).toEqual(['Dr Imani Reyes']);
    plant(one, 'when', meets('reyes'));
    expect(at('quest delphine-1 done')).toEqual([]);
  });

  it('what an errand guarantees: the chain before it, what it waited on, and a door that opens with it', () => {
    // Augie's third errand comes after his second, which waits on Marlys.
    expect(line('quest augie-3 done', 'Marlys').known.people.has('marlys')).toBe(true);
    // The next offer as an errand is handed in, or the done scene that opens a door, introduces whoever is behind it.
    expect(line('quest alvarez-2 offer', 'Marisol').known.people.has('marisol')).toBe(true);
    expect(line('quest tobias-3 done', 'Castillo').known.people.has('castillo')).toBe(true);
  });

  it('a companion’s bubble holds to who the player has met, and may wait', () => {
    const c = content.companions.find((x) => x.id === 'tobias-pier')!;
    plant(c, 'lines', { ...c.lines, land: [...c.lines.land, 'Delphine will want that one.'] });
    expect(at('companion tobias-pier land')).toEqual(['Delphine']);
    plant(c, 'lines', { ...c.lines, land: [...c.lines.land.slice(0, -1), { say: 'Delphine will want that one.', when: meets('delphine') } as Said] });
    expect(at('companion tobias-pier land')).toEqual([]);
  });

  it('a legend’s lines: his water’s door, his lore on the card, and thoughts that wait', () => {
    // The patch reef needs a boat, and only Alvarez sells boats for the Cayes.
    expect(line('legend harbourmaster story', 'Alvarez').known.people.has('alvarez')).toBe(true);
    // The landing card shows his lore above its own words: the Customs Man's names Delphine.
    expect(line('legend customs-man card', 'Delphine').known.people.has('delphine')).toBe(true);
    const story = content.legendaries['customs-man'].story!;
    plant(story, 'released', [...story.released, 'Reyes would have tagged him.']);
    expect(at('legend customs-man story')).toEqual(['Dr Imani Reyes']);
  });

  it('a shop’s note: an entry kept off the shelf until a flag shows only once whoever gives the flag is met', () => {
    expect(line('shop tackle', 'Tobias ordered').known.people.has('tobias')).toBe(true);
    const shrimp = content.shops.tackle.stock.find((e) => e.item === 'shrimp')!;
    plant(shrimp, 'priceNote', 'Tobias swears by it.');
    expect(at('shop tackle')).toEqual(['Old Tobias']);
  });
});
