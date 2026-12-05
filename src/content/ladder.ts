/**
 * The gear ladder (improvement spec, work package 1). Shop gear must be worth
 * buying in order: better gear costs more, one item costs the same wherever it
 * is sold, and every rod and line tier opens something the tier below cannot.
 * Pure: run by the content validator and by the tests.
 */
import { fishPull, weightFor } from '../sim/catch';
import type { Content } from './assemble';
import type { Item } from './schema';

type Slot = 'rod' | 'line' | 'reel' | 'hook';
const SLOTS: Slot[] = ['rod', 'line', 'reel', 'hook'];

/** How good a piece of gear is, for ordering within its slot. Compared as a tuple, first value first. */
export function gearStat(it: Item, slot: Slot): number[] {
  if (slot === 'rod') return [it.rod!.power, it.rod!.range];
  if (slot === 'line') return [it.line!.strength];
  if (slot === 'reel') return [it.reel!.capacity, it.reel!.greenBonus];
  return [it.hook!.maxCm];
}

const cmp = (a: number[], b: number[]) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0);
  return 0;
};

/** Every price each item sells for, by shop. */
function prices(content: Content): Map<string, { shop: string; price: number; note?: string }[]> {
  const out = new Map<string, { shop: string; price: number; note?: string }[]>();
  for (const shop of Object.values(content.shops)) {
    for (const e of shop.stock) {
      const list = out.get(e.item) ?? [];
      list.push({ shop: shop.id, price: e.price, note: e.priceNote });
      out.set(e.item, list);
    }
  }
  return out;
}

/** Pull of the fish that a rod or line of each strength must hold: every hookable species at its common and largest size, and every legend. */
function pulls(content: Content): { label: string; pull: number }[] {
  const b = content.balance;
  const hookable = new Set(content.occurrences.filter((o) => o.methods.some((m) => m === 'bait' || m === 'lure' || m === 'sight')).map((o) => o.speciesId));
  const out: { label: string; pull: number }[] = [];
  for (const id of hookable) {
    const sp = content.species[id];
    if (!sp?.lengthWeight) continue;
    out.push({ label: `${id} at ${sp.lengthCm.common} cm`, pull: fishPull(sp, weightFor(sp, sp.lengthCm.common, null), b) });
    out.push({ label: `${id} at ${sp.lengthCm.max} cm`, pull: fishPull(sp, weightFor(sp, sp.lengthCm.max, null), b) });
  }
  for (const l of Object.values(content.legendaries)) {
    const sp = content.species[l.speciesId];
    if (sp?.lengthWeight) out.push({ label: l.name, pull: fishPull(sp, weightFor(sp, l.lengthCm, null), b) * (l.fight?.pullMult ?? 1) });
  }
  return out;
}

/** What a rod or line opens over the one below it, or null if nothing. */
export function opensOver(content: Content, it: Item, below: Item, slot: 'rod' | 'line'): string | null {
  if (slot === 'rod') {
    const sinker = Math.max(0, ...Object.values(content.items).map((x) => x.sinker?.rangeBonus ?? 0));
    const lo = below.rod!.range + sinker;
    const hi = it.rod!.range + sinker;
    for (const loc of Object.values(content.locations)) {
      for (const z of loc.zones) if (z.cast !== false && z.minCastRange > lo && z.minCastRange <= hi) return `reaches ${loc.id}/${z.id}`;
    }
    for (const o of content.occurrences) {
      const t = o.minGear?.rodTier;
      if (t != null && t > below.rod!.tier && t <= it.rod!.tier) return `is allowed ${o.speciesId} at ${o.locationId}`;
    }
  }
  const lo = slot === 'rod' ? below.rod!.power : below.line!.strength;
  const hi = slot === 'rod' ? it.rod!.power : it.line!.strength;
  const f = pulls(content).find((p) => p.pull > lo && p.pull <= hi);
  return f ? `holds ${f.label}` : null;
}

/** Everything wrong with the gear ladder, as validator messages. Empty when it holds. */
export function gearLadderIssues(content: Content): string[] {
  const issues: string[] = [];
  const priced = prices(content);

  // One item, one price, unless the shop says why.
  for (const [item, list] of priced) {
    const base = list[0].price;
    for (const p of list.slice(1)) {
      if (p.price !== base && !p.note) issues.push(`gear ladder: ${item} costs ${base} at ${list[0].shop} but ${p.price} at ${p.shop}; add a priceNote or match them`);
    }
  }

  for (const slot of SLOTS) {
    const all = Object.values(content.items).filter((it) => it[slot]);
    const sold = all.filter((it) => priced.has(it.id)).sort((a, b) => cmp(gearStat(a, slot), gearStat(b, slot)));
    const price = (it: Item) => Math.min(...priced.get(it.id)!.map((p) => p.price));

    // Better gear costs more.
    for (let i = 1; i < sold.length; i++) {
      const lo = sold[i - 1];
      const hi = sold[i];
      if (cmp(gearStat(hi, slot), gearStat(lo, slot)) > 0 && price(hi) <= price(lo)) {
        issues.push(`gear ladder: ${hi.id} is better than ${lo.id} but costs ${price(hi)}, not more than ${price(lo)}`);
      }
    }

    // Every rod and line tier opens something the one below it cannot.
    if (slot !== 'rod' && slot !== 'line') continue;
    for (const it of sold) {
      const below = all.filter((x) => cmp(gearStat(x, slot), gearStat(it, slot)) < 0).sort((a, b) => cmp(gearStat(b, slot), gearStat(a, slot)))[0];
      if (below && !opensOver(content, it, below, slot)) issues.push(`gear ladder: ${it.id} opens nothing that ${below.id} cannot: no zone, gated species or fish it alone can hold`);
    }
  }
  return issues;
}
