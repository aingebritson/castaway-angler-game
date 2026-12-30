/**
 * The region contract (docs/SPEC.md section 14, from improvement spec 16.1): one run over every region,
 * the three built ones included, so a new region is held to the same standard as the old ones.
 *
 * What a test can count is here. The validator holds the gear ladder, clue routes and conditions; the
 * writing lint holds the house rules; the sim tests in tests/fishing.test.ts run the arrival-variety rule
 * on each region's own `arrival`; the legend test is in tests/legends.test.ts. Errand shapes, roles and
 * the voice test are the writing review's (docs/WRITING.md).
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Legendary, type Person, type Region, type Thought, WATER } from '../src/content/schema';
import { loadContentNode } from '../src/content/loadNode';
import { WRITING_STRICT, lintWriting, personNames, strictErrors } from '../scripts/lib/writing';
import { sunInfo } from '../src/sim/time';
import { castBands, waterLevel, zonesAt } from '../src/sim/water';
import { STAGE_NAMES, nextGoal, stage } from '../src/state/goals';
import { badges } from '../src/state/museum';
import { newGame } from '../src/state/state';
import { landfall } from '../src/state/travel';

const { content } = loadContentNode();
const ROOT = new URL('../', import.meta.url);
const read = (path: string) => (existsSync(new URL(path, ROOT)) ? readFileSync(new URL(path, ROOT), 'utf8') : null);

const LINT = strictErrors(lintWriting(content));
const REGIONS = Object.values(content.regions).sort((a, b) => a.order - b.order);
const NEWEST = REGIONS[REGIONS.length - 1];
/** The museum's curator serves every region's wing, so she is not counted in her town's three to five. */
const CURATOR = 'castillo';

const regionOf = (locationId: string) => content.locations[locationId]?.regionId;
const locationsOf = (r: Region) => Object.values(content.locations).filter((l) => l.regionId === r.id);
const peopleOf = (r: Region) => Object.values(content.people).filter((p) => regionOf(p.locationId) === r.id);
const hasPort = (r: Region) => locationsOf(r).some((l) => l.kind === 'port');
const legendsOf = (r: Region, tier: 'legend' | 'named') =>
  Object.values(content.legendaries).filter((l) => regionOf(l.spawn.locationId) === r.id && (l.tier ?? 'legend') === tier);
const thoughtsOf = (r: Region) => content.thoughts.filter((t) => t.regionId === r.id);
const when = (t: Thought) => JSON.stringify(t.when);
const earlier = (r: Region) => REGIONS.filter((x) => x.order < r.order);

/**
 * Who answers for a region's legend. The island has nobody to talk to: Old Ironjaw is met there and named
 * in the Cayes, so the island and the Cayes count as one for him (decisions entry 96).
 */
function townFor(r: Region): Person[] {
  if (hasPort(r)) return peopleOf(r);
  const next = REGIONS.find((x) => x.order > r.order && hasPort(x));
  return next ? peopleOf(next) : [];
}

/** Every rumour id a page, an errand, a letter, a topic, a daily word or a spoken beat can give. */
function obtainableRumours(): Set<string> {
  const out = new Set<string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k === 'rumour' && typeof x === 'string') out.add(x);
        else if (k === 'rumours' && Array.isArray(x)) x.forEach((id) => typeof id === 'string' && out.add(id));
        else walk(x);
      }
    }
  };
  walk([content.pages, Object.values(content.quests), content.letters, Object.values(content.people), Object.values(content.junk)]);
  return out;
}

/** Hours of night at a place on the 15th of a month, as the game counts night (after dusk, before dawn). */
function nightHours(locationId: string, month: number): number {
  const t0 = Date.UTC(2027, month, 15);
  let tens = 0;
  for (let m = 0; m < 24 * 60; m += 10) if (sunInfo(t0 + m * 60e3, content.locations[locationId], 'UTC', content.balance).phase === 'night') tens++;
  return tens / 6;
}

