/**
 * A place with no water to cast into (decisions entry 149): the painting follows the date and never the bag, and the
 * game says why nobody can fish, and when they can. Alaska's lake is the one built so far: open water from 25 April
 * to 30 November, the ice (with an auger) from 15 December to 20 March, and nothing safe in between.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { assembleContent } from '../src/content/assemble';
import { readContentFiles } from '../src/content/loadNode';
import type { Location } from '../src/content/schema';
import { Engine } from '../src/scenes/engine';
import { backgroundAt } from '../src/sim/water';
import { addItem, has, recordCatch, travel } from '../src/state/actions';
import { acceptQuest, buy, currentQuest, turnIn } from '../src/state/port';
import { type GameState, newGame } from '../src/state/state';
import { Store } from '../src/state/store';
import { closedWater, waterNow, whyNoCast, zoneLock, zonesNow } from '../src/state/travel';
import { content, ctxAt, equip } from './helpers';
import { H, W, audio, stage } from './stage';

/** The paintings the engine asks for, in order. */
const asked = vi.hoisted(() => [] as string[]);
vi.mock('../src/platform/assets', () => ({ assetImage: (id: string) => { if (id.startsWith('scene/')) asked.push(id); return null; }, assetUrl: () => null }));

const LAKE = 'the-lake';
const ICE = 'scene/the-lake-ice';
const OPEN = 'scene/the-lake';

const NEEDS_AUGER = 'The ice is two feet thick. I need an auger to get through it.';
const NEW_ICE_NO_AUGER = "The ice is too thin to stand on yet. It should hold me by the 15th of December, but I'd still need an auger to fish it.";
const NEW_ICE = "It's only new ice, and it won't bear my weight before the 15th of December.";
const SOFT_ICE = "The ice has gone soft, and I'm not walking out on it. There should be open water by the 25th of April.";

/** A moment by Alaska's clock. Its winter time is nine hours behind UTC, its summer time eight. */
const alaska = (date: string, time = '12:00') => {
  const month = Number(date.slice(5, 7));
  const summer = (month > 3 && month < 11) || (month === 3 && Number(date.slice(8)) >= 14);
  return ctxAt(Date.parse(`${date}T${time}:00-0${summer ? 8 : 9}:00`));
};

/** Someone at the lake with a rod in hand, and an auger or not. */
function angler(auger: boolean): GameState {
  const s = equip(newGame(5, Date.parse('2026-12-01T00:00:00Z')), 'alaska-arrival', { bait: 50 });
  Object.assign(s.flags, { launched: true, introSeen: true, tutDone: true, hasRod: true });
  s.locationId = LAKE;
  s.visited[LAKE] = true;
  s.stats.casts = 100;
  if (auger) addItem(s, 'ice-auger', 1);
  return s;
}

const painting = (ctx: ReturnType<typeof ctxAt>, id = LAKE) =>
  backgroundAt(content.locations[id], waterNow(ctx, content.locations[id].regionId), zonesNow(ctx, id).map((z) => z.id));

