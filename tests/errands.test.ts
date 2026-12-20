/**
 * The Cayes on the conversation engine (improvement spec, work package 6):
 * errands of new shapes (selling, the orders board, a lost fish, a question
 * asked, a kind or a wing for the museum, a fish carried to someone else, a
 * tide), the shop that waits on an errand, Tobias's word of the day (his line,
 * since decisions entry 135), a thing found once, and the counters people notice.
 */
import { describe, expect, it } from 'vitest';
import { arriveInCayes, content, ctxAt } from './helpers';
import { weightFor } from '../src/sim/catch';
import { moonIndex } from '../src/sim/time';
import { type Ctx, type GameEvent, type Reveal, addItem, craft, has, hotspotVisible, keepFish, loseFish, pickup, recordCatch, travel } from '../src/state/actions';
import { legendLost } from '../src/state/legends';
import { BIG_TIDE, dailyWord, fillDaily } from '../src/state/daily';
import { donate, wingSpecies } from '../src/state/museum';
import { acceptQuest, buy, currentQuest, fillOrder, questReady, sellFish, stockLocked, turnIn } from '../src/state/port';
import { type GameState, newGame } from '../src/state/state';
import { ask, lineNow, opening, reportBack, whatsNew } from '../src/state/talk';

const NOW = Date.parse('2027-03-10T15:00:00Z');
const DAY = 86_400_000;
const ctx: Ctx = ctxAt(NOW, 'America/Belize');
const at = (now: number): Ctx => ({ ...ctx, now });

const GRUNT = 'haemulon-plumierii';
const GRAY_SNAPPER = 'lutjanus-griseus';
const BLACK_GROUPER = 'mycteroperca-bonaci';

const arrive = () => arriveInCayes(ctx);

/** Land a fish here, in a zone it lives in, and keep it. */
function land(s: GameState, speciesId: string, lengthCm = content.species[speciesId].lengthCm.common, c: Ctx = ctx): Reveal {
  const sp = content.species[speciesId];
  const occ = content.occurrences.find((o) => o.speciesId === speciesId && o.locationId === s.locationId) ?? content.occurrences.find((o) => o.speciesId === speciesId)!;
  const r = recordCatch(s, c, { kind: 'fish', speciesId, lengthCm, weightG: sp.lengthWeight ? weightFor(sp, lengthCm, null) : 100, grade: 'average', percentile: 0.5, ratio: 0.3, outcome: 'auto', hookWindowS: 1 }, occ.zones[0], 'rod');
  keepFish(s, c, r);
  return r;
}

/** One that got away, of this length. */
function lose(s: GameState, lengthCm: number, grade: 'average' | 'large' = 'large') {
  return loseFish(s, ctx, { kind: 'fish', speciesId: 'caranx-hippos', lengthCm, weightG: 5000, grade, percentile: 0.9, ratio: 0.8, outcome: 'fight', hookWindowS: 1 }, content.locations[s.locationId].zones[0].id, 'snapped');
}

/** The errands before this one, done. */
function upTo(s: GameState, questId: string) {
  const q = content.quests[questId];
  for (const x of content.questsByPerson[q.personId]) if (x.order < q.order) s.quests[x.id] = { state: 'done', progress: 0 };
  acceptQuest(s, ctx, questId);
}

const keys = (events: GameEvent[]) => events.flatMap((e) => (e.type === 'scene' ? [e.scene.key] : []));
const ready = (s: GameState, id: string) => s.quests[id]?.state === 'ready';

