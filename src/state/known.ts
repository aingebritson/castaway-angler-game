/**
 * What the guide knows, as whole observations (improvement spec, work package 2).
 *
 * A species page keeps four strips: times of day, months, water and bait. They
 * say "caught at the Cut" and "caught at night" but never "caught at the Cut at
 * night", so a filter built on them would claim more than the player has seen
 * (pillar 2). Each guide entry therefore also keeps `obs`: one record per
 * catch or sighting, with place, time of day, month and bait together.
 *
 * "What do I know?" matches those records against a filter and sorts what it
 * finds into two groups: on record together, and on record but not together.
 * Pure: no DOM, no clock, no randomness.
 */
import type { Content } from '../content/assemble';
import type { Phase } from '../content/schema';
import type { GameState, GuideEntry, ObsStore } from './state';

export type Kind = 'caught' | 'seen' | 'told';

/** One observation. A field left null is not on record: a rumour that does not say, or an old save that cannot tell. */
export interface Obs {
  kind: Kind;
  /** "location/zone", "location", or "region:<id>" when only the region can be known. */
  where: string | null;
  /** A rumour that names no place: it holds wherever the animal lives. */
  anywhere?: boolean;
  phase: Phase | null;
  month: number | null;
  bait: string | null;
  /** Catches or sightings this stands for; 0 when an old save cannot say. */
  n: number;
  /** Longest caught under it, in cm; 0 when not known. */
  cm: number;
  rumourId?: string;
}

const STAR = '*';
const RANK: Record<Kind, number> = { caught: 0, seen: 1, told: 2 };

export function obsKey(kind: 'caught' | 'seen', where: string | null, phase: Phase | null, month: number | null, bait: string | null): string {
  return [kind === 'caught' ? 'c' : 's', where ?? STAR, phase ?? STAR, month ?? STAR, bait ?? STAR].join('|');
}

/** Note one catch (with its length) or one sighting. */
export function noteObs(e: GuideEntry, kind: 'caught' | 'seen', where: string, phase: Phase | null, month: number | null, bait: string | null, cm = 0): void {
  const store = (e.obs ??= {});
  const k = obsKey(kind, where, phase, month, bait);
  const cur = store[k] ?? [0, 0];
  store[k] = [cur[0] + 1, Math.max(cur[1], Math.round(cm))];
}

function parseKey(key: string, val: ObsStore[string]): Obs | null {
  const [k, where, phase, month, bait] = key.split('|');
  if (bait === undefined) return null;
  const opt = (v: string) => (v === STAR ? null : v);
  return {
    kind: k === 'c' ? 'caught' : 'seen',
    where: opt(where), phase: opt(phase) as Phase | null, month: month === STAR ? null : Number(month), bait: opt(bait),
    n: val[0] ?? 0, cm: val[1] ?? 0,
  };
}

/** The values of one strip that were caught, not told. */
function caughtValues(e: GuideEntry, prefix: string): string[] {
  return Object.entries(e.cells).filter(([k, v]) => k.startsWith(prefix) && v === 'c').map(([k]) => k.slice(prefix.length));
}

/**
 * A save from before observations were kept: rebuild what can be known for sure.
 * Each catch wrote one cell to each strip, so a strip with one value holds for
 * every catch, and a strip with several cannot be tied to any one place.
 * Runs once per entry, when it has no `obs` yet.
 */
export function inferObs(e: GuideEntry): void {
  if (e.obs) return;
  e.obs = {};
  if (e.state !== 'caught') return;
  const places = [...caughtValues(e, 'zone:'), ...caughtValues(e, 'at:')];
  const one = (prefix: string) => {
    const v = caughtValues(e, prefix);
    return v.length === 1 ? v[0] : null;
  };
  const phase = one('phase:') as Phase | null;
  const monthS = one('month:');
  const month = monthS === null ? null : Number(monthS);
  const bait = one('bait:');
  for (const where of places) {
    const loc = where.split('/')[0];
    const alone = places.length === 1;
    // The personal best names its place: it belongs to this record if no other record shares that place.
    const pbHere = e.pb && e.pb.locationId === loc && places.filter((p) => p.split('/')[0] === loc).length === 1;
    e.obs[obsKey('caught', where, phase, month, bait)] = [alone ? e.count : 0, pbHere ? Math.round(e.pb!.lengthCm) : 0];
  }
}

