/**
 * A word of the day (improvement spec 10.2): once a local day, a person says
 * what the water is doing. The lines are templates in the person's own voice
 * (`Person.daily`), chosen by the tide or, on a river, by where the water
 * stands this month, and filled from the moon, the hour, and a kind the player has
 * already caught that is in season here now, so they never name an animal the
 * player has not met. Some days the word carries a rumour not yet heard.
 */
import type { Content } from '../content/assemble';
import type { Beat, Daily } from '../content/schema';
import { type Rng, pick, weighted } from '../sim/rng';
import { closedNow } from '../sim/closures';
import { type LocalTime, moonIndex } from '../sim/time';
import { countsFor } from '../sim/runs';
import { waterLevel } from '../sim/water';
import { dailySeed } from '../sim/world';
import { type Ctx, sunAt } from './actions';
import { sayable } from './conditions';
import type { GameState } from './state';

/** Moon words, by moon index (0 new, 4 full). */
export const MOON_WORDS = ['new', 'thin', 'half', 'fat', 'full', 'fat', 'half', 'thin'];
/** The big tides run around the new and the full moon; the Bishop keeps the same days. */
export const BIG_TIDE = [7, 0, 1, 3, 4, 5];
const PHASE_WORDS: Record<string, string> = { dawn: 'this morning', day: 'today', dusk: 'this evening', night: 'tonight' };

/** A kind the player has caught, in season now in this region, and where it is: for {fish} and {place}. */
function inSeason(s: GameState, content: Content, regionId: string, day: LocalTime, rng: Rng): { fish: string; place: string } | null {
  const pool = content.occurrences.filter((o) => {
    const sp = content.species[o.speciesId];
    if (!sp || sp.kind !== 'fish' || s.guide[sp.id]?.state !== 'caught') return false;
    const loc = content.locations[o.locationId];
    return loc?.regionId === regionId && loc.kind !== 'port' && o.monthMod[day.month] >= 1 && !closedNow(content, regionId, sp.id, day);
  });
  const o = weighted(rng, pool, (x) => (x.rarity === 'common' ? 3 : x.rarity === 'uncommon' ? 2 : 1));
  if (!o) return null;
  // "The Cut" is "the Cut" mid-sentence; a template that opens on {Place} capitalises it again.
  return { fish: content.species[o.speciesId].commonName.toLowerCase(), place: content.locations[o.locationId].name.replace(/^The /, 'the ') };
}

/** Yesterday's figure for each counted run that passed the sonar, by its slot, as a posted number ("1,204"). */
export function countSlots(content: Content, regionId: string, year: number, dayOfYear: number): Record<string, string> {
  const [y, d] = dayOfYear > 1 ? [year, dayOfYear - 1] : [year - 1, 365];
  const sums: Record<string, number> = {};
  for (const { run, count } of countsFor(content, regionId, y, d)) if (count > 0 && run.count) sums[run.count.slot] = (sums[run.count.slot] ?? 0) + count;
  return Object.fromEntries(Object.entries(sums).map(([k, n]) => [k, n.toLocaleString('en-US')]));
}

/** Fill a template's slots; null when one cannot be filled. */
export function fillDaily(template: string, slots: Record<string, string | undefined>): string | null {
  let ok = true;
  const out = template.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = slots[k.toLowerCase()];
    if (v === undefined) {
      ok = false;
      return '';
    }
    // "{Fish}" at the start of a sentence takes a capital.
    return k[0] === k[0].toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v;
  });
  return ok ? out : null;
}

/** A rumour about this region's water that the player has not heard yet. */
function freshRumour(s: GameState, content: Content, regionId: string, rng: Rng): string | null {
  const here = new Set(content.occurrences.filter((o) => content.locations[o.locationId]?.regionId === regionId).map((o) => o.speciesId));
  const pool = Object.values(content.rumours).filter((r) => here.has(r.speciesId) && !s.guide[r.speciesId]?.rumours.includes(r.id));
  return pool.length ? pick(rng, pool.sort((a, b) => a.id.localeCompare(b.id))).id : null;
}

/** Today's word from this person, as beats: the same all day, the same for the same save. */
export function dailyWord(s: GameState, ctx: Ctx, personId: string, daily: Daily): { day: string; beats: Beat[] } | null {
  const p = ctx.content.people[personId];
  const loc = ctx.content.locations[p?.locationId ?? ''];
  if (!p || !loc) return null;
  const sun = sunAt(ctx, loc.id);
  const day = sun.local.dayKey;
  const rng = dailySeed(s.seed, `daily:${personId}`, day);
  const moon = moonIndex(ctx.now);
  const season = inSeason(s, ctx.content, loc.regionId, sun.local, rng);
  const slots = { moon: MOON_WORDS[moon], phase: PHASE_WORDS[sun.phase], fish: season?.fish, place: season?.place };
  // A river runs on its water, not the moon: where it stands this month picks the lines.
  const level = daily.water ? waterLevel(ctx.content, loc.regionId, sun.local.month) : null;
  const tides = (level && daily.water?.[level]) || (BIG_TIDE.includes(moon) ? daily.big : daily.small) || [];
  // Where the sonar counts, the count comes first while a counted run is passing.
  const counted = daily.count ? countSlots(ctx.content, loc.regionId, sun.local.year, sun.local.dayOfYear) : {};
  const countLines = Object.keys(counted).length ? (daily.count ?? []).map((t) => fillDaily(t, { ...slots, ...counted })).filter((x): x is string => !!x) : [];
  const lines = countLines.length ? countLines : tides.map((t) => fillDaily(t, slots)).filter((x): x is string => !!x);
  if (!lines.length) return null;
  const beats: Beat[] = [{ say: pick(rng, lines) }];
  if (rng.next() < 1 / daily.rumourEvery) {
    const id = freshRumour(s, ctx.content, loc.regionId, rng);
    // His opening, then the rumour as the guide has it, stamped as it is said.
    if (id) beats.push({ say: pick(rng, sayable(daily.rumour, s, ctx, { personId })) }, { say: ctx.content.rumours[id].text, rumour: id });
  }
  return { day, beats };
}