describe('errands of new shapes', () => {
  it("Delphine's market day counts only fish sold the day they were caught", () => {
    const s = arrive();
    upTo(s, 'delphine-1');
    travel(s, ctx, 'town-pier');
    for (let i = 0; i < 3; i++) land(s, GRUNT, 25, at(NOW - DAY));
    for (let i = 0; i < 4; i++) land(s, GRUNT, 25);
    travel(s, ctx, 'port-esperanza');
    const coins = s.coins;
    for (const f of s.creel.filter((x) => x.at < NOW)) sellFish(s, ctx, f.uid);
    expect(s.coins).toBeGreaterThan(coins);
    expect(s.creel).toHaveLength(4);
    expect(s.quests['delphine-1'].progress).toBe(0);
    for (const f of [...s.creel]) sellFish(s, ctx, f.uid);
    expect(s.quests['delphine-1'].progress).toBe(4);
    expect(ready(s, 'delphine-1')).toBe(false);
    travel(s, ctx, 'town-pier');
    land(s, GRUNT, 25);
    travel(s, ctx, 'port-esperanza');
    sellFish(s, ctx, s.creel[0].uid);
    expect(ready(s, 'delphine-1')).toBe(true);
  });

  it('chalk and slate: three orders filled from the board', () => {
    const s = arrive();
    upTo(s, 'delphine-2');
    s.orders = { day: 'x', portId: 'port-esperanza', list: [0, 1, 2].map((i) => ({ id: `o${i}`, speciesId: GRUNT, minCm: 20, pay: 10, filled: false })) };
    travel(s, ctx, 'town-pier');
    for (let i = 0; i < 3; i++) land(s, GRUNT, 25);
    travel(s, ctx, 'port-esperanza');
    fillOrder(s, ctx, 'o0');
    fillOrder(s, ctx, 'o1');
    expect(ready(s, 'delphine-2')).toBe(false);
    fillOrder(s, ctx, 'o2');
    expect(ready(s, 'delphine-2')).toBe(true);
  });

  it('the one that got away: a big fish lost off the town pier, and nowhere else', () => {
    const s = arrive();
    upTo(s, 'delphine-4');
    travel(s, ctx, 'patch-reef');
    lose(s, 80);
    expect(ready(s, 'delphine-4')).toBe(false);
    travel(s, ctx, 'town-pier');
    lose(s, 40, 'average');
    expect(ready(s, 'delphine-4')).toBe(false);
    lose(s, 80);
    expect(ready(s, 'delphine-4')).toBe(true);
    // A big one lost is noticed, region by region; a small one is not.
    expect(s.counts.lostBig).toBe(2);
    expect(s.counts['lostBig:belize-cayes']).toBe(2);
  });

  it("the tin: Castillo's errand is met by asking Tobias, who gives it", () => {
    const s = arrive();
    opening(s, ctx, 'tobias');
    upTo(s, 'castillo-5');
    expect(ready(s, 'castillo-5')).toBe(false);
    const events = ask(s, ctx, 'tobias', 'the-tin');
    expect(keys(events)).toEqual(['topic:the-tin']);
    expect(has(s, 'tobacco-tin')).toBe(true);
    expect(ready(s, 'castillo-5')).toBe(true);
    // Asked again, the short answer, and nothing given twice.
    ask(s, ctx, 'tobias', 'the-tin');
    expect(s.inventory['tobacco-tin']).toBe(1);
  });

  it('a topic already asked meets the errand as it is taken', () => {
    const s = arrive();
    opening(s, ctx, 'tobias');
    s.people.tobias.heard.push('topic:the-tin');
    upTo(s, 'castillo-5');
    expect(ready(s, 'castillo-5')).toBe(true);
  });

  it('the cracked jar wants one kind; plain donations do not count', () => {
    const s = arrive();
    upTo(s, 'castillo-2');
    travel(s, ctx, 'town-pier');
    land(s, GRUNT);
    land(s, GRAY_SNAPPER);
    travel(s, ctx, 'port-esperanza');
    donate(s, ctx, GRUNT);
    expect(ready(s, 'castillo-2')).toBe(false);
    donate(s, ctx, GRAY_SNAPPER);
    expect(ready(s, 'castillo-2')).toBe(true);
  });

  it("his room wants kinds from the island, and counts what is already on the shelves", () => {
    const s = arrive();
    const island = wingSpecies(content, 'castaway-island');
    const cayes = wingSpecies(content, 'belize-cayes').filter((id) => !island.includes(id));
    for (const id of cayes.slice(0, 6)) s.guide[id] = { state: 'caught', count: 1, released: 0, cells: {}, rumours: [], obs: {}, donated: true };
    upTo(s, 'castillo-3');
    expect(ready(s, 'castillo-3')).toBe(false);
    delete s.quests['castillo-3'];
    for (const id of island.slice(0, 5)) s.guide[id] = { state: 'caught', count: 1, released: 0, cells: {}, rumours: [], obs: {}, donated: true };
    acceptQuest(s, ctx, 'castillo-3');
    expect(ready(s, 'castillo-3')).toBe(true);
  });
});