describe.each(REGIONS.map((r) => [r.name, r] as const))('the region contract: %s', (_name, r) => {
  const people = peopleOf(r);
  const town = people.filter((p) => p.id !== CURATOR);
  const [legend] = legendsOf(r, 'legend') as [Legendary];
  const thoughts = thoughtsOf(r);

  it('story: a brief with the template’s parts, a line on the list, and a way in from the region before', () => {
    const brief = read(`research/${r.id}/story.md`);
    expect(brief, `research/${r.id}/story.md`).not.toBeNull();
    const parts = ['The thread', 'Stage by stage', 'The legend', 'Place on the list', 'Reason in, reason out'];
    if (hasPort(r)) parts.push('The people, and how they connect');
    for (const h of parts) expect(brief!.includes(`\n## ${h}`), `story.md: "## ${h}"`).toBe(true);
    for (const f of ['dossier.md', 'sources.md']) expect(read(`research/${r.id}/${f}`), `research/${r.id}/${f}`).not.toBeNull();
    // The other castaway's list ties every region's legend in.
    expect(legend.list?.line, `${legend.id} on the list`).toBeTruthy();
    // A reason to come: the way in is had in the region before (the newest has no way out yet, entry 101).
    if (r.order > 0) {
      const before = new Set(earlier(r).map((x) => x.id));
      for (const c of r.unlock) {
        if (c.type === 'carrying') {
          const sold = Object.values(content.shops).some((sh) => before.has(regionOf(sh.locationId)) && sh.stock.some((e) => e.item === c.item));
          expect(sold, `${r.id}: ${c.item} is sold in an earlier region`).toBe(true);
        } else expect(c, `${r.id}: the way in`).toEqual({ type: 'flag', flag: 'launched' }); // the island's raft
      }
    }
  });

  it('people: three to five with voice sheets, two long chains, remarks and topics, one companion, one daily word', () => {
    if (!hasPort(r)) {
      // Only the first region may be without people: the castaway is alone, with the other castaway's pages.
      expect(r.order).toBe(0);
      expect(people).toEqual([]);
      expect(content.pages.length).toBeGreaterThanOrEqual(10);
      return;
    }
    expect(town.length).toBeGreaterThanOrEqual(3);
    expect(town.length).toBeLessThanOrEqual(5);
    const sheets = read(`research/${r.id}/people.md`);
    expect(sheets, `research/${r.id}/people.md`).not.toBeNull();
    for (const p of people) {
      expect(sheets!.includes(`\n## ${p.name}\n`), `voice sheet for ${p.name}`).toBe(true);
      expect(p.remarks.length, `${p.id} remarks`).toBeGreaterThanOrEqual(10);
      expect(p.topics.length, `${p.id} topics`).toBeGreaterThanOrEqual(4);
    }
    const chains = people.map((p) => content.questsByPerson[p.id]?.length ?? 0);
    expect(chains.filter((n) => n >= 6).length, `people with six or more errands: ${chains}`).toBeGreaterThanOrEqual(2);
    const riders = new Set(content.companions.filter((c) => regionOf(c.locationId) === r.id).map((c) => c.personId));
    expect([...riders].length, 'companions').toBe(1);
    expect(people.filter((p) => p.daily).length, 'daily words').toBe(1);
  });

  it('legend: one, with the full arc: two routes a clue, three sign kinds, a phased duel, every person’s word when he is landed', () => {
    expect(legendsOf(r, 'legend').length).toBe(1);
    for (const c of legend.clues) {
      expect(c.sourceQuestId, `${legend.id} ${c.dimension}: a person, page, letter or wing`).toBeTruthy();
      expect(legend.signs?.some((s) => s.teaches === c.dimension), `${legend.id} ${c.dimension}: a sign on the water`).toBe(true);
    }
    expect(new Set(legend.signs?.map((s) => s.kind)).size).toBeGreaterThanOrEqual(3);
    expect(legend.fight?.phases?.length ?? 0).toBeGreaterThanOrEqual(2);
    for (const p of townFor(r)) {
      const said = p.remarks.some((m) => JSON.stringify(m.when).includes(`"landed:${legend.id}"`) || /"stage":"landed"/.test(JSON.stringify(m.when)) && JSON.stringify(m.when).includes(`"${legend.id}"`));
      expect(said, `${p.id} has a word when ${legend.id} is landed`).toBe(true);
    }
  });

  it('time of day: nothing needs dawn or dusk, and night only where it is long all year (decisions entry 132)', () => {
    const longNights = (locationId: string, what: string) => {
      for (let m = 0; m < 12; m++) expect(nightHours(locationId, m), `${what}: night at ${locationId} in month ${m}`).toBeGreaterThanOrEqual(6);
    };
    for (const q of Object.values(content.quests).filter((x) => people.some((p) => p.id === x.personId))) {
      const ph = 'phase' in q.goal ? q.goal.phase : undefined;
      expect(ph !== 'dawn' && ph !== 'dusk', `${q.id} needs ${ph}`).toBe(true);
      if (ph === 'night') longNights(('locationId' in q.goal && q.goal.locationId) || content.people[q.personId].locationId, q.id);
    }
    for (const l of [...legendsOf(r, 'legend'), ...legendsOf(r, 'named')]) {
      const ph = l.spawn.phases;
      expect(!ph.length || ph.includes('day') || ph.includes('night'), `${l.id}: best only at dawn or dusk`).toBe(true);
      if (ph.length && !ph.includes('day')) longNights(l.spawn.locationId, l.id);
    }
  });

  it('fishing: every castable zone is at least 0.15 of a cast wide, on every day of the year (decisions entry 133)', () => {
    const thin: string[] = [];
    for (const loc of locationsOf(r)) {
      for (let day = 0; day < 365; day++) {
        const sun = sunInfo(Date.UTC(2027, 0, 1, 12) + day * 86400e3, loc, 'UTC', content.balance);
        const month = sun.local.month;
        const water = waterLevel(content, r.id, month);
        // Where there is a tide, at every state of it (decisions entry 193).
        for (const tide of loc.tide ?? r.tide ? WATER : [null]) for (const b of castBands(zonesAt(loc, water, { phase: 'day', month, water, moon: 0, tide, local: sun.local }))) {
          const w = b.to - b.from;
          const at = `${loc.id} ${b.zone.id}`;
          if (w < 0.15 - 1e-9 && !thin.some((t) => t.startsWith(at))) thin.push(`${at}: ${w.toFixed(2)} wide on day ${day + 1}${tide ? ` at ${tide} tide` : ''}`);
        }
      }
    }
    expect(thin).toEqual([]);
  });

  it('named fish: two or three', () => {
    const named = legendsOf(r, 'named');
    expect(named.length).toBeGreaterThanOrEqual(2);
    expect(named.length).toBeLessThanOrEqual(3);
  });

  it('fishing: a signature of its own, three event kinds, structure in half the castable zones, a taker, an arrival spot', () => {
    expect(REGIONS.filter((x) => x.signature === r.signature).length, 'signature').toBe(1);
    const spots = locationsOf(r).filter((l) => l.kind === 'spot');
    expect(new Set(spots.flatMap((l) => (l.events ?? []).map((e) => e.kind))).size).toBeGreaterThanOrEqual(3);
    const cast = spots.flatMap((l) => l.zones.filter((z) => z.cast !== false));
    expect(cast.filter((z) => z.structure).length * 2).toBeGreaterThanOrEqual(cast.length);
    expect(spots.flatMap((l) => l.takers ?? []).length).toBeGreaterThanOrEqual(1);
    // The arrival spot's variety runs in tests/fishing.test.ts, on this rig.
    expect(regionOf(r.arrival.locationId)).toBe(r.id);
    expect(content.rigs[r.arrival.rig]).toBeTruthy();
  });

  it('gear: the rig it expects on arrival is had in an earlier region', () => {
    if (r.order === 0) return;
    const before = new Set(earlier(r).map((x) => x.id));
    const rig = content.rigs[r.arrival.rig];
    const made = new Set(Object.values(content.recipes).map((x) => x.output.item));
    for (const id of [rig.rod, rig.line, rig.reel, rig.hook].filter((x): x is string => !!x)) {
      const sold = Object.values(content.shops).some((sh) => before.has(regionOf(sh.locationId)) && sh.stock.some((e) => e.item === id));
      expect(sold || made.has(id), `${id}: sold or made before ${r.id}`).toBe(true);
    }
  });

  it('museum: a wing, and every rare fish told of twice', () => {
    expect(content.letters.some((l) => l.id === `wing-${r.id}`), `wing-${r.id}`).toBe(true);
    const rare = new Set(content.occurrences.filter((o) => regionOf(o.locationId) === r.id && (o.rarity === 'rare' || o.rarity === 'epic')).map((o) => o.speciesId));
    const told = obtainableRumours();
    for (const sid of rare) {
      const n = Object.values(content.rumours).filter((x) => x.speciesId === sid && told.has(x.id)).length;
      expect(n, `${sid}: rumours to be had`).toBeGreaterThanOrEqual(2);
    }
  });

  it('thoughts: the arrival, each person met, the legend seen, lost and landed, and leaving', () => {
    expect(thoughts.filter((t) => t.marks === 'arrival').length, 'arrival').toBe(1);
    expect(thoughts.filter((t) => t.marks === 'leaving').length, 'leaving').toBe(1);
    for (const p of town) {
      // A thought that waits on their errands, or one that names them.
      const names = personNames(p.name);
      const met = thoughts.some((t) => when(t).includes(`"${p.id}-`) || t.lines.some((l) => names.some((n) => l.includes(n))));
      expect(met, `a thought on meeting ${p.id}`).toBe(true);
    }
    // The legend's stages: the first sight of each sign, the thought on losing him (story.lost) and the
    // words on the card when he is landed are the castaway's own; a thought of the region may add to them.
    const id = legend.id;
    const story = legend.story;
    expect(legend.signs?.some((g) => g.first?.length) || thoughts.some((t) => when(t).includes(`"id":"${id}","stage":"seen"`)), `${id} seen`).toBe(true);
    expect(!!story?.lost?.length || thoughts.some((t) => when(t).includes(`"lost:${id}"`)), `${id} lost`).toBe(true);
    expect(!!(story?.landed || story?.kept?.length || story?.released?.length) || thoughts.some((t) => when(t).includes(`"landed:${id}"`)), `${id} landed`).toBe(true);
  });

  it('writing: the lint is strict and clean (one run for the whole game: a shared phrase is between two regions as often as within one)', () => {
    expect(WRITING_STRICT).toBe(true);
    expect(LINT).toEqual([]);
  });

  it('the town: before any errand, the castaway’s next goal is this region’s own, and points at its port', () => {
    const port = locationsOf(r).find((l) => l.kind === 'port');
    if (!port) return;
    const s = newGame(1, Date.UTC(2027, 6, 1));
    s.flags.launched = true;
    s.locationId = port.id;
    s.visited[port.id] = true;
    const goal = nextGoal(s, { content, now: Date.UTC(2027, 6, 1), deviceTz: 'America/Belize' });
    expect(r.townGoal, 'Region.townGoal').toBeTruthy();
    expect(goal?.text).toBe(r.townGoal);
    expect(goal?.where).toBe(port.id);
    // No other region's line: each town says it in its own words.
    for (const other of REGIONS) if (other.id !== r.id && other.townGoal) expect(goal?.text).not.toBe(other.townGoal);
  });

  it('the rank: this region’s boats count, by tier', () => {
    const boats = Object.values(content.items).filter((i) => i.boat && (!i.boat.waters || i.boat.waters.includes(r.id)));
    for (const boat of boats) {
      const s = newGame(1, Date.UTC(2027, 6, 1));
      s.flags.launched = true;
      s.inventory = { [boat.id]: 1 };
      const want = boat.boat!.tier >= 2 ? 'Skipper' : boat.boat!.tier >= 1 ? 'Deckhand' : 'Raft';
      expect(STAGE_NAMES[stage(s, content)], boat.id).toBe(want);
    }
  });

  it('badges: this region’s own are earned the way they say', () => {
    for (const b of r.badges ?? []) {
      const s = newGame(1, Date.UTC(2027, 6, 1));
      const got = () => badges(s, content).find((x) => x.id === b.id)!.got;
      expect(got(), `${b.id} before`).toBe(false);
      if (b.sameDay) s.today = { day: 'today', ids: [...b.sameDay] };
      const kinds = new Set(content.occurrences.filter((o) => regionOf(o.locationId) === r.id).map((o) => o.speciesId));
      if (b.everyAnimal) for (const id of kinds) s.guide[id] = { state: 'caught', count: 1, cells: {} } as never;
      expect(got(), `${b.id} after`).toBe(true);
    }
  });
});

it('every badge has its own id', () => {
  const ids = badges(newGame(1, 0), content).map((b) => b.id);
  expect(new Set(ids).size).toBe(ids.length);
});

it('the raft off the first region makes landfall at the next region’s port, in waters the raft can sail', () => {
  const [first, second] = REGIONS;
  const port = landfall(content, first.id);
  expect(port && content.locations[port].kind).toBe('port');
  expect(regionOf(port!)).toBe(second.id);
  expect(content.items.raft.boat?.waters).toContain(second.id);
  expect(landfall(content, NEWEST.id)).toBeNull();
});

it('the newest region is the only one excused a way out', () => {
  // Each region but the newest is the way in to the one after it, checked above as that region's reason to come.
  expect(REGIONS.every((r, i) => r.order === i)).toBe(true);
  // A tripwire for the next region: once it exists, Kachemak Bay owes a reason to go on (the river's was written in Alaska plan step 7).
  expect(NEWEST.id, 'a region was added: give Kachemak Bay its reason to go on in its story brief and a leaving thought, then name the new region here').toBe('alaska');
});
