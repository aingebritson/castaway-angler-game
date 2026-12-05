/**
 * npm run lint:writing: the writing lint's full report (docs/WRITING.md).
 * Warnings only, until WRITING_STRICT is turned on after packages 6 and 10;
 * `--strict` tries it early.
 */
import { loadContentNode } from '../src/content/loadNode';
import { CASTAWAY, EARLIER, WRITING_STRICT, lintWriting, writingSummary } from './lib/writing';

const { content } = loadContentNode();
const r = lintWriting(content);
const strict = WRITING_STRICT || process.argv.includes('--strict');
const who = (id: string) => (id === CASTAWAY ? 'the castaway' : id === EARLIER ? 'the pages' : id === 'stranger' ? 'a stranger' : content.people[id]?.name ?? id);
const short = (t: string, n = 90) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

console.log('Speakers');
console.log('  who                     lines  words  sentences  mean  spread  long beats  sayings');
for (const s of r.speakers) {
  console.log(`  ${who(s.speaker).padEnd(22)} ${String(s.lines).padStart(6)} ${String(s.words).padStart(6)} ${String(s.sentences).padStart(10)} ${s.meanSentence.toFixed(1).padStart(5)} ${s.sdSentence.toFixed(1).padStart(7)} ${String(s.longBeats).padStart(11)} ${String(s.sayings).padStart(8)}`);
}

const section = (title: string, rows: string[]) => {
  console.log(`\n${title} (${rows.length})`);
  for (const x of rows) console.log(`  ${x}`);
};
section(`Phrases shared between speakers${strict ? ': errors' : ''}`, r.shared.map((x) => `"${x.phrase}": ${who(x.a.speaker)} (${x.a.where}) and ${who(x.b.speaker)} (${x.b.where})`));
section('Phrases one speaker repeats', r.repeats.map((x) => `"${x.phrase}": ${who(x.a.speaker)}, ${x.a.where} and ${x.b.where}`));
section('Likely sayings, for a person to judge', r.sayings.map((x) => `${who(x.speaker)} (${x.where}): ${short(x.sentence)}`));
section('Names the player may not know yet when the line shows', r.leaks.map((x) => `${x.name} (${x.kind}), said by ${who(x.speaker)} in ${x.where}: ${short(x.text)}`));
section('Errands outside 60 to 200 words (offer and done together)', r.errands.map((x) => `${x.quest}: ${x.words} words`));

console.log(`\n${writingSummary(r)}`);
if (strict && r.shared.length) {
  console.error(`\n${r.shared.length} phrase(s) shared between speakers.`);
  process.exit(1);
}
