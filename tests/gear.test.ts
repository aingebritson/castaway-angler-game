/**
 * The gear ladder (improvement spec, work package 1): better gear costs more,
 * each tier opens something, the top tiers come in order, and each tier takes
 * longer to earn than the one before.
 */
import { describe, expect, it } from 'vitest';
import { loadContentNode } from '../src/content/loadNode';
import { gearLadderIssues } from '../src/content/ladder';
import { type Ctx, addItem, travel } from '../src/state/actions';
import { buy, stockLocked } from '../src/state/port';
import { newGame } from '../src/state/state';
import { runSim } from '../src/sim/simulate';

const { content } = loadContentNode();
const NOW = Date.parse('2027-03-10T15:00:00Z');
const ctx: Ctx = { content, now: NOW, deviceTz: 'America/Chicago' };

/** A person earns about a third of what the bot does: they walk to the market, re-bait and miss bites (DECISIONS.md entry 18). */
const HUMAN = 0.35;
const CAYES = ['town-pier', 'mangrove-creek', 'patch-reef', 'the-cut', 'the-drop', 'rocky-point', 'lagoon'];

/** Each tier's kit, and the rig and water the player earns it with: the tier below, at the best place it can reach. */
const TIERS = [
  { name: 'deckhand', kit: ['glass-rod', 'mono-line'], earnedOn: 'arrival', spots: ['town-pier'] },
  { name: 'skipper', kit: ['graphite-rod', 'heavy-mono', 'spinning-reel'], earnedOn: 'deckhand', spots: CAYES },
  { name: 'offshore', kit: ['offshore-rod', 'braid-line'], earnedOn: 'skipper', spots: CAYES },
  { name: 'big game', kit: ['big-game-rod', 'big-game-line', 'lever-reel'], earnedOn: 'offshore-live', spots: CAYES },
];

const priceOf = (item: string) => content.shops.tackle.stock.find((e) => e.item === item)!.price;

/** Coins an hour at the best place a rig can reach, averaged over the four times of day and four seasons. */
function bestCoinsPerHour(rigId: string, spots: string[]): number {
  const local = [5.9, 10, 17.9, 22]; // dawn, day, dusk and night in Belize (UTC-6)
  let best = 0;
  for (const locationId of spots) {
    let sum = 0;
    let n = 0;
    for (const month of [0, 3, 6, 9]) for (const h of local) {
      const at = Date.UTC(2027, month, 15) + (h + 6) * 3600e3;
      const r = runSim(content, { locationId, rigId, casts: 300, at, seed: 7 });
      sum += Math.max(0, ...r.zones.filter((z) => z.reachable).map((z) => z.coinsPerHour));
      n++;
    }
    best = Math.max(best, sum / n);
  }
  return best;
}

function bigGameSave() {
  const s = newGame(21, NOW);
  s.flags.launched = true;
  s.flags.hasRod = true;
  s.flags.bigGame = true;
  addItem(s, 'raft', 1);
  travel(s, ctx, 'port-esperanza');
  s.coins = 100_000;
  return s;
}

describe('gear ladder', () => {
  it('holds for every shop: better costs more, one price per item, every rod and line opens something', () => {
    expect(gearLadderIssues(content)).toEqual([]);
  });

  it('catches better gear sold for less', () => {
    const c = structuredClone(content);
    c.shops.tackle.stock.find((e) => e.item === 'big-game-rod')!.price = 100;
    expect(gearLadderIssues(c).join('\n')).toMatch(/big-game-rod is better than offshore-rod/);
  });

  it('catches one item sold at two prices', () => {
    const c = structuredClone(content);
    c.shops['casa-do-pescador'].stock.find((e) => e.item === 'braid-line')!.price += 1;
    expect(gearLadderIssues(c).join('\n')).toMatch(/braid-line costs/);
  });

  it('catches a rod that opens nothing over the one below', () => {
    const c = structuredClone(content);
    const graphite = c.items['graphite-rod'];
    c.items['graphite-plus'] = { ...graphite, id: 'graphite-plus', rod: { ...graphite.rod!, power: graphite.rod!.power + 0.01 } };
    c.shops.tackle.stock.push({ item: 'graphite-plus', price: priceOf('graphite-rod') + 1, once: true });
    expect(gearLadderIssues(c).join('\n')).toMatch(/graphite-plus opens nothing/);
  });

  it('big-game gear waits for the offshore rod, and says why', () => {
    const s = bigGameSave();
    for (const id of ['big-game-rod', 'big-game-line', 'lever-reel']) {
      const entry = content.shops.tackle.stock.find((e) => e.item === id)!;
      expect(entry.requiresFlag).toBe('bigGame');
      expect(entry.lockedNote).toBeTruthy();
      expect(stockLocked(s, entry)).toBe(true);
      buy(s, ctx, 'tackle', id);
      expect(s.inventory[id] ?? 0).toBe(0);
    }
    buy(s, ctx, 'tackle', 'offshore-rod');
    buy(s, ctx, 'tackle', 'big-game-rod');
    expect(s.rig.rod).toBe('big-game-rod');
  });

  it('a save that already owns big-game gear keeps it', () => {
    const s = bigGameSave();
    addItem(s, 'big-game-rod', 1);
    const entry = content.shops.tackle.stock.find((e) => e.item === 'big-game-rod')!;
    expect(s.inventory['big-game-rod']).toBe(1);
    expect(stockLocked(s, entry)).toBe(true); // still shown as owned, never taken away
  });

  it('each tier takes longer to earn than the one before', { timeout: 60_000 }, () => {
    const hours = TIERS.map((t) => {
      const cost = t.kit.reduce((sum, id) => sum + priceOf(id), 0);
      return { tier: t.name, cost, hours: Math.round((100 * cost) / (HUMAN * bestCoinsPerHour(t.earnedOn, t.spots))) / 100 };
    });
    for (let i = 1; i < hours.length; i++) {
      expect(hours[i].hours, JSON.stringify(hours)).toBeGreaterThan(hours[i - 1].hours * 1.05);
    }
  });
});
