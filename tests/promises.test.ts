/**
 * Making the promises pay, piece 1 (decisions entry 137): junk off the island nets finds rather than island
 * materials, a fish's price falls after the day it is caught, a cooler keeps it fresh a day longer, each town
 * has a smokehouse that cures its own way, and each tackle shop sells a float and a sinker of its own.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arriveInCayes, content, ctxAt } from './helpers';
import { type Ctx, addItem, hotspotVisible, keepFish, rackAdd, rackAt, rackCollect, rackHere, rackReady, recordCatch, travel } from '../src/state/actions';
import { buy, curedWord, fishPrice, freshness, priceNow, sellFish } from '../src/state/port';
import { type GameState, type KeptFish, migrate } from '../src/state/state';
import { fishValue, freshLeftMs, freshMult, freshStep, weightFor } from '../src/sim/catch';
import { junkValue, runSim } from '../src/sim/simulate';

const H = 3_600_000;
const NOW = Date.parse('2027-03-10T15:00:00Z');
const ctx: Ctx = ctxAt(NOW);
const b = content.balance;
const fr = b.economy.freshness;

/** A gray snapper kept in the Cayes at this moment. */
function keepSnapper(s: GameState, at: Ctx, lengthCm = 32): KeptFish {
  const sp = content.species['lutjanus-griseus'];
  const r = recordCatch(s, at, { kind: 'fish', speciesId: sp.id, lengthCm, weightG: weightFor(sp, lengthCm, null), grade: 'average', percentile: 0.5, ratio: 0.5, outcome: 'fight', hookWindowS: 1 }, 'pilings', 'rod');
  keepFish(s, at, r);
  return s.creel[s.creel.length - 1];
}

const later = (h: number): Ctx => ctxAt(NOW + h * H);
const fullPrice = (f: KeptFish) => fishValue(content.species[f.speciesId], f.grade, b);

describe('the price by age', () => {
  it('pays in full for a day, then 60%, then 40% for good, and never nothing', () => {
    expect(fr).toEqual({ freshHours: 24, coolerHours: 24, stepHours: 24, stale: [0.6, 0.4] });
    expect(freshMult(b, 0, false)).toBe(1);
    expect(freshMult(b, 23.9 * H, false)).toBe(1);
    expect(freshMult(b, 24 * H, false)).toBe(0.6);
    expect(freshMult(b, 47.9 * H, false)).toBe(0.6);
    expect(freshMult(b, 48 * H, false)).toBe(0.4);
    expect(freshMult(b, 30 * 24 * H, false)).toBe(0.4);
    expect(freshStep(b, 0, false)).toBe(0);
    expect(freshStep(b, 30 * 24 * H, false)).toBe(fr.stale.length);
    expect(freshLeftMs(b, 20 * H, false)).toBe(4 * H);
    expect(freshLeftMs(b, 30 * H, false)).toBe(0);
  });

  it('a cooler keeps a fish fresh a day longer', () => {
    expect(freshMult(b, 47.9 * H, true)).toBe(1);
    expect(freshMult(b, 48 * H, true)).toBe(0.6);
    expect(freshMult(b, 72 * H, true)).toBe(0.4);
    expect(freshLeftMs(b, 20 * H, true)).toBe(28 * H);
  });

  it('the market pays what a fish is worth for its age, and for a cooler', () => {
    const s = arriveInCayes(ctx);
    const f = keepSnapper(s, ctx, 40);
    const full = fullPrice(f);
    expect(priceNow(s, ctx, f)).toBe(full);
    expect(priceNow(s, later(30), f)).toBe(Math.round(full * 0.6));
    expect(priceNow(s, later(60), f)).toBe(Math.round(full * 0.4));
    addItem(s, 'cooler', 1);
    expect(priceNow(s, later(30), f)).toBe(full);
    expect(priceNow(s, later(60), f)).toBe(Math.round(full * 0.6));
    // Selling pays the aged price.
    s.inventory.cooler = 0;
    sellFish(s, later(30), f.uid);
    expect(s.coins).toBe(Math.round(full * 0.6));
  });

  it('a fish is worth at least a coin, however old', () => {
    const s = arriveInCayes(ctx);
    const f = keepSnapper(s, ctx, 12);
    expect(fishPrice(content, { ...f, grade: 'small' }, NOW + 400 * 24 * H, false)).toBeGreaterThanOrEqual(1);
  });

  it('preserved fish keep their price', () => {
    const s = arriveInCayes(ctx);
    const f = keepSnapper(s, ctx, 40);
    const smoked = { ...f, smoked: true };
    const price = fishValue(content.species[f.speciesId], f.grade, b, true);
    expect(fishPrice(content, smoked, NOW, false)).toBe(price);
    expect(fishPrice(content, smoked, NOW + 90 * 24 * H, false)).toBe(price);
    expect(freshness(content, smoked, NOW, false)).toBeNull();
  });
});

