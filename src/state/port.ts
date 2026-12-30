/**
 * Port rules: the market, shops, the orders board and people's errands.
 * Coins come from the catch and go into gear that opens new water.
 */
import type { Content } from '../content/assemble';

import { fishValue, freshLeftMs, freshMult, freshStep } from '../sim/catch';
import { range, weighted } from '../sim/rng';
import { closedNow } from '../sim/closures';
import { localTime } from '../sim/time';
import { dailySeed } from '../sim/world';
import { type Ctx, type GameEvent, addItem, bump, has, log, questMet, runningQuests, seenNeed, startLimit, sunAt, takeItem } from './actions';
import { checkListGoals } from './legends';
import { checkDonateGoals } from './museum';
import type { GameState, KeptFish, OrderSave } from './state';
import { applyReward, currentQuest, enoughFish, fishFor, hear, sceneText } from './talk';
import type { Quest } from '../content/schema';

export { currentQuest };

const toast = (text: string, glyph?: string, tone: 'good' | 'warn' | 'info' = 'info'): GameEvent => ({ type: 'toast', text, glyph, tone });

function earn(s: GameState, coins: number): void {
  s.coins += coins;
  s.stats.coinsEarned += coins;
}

/** When a kept fish's freshness counts from: its catch, or the grace a save from before freshness gave it. */
export const freshFrom = (f: KeptFish): number => f.freshFrom ?? f.at;

/** Where a fish stands at market (decisions entry 137): `step` 0 while fresh, then each stale step; null once preserved. */
export function freshness(content: Content, f: KeptFish, now: number, cooler: boolean): { step: number; mult: number; leftMs: number } | null {
  if (f.smoked) return null;
  const age = now - freshFrom(f);
  return { step: freshStep(content.balance, age, cooler), mult: freshMult(content.balance, age, cooler), leftMs: freshLeftMs(content.balance, age, cooler) };
}

/** What the market pays for a fish now: full price while fresh, less after, never nothing; a preserved one keeps its price. */
export function fishPrice(content: Content, f: KeptFish, now: number, cooler: boolean): number {
  const fresh = freshness(content, f, now, cooler)?.mult ?? 1;
  return fishValue(content.species[f.speciesId], f.grade, content.balance, !!f.smoked, fresh);
}

/** A fish's price for this player now: a cooler keeps fish fresh a day longer. */
export const priceNow = (s: GameState, ctx: Ctx, f: KeptFish): number => fishPrice(ctx.content, f, ctx.now, has(s, 'cooler'));

/** How a preserved fish is named: by the smokehouse that cured it, or smoked, from the island's rack. */
export function curedWord(content: Content, f: KeptFish): string {
  const h = f.curedAt ? content.locations[f.curedAt]?.scene.hotspots.find((x) => x.cure) : undefined;
  return h?.cure?.made ?? 'Smoked';
}

/** Which region's town the player is in: introductions there follow what happens there. */
const regionOf = (s: GameState, ctx: Ctx) => ctx.content.locations[s.locationId]?.regionId ?? '';

/** The local day at a place, as the orders board and the market count days. */
function dayAt(ctx: Ctx, locationId: string, at: number): string {
  const loc = ctx.content.locations[locationId];
  return localTime(at, !loc || loc.tz === 'device' ? ctx.deviceTz : loc.tz).dayKey;
}

/** Fish sold: errands that want fresh fish sold (and, with `sameDay`, caught that day) count them. */
function onSellQuests(s: GameState, ctx: Ctx, sold: KeptFish[]): void {
  const today = dayAt(ctx, s.locationId, ctx.now);
  for (const { quest } of runningQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'sell') continue;
    const n = sold.filter((f) => !f.smoked && (!g.sameDay || dayAt(ctx, s.locationId, f.at) === today)).length;
    if (n) bump(s, ctx, quest.id, g.count, n);
  }
}

export function sellFish(s: GameState, ctx: Ctx, uid: number): GameEvent[] {
  for (const list of [s.creel, s.larder]) {
    const i = list.findIndex((f) => f.uid === uid);
    if (i < 0) continue;
    const [f] = list.splice(i, 1);
    earn(s, priceNow(s, ctx, f));
    s.flags.sold = true;
    s.flags[`sold:${regionOf(s, ctx)}`] = true;
    onSellQuests(s, ctx, [f]);
    return [{ type: 'sfx', id: 'coin' }];
  }
  return [];
}

