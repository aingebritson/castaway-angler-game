/**
 * Conversations (improvement spec, work package 3). Everything people say is
 * a scene: a short run of beats, tapped through. Opening a person plays, in
 * order, their first meeting or the best remark that now holds, then the
 * errand they are offering. Topics wait to be asked about. Letters arrive in
 * town. Rumours and clues are said in a beat and stamped as they are said:
 * knowledge never arrives as a toast.
 */
import type { Content } from '../content/assemble';
import type { Beat, LessonCond, Person, Quest, QuestGoal, Remark, Reward, Topic } from '../content/schema';
export { SPEAKERS } from '../content/schema';
import { type Ctx, type GameEvent, addItem, applyRumour, grantClue, log, questMet, runningQuests } from './actions';
import { dailyWord } from './daily';
import { type Scope, condKey, holds } from './lessons';
import type { GameState, KeptFish, PersonSave, QuestSave } from './state';

/** A scene to play: who is speaking, what it is, and its beats. */
export interface SceneMsg {
  personId: string;
  /** "meet", "remark:<id>", "offer:<quest>", "done:<quest>", "given:<quest>", "topic:<id>", "again:<id>", "letter:<id>", "daily:<day>". */
  key: string;
  beats: Beat[];
  letter?: boolean;
  /** Played again from the "said before" list: nothing is granted or marked. */
  replay?: boolean;
}

const scopeOf = (personId: string): Scope => ({ personId });

/** Any one group holding is enough; every condition in it must hold. */
export function whenHolds(when: LessonCond[][], s: GameState, ctx: Ctx, scope?: Scope): boolean {
  return when.some((group) => group.every((c) => holds(c, s, ctx, undefined, scope)));
}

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

/** The fish that would go toward a `deliverFish` goal: from the basket and the larder. */
export function fishFor(s: GameState, g: Extract<QuestGoal, { type: 'deliverFish' }>): KeptFish[] {
  const fit = [...s.creel, ...s.larder].filter((f) => (!g.speciesId || f.speciesId === g.speciesId) && (!g.speciesIds || g.speciesIds.includes(f.speciesId)) && (!g.minCm || f.lengthCm >= g.minCm));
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
    const fish = fishFor(s, g);
    if (!enoughFish(g, fish)) continue;
    const give = new Set(fish.map((f) => f.uid));
    s.creel = s.creel.filter((f) => !give.has(f.uid));
    s.larder = s.larder.filter((f) => !give.has(f.uid));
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

/** Play a scene: mark it heard, grant what it carries, and send it to the screen. */
export function hear(s: GameState, ctx: Ctx, personId: string, key: string, beats: Beat[]): GameEvent {
  const ps = personSave(s, personId);
  if (!ps.heard.includes(key)) ps.heard.push(key);
  grantBeats(s, ctx, beats);
  return { type: 'scene', scene: { personId, key, beats } };
}

/** Every "since" condition a person's words wait on, for one kind of "last". */
function sinceConds(content: Content, personId: string, last: 'talk' | 'visit'): LessonCond[] {
  const p = content.people[personId];
  const groups = [...(p?.remarks ?? []).map((r) => r.when), ...(p?.topics ?? []).map((t) => t.when), ...content.letters.filter((l) => l.from === personId).map((l) => l.when)];
  const out: LessonCond[] = [];
  for (const when of groups) for (const group of when) for (const c of group) if (c.type === 'since' && c.last === last) out.push(c.cond);
  return out;
}

/** What holds now of those conditions: the next talk or visit measures "since" from here. */
function snapshot(s: GameState, ctx: Ctx, personId: string, last: 'talk' | 'visit'): string[] {
  return [...new Set(sinceConds(ctx.content, personId, last).filter((c) => holds(c, s, ctx, undefined, scopeOf(personId))).map(condKey))];
}

/** The remark this person makes now, if any: the highest priority that holds and has not been heard (or may be said again). */
export function remarkNow(s: GameState, ctx: Ctx, personId: string): Remark | null {
  const p = ctx.content.people[personId];
  const heard = s.people[personId]?.heard ?? [];
  const scope = scopeOf(personId);
  const ready = (p?.remarks ?? []).filter((r) => (!r.once || !heard.includes(`remark:${r.id}`)) && whenHolds(r.when, s, ctx, scope) && !(r.unless && whenHolds(r.unless, s, ctx, scope)));
  return ready.sort((a, b) => b.priority - a.priority)[0] ?? null;
}

/** Topics the player can ask this person about now. */
export function topicsNow(s: GameState, ctx: Ctx, personId: string): Topic[] {
  return (ctx.content.people[personId]?.topics ?? []).filter((t) => whenHolds(t.when, s, ctx, scopeOf(personId)));
}

/**
 * Opening a person, shop or market. Plays the first meeting, or else the best
 * remark that holds (one per visit), then the errand on offer if it has not
 * been heard. A fish handed over takes the visit's remark. `remarks: false`
 * after handing in an errand, within one visit.
 */
export function talk(s: GameState, ctx: Ctx, personId: string, opts: { remarks?: boolean } = {}): GameEvent[] {
  const p: Person | undefined = ctx.content.people[personId];
  if (!p) return [];
  const ps = personSave(s, personId);
  const events: GameEvent[] = [];
  const met = ps.heard.includes('meet');
  if (!met) events.push(hear(s, ctx, personId, 'meet', p.meet));
  else if (opts.remarks !== false) {
    // The word of the day comes first, once a day; it is not kept with what they have said.
    if (p.daily) {
      const w = dailyWord(s, ctx, personId, p.daily);
      if (w && ps.daily?.day !== w.day) {
        ps.daily = { day: w.day, line: w.beats[0].say! };
        grantBeats(s, ctx, w.beats);
        events.push({ type: 'scene', scene: { personId, key: `daily:${w.day}`, beats: w.beats } });
      }
    }
  }
  const given = handovers(s, ctx, personId);
  if (met && opts.remarks !== false && !given.length) {
    const r = remarkNow(s, ctx, personId);
    if (r) events.push(hear(s, ctx, personId, `remark:${r.id}`, r.scene));
  }
  events.push(...given);
  const cur = currentQuest(s, ctx.content, personId, ctx);
  if (cur && !cur.save && !ps.heard.includes(`offer:${cur.quest.id}`)) events.push(hear(s, ctx, personId, `offer:${cur.quest.id}`, cur.quest.offer));
  // "Since we last talked" counts from now.
  ps.lastTalkAt = ctx.now;
  ps.talkHeld = snapshot(s, ctx, personId, 'talk');
  return events;
}

/** Ask a person about a topic. The first time, the whole scene; after that, the short answer if there is one. */
export function ask(s: GameState, ctx: Ctx, personId: string, topicId: string): GameEvent[] {
  const t = topicsNow(s, ctx, personId).find((x) => x.id === topicId);
  if (!t) return [];
  const key = `topic:${t.id}`;
  const before = !!s.people[personId]?.heard.includes(key);
  if (before && t.again) return [{ type: 'scene', scene: { personId, key: `again:${t.id}`, beats: [{ say: t.again }] } }];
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
  if (kind === 'given') return content.quests[id]?.handover ?? null;
  if (kind === 'topic') return p?.topics.find((t) => t.id === id)?.scene ?? null;
  if (kind === 'remark') return p?.remarks.find((x) => x.id === id)?.scene ?? null;
  return null;
}
