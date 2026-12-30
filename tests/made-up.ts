/**
 * Two places that are not in the game, for testing what no real place uses yet (decisions entry 193): a reef with a
 * tide, a flat the low water shuts, and water beyond a line where nobody may fish; and a cay where nobody may fish at
 * all. They sit off Belize, in memory only, and pass the validator as content would.
 */
import { type Content, type Issues, assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import type { WaterLevel } from '../src/content/schema';
import { COOKTOWN_TIDE, tideNow } from '../src/sim/tide';

export const REEF = 'made-up-reef';
export const CAY = 'made-up-cay';
export const REGION = 'belize-cayes';
/** The kind that is closed in this region, 1 November to 31 January. */
export const CLOSED_KIND = 'lutjanus-analis';
export const LINE_WHY = 'Nobody fishes past the marker. That side is a nursery, and they mean it.';
export const CAY_WHY = 'No fishing anywhere round this cay. I can look all I like.';
export const FLAT_BACK = "The flat has drained. There'll be water on it again by {time}.";

const sources = [{ title: 'Made up for a test', url: 'https://example.org/', accessed: '2026-12-29', supports: 'nothing real' }];
export const TIDE = { ...COOKTOWN_TIDE, from: new Date(COOKTOWN_TIDE.from).toISOString(), sources };
export const CLOSED = { id: 'made-up-season', name: 'mutton snapper', speciesIds: [CLOSED_KIND], yearly: [{ from: '11-01', to: '01-31' }], sources };
/** The published dates of a real one, reef fish on the Great Barrier Reef, and the rule that gives them. */
export const REEF_FISH = {
  id: 'reef-fish', name: 'coral reef fin fish', speciesIds: [CLOSED_KIND], sources,
  years: {
    2026: [{ from: '10-08', to: '10-12' }, { from: '11-06', to: '11-10' }], 2027: [{ from: '10-26', to: '10-30' }, { from: '11-25', to: '11-29' }],
    2028: [{ from: '10-15', to: '10-19' }, { from: '11-13', to: '11-17' }], 2029: [{ from: '10-05', to: '10-09' }, { from: '11-03', to: '11-07' }],
  },
  after: { newMoon: { months: [9, 10], before: 3, days: 5, tz: 'Australia/Brisbane' } },
};

/** The content files as they are read, before any check. */
export type Raw = Record<string, any>;

const zone = (id: string, name: string, minCastRange: number, more: object = {}) => ({ id, name, minCastRange, junkRate: 0, junkTable: 'cayes-reef-junk', blurb: 'Not in the game.', ...more });
const tideAt = (...states: WaterLevel[]) => [[{ type: 'tide', states }]];
const place = (id: string, name: string, more: object) => ({
  id, name, kind: 'spot', habitat: 'Made up', blurb: 'A place made up for a test.', regionId: REGION, lat: 17.2, lon: -88, tz: 'America/Belize', unlock: [], map: { x: 0.9, y: 0.9 },
  sightZones: [], ...more,
});

/** The real content's files with the two places in them, and whatever `change` does to them after. */
export function madeUpFiles(change: (raw: Raw, reef: any, cay: any) => void = () => {}): Raw {
  const raw = structuredClone(readContentFiles()) as Raw;
  const scene = { background: 'scene/patch-reef', waterPolygon: [[0, 0.23], [1, 0.23], [1, 1], [0, 1]], hotspots: [] };
  const reef = place(REEF, 'Made-up Reef', {
    tide: TIDE,
    zones: [
      zone('gutter', 'Gutter', 0),
      zone('flat', 'Flat', 0.25, { when: tideAt('rising', 'high', 'falling') }),
      zone('nursery', 'Nursery', 0.55, { cast: false, noFishing: { why: LINE_WHY } }),
    ],
    sightZones: ['gutter', 'nursery'],
    scene: { ...scene, backgrounds: { low: 'scene/drained' } },
    events: [
      // A sight inside the line, and one that only shows on the way out.
      { id: 'nursery-boil', kind: 'boil', zone: 'nursery', when: [[{ type: 'phase', phases: ['day'] }]], every: [30, 40], lasts: [20, 30], boost: { species: [CLOSED_KIND], mult: 1 }, first: 'Something is feeding hard, well inside the marker.', sources },
      { id: 'gutter-school', kind: 'school', zone: 'gutter', when: tideAt('falling'), every: [30, 40], lasts: [20, 30], boost: { species: ['ocyurus-chrysurus'], mult: 3 }, first: 'Fish are coming off the flat with the water, a whole line of them.', sources },
    ],
  });
  const cay = place(CAY, 'Made-up Cay', { zones: [zone('lee', 'Lee side', 0, { cast: false, noFishing: { why: CAY_WHY } })], sightZones: ['lee'], scene });
  raw['locations/belize-cayes.json'].push(reef, cay);
  const phaseMod = { dawn: 1, day: 1, dusk: 1, night: 1 };
  const lives = (speciesId: string, locationId: string, zones: string[], more: object = {}) =>
    ({ speciesId, locationId, zones, rarity: 'common', phaseMod, monthMod: Array(12).fill(1), methods: ['bait'], affinity: { shrimp: 1, cutfish: 1 }, confidence: 'low', sources, ...more });
  raw[`occurrences/${REEF}.json`] = [
    lives('ocyurus-chrysurus', REEF, ['gutter', 'flat'], { tideMod: { low: 0.5, rising: 1, high: 1, falling: 2 } }),
    lives(CLOSED_KIND, REEF, ['gutter', 'flat', 'nursery'], { methods: ['bait', 'sight'] }),
    lives('ginglymostoma-cirratum', REEF, ['nursery'], { methods: ['sight'] }),
  ];
  raw[`occurrences/${CAY}.json`] = [lives('ginglymostoma-cirratum', CAY, ['lee'], { methods: ['sight'] }), lives(CLOSED_KIND, CAY, ['lee'], { methods: ['sight'] })];
  raw['regions.json'].find((r: any) => r.id === REGION).closures = [structuredClone(CLOSED)];
  change(raw, reef, cay);
  return raw;
}

export const madeUp = (change?: Parameters<typeof madeUpFiles>[0]): { content: Content; issues: Issues } => assembleContent(madeUpFiles(change));

/** The first instant from `from` when the reef's tide is in this state and `ok` holds. */
export function whenTide(state: WaterLevel, from: number, ok: (at: number) => boolean = () => true): number {
  let t = from;
  while (tideNow(COOKTOWN_TIDE, t).state !== state || !ok(t)) t += 10 * 60e3;
  return t;
}