describe('Sunday lunch: a fish carried to someone else, and the sloop', () => {
  it('the grouper changes hands at Alvarez’s door, Delphine is told, and the sloop is for sale', () => {
    const s = arrive();
    s.coins = 20_000;
    const shop = Object.values(content.shops).find((x) => x.stock.some((e) => e.item === 'sloop'))!;
    const entry = shop.stock.find((e) => e.item === 'sloop')!;
    expect(stockLocked(s, entry)).toBe(true);
    expect(buy(s, ctx, shop.id, 'sloop').some((e) => e.type === 'toast' && e.text === 'Not for sale.')).toBe(true);

    opening(s, ctx, 'alvarez');
    upTo(s, 'delphine-3');
    travel(s, ctx, 'town-pier');
    land(s, BLACK_GROUPER);
    travel(s, ctx, 'port-esperanza');
    // Carried, not handed in: Delphine cannot take it from the basket.
    expect(questReady(s, content.quests['delphine-3'])).toBe(false);
    expect(turnIn(s, ctx, 'delphine-3')).toEqual([]);

    // His speech about the sloop being his niece's is past once the lunch is in hand.
    s.quests['alvarez-3'] = { state: 'done', progress: 0 };
    const events = opening(s, ctx, 'alvarez');
    // The hand-over plays as his door opens, and only that.
    expect(keys(events)).toEqual(['given:delphine-3']);
    expect(s.creel.some((f) => f.speciesId === BLACK_GROUPER)).toBe(false);
    expect(questReady(s, content.quests['delphine-3'])).toBe(true);
    // Once only.
    expect(keys(opening(s, ctx, 'alvarez'))).not.toContain('given:delphine-3');

    reportBack(s, ctx, 'delphine');
    expect(s.quests['delphine-3'].state).toBe('done');
    expect(stockLocked(s, entry)).toBe(false);
    // Everything he has to say, asked for: the sloop is sold now, and his speech about Lucía is past.
    const later: string[] = [];
    for (let e = whatsNew(s, ctx, 'alvarez'); e.length; e = whatsNew(s, ctx, 'alvarez')) later.push(...keys(e));
    expect(later).toContain('remark:sold-her');
    expect(later).not.toContain('remark:lucia');
    buy(s, ctx, shop.id, 'sloop');
    expect(has(s, 'sloop')).toBe(true);
  });
});

describe('the big tide', () => {
  it('fish at the Cut count only around the new and the full moon', () => {
    const s = arrive();
    upTo(s, 'reyes-2');
    travel(s, ctx, 'the-cut');
    let small = NOW;
    while (BIG_TIDE.includes(moonIndex(small))) small += DAY;
    let big = NOW;
    while (moonIndex(big) !== 4) big += DAY;
    for (let i = 0; i < 3; i++) land(s, GRUNT, 25, at(small));
    expect(s.quests['reyes-2'].progress).toBe(0);
    for (let i = 0; i < 3; i++) land(s, GRUNT, 25, at(big));
    expect(ready(s, 'reyes-2')).toBe(true);
  });
});