export function sellAllFish(s: GameState, ctx: Ctx): GameEvent[] {
  const total = [...s.creel, ...s.larder].reduce((t, f) => t + priceNow(s, ctx, f), 0);
  if (!total) return [toast('Nothing to sell.', '🐟')];
  const n = s.creel.length + s.larder.length;
  const sold = [...s.creel, ...s.larder];
  s.creel = [];
  s.larder = [];
  onSellQuests(s, ctx, sold);
  earn(s, total);
  s.flags.sold = true;
  s.flags[`sold:${regionOf(s, ctx)}`] = true;
  return [{ type: 'sfx', id: 'coin' }, toast(`Sold ${n} fish for ${total} coins.`, '◉', 'good')];
}

/** Things the market will buy: goods and spare materials, never gear. */
export function sellable(s: GameState, content: Content): string[] {
  return Object.keys(s.inventory).filter((id) => {
    const it = content.items[id];
    return s.inventory[id] > 0 && it?.value != null && it.value > 0 && (it.kind === 'goods' || it.kind === 'material');
  });
}

export function sellItem(s: GameState, ctx: Ctx, itemId: string, qty: number): GameEvent[] {
  const it = ctx.content.items[itemId];
  const n = Math.min(qty, s.inventory[itemId] ?? 0);
  if (!it?.value || n <= 0) return [];
  takeItem(s, itemId, n);
  earn(s, it.value * n);
  return [{ type: 'sfx', id: 'coin' }];
}

/** A stock entry the player can see but not yet buy: it waits on gear they do not own, or on an errand. */
export function stockLocked(s: GameState, entry: { requiresItem?: string; requiresQuest?: string }): boolean {
  if (entry.requiresQuest && s.quests[entry.requiresQuest]?.state !== 'done') return true;
  return !!entry.requiresItem && !has(s, entry.requiresItem) && !s.everHeld[entry.requiresItem];
}

export function buy(s: GameState, ctx: Ctx, shopId: string, itemId: string, qty = 1): GameEvent[] {
  const entry = ctx.content.shops[shopId]?.stock.find((e) => e.item === itemId);
  if (!entry || (entry.requiresFlag && !s.flags[entry.requiresFlag])) return [];
  if (entry.once && has(s, itemId)) return [toast('You already own one.', '✋')];
  if (stockLocked(s, entry)) return [toast(entry.requiresItem && !has(s, entry.requiresItem) ? `Not until you own the ${ctx.content.items[entry.requiresItem].name.toLowerCase()}.` : 'Not for sale.', '✋', 'warn')];
  const cost = entry.price * qty;
  if (s.coins < cost) return [toast(`Not enough coins. It costs ${cost}.`, '◉', 'warn')];
  s.coins -= cost;
  const it = ctx.content.items[itemId];
  const first = !s.everHeld[itemId];
  addItem(s, itemId, qty);
  // put new gear straight on the rig when it is a plain upgrade
  const cur = (slot: 'rod' | 'line' | 'reel') => (s.rig[slot] ? ctx.content.items[s.rig[slot]!] : null);
  if (it.rod && (cur('rod')?.rod?.tier ?? -1) < it.rod.tier) s.rig.rod = itemId;
  if (it.line && (cur('line')?.line?.strength ?? -1) < it.line.strength) s.rig.line = itemId;
  if (it.reel && !cur('reel')) s.rig.reel = itemId;
  if (it.hook && (!s.rig.hook || !has(s, s.rig.hook))) s.rig.hook = itemId;
  if (it.bait && (!s.rig.bait || !has(s, s.rig.bait))) s.rig.bait = itemId;
  if (it.lure && (!s.rig.lure || !has(s, s.rig.lure))) s.rig.lure = itemId;
  // A shop's float or sinker goes straight on when it beats the one on the line (decisions entry 137).
  const tackle = (slot: 'float' | 'sinker') => (s.rig[slot] && has(s, s.rig[slot]!) ? ctx.content.items[s.rig[slot]!] : null);
  if (it.float && (tackle('float')?.float?.windowBonus ?? -1) < it.float.windowBonus) s.rig.float = itemId;
  if (it.sinker && (tackle('sinker')?.sinker?.rangeBonus ?? -1) < it.sinker.rangeBonus) s.rig.sinker = itemId;
  if (first && it.boat) log(s, ctx, 'story', `Bought the ${it.name.toLowerCase()}. ${it.desc}`);
  else if (first && (it.rod || it.line || it.reel)) log(s, ctx, 'craft', `Bought a ${it.name.toLowerCase()}. ${it.desc}`);
  return [{ type: 'sfx', id: 'coin' }, { type: 'gain', itemId, qty }];
}

