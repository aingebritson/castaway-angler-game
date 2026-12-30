/**
 * What the reef's kinds of errand, its questions, its legal sizes and its blackboard must be to work (decisions entry
 * 196). Ids are checked as the content is put together (assemble.ts), and whether the tide or a closed season could
 * leave one stuck in possible.ts; this is the rest: a question somebody can answer right, a goal that adds up, a line
 * that a fish could beat. Pure: run by the content validator and by the tests.
 */
import { fishValue } from '../sim/catch';
import type { Content } from './assemble';
import type { Ask, Beat, Location, Quest } from './schema';

/** Every scene a question can be asked in, with whose it is. */
function scenes(c: Content): { where: string; personId: string; beats: Beat[] }[] {
  const out: { where: string; personId: string; beats: Beat[] }[] = [];
  for (const p of Object.values(c.people)) {
    out.push({ where: `person ${p.id} meet`, personId: p.id, beats: p.meet });
    for (const r of p.remarks) out.push({ where: `person ${p.id} remark ${r.id}`, personId: p.id, beats: r.scene });
    for (const t of p.topics) out.push({ where: `person ${p.id} topic ${t.id}`, personId: p.id, beats: t.scene });
  }
  for (const q of Object.values(c.quests)) {
    out.push({ where: `quest ${q.id} offer`, personId: q.personId, beats: q.offer }, { where: `quest ${q.id} done`, personId: q.personId, beats: q.done });
    if (q.handover && q.goal.type === 'deliverFish' && q.goal.to) out.push({ where: `quest ${q.id} handover`, personId: q.goal.to, beats: q.handover });
    if (q.goal.type === 'answer') out.push({ where: `quest ${q.id} question`, personId: q.personId, beats: q.goal.scene });
  }
  return out;
}

const goesByTide = (a: Ask): boolean => a.answers.some((x) => x.tide);

/** What is wrong with the errands' new goals, the questions, the sizes and the blackboards. */
export function askIssues(c: Content): string[] {
  const errors: string[] = [];
  const err = (m: string) => errors.push(m);
  const tidal = (loc: Location | undefined) => !!(loc?.tide ?? c.regions[loc?.regionId ?? '']?.tide);

  // Questions. One that goes by the tide has an answer for each way it can go, so that it can be answered at any hour.
  for (const { where, personId, beats } of scenes(c)) for (const b of beats) {
    if (!b.ask) continue;
    const place = c.locations[b.ask.at ?? c.people[personId]?.locationId ?? ''];
    if (goesByTide(b.ask)) {
      if (!tidal(place)) err(`${where}: a question about the tide at ${place?.id ?? 'nowhere'}, which has no tide figures`);
      for (const way of ['rising', 'falling'] as const) if (!b.ask.answers.some((a) => a.tide === way)) err(`${where}: a question about the tide with no "${way}" answer, so it could only be answered at one tide (spec section 14)`);
    } else if (b.ask.turn) err(`${where}: "turn" is for a question about the tide`);
    if (b.ask.answers.every((a) => a.right)) err(`${where}: every answer is right: leave them unmarked, for a question with no right answer`);
  }
  for (const l of c.letters) if (l.scene.some((b) => b.ask)) err(`letter ${l.id}: nobody is there to answer a question in a letter`);

  for (const q of Object.values(c.quests)) goalIssues(c, q, err, tidal);

  for (const r of Object.values(c.regions)) {
    for (const s of r.sizes ?? []) {
      const sp = c.species[s.speciesId];
      const where = `region ${r.id} size of ${s.speciesId}`;
      if (sp.conservation.releaseOnly || sp.kind === 'sighting' || sp.gathersAs) err(`${where}: a kind nobody keeps in a basket needs no legal size`);
      if (s.minCm != null && s.minCm >= sp.lengthCm.max) err(`${where}: none grows to ${s.minCm} cm, so none could be kept: a kind nobody may keep is releaseOnly`);
    }
    if (r.blackboard) boardLines(c, r.id, err);
  }
  for (const loc of Object.values(c.locations)) if (loc.scene.piles && !tidal(loc)) err(`location ${loc.id}: piles show the tide, but neither the place nor its region has tide figures`);
  for (const l of Object.values(c.legendaries)) {
    if (l.spawn.moonBest && !l.spawn.moon?.length) err(`legendary ${l.id}: moonBest, but he has no moon`);
    for (const g of l.signs) if (g.stops) {
      const zones = (c.locations[l.spawn.locationId]?.zones ?? []).filter((z) => z.cast || z.noFishing).sort((a, b) => a.minCastRange - b.minCastRange);
      const next = zones[zones.findIndex((z) => z.id === g.zone) + 1];
      if (g.kind !== 'follow' || !next?.noFishing) err(`legendary ${l.id} sign ${g.id}: only a follow in the water beside a line nobody may fish past can stop at it`);
    }
  }
  return errors;
}