/** Which regions each animal lives in, from where it occurs. */
function livesIn(content: Content): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const o of content.occurrences) {
    const r = content.locations[o.locationId]?.regionId;
    if (!r) continue;
    if (!out.has(o.speciesId)) out.set(o.speciesId, new Set());
    out.get(o.speciesId)!.add(r);
  }
  return out;
}

const regionOfPlace = (content: Content, where: string) => content.locations[where.split('/')[0]]?.regionId;

/** The records a rumour stands for: one per combination of what it names, null for what it does not. */
export function rumourObs(content: Content, rumourId: string): Obs[] {
  const r = content.rumours[rumourId];
  if (!r) return [];
  const dim = (p: string) => r.fillsCells.filter((c) => c.startsWith(p)).map((c) => c.slice(p.length));
  const or = <T>(v: T[]): (T | null)[] => (v.length ? v : [null]);
  const out: Obs[] = [];
  for (const where of or(dim('zone:'))) for (const phase of or(dim('phase:') as Phase[])) for (const month of or(dim('month:').map(Number))) for (const bait of or(dim('bait:'))) {
    out.push({ kind: 'told', where, anywhere: !where, phase, month, bait, n: 0, cm: 0, rumourId });
  }
  return out;
}

/**
 * Every record the guide holds for one animal: stored observations, what it
 * has been told, and the strips themselves, each cell a record of one field.
 * A strip cell for time, month or bait is put in a region only when every
 * catch on record was in that one region; otherwise its place is unknown.
 */
export function observations(content: Content, e: GuideEntry): Obs[] {
  const caughtIn = new Set([...caughtValues(e, 'zone:'), ...caughtValues(e, 'at:')].map((w) => regionOfPlace(content, w)));
  const home = caughtIn.size === 1 && [...caughtIn][0] ? `region:${[...caughtIn][0]}` : null;
  const out: Obs[] = [];
  for (const [k, v] of Object.entries(e.obs ?? {})) {
    const o = parseKey(k, v);
    if (o) out.push(o);
  }
  for (const id of e.rumours) out.push(...rumourObs(content, id));
  for (const [k, v] of Object.entries(e.cells)) {
    if (v !== 'c') continue; // told cells are the rumours above
    const [dim, val] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
    const base: Obs = { kind: 'caught', where: home, phase: null, month: null, bait: null, n: 0, cm: 0 };
    if (dim === 'zone' || dim === 'at') out.push({ ...base, where: val });
    else if (dim === 'seen') out.push({ ...base, kind: 'seen', where: val });
    else if (dim === 'phase') out.push({ ...base, phase: val as Phase });
    else if (dim === 'month') out.push({ ...base, month: Number(val) });
    else if (dim === 'bait') out.push({ ...base, bait: val });
  }
  return out;
}

// ---------- the query ----------

export interface KnowFilter {
  regionId: string;
  locationId?: string;
  /** Only with locationId. */
  zoneId?: string;
  phase?: Phase;
  month?: number;
  bait?: string;
}

export type Dim = 'place' | 'phase' | 'month' | 'bait';
type Fit = 'match' | 'open' | 'clash';

/**
 * How one record meets one field of the filter: on record and the same, not
 * on record, or on record and different. `lives` is the regions the animal
 * lives in, where a rumour that names no place holds.
 */
function fit(content: Content, o: Obs, f: KnowFilter, dim: Dim, lives: Set<string>): Fit {
  if (dim === 'place') {
    if (!o.where) return o.anywhere && !f.locationId ? (lives.has(f.regionId) ? 'match' : 'clash') : 'open';
    const [loc, zone] = o.where.startsWith('region:') ? [null, null] : o.where.split('/');
    const region = loc ? content.locations[loc]?.regionId : o.where.slice('region:'.length);
    if (region !== f.regionId) return 'clash';
    if (!f.locationId) return 'match';
    if (!loc) return 'open';
    if (loc !== f.locationId) return 'clash';
    if (!f.zoneId) return 'match';
    if (!zone) return 'open';
    return zone === f.zoneId ? 'match' : 'clash';
  }
  const want = f[dim];
  if (want === undefined) return 'match';
  const have = o[dim];
  if (have === null) return 'open';
  return have === want ? 'match' : 'clash';
}

/** One field of the filter and the best record that meets it. */
export interface Part {
  dim: Dim;
  kind: Kind;
  rumourId?: string;
}