// ---------- orders board ----------

/** Today's orders at a port: a few requests that pay two to three times market price. */
export function ensureOrders(s: GameState, ctx: Ctx, portId: string): OrderSave[] {
  const port = ctx.content.locations[portId];
  const today = localTime(ctx.now, port.tz === 'device' ? ctx.deviceTz : port.tz);
  const day = today.dayKey;
  if (s.orders && s.orders.day === day && s.orders.portId === portId) return s.orders.list;
  const rng = dailySeed(s.seed, portId, day);
  const b = ctx.content.balance;
  const seen = new Set<string>();
  const pool = ctx.content.occurrences.filter((o) => {
    const sp = ctx.content.species[o.speciesId];
    if (ctx.content.locations[o.locationId]?.regionId !== port.regionId) return false;
    if (!sp || sp.conservation.releaseOnly || sp.baseValue < 4 || sp.gathersAs || o.rarity === 'epic') return false;
    if (o.minGear?.rodTier != null && o.minGear.rodTier > 3) return false;
    if (closedNow(ctx.content, port.regionId, sp.id, today)) return false; // nobody orders what nobody may take
    if (seen.has(o.speciesId)) return false;
    seen.add(o.speciesId);
    return true;
  });
  const list: OrderSave[] = [];
  for (let i = 0; i < b.economy.ordersPerDay && pool.length; i++) {
    const o = weighted(rng, pool, (x) => (x.rarity === 'rare' ? 1 : 3));
    if (!o) break;
    pool.splice(pool.indexOf(o), 1);
    const sp = ctx.content.species[o.speciesId];
    const minCm = Math.round(sp.lengthCm.common * range(rng, 0.8, 1.1));
    const pay = Math.round(sp.baseValue * range(rng, b.economy.orderMult[0], b.economy.orderMult[1]) * Math.pow(minCm / sp.lengthCm.common, 1.5)) + 5;
    list.push({ id: `${day}-${i}`, speciesId: sp.id, minCm, pay, filled: false });
  }
  s.orders = { day, portId, list };
  return list;
}

export function orderMatch(s: GameState, o: OrderSave): KeptFish | undefined {
  return s.creel.filter((f) => f.speciesId === o.speciesId && f.lengthCm >= o.minCm).sort((a, b) => a.lengthCm - b.lengthCm)[0];
}

export function fillOrder(s: GameState, ctx: Ctx, orderId: string): GameEvent[] {
  const o = s.orders?.list.find((x) => x.id === orderId);
  if (!o || o.filled) return [];
  const f = orderMatch(s, o);
  if (!f) return [toast('Nothing in the basket fits that order.', '📋', 'warn')];
  s.creel = s.creel.filter((x) => x.uid !== f.uid);
  o.filled = true;
  earn(s, o.pay);
  s.flags.filledOrder = true;
  s.flags[`filledOrder:${regionOf(s, ctx)}`] = true;
  for (const { quest } of runningQuests(s, ctx)) if (quest.goal.type === 'orders') bump(s, ctx, quest.id, quest.goal.count);
  return [{ type: 'sfx', id: 'coin' }, toast(`Order filled: ${o.pay} coins.`, '◉', 'good')];
}

// ---------- people and errands ----------

export function goalCount(q: Quest): number {
  const g = q.goal;
  if (g.type === 'slam') return g.speciesIds.length;
  if (g.type === 'catch' && g.eachBait) return g.eachBait.length;
  if (g.type === 'deliverFish' && g.kg) return 1;
  if (g.type === 'catch' && g.limit) return g.limit;
  if ((g.type === 'catch' || g.type === 'catchAny') && g.apart) return 2;
  if (g.type === 'seen') return seenNeed(g);
  if (g.type === 'visit') return g.stay ?? 1;
  return 'count' in g ? g.count : 'qty' in g ? g.qty : 1;
}