describe("Tobias's word of the day", () => {
  const daily = content.people.tobias.daily!;

  it('fills its slots, and gives up on a slot it cannot fill', () => {
    expect(fillDaily('{Fish} at {place}, {moon} moon.', { fish: 'gray snapper', place: 'the Cut', moon: 'full' })).toBe('Gray snapper at the Cut, full moon.');
    expect(fillDaily('{Fish} at {place}.', { moon: 'full' })).toBeNull();
  });

  it('is the same all day for the same save, and is his line from the first visit of the day, with no card', () => {
    const s = arrive();
    expect(dailyWord(s, ctx, 'tobias', daily)).toEqual(dailyWord(s, ctx, 'tobias', daily));
    expect(keys(opening(s, ctx, 'tobias'))[0]).toBe('meet');
    // The meeting's visit keeps an idle line; the word comes with the next.
    expect(s.people.tobias.daily).toBeUndefined();
    expect(keys(opening(s, ctx, 'tobias'))).toEqual([]);
    const today = s.people.tobias.daily!;
    expect(today.line.startsWith(dailyWord(s, ctx, 'tobias', daily)!.beats[0].say!)).toBe(true);
    expect(lineNow(s, ctx, 'tobias').line).toBe(today.line);
    opening(s, at(NOW + 60_000), 'tobias');
    expect(s.people.tobias.daily).toEqual(today);
    expect(keys(opening(s, at(NOW + DAY), 'tobias'))).toEqual([]);
    expect(s.people.tobias.daily!.day).not.toBe(today.day);
    // Not kept with what he has said: there is nothing to read again.
    expect(s.people.tobias.heard.some((k) => k.startsWith('daily:'))).toBe(false);
  });

  it('a rumour it carries is granted as the line is shown, and stamped under it', () => {
    const s = arrive();
    for (const [id, loc] of [[GRUNT, 'town-pier'], [GRAY_SNAPPER, 'town-pier']] as const) {
      travel(s, ctx, loc);
      land(s, id, 30);
    }
    travel(s, ctx, 'port-esperanza');
    opening(s, ctx, 'tobias');
    // The first day after this that his word carries a rumour.
    let day = NOW + DAY;
    while (dailyWord(s, at(day), 'tobias', daily)!.beats.length < 3) day += DAY;
    const word = dailyWord(s, at(day), 'tobias', daily)!.beats;
    const rumour = word[2].rumour!;
    const species = content.rumours[rumour].speciesId;
    expect(s.guide[species]?.rumours ?? []).not.toContain(rumour);
    expect(keys(opening(s, at(day), 'tobias'))).toEqual([]);
    expect(s.guide[species].rumours).toContain(rumour);
    const { line, stamp } = lineNow(s, at(day), 'tobias');
    expect(line).toBe(word.map((b) => b.say).join(' '));
    expect(stamp).toMatch(/^Field guide: /);
    // A plain day: no stamp.
    let plain = day + DAY;
    while (dailyWord(s, at(plain), 'tobias', daily)!.beats.length > 1) plain += DAY;
    opening(s, at(plain), 'tobias');
    expect(lineNow(s, at(plain), 'tobias').stamp).toBeNull();
  });

  it('waits while an errand of his is ready to report, and is set as it is reported', () => {
    const s = arrive();
    opening(s, ctx, 'tobias');
    upTo(s, 'tobias-1');
    s.quests['tobias-1'].state = 'ready';
    opening(s, at(NOW + DAY), 'tobias');
    expect(s.people.tobias.daily).toBeUndefined();
    expect(lineNow(s, at(NOW + DAY), 'tobias').line).toBe(content.people.tobias.ready);
    expect(keys(reportBack(s, at(NOW + DAY), 'tobias'))).toEqual(['done:tobias-1']);
    expect(s.people.tobias.daily).toBeDefined();
    expect(lineNow(s, at(NOW + DAY), 'tobias').line).toBe(s.people.tobias.daily!.line);
  });

  it('names only a kind the player has caught', () => {
    const s = arrive();
    const names = Object.values(content.species).map((sp) => sp.commonName.toLowerCase());
    const lines = Array.from({ length: 60 }, (_, i) => dailyWord(s, at(NOW + i * DAY), 'tobias', daily)!.beats[0].say!.toLowerCase());
    for (const l of lines) expect(names.filter((n) => new RegExp(`\\b${n}\\b`).test(l)), l).toEqual([]);
    travel(s, ctx, 'town-pier');
    land(s, GRUNT, 25);
    const grunt = content.species[GRUNT].commonName.toLowerCase();
    const after = Array.from({ length: 60 }, (_, i) => dailyWord(s, at(NOW + i * DAY), 'tobias', daily)!.beats[0].say!.toLowerCase());
    expect(after.some((l) => l.includes(grunt))).toBe(true);
    for (const l of after) expect(names.filter((n) => n !== grunt && new RegExp(`\\b${n}\\b`).test(l)), l).toEqual([]);
  });
});

describe("Tobias's word of the day, as said", () => {
  it('a rumour comes in its own beat after his opening, and a place reads mid-sentence', () => {
    const s = arrive();
    for (const [id, loc] of [[GRUNT, 'town-pier'], ['albula-vulpes', 'the-cut'], [GRAY_SNAPPER, 'town-pier']] as const) {
      travel(s, ctx, loc);
      land(s, id, 30);
    }
    const daily = content.people.tobias.daily!;
    const words = Array.from({ length: 90 }, (_, i) => dailyWord(s, at(NOW + i * DAY), 'tobias', daily)!.beats);
    const withRumour = words.filter((b) => b.length > 1);
    expect(withRumour.length).toBeGreaterThan(0);
    for (const b of withRumour) {
      expect(b).toHaveLength(3);
      expect(b[1].rumour).toBeUndefined();
      expect(daily.rumour).toContain(b[1].say);
      expect(b[2].say).toBe(content.rumours[b[2].rumour!].text);
    }
    for (const b of words) expect(b[0].say).not.toMatch(/[a-z,] The /);
  });
});