describe('the lake, by the date and what is in the bag', () => {
  // date, painting, the zone open to someone with an auger and without, and what each is told
  const days: [string, string, string | null, string | null, string | null, string | null][] = [
    ['2026-07-05', OPEN, 'open-water', 'open-water', null, null],
    ['2026-11-30', OPEN, 'open-water', 'open-water', null, null],
    ['2026-12-01', ICE, null, null, NEW_ICE, NEW_ICE_NO_AUGER],
    ['2026-12-05', ICE, null, null, NEW_ICE, NEW_ICE_NO_AUGER],
    ['2026-12-14', ICE, null, null, NEW_ICE, NEW_ICE_NO_AUGER],
    ['2026-12-15', ICE, 'through-ice', null, null, NEEDS_AUGER],
    ['2026-12-26', ICE, 'through-ice', null, null, NEEDS_AUGER],
    ['2027-03-20', ICE, 'through-ice', null, null, NEEDS_AUGER],
    ['2027-03-21', ICE, null, null, SOFT_ICE, SOFT_ICE],
    ['2027-04-05', ICE, null, null, SOFT_ICE, SOFT_ICE],
    ['2027-04-24', ICE, null, null, SOFT_ICE, SOFT_ICE],
    ['2027-04-25', OPEN, 'open-water', 'open-water', null, null],
    ['2027-07-05', OPEN, 'open-water', 'open-water', null, null],
  ];

  it.each(days)('%s', (date, art, withAuger, without, saysWith, saysWithout) => {
    // The first and last minutes of the day, by the lake's clock, are the same day.
    for (const time of ['00:01', '12:00', '23:59']) {
      const ctx = alaska(date, time);
      expect(painting(ctx)).toBe(art);
      for (const [auger, zone, says] of [[true, withAuger, saysWith], [false, without, saysWithout]] as const) {
        const s = angler(auger);
        expect(zonesNow(ctx, LAKE, s).map((z) => z.id)).toEqual(zone ? [zone] : []);
        expect(whyNoCast(s, ctx, LAKE)).toBe(says);
      }
    }
  });

  it('reads the date on the lake’s own clock, not the phone’s', () => {
    // 1 December by UTC, still 30 November at the lake.
    const ctx = ctxAt('2026-12-01T05:00:00Z', 'Europe/London');
    expect(painting(ctx)).toBe(OPEN);
    expect(whyNoCast(angler(false), ctx, LAKE)).toBeNull();
  });

  it('buying the auger in town opens the ice', () => {
    const ctx = alaska('2026-12-26');
    const s = angler(false);
    s.coins = 450;
    travel(s, ctx, 'homer');
    buy(s, ctx, 'spit-tackle', 'ice-auger');
    expect(has(s, 'ice-auger')).toBe(true);
    travel(s, ctx, LAKE);
    expect(zonesNow(ctx, LAKE, s).map((z) => z.id)).toEqual(['through-ice']);
    expect(whyNoCast(s, ctx, LAKE)).toBeNull();
  });
});