describe('fish already kept when freshness began: a grace period', () => {
  const DIR = new URL('./fixtures/saves/', import.meta.url);
  /** Freshness began with save version 8: only a save from before it holds fish that need the grace. */
  const BEGAN = 8;
  /** The save as it was written, decoded but not migrated. */
  function raw(file: string): Record<string, unknown> {
    const text = readFileSync(new URL(file, DIR), 'utf8').trim();
    if (!file.endsWith('.txt')) return JSON.parse(text);
    const bin = atob(text.slice(4));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
  }
  const FILES = readdirSync(DIR).filter((f) => (f.endsWith('.json') || f.endsWith('.txt')) && (raw(f).v as number) < BEGAN).sort();

  it('the phone save is among the fixtures', () => {
    expect(FILES).toContain('v7-phone-rio-negro.txt');
  });

  describe.each(FILES)('%s', (file) => {
    it('a fish caught days before the update sells at full price on the first load, and ages from then', () => {
      const r = raw(file);
      const old: KeptFish = { uid: 999_001, speciesId: 'lutjanus-griseus', lengthCm: 40, weightG: 900, grade: 'average', at: NOW - 5 * 24 * H, locationId: 'town-pier' };
      (r.creel as KeptFish[]).push(old);
      (r.larder as KeptFish[] | undefined)?.push({ ...old, uid: 999_002, smoked: true });
      const s = migrate(r, NOW);
      const cooler = (s.inventory.cooler ?? 0) > 0;
      const full = fullPrice(old);
      // Every fresh fish the save held counts from the first load; preserved ones need no grace.
      for (const f of s.creel) expect(f.freshFrom).toBe(NOW);
      for (const f of s.larder) if (f.smoked) expect(f.freshFrom).toBeUndefined();
      const f = s.creel.find((x) => x.uid === old.uid)!;
      expect(fishPrice(content, f, NOW, cooler)).toBe(full);
      const freshFor = fr.freshHours + (cooler ? fr.coolerHours : 0);
      expect(fishPrice(content, f, NOW + (freshFor - 1) * H, cooler)).toBe(full);
      expect(fishPrice(content, f, NOW + (freshFor + 1) * H, cooler)).toBe(Math.round(full * fr.stale[0]));
      // A fish caught after the update ages from its catch; loading again gives no second grace.
      const fresh = { ...old, uid: 999_003, at: NOW + 3 * 24 * H, freshFrom: undefined };
      s.creel.push(fresh);
      const again = migrate(structuredClone(s), NOW + 10 * 24 * H);
      expect(again.creel.find((x) => x.uid === fresh.uid)!.freshFrom).toBeUndefined();
      expect(again.creel.find((x) => x.uid === old.uid)!.freshFrom).toBe(NOW);
    });

    it('a fish on the rack hangs on the island’s', () => {
      const r = raw(file);
      r.rack = [{ fish: { uid: 999_004, speciesId: 'lutjanus-griseus', lengthCm: 30, weightG: 500, grade: 'average', at: NOW, locationId: 'rocky-point' }, startedAt: NOW }];
      const s = migrate(r, NOW);
      expect(s.rack.map((x) => x.at)).toEqual(['camp']);
      expect(rackAt(content, 'camp')).not.toBeNull();
    });
  });
});

