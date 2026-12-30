/**
 * Region 4's draft records (research/great-barrier-reef/records/), checked as if they were content.
 *
 * The region has no places yet, so the drafts can't live in content/. Here they are added to the real files
 * together with stand-in places that carry only an id and zones, and the whole lot goes through the same
 * `assembleContent` the build uses. When the records move into content/, delete this file with the drafts.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { assembleContent, type RawFiles } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import type { Location, Occurrence, Rumour, Species } from '../src/content/schema';

const DIR = fileURLToPath(new URL('../research/great-barrier-reef/records/', import.meta.url));
const read = <T>(name: string): T[] => JSON.parse(readFileSync(DIR + name, 'utf8')) as T[];

/** The six proposed spots and their zones: placeholders until the region is designed. */
const ZONES: Record<string, string[]> = {
  'town-wharf': ['under-the-piles', 'pontoon-edge', 'channel'],
  'river-and-creek': ['river-mouth', 'mangrove-edge', 'deep-bend', 'crab-pots'],
  'coral-flat': ['gutter', 'sand', 'flat-edge'],
  'reef-on-the-line': ['crest', 'deep-side', 'far-side'],
  'outer-edge': ['wall', 'blue-water'],
  'closed-cay': ['beach', 'lagoon-edge'],
};
/** Fish the player already knows from the Cayes: they get occurrences here and no new species record. */
const RETURNING = ['acanthocybium-solandri', 'coryphaena-hippurus', 'istiophorus-platypterus', 'sphyraena-barracuda', 'tylosurus-crocodilus'];

/** A published weight for a fish of this length: the record's own a and b should come within 30% (spec section 12). */
const PUBLISHED: Record<string, [cm: number, kg: number]> = {
  'caranx-sexfasciatus': [78, 7.7],
  'lethrinus-harak': [54.9, 2.9],
  'lethrinus-nebulosus': [87, 8.4],
  'plectropomus-leopardus': [120, 23.6],
  'euthynnus-affinis': [100, 14],
  'lutjanus-argentimaculatus': [104, 14.5],
  'lutjanus-johnii': [106, 14],
  'scomberoides-commersonnianus': [120, 16],
  'gnathanodon-speciosus': [120, 15],
  'caranx-ignobilis': [170, 80],
  'scomberomorus-queenslandicus': [100, 8],
  'eleutheronema-tetradactylum': [100, 9],
  'lutjanus-malabaricus': [100, 13.6],
  'choerodon-schoenleinii': [100, 15.5],
  'lutjanus-bohar': [90, 12.5],
  'scomberomorus-commerson': [240, 70],
  'lutjanus-sebae': [116, 32.7],
  'epinephelus-fuscoguttatus': [95, 11],
  'plectropomus-laevis': [125, 24.2],
  'rachycentron-canadum': [200, 68],
  'cheilinus-undulatus': [229, 191],
  'gymnosarda-unicolor': [200, 130],
  'epinephelus-lanceolatus': [270, 400],
  'istiompax-indica': [450, 700],
  'scylla-serrata': [28, 3],
  'portunus-armatus': [22, 1],
  'sepioteuthis-lessoniana': [40.1, 1.8],
};
/** Kinds whose published length and weight can't both belong to one fish, or that miss by a hair: see their sources. */
const APART: Record<string, [cm: number, kg: number]> = {
  'caranx-papuensis': [88, 6.4],
  'lates-calcarifer': [200, 60],
};
/** No published weight to set against the length. */
const NO_WEIGHT = [
  'herklotsichthys-quadrimaculatus', 'acanthopagrus-pacificus', 'lutjanus-russellii', 'pomadasys-kaakan', 'siganus-lineatus',
  'lutjanus-carponotatus', 'carcharhinus-melanopterus', 'protonibea-diacanthus', 'panulirus-ornatus',
];

const drafts = existsSync(DIR);