describe('every other place', () => {
  const locks = [...new Set(Object.values(content.locations).flatMap((l) => l.zones.flatMap((z) => (z.unlock ?? []).flatMap((u) => (u.type === 'carrying' ? u.items ?? (u.item ? [u.item] : []) : [])))))];

  it('on every day of the year, with nothing and with everything zones ask for: a reason wherever nothing can be cast into, written for that place', () => {
    const dry = new Set<string>();
    for (const all of [false, true]) {
      const s = newGame(3, 0);
      if (all) for (const id of locks) addItem(s, id, 1);
      for (let day = 0; day < 365; day++) {
        const ctx = ctxAt(Date.parse('2027-01-01T20:00:00Z') + day * 86_400_000);
        for (const l of Object.values(content.locations)) {
          const never = !l.zones.some((z) => z.cast);
          const water = zonesNow(ctx, l.id, s).some((z) => z.cast);
          const why = whyNoCast(s, ctx, l.id);
          if (never || water) expect(why).toBeNull();
          else {
            dry.add(l.id);
            expect(why).toBeTruthy();
            expect(why).not.toMatch(/Out of reach|[{}]/);
          }
        }
      }
    }
    expect([...dry]).toEqual([LAKE]);
  });

  it('locked water beside open water gives its own reason: a skiff at Anchor Point, the player’s own or Marlys’s', () => {
    const nearshore = content.locations['anchor-point'].zones.find((z) => z.id === 'nearshore')!;
    const seen = (day: string, items: string[]) => {
      const ctx = alaska(day);
      const s = angler(false);
      for (const i of items) addItem(s, i, 1);
      expect(whyNoCast(s, ctx, 'anchor-point')).toBeNull();
      const why = zoneLock(s, ctx, 'anchor-point', nearshore);
      expect(zonesNow(ctx, 'anchor-point', s).includes(nearshore)).toBe(!why);
      expect(closedWater(s, ctx, 'anchor-point').find((c) => c.zone === nearshore)?.why ?? null).toBe(why);
      return why;
    };
    const why = "I'd need a skiff here to reach the nearshore water.";
    for (const day of ['2026-12-29', '2027-05-10', '2027-08-10']) {
      // A boat with no motor is no help in the surf, and nor is anything from another region.
      for (const items of [[], ['drift-boat'], ['skiff', 'raft']]) expect(seen(day, items), `${day} ${items}`).toBe(why);
      for (const items of [['bay-skiff'], ['marlys-skiff'], ['bay-skiff', 'marlys-skiff']]) expect(seen(day, items), `${day} ${items}`).toBeNull();
    }
  });

  it('Marlys’s last two errands wait until she has lent her skiff, whoever’s skiff has been out there', () => {
    const ctx = alaska('2027-07-19', '10:00');
    const s = angler(false);
    addItem(s, 'bay-skiff', 1);
    travel(s, ctx, 'anchor-point');
    const pink = () => recordCatch(s, ctx, { kind: 'fish', speciesId: 'oncorhynchus-gorbuscha', lengthCm: 50, weightG: 1500, grade: 'average', percentile: 0.5, ratio: 0.3, outcome: 'auto', hookWindowS: 1 }, 'nearshore', 'rod');
    const chain = content.questsByPerson.marlys.map((q) => q.id);
    for (const id of chain.slice(0, 4)) {
      expect(currentQuest(s, ctx.content, 'marlys')?.quest.id).toBe(id);
      expect(has(s, 'marlys-skiff')).toBe(false);
      pink();
      acceptQuest(s, ctx, id);
      s.quests[id].state = 'ready';
      if (id === 'marlys-3') addItem(s, 'mended-seine', 1);
      turnIn(s, ctx, id);
      expect(s.quests[id].state, id).toBe('done');
    }
    expect(has(s, 'marlys-skiff')).toBe(true);
    // Fish from that water before she asked count for nothing; one after does.
    for (const id of chain.slice(4)) {
      expect(currentQuest(s, ctx.content, 'marlys')?.quest.id).toBe(id);
      acceptQuest(s, ctx, id);
      expect(s.quests[id].state, id).toBe('active');
      pink();
      expect(s.quests[id].state, id).toBe('ready');
      turnIn(s, ctx, id);
    }
  });
});

