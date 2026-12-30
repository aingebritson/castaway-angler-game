/**
 * npm run lint:writing: the writing lint's full report (docs/WRITING.md).
 * Strict since package 10 (WRITING_STRICT): any finding fails it but a likely
 * saying and a short sentence people share on different cues.
 */
import { loadContentNode } from '../src/content/loadNode';
import { CASTAWAY, EARLIER, WRITING_STRICT, lintWriting, strictErrors, writingSummary } from './lib/writing';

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
section(`Short sentences two people share on one cue${strict ? ': errors' : ''}`, r.clashes.map((x) => `${x.cue}: ${who(x.a.speaker)} "${x.a.sentence}" (${x.a.where}) and ${who(x.b.speaker)} "${x.b.sentence}" (${x.b.where})`));
section('Short sentences people share, for a person to judge', r.echoes.map((g) => g.map((x) => `${who(x.speaker)} "${x.sentence}" (${x.where})`).join('; ')));
section('Phrases one speaker repeats', r.repeats.map((x) => `"${x.phrase}": ${who(x.a.speaker)}, ${x.a.where} and ${x.b.where}`));
section('Likely sayings, for a person to judge', r.sayings.map((x) => `${who(x.speaker)} (${x.where}): ${short(x.sentence)}`));
section('Names the player may not know yet when the line shows', r.leaks.map((x) => `${x.name} (${x.kind}), said by ${who(x.speaker)} in ${x.where}: ${short(x.text)}`));
section('Errands outside 60 to 200 words (offer and done together)', r.errands.map((x) => `${x.quest}: ${x.words} words`));
section('Beats over two sentences or 35 words (rule 8)', r.long.map((x) => `${who(x.speaker)} (${x.where}): ${short(x.text)}`));

console.log(`\n${writingSummary(r)}`);
const errors = strict ? strictErrors(r) : [];
if (errors.length) {
  console.error(`\n${errors.length} writing error(s) under the strict lint.`);
  process.exit(1);
}