export interface Known {
  speciesId: string;
  /** The best of the records found: caught, then seen, then told. */
  kind: Kind;
  /** Catches (or sightings) on record under the whole filter; 0 when an old save cannot say or none match together. */
  count: number;
  /** Longest caught under the whole filter, in cm; 0 when not known. */
  bestCm: number;
  /** Rumours that match. */
  told: string[];
  /** Seen, not landed: the bait it took, when that is on record. */
  took?: string;
  /** In the second group: how each chosen field is met, by a different record from the others. */
  parts: Part[];
  /** In the second group: a sighting or rumour that matches everything but the bait, which it does not name. */
  baitOpen?: boolean;
}

export interface KnowResult {
  together: Known[];
  apart: Known[];
}

/** The fields this filter chooses. Place is always one: the region at least. */
export function chosen(f: KnowFilter): Dim[] {
  const dims: Dim[] = ['place'];
  if (f.phase) dims.push('phase');
  if (f.month !== undefined) dims.push('month');
  if (f.bait) dims.push('bait');
  return dims;
}

const best = <T extends { kind: Kind }>(os: T[]): T => [...os].sort((a, b) => RANK[a.kind] - RANK[b.kind])[0];

/** What the guide knows under one filter, for every animal with anything on record. Sightings-only animals are not fished for and are left out. */
export function whatDoIKnow(s: GameState, content: Content, f: KnowFilter): KnowResult {
  const dims = chosen(f);
  const regions = livesIn(content);
  const together: Known[] = [];
  const apart: Known[] = [];
  for (const [id, e] of Object.entries(s.guide)) {
    const sp = content.species[id];
    if (!sp || sp.kind === 'sighting' || !e) continue;
    const lives = regions.get(id) ?? new Set<string>();
    const all = observations(content, e);
    const at = (o: Obs, d: Dim) => fit(content, o, f, d, lives);
    // Records known to be in this region: the only ones that can speak for a time, month or bait here.
    const inRegion = all.filter((o) => fit(content, o, { regionId: f.regionId }, 'place', lives) === 'match');
    const fits = (o: Obs) => dims.map((d) => at(o, d));

    const whole = all.filter((o) => fits(o).every((x) => x === 'match'));
    if (whole.length) {
      const caught = whole.filter((o) => o.kind === 'caught');
      together.push({
        speciesId: id, kind: best(whole).kind,
        count: caught.reduce((t, o) => t + o.n, 0) || whole.filter((o) => o.kind === 'seen').reduce((t, o) => t + o.n, 0),
        bestCm: Math.max(0, ...caught.map((o) => o.cm)),
        told: [...new Set(whole.flatMap((o) => (o.rumourId ? [o.rumourId] : [])))],
        took: whole.find((o) => o.kind === 'seen' && o.bait)?.bait ?? undefined,
        parts: [],
      });
      continue;
    }

    // Every chosen field met by some record, the place by one here, the rest by any in this region.
    const parts: Part[] = [];
    for (const d of dims) {
      const pool = (d === 'place' ? all : inRegion).filter((o) => at(o, d) === 'match');
      if (!pool.length) break;
      const b = best(pool);
      parts.push({ dim: d, kind: b.kind, rumourId: b.rumourId });
    }
    if (parts.length === dims.length) {
      apart.push({ speciesId: id, kind: best(parts).kind, count: 0, bestCm: 0, told: [], parts });
      continue;
    }

    // A shape seen, or a rumour, that matches all but the bait and does not name one. Only with a place or time chosen as well,
    // so "a plug, anywhere" lists only what is on record with plugs.
    const narrowed = !!f.locationId || !!f.phase || f.month !== undefined;
    if (!f.bait || !narrowed) continue;
    const near = all.filter((o) => o.kind !== 'caught' && o.bait === null && dims.every((d) => d === 'bait' || at(o, d) === 'match'));
    if (near.length) {
      const b = best(near);
      apart.push({
        speciesId: id, kind: b.kind, count: 0, bestCm: 0, told: b.kind === 'told' ? [...new Set(near.flatMap((o) => (o.rumourId ? [o.rumourId] : [])))] : [],
        parts: dims.filter((d) => d !== 'bait').map((d) => ({ dim: d, kind: b.kind, rumourId: b.rumourId })), baitOpen: true,
      });
    }
  }
  const order = (a: Known, b: Known) => RANK[a.kind] - RANK[b.kind] || b.count - a.count || content.species[a.speciesId].commonName.localeCompare(content.species[b.speciesId].commonName);
  return { together: together.sort(order), apart: apart.sort(order) };
}