describe.skipIf(!drafts)('the reef’s draft records', () => {
  const species = drafts ? read<Species>('species/great-barrier-reef.json') : [];
  const occurrences = drafts ? readdirSync(`${DIR}occurrences`).flatMap((f) => read<Occurrence>(`occurrences/${f}`)) : [];
  const rumours = drafts ? read<Rumour>('rumours.json') : [];
  const byId = Object.fromEntries(species.map((s) => [s.id, s]));
  const live = readContentFiles();
  const liveSpecies = Object.entries(live).filter(([f]) => f.startsWith('species/')).flatMap(([, v]) => v as Species[]);

  it('pass the build’s own checks once their places exist', () => {
    const locations = Object.entries(live).filter(([f]) => f.startsWith('locations/')).flatMap(([, v]) => v as Location[]);
    const model = locations.find((l) => l.zones.length > 0)!;
    const places = Object.entries(ZONES).map(([id, zones]) => ({
      ...model, id, zones: zones.map((z) => ({ ...model.zones[0], id: z, when: undefined, closed: undefined, painted: undefined })), sightZones: [], events: [], takers: [],
      scene: { ...model.scene, hotspots: [], zoneBackgrounds: undefined },
    }));
    const files: RawFiles = {
      ...live,
      'species/zz-reef.json': species,
      'locations/zz-reef.json': places,
      'rumours.json': [...(live['rumours.json'] as Rumour[]), ...rumours],
    };
    for (const f of readdirSync(`${DIR}occurrences`)) files[`occurrences/zz-${f}`] = read(`occurrences/${f}`);
    const before = assembleContent(live).issues;
    const after = assembleContent(files).issues;
    expect(after.errors.filter((e) => !before.errors.includes(e))).toEqual([]);
    // An affinity key that no bait or lure carries is only a warning there; here it is a mistake.
    expect(after.warnings.filter((w) => !before.warnings.includes(w) && w.includes('affinity'))).toEqual([]);
  });

  it('are 34 fish, six creatures to take and four animals only seen, none of them in the game already', () => {
    const count = (f: (s: Species) => boolean) => species.filter(f).length;
    expect(count((s) => s.kind === 'fish')).toBe(34);
    expect(count((s) => ['crustacean', 'cephalopod'].includes(s.kind))).toBe(6);
    expect(count((s) => s.kind === 'sighting')).toBe(4);
    const known = new Set(liveSpecies.map((s) => s.id));
    expect(species.filter((s) => known.has(s.id)).map((s) => s.id)).toEqual([]);
    expect(RETURNING.filter((id) => !known.has(id) || byId[id])).toEqual([]);
  });

  it('put every animal somewhere, in a zone that exists, and say what the tide does for it', () => {
    const placed = new Set(occurrences.map((o) => o.speciesId));
    expect([...Object.keys(byId), ...RETURNING].filter((id) => !placed.has(id))).toEqual([]);
    expect([...placed].filter((id) => !byId[id] && !RETURNING.includes(id))).toEqual([]);
    for (const o of occurrences) {
      const where = `${o.speciesId}@${o.locationId}`;
      expect(o.zones.filter((z) => !ZONES[o.locationId]?.includes(z)), where).toEqual([]);
      expect(o.designNotes, where).toMatch(/Tide: /);
      if (byId[o.speciesId]?.kind === 'sighting') expect(o.methods, where).toEqual(['sight']);
    }
    const zoneKeys = occurrences.flatMap((o) => o.zones.map((z) => `${o.speciesId}@${o.locationId}/${z}`));
    expect(zoneKeys.filter((k, i) => zoneKeys.indexOf(k) !== i)).toEqual([]);
  });

  it('keep the law: nothing is taken at the cay, nothing gathered on the flat, and shut months are shut', () => {
    const at = (id: string) => occurrences.filter((o) => o.locationId === id);
    expect(at('closed-cay').flatMap((o) => o.methods).filter((m) => m !== 'sight')).toEqual([]);
    expect(at('coral-flat').flatMap((o) => o.methods).filter((m) => ['hand', 'trap', 'net'].includes(m))).toEqual([]);
    for (const id of ['lates-calcarifer', 'protonibea-diacanthus'])
      for (const o of occurrences.filter((x) => x.speciesId === id)) expect([o.monthMod[0], o.monthMod[10], o.monthMod[11]], id).toEqual([0, 0, 0]);
    for (const id of ['cheilinus-undulatus', 'epinephelus-lanceolatus', 'lutjanus-bohar', 'epinephelus-tukula', 'mobula-alfredi', 'istiompax-indica'])
      expect(byId[id].conservation.releaseOnly, id).toBe(true);
    for (const s of species) if (s.conservation.releaseOnly) expect(s.baseValue, s.id).toBe(0);
  });

  it('give each fish a weight near the published one', () => {
    const off = (id: string, [cm, kg]: [number, number]) => {
      const { a, b } = byId[id].lengthWeight!;
      return (a * cm ** b) / 1000 / kg - 1;
    };
    for (const [id, p] of Object.entries(PUBLISHED)) expect(Math.abs(off(id, p)), id).toBeLessThanOrEqual(0.3);
    for (const [id, p] of Object.entries(APART)) expect(Math.abs(off(id, p)), id).toBeGreaterThan(0.3);
    const judged = new Set([...Object.keys(PUBLISHED), ...Object.keys(APART), ...NO_WEIGHT]);
    expect(species.filter((s) => s.lengthWeight && !judged.has(s.id)).map((s) => s.id)).toEqual([]);
  });

  it('leave room for a giant trevally of 150 cm as the legend', () => {
    const gt = byId['caranx-ignobilis'];
    expect(150).toBeGreaterThan(gt.lengthCm.max);
    expect(150).toBeLessThanOrEqual(gt.lengthCm.max * 1.1);
  });

  it('give every rare and epic fish two rumours that its own records bear out', () => {
    const best = ['common', 'uncommon', 'rare', 'epic'];
    const tier = (id: string) => Math.min(...occurrences.filter((o) => o.speciesId === id).map((o) => best.indexOf(o.rarity)));
    const rare = species.filter((s) => s.kind === 'fish' && tier(s.id) >= 2).map((s) => s.id);
    expect(rare).toHaveLength(10);
    for (const id of rare) expect(rumours.filter((r) => r.speciesId === id).length, id).toBe(2);
    expect(rumours.filter((r) => !rare.includes(r.speciesId)).map((r) => r.id)).toEqual([]);
    for (const r of rumours) {
      const own = occurrences.filter((o) => o.speciesId === r.speciesId);
      for (const cell of r.fillsCells) {
        const [dim, val] = cell.split(':');
        const holds = own.some((o) =>
          dim === 'phase' ? o.phaseMod[val as keyof Occurrence['phaseMod']] >= 1
          : dim === 'month' ? o.monthMod[Number(val)] >= 1
          : dim === 'zone' ? val.startsWith(`${o.locationId}/`) && o.zones.includes(val.split('/')[1])
          : (o.affinity[val] ?? 0) >= 1);
        expect(holds, `${r.id}: ${cell}`).toBe(true);
      }
    }
  });
});