describe('a smokehouse in each town', () => {
  const towns = Object.values(content.locations).filter((l) => l.scene.hotspots.some((h) => h.cure));

  it('every town has one, and each cures its own way', () => {
    // A region with a town goal has a town; each town has one smokehouse, and no two cure alike.
    const regions = Object.values(content.regions).filter((r) => r.townGoal);
    for (const r of regions) expect(towns.filter((l) => l.regionId === r.id), r.id).toHaveLength(1);
    const words = towns.map((l) => l.scene.hotspots.find((h) => h.cure)!.cure!.made);
    expect(new Set(words).size).toBe(towns.length);
    for (const l of towns) {
      const h = l.scene.hotspots.find((x) => x.cure)!;
      expect(h.station).toBe('cure');
      expect(h.cure!.sources?.length).toBeGreaterThan(0);
    }
  });

  it('in the Cayes, opens once Delphine has taught you to sell fish the day they are caught', () => {
    const s = arriveInCayes(ctx);
    const hs = content.locations['port-esperanza'].scene.hotspots.find((h) => h.cure)!;
    s.flags.sold = true;
    expect(hotspotVisible(s, ctx, hs)).toBe(false);
    s.quests['delphine-1'] = { state: 'done', progress: 5 };
    expect(hotspotVisible(s, ctx, hs)).toBe(true);
  });

  it.each(towns.map((l) => l.id))('%s: fish go in, wait, and come out preserved at a price that never falls', (townId) => {
    const s = arriveInCayes(ctx);
    const town = content.locations[townId];
    s.visited[townId] = true;
    s.locationId = townId;
    const cure = town.scene.hotspots.find((h) => h.cure)!.cure!;
    const slots = b.smokehouse.slots;
    const fish = Array.from({ length: slots + 1 }, () => keepSnapper(s, ctx, 40));
    for (const f of fish) rackAdd(s, ctx, f.uid);
    expect(rackHere(s)).toHaveLength(slots);
    expect(s.creel).toHaveLength(1);
    expect(s.rack.every((r) => r.at === townId)).toBe(true);
    // Not ready before its hours are up.
    const early = later(b.smokehouse.hours - 0.1);
    expect(s.rack.some((r) => rackReady(r, early))).toBe(false);
    rackCollect(s, early);
    expect(rackHere(s)).toHaveLength(slots);
    // Elsewhere, they wait where they hang.
    const done = later(b.smokehouse.hours);
    s.locationId = 'town-pier';
    rackCollect(s, done);
    expect(s.rack).toHaveLength(slots);
    s.locationId = townId;
    rackCollect(s, done);
    expect(s.rack).toHaveLength(0);
    expect(s.larder).toHaveLength(slots);
    for (const f of s.larder) {
      expect(f.smoked).toBe(true);
      expect(f.curedAt).toBe(townId);
      expect(curedWord(content, f)).toBe(cure.made);
      expect(priceNow(s, later(90 * 24), f)).toBe(fishValue(content.species[f.speciesId], f.grade, b, true));
    }
  });

  it('takes no clams, and the island’s rack still needs building and smokes in minutes', () => {
    const s = arriveInCayes(ctx);
    s.locationId = 'port-esperanza';
    const clam = Object.values(content.species).find((sp) => sp.kind === 'mollusc')!;
    s.creel.push({ uid: 77, speciesId: clam.id, lengthCm: 8, weightG: 60, grade: 'average', at: NOW, locationId: 'town-pier' });
    rackAdd(s, ctx, 77);
    expect(s.rack).toHaveLength(0);

    s.locationId = 'camp';
    const f = keepSnapper(s, ctx);
    expect(rackAdd(s, ctx, f.uid).some((e) => e.type === 'toast' && e.tone === 'warn')).toBe(true);
    addItem(s, 'drying-rack', 1);
    rackAdd(s, ctx, f.uid);
    expect(s.rack).toEqual([expect.objectContaining({ at: 'camp' })]);
    expect(rackReady(s.rack[0], later(b.camp.smokeMin / 60))).toBe(true);
    rackCollect(s, later(1));
    expect(s.larder[0].curedAt).toBeUndefined();
    expect(curedWord(content, s.larder[0])).toBe('Smoked');
  });
});