function goalIssues(c: Content, q: Quest, err: (m: string) => void, tidal: (loc: Location | undefined) => boolean): void {
  const g = q.goal;
  const where = `quest ${q.id}`;
  const home = c.locations[c.people[q.personId]?.locationId ?? '']?.regionId;
  const near = (sp: string) => c.occurrences.some((o) => o.speciesId === sp && c.locations[o.locationId]?.regionId === home);
  if (g.type === 'answer') {
    const asks = g.scene.flatMap((b) => (b.ask ? [b.ask] : []));
    if (asks.length !== 1) return err(`${where}: its scene asks ${asks.length} questions; the errand is one`);
    const [ask] = asks;
    const marked = ask.answers.some((a) => a.right || a.tide);
    if (!g.any && !marked) err(`${where}: a question with no right answer, so the errand could never be done: mark one, or let "any" do`);
    if (g.any && marked) err(`${where}: any answer will do, and one is marked right`);
    if (goesByTide(ask) && !tidal(c.locations[ask.at ?? c.people[q.personId]?.locationId ?? ''])) return;
  }
  if (g.type === 'quiz') {
    if (g.toWin > g.questions) err(`${where}: needs ${g.toWin} right out of ${g.questions}`);
    for (const [sort, list] of Object.entries(g.words)) for (const t of list) if (!t.includes('{fish}')) err(`${where}: "${t.slice(0, 40)}" (${sort}) never says which fish: put {fish} in it`);
    for (const [part, beats] of [['open', g.open], ['lost', g.lost]] as const) if (beats.some((b) => b.ask)) err(`${where} quiz ${part}: the questions come from the field guide`);
  }
  if (g.type === 'seen') {
    if (g.kinds && g.days) err(`${where}: asks for a number of kinds or of days, not both`);
    if (g.days && (g.oneVisit || g.noCast)) err(`${where}: several days cannot be one visit`);
    if (g.legend && (g.speciesIds || g.kinds)) err(`${where}: asks for a named legend or for kinds of animal, not both`);
    if (g.speciesIds && g.kinds && g.kinds > g.speciesIds.length) err(`${where}: asks for ${g.kinds} kinds out of ${g.speciesIds.length}`);
  }
  if (g.type === 'catch' && g.limit) {
    const sp = c.species[g.speciesId];
    if (g.count !== 1) err(`${where}: "limit" is how many to keep, so it has no "count"`);
    if (sp?.conservation.releaseOnly || sp?.gathersAs) err(`${where}: ${g.speciesId} is never kept, so no number of them can be`);
    if (g.limit > c.balance.creelLimit) err(`${where}: ${g.limit} fish do not fit in a basket of ${c.balance.creelLimit}`);
    if (g.apart || g.eachBait || g.distinctZones) err(`${where}: "limit" counts fish kept in a day, and nothing else besides`);
  }
  if ((g.type === 'catch' || g.type === 'catchAny') && g.apart) {
    if (g.count !== 1 && g.count !== 2) err(`${where}: "apart" is about two fish`);
    if (g.kept || g.flesh) err(`${where}: "apart" goes by when a fish was caught, kept or not`);
  }
  if ((g.type === 'catch' || g.type === 'catchAny') && g.maxCm) {
    const kinds = g.type === 'catch' ? [g.speciesId] : g.speciesIds ?? Object.keys(c.species).filter((sp) => c.species[sp].kind === 'fish' && near(sp));
    if (!kinds.some((sp) => c.species[sp]?.lengthCm.min < g.maxCm!)) err(`${where}: no fish it counts is ever as short as ${g.maxCm} cm`);
    if (g.type === 'catch' && g.minCm && g.minCm >= g.maxCm) err(`${where}: longer than ${g.minCm} cm and shorter than ${g.maxCm} is no length at all`);
  }
  if (g.type === 'deliverFish' && g.maxCoins) {
    const kinds = (g.speciesId ? [g.speciesId] : g.speciesIds ?? Object.keys(c.species).filter(near)).map((sp) => c.species[sp]).filter((sp) => sp && !sp.conservation.releaseOnly && sp.kind !== 'sighting' && !sp.gathersAs);
    if (!kinds.some((sp) => fishValue(sp, 'small', c.balance) <= g.maxCoins!)) err(`${where}: no fish here is worth as little as ${g.maxCoins} coins`);
  }
  if (g.type === 'release') {
    if (!g.speciesId && !g.undersize) err(`${where}: which fish go back? Name a kind, or ask for ones under their legal size`);
    if (g.undersize && !c.regions[home ?? '']?.sizes?.some((s) => s.minCm != null && (!g.speciesId || s.speciesId === g.speciesId) && c.species[s.speciesId].lengthCm.min < s.minCm)) {
      err(`${where}: no fish here is ever under a legal size`);
    }
  }
  if (g.type === 'board' && g.back && !c.regions[g.regionId].blackboard!.lines.some((l) => l.backCm)) err(`${where}: waits for a line to be taken back, and the board has none he would take`);
  if (g.type === 'board' && g.back && g.count !== 1) err(`${where}: he takes back one line, and only once`);
}

