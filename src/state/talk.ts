/**
 * Conversations (improvement spec, work package 3; chosen, decisions entry 135).
 * Everything people say is a scene: a short run of beats, tapped through.
 * Opening a person plays only a first meeting, and the errand they have for you
 * straight after it. Everything else waits to be chosen: their errand
 * ("Anything I can do?"), what they have noticed ("What's new?", best first),
 * topics to ask about, and the ending of an errand reported. Letters arrive in
 * town. Rumours and clues are said in a beat and stamped as they are said:
 * knowledge never arrives as a toast.
 */
import type { Content } from '../content/assemble';
import type { Beat, Cond, Hotspot, Person, Quest, QuestGoal, Remark, Reward, Topic } from '../content/schema';
export { SPEAKERS } from '../content/schema';
import { type Ctx, type GameEvent, addItem, applyRumour, grantClue, log, questMet, runningQuests, sunAt } from './actions';
import { dailyWord } from './daily';
import { type Scope, condKey, holds, hotspotVisible, sayable, whenHolds } from './conditions';
import { priceNow, questReady, turnIn } from './port';
import type { GameState, KeptFish, PersonSave, QuestSave } from './state';

/** A scene to play: who is speaking, what it is, and its beats. */
export interface SceneMsg {
  personId: string;
  /** "meet", "remark:<id>", "offer:<quest>", "ask:<quest>", "done:<quest>", "given:<quest>", "topic:<id>", "again:<id>", "letter:<id>". */
  key: string;
  beats: Beat[];
  letter?: boolean;
  /** Played again from the "said before" list: nothing is granted or marked. */
  replay?: boolean;
}

const scopeOf = (personId: string): Scope => ({ personId });

function personSave(s: GameState, personId: string): PersonSave {
  return (s.people[personId] ??= { lastTalkAt: 0, heard: [], talkHeld: [] });
}

/**
 * The errand a person has for you now: the first not yet done. One not yet taken that waits on something
 * (`Quest.when`) is not offered until it holds; without a context to judge it by, it is not offered at all.
 */
export function currentQuest(s: GameState, content: Content, personId: string, ctx?: Ctx): { quest: Quest; save: QuestSave | undefined } | null {
  for (const q of content.questsByPerson[personId] ?? []) {
    const save = s.quests[q.id];
    if (save?.state === 'done') continue;
    if (!save && q.when && !(ctx && whenHolds(q.when, s, ctx, scopeOf(personId)))) return null;
    return { quest: q, save };
  }
  return null;
}

/** Are these fish enough for the goal: its count, or its weight? */
export function enoughFish(g: Extract<QuestGoal, { type: 'deliverFish' }>, fish: KeptFish[]): boolean {
  return g.kg ? fish.length > 0 : fish.length >= g.count;
}

/** The fish that would go toward a `deliverFish` goal: from the basket and the larder. What a fish is worth goes by the clock, so without a context to judge it by, none is cheap enough. */
export function fishFor(s: GameState, g: Extract<QuestGoal, { type: 'deliverFish' }>, ctx?: Ctx): KeptFish[] {
  const cheap = (f: KeptFish) => !g.maxCoins || (!!ctx && priceNow(s, ctx, f) <= g.maxCoins);
  const fit = [...s.creel, ...s.larder].filter((f) => (!g.speciesId || f.speciesId === g.speciesId) && (!g.speciesIds || g.speciesIds.includes(f.speciesId)) && (!g.minCm || f.lengthCm >= g.minCm) && cheap(f));
  // By weight: the biggest first, until the box is full; not enough, nothing to give.
  if (g.kg) {
    const out: KeptFish[] = [];
    let g8 = 0;
    for (const f of [...fit].sort((a, b) => b.weightG - a.weightG)) {
      if (g8 >= g.kg * 1000) break;
      out.push(f);
      g8 += f.weightG;
    }
    return g8 >= g.kg * 1000 ? out : [];
  }
  if (!g.kinds) return fit.slice(0, g.count);
  // A table of several kinds: one of each kind first, then the rest; not enough kinds, nothing to give.
  const firsts = fit.filter((f, i) => fit.findIndex((x) => x.speciesId === f.speciesId) === i);
  if (firsts.length < g.kinds) return [];
  return [...firsts, ...fit.filter((f) => !firsts.includes(f))].slice(0, g.count);
}