describe('things found once, and what people count', () => {
  it("the schooner's bell shows in the weed once Castillo asks for it, and is found once", () => {
    const s = arrive();
    const bell = Object.values(content.locations).flatMap((l) => l.scene.hotspots).find((h) => h.id === 'ships-bell')!;
    expect(hotspotVisible(s, ctx, bell)).toBe(false);
    upTo(s, 'castillo-4');
    expect(hotspotVisible(s, ctx, bell)).toBe(true);
    const events = pickup(s, ctx, 'ships-bell');
    expect(events.some((e) => e.type === 'gain' && e.itemId === 'ships-bell')).toBe(true);
    expect(s.journal.at(-1)?.text).toBe(content.items['ships-bell'].desc);
    expect(hotspotVisible(s, ctx, bell)).toBe(false);
    expect(pickup(s, ctx, 'ships-bell')).toEqual([]);
    expect(questReady(s, content.quests['castillo-4'])).toBe(true);
  });

  it('a trip counts on coming into a region from another; a catch counts where it was made', () => {
    const s = newGame(11, NOW);
    const start = s.locationId;
    travel(s, ctx, 'port-esperanza');
    travel(s, ctx, 'town-pier');
    expect(s.counts['trip:belize-cayes']).toBe(1);
    land(s, GRUNT, 25);
    land(s, GRUNT, 25);
    expect(s.counts['catch:belize-cayes']).toBe(2);
    travel(s, ctx, start);
    travel(s, ctx, 'port-esperanza');
    expect(s.counts['trip:belize-cayes']).toBe(2);
    expect(s.counts['trip:castaway-island']).toBe(1);
  });
});

describe('the sixth errands (package 11): a gate, something made by hand, a pencil on the list', () => {
  it('Alvarez asks for Lucía’s hook only once Delphine has told him, and only one made while the errand runs counts', () => {
    const s = arrive();
    for (const id of ['alvarez-1', 'alvarez-2', 'alvarez-3', 'alvarez-4', 'alvarez-5']) s.quests[id] = { state: 'done', progress: 0 };
    // Nothing to ask while Lucía's plan is still Delphine's secret.
    expect(currentQuest(s, content, 'alvarez', ctx)).toBeNull();
    expect(currentQuest(s, content, 'alvarez')).toBeNull();
    expect(keys(opening(s, ctx, 'alvarez'))).not.toContain('offer:alvarez-6');
    s.quests['delphine-3'] = { state: 'done', progress: 0 };
    expect(currentQuest(s, content, 'alvarez', ctx)!.quest.id).toBe('alvarez-6');
    // A hook already in the bag is not one made for her.
    addItem(s, 'shell-hook', 1);
    acceptQuest(s, ctx, 'alvarez-6');
    expect(questReady(s, content.quests['alvarez-6'])).toBe(false);
    // Learned on the island (every lesson counts once the raft has sailed); shells from its beach.
    s.recipesKnown.push('shell-hook');
    addItem(s, 'shell', 2);
    craft(s, ctx, 'shell-hook');
    expect(questReady(s, content.quests['alvarez-6'])).toBe(true);
    turnIn(s, ctx, 'alvarez-6');
    expect(s.quests['alvarez-6'].state).toBe('done');
    expect(s.inventory['shell-hook']).toBe(1);
  });

  it('Castillo waits for the player’s pencil under a line of the list: lost or landed, before or after asking', () => {
    const s = arrive();
    upTo(s, 'castillo-6');
    expect(questReady(s, content.quests['castillo-6'])).toBe(false);
    legendLost(s, ctx, 'ironjaw');
    expect(questReady(s, content.quests['castillo-6'])).toBe(true);
    // Already pencilled before she asks: met as soon as it is taken.
    const t = arrive();
    legendLost(t, ctx, 'the-bishop');
    upTo(t, 'castillo-6');
    expect(questReady(t, content.quests['castillo-6'])).toBe(true);
    // A named fish is not on the list.
    const u = arrive();
    upTo(u, 'castillo-6');
    legendLost(u, ctx, 'deacon');
    expect(questReady(u, content.quests['castillo-6'])).toBe(false);
  });
});