/** Each line of a blackboard can be beaten by a fish that exists, and one that cannot change hands says so. */
function boardLines(c: Content, regionId: string, err: (m: string) => void): void {
  const b = c.regions[regionId].blackboard!;
  for (const l of b.lines) {
    const where = `region ${regionId} blackboard ${l.speciesId}`;
    const sp = c.species[l.speciesId];
    if (sp.conservation.releaseOnly || sp.kind === 'sighting') err(`${where}: a protected kind has no line on a blackboard`);
    if (l.never) {
      if (l.backCm) err(`${where}: it never changes hands, so there is nothing to take back`);
      continue;
    }
    if (l.gone) err(`${where}: only a line that never changes hands is rubbed out: the player could be holding this one`);
    if (!c.occurrences.some((o) => o.speciesId === l.speciesId && c.locations[o.locationId]?.regionId === regionId && c.locations[o.locationId].zones.some((z) => z.cast && o.zones.includes(z.id)))) err(`${where}: nobody can cast to one in this region`);
    for (const [what, cm] of [['the line', l.cm], ['what he may put back', l.backCm]] as const) if (cm && cm >= sp.lengthCm.max) err(`${where}: ${what}, ${cm} cm, is longer than any (${sp.lengthCm.max} cm)`);
    if (l.backCm && l.backCm <= l.cm) err(`${where}: he puts back a longer fish than the ${l.cm} cm it began with, so backCm is over that`);
  }
  // His one line back is an errand and a story, so there has to be something he can take.
  if (b.lines.filter((l) => !l.never).length < c.balance.blackboard.takeBackAt) err(`region ${regionId} blackboard: he takes a line back once ${c.balance.blackboard.takeBackAt} are held, and there are not that many to win`);
  const door = c.locations[c.people[b.keeper].locationId].scene.hotspots.some((h) => h.ref === b.keeper || (h.kind === 'shop' && c.shops[h.ref ?? '']?.keeper === b.keeper));
  if (!door) err(`region ${regionId} blackboard: ${b.keeper} has no door, so it can never be read`);
}