/** Errands whose fish goes to this person: carried in, it changes hands now, and the errand waits to be reported. */
function handovers(s: GameState, ctx: Ctx, personId: string): GameEvent[] {
  const events: GameEvent[] = [];
  for (const { quest } of runningQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type !== 'deliverFish' || g.to !== personId) continue;
    const fish = fishFor(s, g, ctx);
    if (!enoughFish(g, fish)) continue;
    if (!g.giveBack) {
      const give = new Set(fish.map((f) => f.uid));
      s.creel = s.creel.filter((f) => !give.has(f.uid));
      s.larder = s.larder.filter((f) => !give.has(f.uid));
    }
    questMet(s, ctx, quest.id);
    if (quest.handover) events.push(hear(s, ctx, personId, `given:${quest.id}`, quest.handover));
  }
  return events;
}

/** The words of a scene as one line, for the log: what was said and thought, without who said it. */
export function sceneText(beats: Beat[]): string {
  return beats.map((b) => b.say ?? b.think).join(' ');
}

/** Grant what a scene's beats carry: rumours to the field guide, clues to the legend's checklist. */
function grantBeats(s: GameState, ctx: Ctx, beats: Beat[]): void {
  for (const b of beats) {
    if (b.rumour) applyRumour(s, ctx, b.rumour);
    if (b.clue) grantClue(s, ctx, b.clue);
  }
}

/** Play a scene: mark it heard, grant what it carries, and send it to the screen. Hearing anything is a talk. */
export function hear(s: GameState, ctx: Ctx, personId: string, key: string, beats: Beat[]): GameEvent {
  const ps = personSave(s, personId);
  if (!ps.heard.includes(key)) ps.heard.push(key);
  ps.lastTalkAt = ctx.now;
  grantBeats(s, ctx, beats);
  return { type: 'scene', scene: { personId, key, beats } };
}

/** Every "since" condition a person's words wait on, for one kind of "last". */
function sinceConds(content: Content, personId: string, last: 'talk' | 'visit'): Cond[] {
  const p = content.people[personId];
  const groups = [...(p?.remarks ?? []).map((r) => r.when), ...(p?.topics ?? []).map((t) => t.when), ...content.letters.filter((l) => l.from === personId).map((l) => l.when)];
  const out: Cond[] = [];
  for (const when of groups) for (const group of when) for (const c of group) if (c.type === 'since' && c.last === last) out.push(c.cond);
  return out;
}

/** What holds now of those conditions: the next talk or visit measures "since" from here. */
function snapshot(s: GameState, ctx: Ctx, personId: string, last: 'talk' | 'visit'): string[] {
  return [...new Set(sinceConds(ctx.content, personId, last).filter((c) => holds(c, s, ctx, scopeOf(personId))).map(condKey))];
}

/** The local day at a person's place, at a moment. */
const dayAt = (ctx: Ctx, locationId: string, now: number) => sunAt({ ...ctx, now }, locationId).local.dayKey;

/**
 * The remark this person makes now, if any: the highest priority that holds and has not been heard. One
 * that may be said again (`once: false`) is new again on a later day: once anything has been heard from
 * them today, it waits for tomorrow.
 */
export function remarkNow(s: GameState, ctx: Ctx, personId: string): Remark | null {
  const p = ctx.content.people[personId];
  const ps = s.people[personId];
  const heard = ps?.heard ?? [];
  const scope = scopeOf(personId);
  const again = !!p && !!ps?.lastTalkAt && dayAt(ctx, p.locationId, ps.lastTalkAt) !== dayAt(ctx, p.locationId, ctx.now);
  const fresh = (r: Remark) => !heard.includes(`remark:${r.id}`) || (!r.once && again);
  const ready = (p?.remarks ?? []).filter((r) => fresh(r) && whenHolds(r.when, s, ctx, scope) && !(r.unless && whenHolds(r.unless, s, ctx, scope)));
  return ready.sort((a, b) => b.priority - a.priority)[0] ?? null;
}

/** Topics the player can ask this person about now. */
export function topicsNow(s: GameState, ctx: Ctx, personId: string): Topic[] {
  return (ctx.content.people[personId]?.topics ?? []).filter((t) => whenHolds(t.when, s, ctx, scopeOf(personId)));
}

/** The errand this person has for you and has not yet put to you. */
function offerWaiting(s: GameState, ctx: Ctx, personId: string): Quest | null {
  const cur = currentQuest(s, ctx.content, personId, ctx);
  return cur && !cur.save && !s.people[personId]?.heard.includes(`offer:${cur.quest.id}`) ? cur.quest : null;
}

/** An errand of theirs is ready to report: until it is, their line is the one that asks for it. */
function waitingToHear(s: GameState, ctx: Ctx, personId: string): boolean {
  const cur = currentQuest(s, ctx.content, personId, ctx);
  return !!cur?.save && questReady(s, cur.quest, ctx);
}