/** How far along an errand is, for "2 of 3": what was kept yesterday is no part of today's limit, and one over it is none at all. */
export function goalProgress(s: GameState, ctx: Ctx, q: Quest): number {
  const save = s.quests[q.id];
  if (!save) return 0;
  const n = goalCount(q);
  if (q.goal.type === 'catch' && q.goal.limit && save.state === 'active') {
    const today = sunAt(ctx, q.goal.locationId ?? ctx.content.people[q.personId].locationId).local.dayKey;
    return save.day !== today || save.progress > n ? 0 : save.progress;
  }
  return Math.min(save.progress, n);
}

function deliverable(s: GameState, q: Quest, ctx?: Ctx): KeptFish[] {
  return q.goal.type === 'deliverFish' ? fishFor(s, q.goal, ctx) : [];
}

/** Can this errand be handed in right now? What a fish is worth goes by the clock, so one that asks for a cheap fish needs the context. */
export function questReady(s: GameState, q: Quest, ctx?: Ctx): boolean {
  const save = s.quests[q.id];
  if (!save || save.state === 'done') return false;
  const g = q.goal;
  // Made by hand while the errand ran, and still in the bag to hand over.
  if (g.type === 'craft') return save.state === 'ready' && (s.inventory[g.item] ?? 0) >= g.qty;
  if (save.state === 'ready') return true;
  if (g.type === 'have') return has(s, g.item) || !!s.everHeld[g.item];
  if (g.type === 'deliver') return (s.inventory[g.item] ?? 0) >= g.qty;
  if (g.type === 'pay') return s.coins >= g.coins;
  // A fish for someone else is handed over at their door; the errand is ready once it has been.
  if (g.type === 'deliverFish') return !g.to && enoughFish(g, deliverable(s, q, ctx));
  return false;
}

export function acceptQuest(s: GameState, ctx: Ctx, questId: string): GameEvent[] {
  const q = ctx.content.quests[questId];
  if (!q || s.quests[questId]) return [];
  s.quests[questId] = { state: 'active', progress: 0, since: ctx.now };
  log(s, ctx, 'quest', `${ctx.content.people[q.personId].name}: “${q.title}”. ${q.progressText}.`);
  // Goals met by what is already so: the museum's shelves, a topic already asked.
  checkDonateGoals(s, ctx);
  checkListGoals(s, ctx);
  startLimit(s, ctx, q.id);
  const g = q.goal;
  if (g.type === 'heard' && s.people[g.personId]?.heard.includes(`topic:${g.topic}`)) questMet(s, ctx, q.id);
  if (g.type === 'legend' && (s.legends?.[g.id]?.landed ?? 0) > 0) questMet(s, ctx, q.id);
  return [{ type: 'sfx', id: 'page' }];
}

export function turnIn(s: GameState, ctx: Ctx, questId: string): GameEvent[] {
  const q = ctx.content.quests[questId];
  if (!q || !questReady(s, q, ctx)) return [];
  const g = q.goal;
  if (g.type === 'deliver' || g.type === 'craft') takeItem(s, g.item, g.qty);
  if (g.type === 'pay') s.coins -= g.coins;
  if (g.type === 'deliverFish' && !g.to && !g.giveBack) {
    const give = new Set(deliverable(s, q, ctx).map((f) => f.uid));
    s.creel = s.creel.filter((f) => !give.has(f.uid));
    s.larder = s.larder.filter((f) => !give.has(f.uid));
  }
  s.quests[questId] = { ...s.quests[questId], state: 'done' };
  const who = ctx.content.people[q.personId].name;
  // The rumours and clues are said in the scene that closes the errand, and stamped as they are said.
  const events: GameEvent[] = [{ type: 'sfx', id: 'discover' }, ...applyReward(s, ctx, q.reward, who)];
  log(s, ctx, 'quest', `“${q.title}” done. ${who}: “${sceneText(q.done.filter((b) => !b.rumour && !b.clue))}”`);
  return [hear(s, ctx, q.personId, `done:${q.id}`, q.done), ...events];
}
