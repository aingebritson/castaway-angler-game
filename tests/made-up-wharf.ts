/**
 * More that is not in the game, for the errands, questions and screens of decisions entry 196: the made-up reef of
 * made-up.ts with someone standing on it who sets errands and keeps a blackboard, a barracuda that gives warning,
 * piles that show the tide, and legal sizes. In memory only, and it passes the validator as content would.
 */
import { type Raw, CLOSED_KIND, REEF, REGION, madeUp } from './made-up';

export const KEEPER = 'made-up-keeper';
export const YELLOWTAIL = 'ocyurus-chrysurus';
export const CUDA = 'sphyraena-barracuda';
export const GRAY = 'lutjanus-griseus';
export const TUNA = 'thunnus-atlanticus';
export const NURSE = 'ginglymostoma-cirratum';

const sources = [{ title: 'Made up for a test', url: 'https://example.org/', accessed: '2026-12-30', supports: 'nothing real' }];

export const BOARD = {
  name: 'The board', keeper: KEEPER, rival: 'Rival', yours: 'You',
  lines: [
    { speciesId: YELLOWTAIL, cm: 50, backCm: 70 },
    { speciesId: CLOSED_KIND, cm: 60, backCm: 80 },
    { speciesId: CUDA, cm: 100, backCm: 150 },
    { speciesId: GRAY, cm: 40, backCm: 60 },
    { speciesId: TUNA, cm: 90, never: 'Leave that one alone.', gone: [[{ type: 'flag', flag: 'rubItOut' }]] },
  ],
  smallest: { cm: 10, name: 'Rival', when: [[{ type: 'flag', flag: 'smallest' }]] },
};

/** An errand of the keeper's, by its goal. */
export const errand = (goal: object, more: object = {}) => ({
  id: 'made-up-errand', personId: KEEPER, order: 1, title: 'Made up', offer: 'Would you do something for me?', goal, progressText: 'Do it', done: 'Good. That will do.', reward: { coins: 5 }, ...more,
});

/** The question the tide answers, at the reef. */
export const TIDE_ASK = {
  say: 'What is it doing?',
  ask: {
    answers: [
      { text: 'Coming in', tide: 'rising', reply: 'In it is.', wrong: 'Look at the pile again.' },
      { text: 'Going out', tide: 'falling', reply: 'Out it goes.', wrong: 'Is the wood wet above the water?' },
    ],
    turn: 'It is on the turn. Either will do.',
  },
};

/** The content with these errands of the keeper's in it, and whatever `change` does after. */
export const wharf = (errands: any[] = [], change: (raw: Raw, reef: any, cay: any) => void = () => {}) => madeUp((raw, reef, cay) => {
  raw['people.json'].push({
    id: KEEPER, locationId: REEF, name: 'Keeper', role: 'Made up', glyph: '🧑', meet: 'We have not met.', idle: ['Still here.'], topics: [],
    // Everyone in a legend's regions has something to say of him, and so must someone made up.
    remarks: ['ironjaw', 'the-bishop'].flatMap((id) => ['sign', 'lost', 'landed'].map((what) => ({
      id: `${id}-${what}`, when: [[{ type: 'count', key: `${what}:${id}`, min: 1 }]], scene: 'So I hear.', ...(what === 'lost' ? { unless: [[{ type: 'count', key: `landed:${id}`, min: 1 }]] } : {}),
    }))),
  });
  reef.scene.hotspots = [{ id: 'keeper', kind: 'npc', ref: KEEPER, label: 'Keeper', x: 0.5, y: 0.3, glyph: '🧑' }];
  reef.scene.piles = [{ x: 0.2, y: 0.5, w: 0.04, range: 0.12 }];
  reef.takers = [{ speciesId: CUDA, zones: ['gutter', 'flat'], preyCm: [15, 90], perS: 0.02, warnS: 6, sources }];
  const region = raw['regions.json'].find((r: any) => r.id === REGION);
  region.sizes = [{ speciesId: YELLOWTAIL, minCm: 30, sources }, { speciesId: CLOSED_KIND, minCm: 35, maxCm: 80, sources }];
  region.blackboard = structuredClone(BOARD);
  raw['quests.json'].push(...errands);
  change(raw, reef, cay);
});