/**
 * Their word of the day becomes their line (decisions entry 135): set the first time they are opened each
 * local day once met, and granted as it is set, because it shows at once with its stamp. Not while an errand
 * waits to be reported, when their line is the one that asks for it; it is set as the errand is reported.
 */
function setDaily(s: GameState, ctx: Ctx, personId: string): void {
  const p = ctx.content.people[personId];
  const ps = s.people[personId];
  if (!p?.daily || !ps?.heard.includes('meet') || waitingToHear(s, ctx, personId)) return;
  if (ps.daily?.day === dayAt(ctx, p.locationId, ctx.now)) return;
  const w = dailyWord(s, ctx, personId, p.daily);
  if (!w) return;
  ps.daily = { day: w.day, line: sceneText(w.beats) };
  grantBeats(s, ctx, w.beats);
}

/**
 * Opening a person, shop, market or museum. Only a first meeting plays by itself, followed by the errand
 * they have for you if one is ready, because a town's introductions chain through first errands. A fish
 * carried to them changes hands, and its scene plays. On every later visit nothing else plays: their word
 * of the day becomes their line, and the rest waits for the player to choose it.
 */
export function opening(s: GameState, ctx: Ctx, personId: string): GameEvent[] {
  const p: Person | undefined = ctx.content.people[personId];
  if (!p) return [];
  const ps = personSave(s, personId);
  const events: GameEvent[] = [];
  const met = ps.heard.includes('meet');
  if (!met) events.push(hear(s, ctx, personId, 'meet', p.meet));
  events.push(...handovers(s, ctx, personId));
  if (!met) {
    const q = offerWaiting(s, ctx, personId);
    if (q) events.push(hear(s, ctx, personId, `offer:${q.id}`, q.offer));
  } else setDaily(s, ctx, personId);
  return events;
}

/** "Anything I can do?": the errand they have for you, told. The panel then shows it, to take or leave. */
export function hearOffer(s: GameState, ctx: Ctx, personId: string): GameEvent[] {
  const q = offerWaiting(s, ctx, personId);
  return q ? [hear(s, ctx, personId, `offer:${q.id}`, q.offer)] : [];
}

/** "What's new?": the best remark that holds and has not been heard. Asked again, the next, until none is left. */
export function whatsNew(s: GameState, ctx: Ctx, personId: string): GameEvent[] {
  const r = remarkNow(s, ctx, personId);
  return r ? [hear(s, ctx, personId, `remark:${r.id}`, r.scene)] : [];
}

/** "Report back": the errand's ending, and its reward. Their next errand does not follow on: it waits to be asked for. */
export function reportBack(s: GameState, ctx: Ctx, personId: string): GameEvent[] {
  const cur = currentQuest(s, ctx.content, personId, ctx);
  if (!cur?.save) return [];
  const events = turnIn(s, ctx, cur.quest.id);
  setDaily(s, ctx, personId);
  return events;
}

/**
 * The player closes a person, having opened them at `openedAt`. If anything was heard from them meanwhile,
 * that was a talk: "since we last talked" counts from now. A shop opened only to trade is not a talk.
 */
export function parting(s: GameState, ctx: Ctx, personId: string, openedAt: number): void {
  const ps = s.people[personId];
  if (ps && ps.lastTalkAt >= openedAt) ps.talkHeld = snapshot(s, ctx, personId, 'talk');
}

/** What a person has for you that you have not heard (decisions entry 135): what lights the dot on their door, their portrait and their buttons. */
export interface News {
  /** Not met yet: the meeting plays as they are opened. */
  meet: boolean;
  /** An errand to hear: "Anything I can do?". */
  offer: boolean;
  /** An errand to report. */
  report: boolean;
  /** A remark waiting: "What's new?". */
  remark: boolean;
  /** Topics they can be asked about that have not been asked. */
  topics: string[];
}

export function newsFor(s: GameState, ctx: Ctx, personId: string): News {
  const heard = s.people[personId]?.heard ?? [];
  return {
    meet: !heard.includes('meet'),
    offer: !!offerWaiting(s, ctx, personId),
    report: waitingToHear(s, ctx, personId),
    remark: !!remarkNow(s, ctx, personId),
    topics: topicsNow(s, ctx, personId).filter((t) => !heard.includes(`topic:${t.id}`)).map((t) => t.id),
  };
}

/** Is there anything new from this person? */
export function hasNews(s: GameState, ctx: Ctx, personId: string): boolean {
  const n = newsFor(s, ctx, personId);
  return n.meet || n.offer || n.report || n.remark || n.topics.length > 0;
}

