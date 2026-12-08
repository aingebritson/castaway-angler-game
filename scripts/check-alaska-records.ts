/**
 * Checks the Alaska research drafts in research/alaska/records/ against the content schemas.
 * The drafts are not live content (their locations do not exist yet), so the build does not
 * load them; this script parses every record with the zod schemas and checks the ids they use.
 * Run: npx tsx scripts/check-alaska-records.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { Occurrence, Run, Species } from '../src/content/schema';

const dir = fileURLToPath(new URL('../research/alaska/records/', import.meta.url));
const read = (name: string): unknown[] => JSON.parse(readFileSync(join(dir, name), 'utf8'));

/** Location and zone ids from the fishing design (research/alaska/fishing.md). */
const ZONES: Record<string, string[]> = {
  'the-spit': ['fishing-hole', 'spit-beach', 'harbour-floats'],
  'kachemak-bay': ['bluffs', 'ledge', 'south-shore', 'crab-ground'],
  'kenai-river': ['lower-river', 'middle-river', 'upper-river'],
  'anchor-point': ['river-mouth', 'anchor-beach', 'nearshore'],
  'the-lake': ['open-water', 'through-ice'],
};

const errors: string[] = [];

function parseAll<T>(name: string, schema: z.ZodType<T>, label: (raw: unknown, i: number) => string): T[] {
  const out: T[] = [];
  read(name).forEach((raw, i) => {
    const r = schema.safeParse(raw);
    if (r.success) out.push(r.data);
    else for (const issue of r.error.issues) errors.push(`${name} ${label(raw, i)}: ${issue.path.join('.')}: ${issue.message}`);
  });
  return out;
}

const id = (raw: unknown, i: number) => String((raw as { id?: string }).id ?? `#${i}`);
const occLabel = (raw: unknown, i: number) => {
  const o = raw as { speciesId?: string; locationId?: string };
  return `#${i} ${o.speciesId}@${o.locationId}`;
};

const species = parseAll('species.json', Species, id);
const occurrences = parseAll('occurrences.json', Occurrence, occLabel);
const runs = parseAll('runs.json', Run, id);

const speciesIds = new Set<string>();
for (const s of species) {
  if (speciesIds.has(s.id)) errors.push(`species ${s.id}: duplicate id`);
  speciesIds.add(s.id);
}

function checkPlace(what: string, speciesId: string, locationId: string, zones: string[]) {
  if (!speciesIds.has(speciesId)) errors.push(`${what}: unknown species ${speciesId}`);
  const known = ZONES[locationId];
  if (!known) return errors.push(`${what}: unknown location ${locationId}`);
  for (const z of zones) if (!known.includes(z)) errors.push(`${what}: ${locationId} has no zone ${z}`);
}

const seen = new Set<string>();
occurrences.forEach((o, i) => {
  checkPlace(`occurrence #${i} ${o.speciesId}`, o.speciesId, o.locationId, o.zones);
  for (const z of o.zones) {
    const key = `${o.speciesId}@${o.locationId}/${z}`;
    if (seen.has(key)) errors.push(`occurrence #${i}: ${key} appears twice`);
    seen.add(key);
  }
});

const runIds = new Set<string>();
for (const r of runs) {
  if (runIds.has(r.id)) errors.push(`run ${r.id}: duplicate id`);
  runIds.add(r.id);
  checkPlace(`run ${r.id}`, r.speciesId, r.locationId, r.zones);
  if (r.count && !['kings', 'reds'].includes(r.count.slot)) errors.push(`run ${r.id}: count slot ${r.count.slot} is not kings or reds`);
  if (r.fishable && !r.zones.some((z) => seen.has(`${r.speciesId}@${r.locationId}/${z}`)))
    errors.push(`run ${r.id}: fishable but no occurrence of ${r.speciesId} in its zones`);
}

console.log(`alaska drafts: ${species.length} species, ${occurrences.length} occurrences, ${runs.length} runs`);
if (errors.length) {
  for (const e of errors) console.error(`  ${e}`);
  console.error(`${errors.length} problem(s)`);
  process.exit(1);
}
console.log('all records parse against the content schemas');