describe('on the screen', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** How long the stand-in toast stays up, in seconds. */
  const UP = 5;

  function at(date: string, s: GameState, place = LAKE, c = content) {
    let now = alaska(date).now;
    s.locationId = place;
    const store = new Store(s, { content: c, now: () => now, deviceTz: 'America/Belize' });
    const screen = stage();
    const listeners: Record<string, (e: unknown) => void> = {};
    screen.canvas.addEventListener = ((type: string, fn: (e: unknown) => void) => { listeners[type] = fn; }) as never;
    const said: string[] = [];
    const engine = new Engine(screen.canvas, store, audio, {
      onPhase: () => {}, showReveal: () => {}, toast: (text) => { said.push(text); return UP * 1000; },
    });
    engine.setLocation(place);
    engine.start();
    return {
      engine, screen, said,
      go: (id: string) => engine.setLocation(id),
      setDate: (d: string) => { now = alaska(d).now; },
      tap: () => listeners.pointerdown({ preventDefault: () => {}, clientX: W / 2, clientY: H / 2, pointerId: 1 }),
    };
  }

  it('paints the season, whatever is in the bag', () => {
    for (const [date, art] of [['2026-12-05', ICE], ['2026-12-26', ICE], ['2027-04-05', ICE], ['2026-07-05', OPEN]]) {
      for (const auger of [true, false]) {
        const p = at(date, angler(auger));
        asked.length = 0;
        p.screen.run(1);
        expect([...new Set(asked)]).toEqual([art]);
      }
    }
  });

  it('a locked zone’s own painting shows to someone who cannot fish it', () => {
    const lake = content.locations[LAKE];
    const scene = { ...lake.scene, background: OPEN, zoneBackgrounds: { 'through-ice': ICE } };
    const p = at('2026-12-26', angler(false), LAKE, { ...content, locations: { ...content.locations, [LAKE]: { ...lake, scene } } });
    asked.length = 0;
    p.screen.run(1);
    expect([...new Set(asked)]).toEqual([ICE]);
  });

  it('changes the painting as the date turns, and opens the water with it', () => {
    const p = at('2027-04-24', angler(false));
    p.screen.run(1);
    p.setDate('2027-04-25');
    p.screen.run(3);
    expect(asked.at(-1)).toBe(OPEN);
    expect(p.engine.fishing).not.toBeNull();
  });

  it('says why once on arriving, and not until the title or the map is out of the way', () => {
    const p = at('2026-12-26', angler(false));
    p.engine.paused = true;
    p.screen.run(3);
    p.tap();
    expect(p.said).toEqual([]);
    p.engine.paused = false;
    p.screen.run(60);
    expect(p.said).toEqual([NEEDS_AUGER]);
    expect(p.engine.fishing).toBeNull();
  });

  it('a tap says it again once it has gone, and however many taps add no second copy', () => {
    const p = at('2027-04-05', angler(true));
    p.screen.run(0.1);
    for (let i = 0; i < 5; i++) p.tap();
    expect(p.said).toEqual([SOFT_ICE]);
    p.screen.run(UP + 1);
    for (let i = 0; i < 5; i++) p.tap();
    expect(p.said).toEqual([SOFT_ICE, SOFT_ICE]);
  });

  it('says it again on coming back another time', () => {
    const p = at('2026-12-26', angler(false));
    p.screen.run(UP + 1);
    p.go('homer');
    p.screen.run(1);
    p.go(LAKE);
    p.screen.run(1);
    expect(p.said).toEqual([NEEDS_AUGER, NEEDS_AUGER]);
  });

  it('says it when the season closes the water under someone standing there', () => {
    const p = at('2026-11-30', angler(true));
    p.screen.run(3);
    expect(p.engine.fishing).not.toBeNull();
    expect(p.said).toEqual([]);
    p.setDate('2026-12-01');
    p.screen.run(3);
    expect(p.engine.fishing).toBeNull();
    expect(p.said).toEqual([NEW_ICE]);
  });

  it('says nothing where there is water to cast into, or where there never is', () => {
    for (const [date, s, place] of [['2026-12-26', angler(true), LAKE], ['2026-07-05', angler(false), LAKE], ['2026-12-26', angler(false), 'anchor-point'], ['2026-12-26', angler(false), 'homer']] as const) {
      const p = at(date, s, place);
      p.screen.run(3);
      if (!p.engine.fishing) p.tap();
      expect(p.said).toEqual([]);
    }
  });
});

describe('the content check', () => {
  /** The errors about the lake once it has been changed. */
  function errors(change: (lake: Location) => void): string[] {
    const files = structuredClone(readContentFiles());
    change((files['locations/alaska.json'] as Location[]).find((l) => l.id === LAKE)!);
    return assembleContent(files).issues.errors.filter((e) => e.includes(LAKE));
  }

  it('passes the lake as it is', () => {
    expect(errors(() => {})).toEqual([]);
  });

  it('wants a reason for every season with nowhere to cast, with its day, and one line that can always be said', () => {
    expect(errors((l) => { delete l.zones[0].closed; })).toEqual([expect.stringContaining('zone open-water: some days there is nowhere to cast')]);
    expect(errors((l) => { l.zones[0].closed = ['Nobody is fishing here today.']; })).toEqual([expect.stringContaining('never says when')]);
    expect(errors((l) => { l.zones[1].closed = l.zones[1].closed!.slice(0, 1); })).toEqual([expect.stringContaining('every line waits')]);
  });

  it('wants a reason for water locked by something to carry', () => {
    expect(errors((l) => { l.zones[1].unlock = [{ type: 'carrying', item: 'ice-auger' }]; })).toEqual([expect.stringContaining('never says why')]);
  });

  it('asks nothing of a place that always has water to cast into', () => {
    expect(errors((l) => { delete l.zones[0].when; delete l.zones[0].closed; delete l.zones[1].closed; })).toEqual([]);
  });
});