/**
 * What a person says at the top of their panel: the line that asks for an errand ready to report, else
 * their word of the day (with the stamp for the rumour it carries), else one of their idle lines.
 */
export function lineNow(s: GameState, ctx: Ctx, personId: string): { line: string; stamp: string | null } {
  const p = ctx.content.people[personId];
  if (waitingToHear(s, ctx, personId)) return { line: p.ready ?? 'Well? Tell me.', stamp: null };
  const daily = s.people[personId]?.daily;
  if (daily && daily.day === dayAt(ctx, p.locationId, ctx.now)) {
    // The rumour is the guide's own words, said last: find it in the line to stamp it.
    const r = Object.values(ctx.content.rumours).find((x) => daily.line.includes(x.text));
    return { line: daily.line, stamp: r ? stampFor(s, ctx.content, { say: r.text, rumour: r.id }) : null };
  }
  // Idle lines that wait on something (decisions entry 134) join the others once it holds.
  const idles = sayable(p.idle, s, ctx, scopeOf(personId));
  return { line: idles[(Math.floor(s.lastSeen / 60_000) + personId.length) % idles.length], stamp: null };
}

/** The person a door in town opens onto: a person, the market, the museum, or the keeper of a shop. */
export function whoIsAt(content: Content, h: Pick<Hotspot, 'kind' | 'ref'>): string | undefined {
  if (h.kind === 'shop') return content.shops[h.ref ?? '']?.keeper;
  if (h.kind === 'npc' || h.kind === 'market' || h.kind === 'museum') return h.ref && content.people[h.ref] ? h.ref : undefined;
  return undefined;
}

/** The door this person is behind, if it is open: where it is and its hotspot. */
export function doorOf(s: GameState, ctx: Ctx, personId: string): { locationId: string; hotspotId: string } | null {
  const loc = ctx.content.locations[ctx.content.people[personId]?.locationId ?? ''];
  const h = loc?.scene.hotspots.find((x) => whoIsAt(ctx.content, x) === personId && hotspotVisible(s, ctx, x));
  return h ? { locationId: loc.id, hotspotId: h.id } : null;
}

/** Ask a person about a topic. The first time, the whole scene; after that, the short answer if there is one. */
export function ask(s: GameState, ctx: Ctx, personId: string, topicId: string): GameEvent[] {
  const t = topicsNow(s, ctx, personId).find((x) => x.id === topicId);
  if (!t) return [];
  const key = `topic:${t.id}`;
  const before = !!s.people[personId]?.heard.includes(key);
  if (before && t.again) {
    personSave(s, personId).lastTalkAt = ctx.now;
    return [{ type: 'scene', scene: { personId, key: `again:${t.id}`, beats: [{ say: t.again }] } }];
  }
  const events: GameEvent[] = [hear(s, ctx, personId, key, t.scene)];
  if (!before && t.reward) events.push(...applyReward(s, ctx, t.reward, ctx.content.people[personId].name));
  // An errand that waits on this being asked.
  for (const { quest } of runningQuests(s, ctx)) {
    const g = quest.goal;
    if (g.type === 'heard' && g.personId === personId && g.topic === t.id) questMet(s, ctx, quest.id);
  }
  return events;
}

/** The player is leaving a place: "since your last visit" counts from now for the people there. */
export function leaving(s: GameState, ctx: Ctx, locationId: string): void {
  for (const p of Object.values(ctx.content.people)) {
    if (p.locationId === locationId && s.people[p.id]?.heard.length) personSave(s, p.id).visitHeld = snapshot(s, ctx, p.id, 'visit');
  }
}

const toast = (text: string, glyph?: string, tone: 'good' | 'warn' | 'info' = 'info'): GameEvent => ({ type: 'toast', text, glyph, tone });

/**
 * Pay out a reward. Coins and things show as they arrive; rumours and clues go
 * quietly into the guide and the checklist, because the scene that gives them
 * says them out loud.
 */
export function applyReward(s: GameState, ctx: Ctx, r: Reward, from: string): GameEvent[] {
  const events: GameEvent[] = [];
  if (r.coins) {
    s.coins += r.coins;
    s.stats.coinsEarned += r.coins;
    events.push(toast(`${from} pays you ${r.coins} coins.`, '◉', 'good'));
  }
  for (const i of r.items ?? []) {
    addItem(s, i.item, i.qty);
    events.push({ type: 'gain', itemId: i.item, qty: i.qty });
  }
  for (const id of r.rumours ?? []) applyRumour(s, ctx, id);
  for (const id of r.recipes ?? []) if (!s.recipesKnown.includes(id)) s.recipesKnown.push(id);
  for (const f of r.flags ?? []) s.flags[f] = true;
  for (const c of r.clues ?? []) grantClue(s, ctx, c);
  return events;
}

