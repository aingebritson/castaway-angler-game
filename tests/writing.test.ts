/**
 * The writing lint (improvement spec, work package 5; docs/WRITING.md): it
 * finds sayings, phrases two speakers share, and names a line uses before the
 * player can know them.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { loadContentNode } from '../src/content/loadNode';
import type { Cond, Remark } from '../src/content/schema';
import { CASTAWAY, WRITING_STRICT, gatherLines, isSaying, legendNames, lintWriting, personNames, sentences, sharedRun, soldOnlyBy, strictErrors, words } from '../scripts/lib/writing';

const { content } = loadContentNode();
const delphine = content.people.delphine;
afterEach(() => {
  delphine.remarks = [];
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
    // In Homer, Kit and Augie are both open from the start.
    expect(meet('marlys')).toEqual(['marlys']);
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
