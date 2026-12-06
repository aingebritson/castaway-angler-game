/**
 * Content validation. The build fails if a file breaks its schema, points to a
 * missing id, or lacks a source. Missing art and unverified sources are reported.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContentNode } from '../src/content/loadNode';
import { WRITING_STRICT, lintWriting, writingSummary } from './lib/writing';

const root = fileURLToPath(new URL('..', import.meta.url));
const { content, issues } = loadContentNode();

const manifestPath = join(root, 'public/art/manifest.json');
const manifest: Record<string, string> = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
const wanted: string[] = [
  ...Object.keys(content.species).map((id) => `specimen/${id}`),
  ...Object.keys(content.items).map((id) => `item/${id}`),
  ...Object.values(content.locations).map((l) => l.scene.background),
  ...Object.keys(content.people).map((id) => `portrait/${id}`),
  ...Object.values(content.legendaries).filter((l) => l.tier === 'legend').map((l) => `legend/${l.id}`),
];
const missingArt = wanted.filter((id) => !manifest[id]);

const n = (o: object) => Object.keys(o).length;
console.log(
  `content: ${n(content.species)} species, ${content.occurrences.length} occurrences, ${n(content.locations)} locations, ` +
    `${n(content.items)} items, ${n(content.recipes)} recipes, ${n(content.rumours)} rumours, ${content.pages.length} pages, ` +
    `${n(content.people)} people, ${n(content.quests)} quests`,
);
for (const w of issues.warnings) console.log(`  warn: ${w}`);
console.log(`  art: ${wanted.length - missingArt.length}/${wanted.length} assets present; ${missingArt.length} on placeholders`);
if (process.argv.includes('--list-art')) for (const m of missingArt) console.log(`    missing ${m}`);
// The writing lint (docs/WRITING.md): a summary here, the full report from npm run lint:writing.
const writing = lintWriting(content);
console.log(`  ${writingSummary(writing)}`);
if (WRITING_STRICT) for (const x of writing.shared) issues.errors.push(`writing: "${x.phrase}" is said by both ${x.a.speaker} (${x.a.where}) and ${x.b.speaker} (${x.b.where})`);
if (issues.errors.length) {
  console.error(`\n${issues.errors.length} content error(s):`);
  for (const e of issues.errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log('  ✓ content valid');