/** Letters wait for a town: one is delivered after any action there, the first whose time has come. */
export function checkLetters(s: GameState, ctx: Ctx): GameEvent[] {
  if (ctx.content.locations[s.locationId]?.kind !== 'port') return [];
  for (const l of ctx.content.letters) {
    if (s.letters[l.id] || !whenHolds(l.when, s, ctx, scopeOf(l.from))) continue;
    if (l.after) {
      // A reply: posted the first time the news is seen to hold, delivered once the days have passed.
      const posted = ((s.mail ??= {})[l.id] ??= ctx.now);
      if (ctx.now - posted < l.after * 86400e3) continue;
    }
    s.letters[l.id] = { at: ctx.now };
    const from = ctx.content.people[l.from]?.name ?? 'Someone';
    const events = l.reward ? applyReward(s, ctx, l.reward, from) : [];
    grantBeats(s, ctx, l.scene);
    log(s, ctx, 'letter', `${from}: “${sceneText(l.scene)}”`);
    return [{ type: 'scene', scene: { personId: l.from, key: `letter:${l.id}`, beats: l.scene, letter: true } }, { type: 'sfx', id: 'page' }, ...events];
  }
  return [];
}

/** What a rumour or clue beat adds, for the stamp beside it: "Field guide: snook, where and when" or "Old Ironjaw: bait". */
export function stampFor(s: GameState, content: Content, b: Beat): string | null {
  if (b.rumour) {
    const r = content.rumours[b.rumour];
    if (!r) return null;
    const words: Record<string, string> = { zone: 'where', phase: 'when', month: 'season', bait: 'bait' };
    const dims = Object.keys(words).filter((d) => r.fillsCells.some((c) => c.split(':')[0] === d)).map((d) => words[d]);
    const name = s.guide[r.speciesId]?.state === 'caught' ? content.species[r.speciesId].commonName.toLowerCase() : 'a fish not yet caught';
    const said = dims.length > 1 ? `${dims.slice(0, -1).join(', ')} and ${dims[dims.length - 1]}` : dims[0];
    return `Field guide: ${name}${said ? `, ${said}` : ''}`;
  }
  if (b.clue) {
    const [lid, dim] = b.clue.split(':');
    const leg = content.legendaries[lid];
    return leg ? `${leg.name}: ${dim}` : null;
  }
  return null;
}

/** A label for a scene in the "said before" list. */
export function heardLabel(content: Content, personId: string, key: string): string | null {
  const [kind, id] = key.split(':');
  const p = content.people[personId];
  if (kind === 'meet') return 'When we met';
  if (kind === 'offer') return content.quests[id] ? `“${content.quests[id].title}”` : null;
  if (kind === 'done') return content.quests[id] ? `“${content.quests[id].title}”: done` : null;
  // A quiz is made fresh each day, so there is nothing of it to play again.
  if (kind === 'ask') return content.quests[id]?.goal.type === 'answer' ? `“${content.quests[id].title}”: asked` : null;
  if (kind === 'given') return content.quests[id] ? `“${content.quests[id].title}”: handed over` : null;
  if (kind === 'topic') return p?.topics.find((t) => t.id === id)?.label ?? null;
  if (kind === 'remark') {
    const r = p?.remarks.find((x) => x.id === id);
    const first = r?.scene.find((b) => b.say)?.say ?? r?.scene[0].think;
    return first ? (first.length > 48 ? `${first.slice(0, 46)}…` : first) : null;
  }
  return null;
}

/** The beats of a scene heard before, to play again. */
export function heardBeats(content: Content, personId: string, key: string): Beat[] | null {
  const [kind, id] = key.split(':');
  const p = content.people[personId];
  if (kind === 'meet') return p?.meet ?? null;
  if (kind === 'offer') return content.quests[id]?.offer ?? null;
  if (kind === 'done') return content.quests[id]?.done ?? null;
  if (kind === 'ask') {
    const g = content.quests[id]?.goal;
    return g?.type === 'answer' ? g.scene : null;
  }
  if (kind === 'given') return content.quests[id]?.handover ?? null;
  if (kind === 'topic') return p?.topics.find((t) => t.id === id)?.scene ?? null;
  if (kind === 'remark') return p?.remarks.find((x) => x.id === id)?.scene ?? null;
  return null;
}