describe('junk off the island', () => {
  const regions = Object.values(content.regions).sort((a, c) => a.order - c.order);
  const island = regions[0].id;
  const tablesOff = new Set(Object.values(content.locations).filter((l) => l.regionId !== island).flatMap((l) => l.zones.map((z) => z.junkTable)));
  const tablesOn = new Set(Object.values(content.locations).filter((l) => l.regionId === island).flatMap((l) => l.zones.map((z) => z.junkTable)));

  it('nets no island materials: crafting stays the island’s', () => {
    for (const id of tablesOff) {
      expect(tablesOn.has(id), `${id} is shared with the island`).toBe(false);
      for (const e of content.junk[id].entries) {
        const it = content.items[e.item];
        expect(it.kind, `${id}: ${e.item}`).not.toBe('material');
        // A crate breaks into the island's wrack: rope, planks and canvas.
        expect(e.item, id).not.toBe('crate');
      }
    }
  });

  it('nets finds worth having: things the market buys, bottles, or lost tackle', () => {
    for (const id of tablesOff) {
      for (const e of content.junk[id].entries) {
        const it = content.items[e.item];
        const sells = it.kind === 'goods' && (it.value ?? 0) > 0;
        expect(sells || e.item === 'message-bottle' || !!it.lure, `${id}: ${e.item}`).toBe(true);
      }
    }
  });

  it('the sim values junk as the market would', () => {
    expect(junkValue(content, 'message-bottle')).toBe(content.items['sea-glass'].value);
    expect(junkValue(content, 'spoon')).toBe(0);
    expect(junkValue(content, 'bh-cent')).toBe(content.items['bh-cent'].value);
    expect(junkValue(content, 'crate')).toBeGreaterThan(0);
    const r = runSim(content, { locationId: 'town-pier', rigId: 'arrival', casts: 3000, at: NOW, seed: 1 });
    expect(r.zones.some((z) => z.junkCoinsPerHour > 0)).toBe(true);
  });
});

describe('a float and a sinker in each tackle shop', () => {
  const made = (slot: 'float' | 'sinker') => content.recipes && Object.values(content.recipes).map((r) => content.items[r.output.item]).filter((it) => it[slot]);
  const bestMadeFloat = Math.max(...made('float').map((it) => it.float!.windowBonus));
  const bestMadeSinker = Math.max(...made('sinker').map((it) => it.sinker!.rangeBonus));
  const regions = Object.values(content.regions).filter((r) => r.townGoal);

  it.each(regions.map((r) => r.id))('%s sells its own, a little better than the island’s, cheap, with its own colour on the water', (regionId) => {
    const shops = Object.values(content.locations).filter((l) => l.regionId === regionId).flatMap((l) => l.scene.hotspots).filter((h) => h.kind === 'shop').map((h) => content.shops[h.ref!]);
    const stock = shops.flatMap((sh) => sh.stock);
    const floats = stock.filter((e) => content.items[e.item].float);
    const sinkers = stock.filter((e) => content.items[e.item].sinker && content.items[e.item].sinker!.rangeBonus > bestMadeSinker);
    expect(floats.length).toBeGreaterThan(0);
    expect(sinkers.length).toBeGreaterThan(0);
    for (const e of [...floats, ...sinkers]) expect(e.price).toBeLessThanOrEqual(30);
    for (const e of floats) {
      const it = content.items[e.item];
      expect(it.float!.windowBonus).toBeGreaterThan(bestMadeFloat);
      expect(it.float!.windowBonus).toBeLessThanOrEqual(bestMadeFloat + 0.2);
      expect(it.tint).toBeDefined();
    }
  });

  it('every float has a colour of its own', () => {
    const tints = Object.values(content.items).filter((it) => it.float).map((it) => JSON.stringify(it.tint));
    expect(new Set(tints).size).toBe(tints.length);
  });

  it('buying one puts it on the line when it beats what is there', () => {
    const s = arriveInCayes(ctx);
    for (const id of ['coconut-float', 'stone-sinker']) addItem(s, id, 1);
    s.rig = { ...s.rig, float: 'coconut-float', sinker: 'stone-sinker' };
    s.coins = 100;
    buy(s, ctx, 'tackle', 'cork-float');
    buy(s, ctx, 'tackle', 'split-shot');
    expect(s.rig.float).toBe('cork-float');
    expect(s.rig.sinker).toBe('split-shot');
    travel(s, ctx, 'town-pier');
    expect(s.rig.float).toBe('cork-float');
  });
});
