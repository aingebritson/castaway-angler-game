import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Beat } from '../content/schema';
import { formatLength, formatWeight } from '../sim/catch';
import { type Reveal, fishToBait, has, keepFish, releaseFish, creelLimit } from '../state/actions';
import { keepLegend, legendKeepable, legendRec, releaseLegend } from '../state/legends';
import { canPreserve, museumWants, preserve } from '../state/museum';
import { afterAsk, answer } from '../state/questions';
import { type SceneMsg, stampFor } from '../state/talk';
import { FishArt, GRADE_LABEL, ItemIcon, LegendArt, Portrait } from './bits';
import { useGame, useGameState } from './hooks';

/** The reveal: what came up, how big, and what to do with it. */
export function RevealCard({ reveal, onDone }: { reveal: Reveal; onDone(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const sp = store.content.species[reveal.speciesId];
  const knife = has(s, 'stone-knife') || has(s, 'fillet-knife');
  const full = s.creel.length >= creelLimit(s, store.content);
  const sized = !!sp.lengthWeight;
  const wanted = !reveal.releaseOnly && !reveal.bagged && canPreserve(s, store.content, sp.id);
  const notes = revealNotes(reveal, store);
  const said = reveal.companion ? store.content.people[reveal.companion.personId] : null;
  const act = (fn: typeof keepFish) => {
    store.run(fn, reveal);
    onDone();
  };
  if (reveal.legendaryId) return <LegendCard reveal={reveal} onDone={onDone} />;
  return (
    <div class="card-wrap">
      <div class="card">
        <div>
          {reveal.isNew && <span class="banner new">New species</span>}
          {reveal.isPB && <span class="banner pb">Personal best</span>}
          {reveal.releaseOnly && <span class="banner prot">{reveal.limitCm ? `Over ${formatLength(reveal.limitCm)}: goes back` : reveal.underCm ? `Under ${formatLength(reveal.underCm)}: goes back` : 'Protected'}</span>}
        </div>
        <div class="art"><FishArt speciesId={sp.id} width={280} /></div>
        <h2>{sp.commonName}</h2>
        <div class="sci">{sp.scientificName}</div>
        {sized && (
          <div class="measure">
            <div>{formatLength(reveal.lengthCm)}<small>Length ({sp.lengthCm.measure})</small></div>
            <div>{formatWeight(reveal.weightG)}<small>Weight</small></div>
          </div>
        )}
        {sized && <span class={`pill ${reveal.grade}`}>{GRADE_LABEL[reveal.grade]}</span>}
        {notes.length > 0 && <div class="reveal-notes">{notes.map((n) => <span key={n}>{n}</span>)}</div>}
        {said && reveal.companion && <p class="said"><b>{said.name}</b> <span class="quote">{reveal.companion.text}</span></p>}
        {reveal.isNew && <p class="quote" style={{ fontSize: '15px', textAlign: 'left' }}>{sp.description}</p>}
        {s.stats.catches <= 1 && !s.flags.launched && !reveal.bagged && !reveal.releaseOnly && (
          <p class="tip">Keep it. Kept fish go in your basket, and later, with a knife, a fish gives you bait and a bone for a bigger hook.</p>
        )}
        {reveal.bagged ? (
          <>
            <p class="muted">Into the bait bag.</p>
            <div class="actions"><button class="btn" onClick={onDone}>Good</button></div>
          </>
        ) : reveal.releaseOnly ? (
          <>
            <p class="muted">{sp.conservation.releaseOnly ? sp.conservation.note ?? 'A protected species.'
              : reveal.limitCm ? `Over the size limit here (${formatLength(reveal.limitCm)}).`
              : reveal.underCm ? `Under the legal size here (${formatLength(reveal.underCm)}). It needs to grow.` : sp.conservation.note ?? 'A protected species.'} It goes back; the field guide keeps the record.</p>
            <div class="actions"><button class="btn" onClick={() => act(releaseFish)}>Release</button></div>
          </>
        ) : (
          <>
            {full && <p class="muted">The catch basket is full.</p>}
            {wanted && (
              <div class="actions">
                <button class="btn gold" onClick={() => act(preserve)}>🫙 Preserve for the museum</button>
              </div>
            )}
            <div class="actions">
              <button class="btn" disabled={full} onClick={() => act(keepFish)}>Keep</button>
              <button class="btn alt" onClick={() => act(releaseFish)}>Release</button>
              {sp.kind === 'fish' && <button class="btn alt" disabled={!knife} onClick={() => act(fishToBait)}>Cut bait</button>}
            </div>
            {sp.kind === 'fish' && !knife && <p class="muted" style={{ marginBottom: 0 }}>Cutting bait needs a knife.</p>}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * A legend landed (improvement spec 12.5): his painting, his lore, his length against the largest of his kind on
 * record, and the choice, with his story either way. Landed again after he was let go: no choice to make twice.
 */
function LegendCard({ reveal, onDone }: { reveal: Reveal; onDone(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const leg = c.legendaries[reveal.legendaryId!];
  const sp = c.species[leg.speciesId];
  const rec = legendRec(s, leg.id);
  const again = rec.landed > 1;
  const named = leg.tier === 'named';
  // A protected kind goes back, however long the town has waited for him.
  const keepable = legendKeepable(c, leg.id);
  const said = reveal.companion ? c.people[reveal.companion.personId] : null;
  const share = Math.round((100 * reveal.lengthCm) / sp.lengthCm.max);
  const act = (fn: typeof keepLegend) => {
    store.run(fn, reveal);
    onDone();
  };
  return (
    <div class="card-wrap">
      <div class="card">
        <div><span class={`banner ${named ? 'named' : 'leg'}`}>{named ? 'Named fish' : 'Legendary'}</span>{!keepable && <span class="banner prot">Protected</span>}</div>
        <div class="art"><LegendArt legendId={leg.id} width={named ? 240 : 280} /></div>
        <h2>{leg.name}</h2>
        <div class="sci">{sp.commonName} · {sp.scientificName}</div>
        <div class="measure">
          <div>{formatLength(reveal.lengthCm)}<small>Length ({sp.lengthCm.measure})</small></div>
          <div>{formatWeight(reveal.weightG)}<small>Weight</small></div>
        </div>
        <div class="reveal-notes">
          <span>{share >= 100 ? `Longer than the record for his kind, ${formatLength(sp.lengthCm.max)}` : `${share}% of the largest ${sp.commonName.toLowerCase()} on record, ${formatLength(sp.lengthCm.max)}`}</span>
          {again && <span>Landed {rec.landed} times</span>}
        </div>
        {said && reveal.companion && <p class="said"><b>{said.name}</b> <span class="quote">{reveal.companion.text}</span></p>}
        {!again && leg.story?.landed && <p class="quote" style={{ fontSize: '15px', textAlign: 'left' }}>{leg.story.landed}</p>}
        <p class="quote" style={{ fontSize: '15px', textAlign: 'left' }}>{leg.lore}</p>
        {!again && leg.story && (
          <>
            {keepable && leg.story.keep && <p class="legend-story"><b>Keep him</b>{leg.story.keep}</p>}
            <p class="legend-story"><b>{keepable ? 'Let him go' : 'He goes back'}</b>{leg.story.release}</p>
          </>
        )}
        <div class="actions">
          {keepable && <button class="btn gold" onClick={() => act(keepLegend)}>Keep him</button>}
          <button class={`btn ${keepable ? 'alt' : 'gold'}`} onClick={() => act(releaseLegend)}>{again ? 'Let him go again' : 'Let him go'}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * The small facts under a catch (spec section 11.6): how close it came to the best of its kind, the order on the
 * board it would fill and what that pays, and whether the museum still wants one.
 */
function revealNotes(reveal: Reveal, store: ReturnType<typeof useGame>['store']): string[] {
  const s = store.state;
  const c = store.content;
  const sp = c.species[reveal.speciesId];
  const out: string[] = [];
  if (!sp.lengthWeight || reveal.bagged) return out;
  const gap = reveal.prevBestCm != null && !reveal.isPB && !reveal.isNew ? reveal.prevBestCm - reveal.lengthCm : null;
  if (gap != null && gap >= 0 && gap <= Math.max(3, reveal.prevBestCm! * 0.15)) out.push(gap < 1 ? 'A hair short of your best' : `${Math.round(gap)} cm short of your best`);
  const here = c.locations[s.locationId]?.regionId;
  const board = s.orders && c.locations[s.orders.portId]?.regionId === here ? s.orders.list : [];
  const order = reveal.releaseOnly ? null : board.find((o) => !o.filled && o.speciesId === sp.id && reveal.lengthCm >= o.minCm);
  if (order) out.push(`Fills an order on the board: ${order.pay} coins`);
  const museumKnown = Object.values(c.locations).some((l) => l.scene.hotspots.some((h) => h.kind === 'museum' && s.people[h.ref ?? '']?.heard.includes('meet')));
  if (museumKnown && museumWants(s, c, sp.id)) out.push('Not yet in the museum');
  return out;
}

/** What a lesson lets you do now: the effect, and chips for what can now be made. */
function LessonNow({ lessonId }: { lessonId: string }) {
  const { store } = useGame();
  const c = store.content;
  const l = c.lessons.find((x) => x.id === lessonId)!;
  return (
    <>
      <div class="lesson-box">
        <b>How it works</b>
        <p>{l.lesson}</p>
      </div>
      <div class="lesson-now">
        <b>Now</b>
        <p>{l.effect}</p>
        {l.unlocks.recipes.length > 0 && (
          <div class="need" style={{ justifyContent: 'center' }}>
            {l.unlocks.recipes.map((r) => {
              const out = c.items[c.recipes[r].output.item];
              return <span key={r} class="chip ok"><ItemIcon id={out.id} size={16} /> {out.name}</span>;
            })}
          </div>
        )}
      </div>
    </>
  );
}

export interface PageMsg {
  pageId: string;
  lessonId?: string;
  seen?: string;
}

/**
 * A page from the earlier castaway's journal, come up on the line just when
 * the castaway needed it: what had happened, the page, and what it teaches.
 */
export function PageCard({ msg, onDone }: { msg: PageMsg; onDone(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const page = store.content.pages.find((p) => p.id === msg.pageId)!;
  const first = page.order === store.content.pages[0]?.order;
  return (
    <div class="card-wrap">
      <div class="card pagecard">
        <span class="banner new">A message in a bottle</span>
        <p class="page-pre">
          {msg.seen && <>{msg.seen} </>}
          {first
            ? 'Then the next cast came back heavy: a bottle, corked and sealed with wax. Inside, dry, a page torn from somebody’s notebook. The handwriting is not mine. Somebody else was stranded here, before me.'
            : 'Then the next cast came back heavy: another bottle, and another page in the same hand.'}
        </p>
        <div class="page-sheet">
          <div class="page-kicker">From the other castaway’s journal</div>
          <h2>{page.title}</h2>
          <div class="body">{page.text}</div>
        </div>
        {msg.lessonId && <LessonNow lessonId={msg.lessonId} />}
        {page.rumours.length + page.clues.length > 0 && (
          <div class="learned">
            {page.rumours.map((id) => <div key={id} class="stamp">→ {stampFor(s, store.content, { say: '', rumour: id })}</div>)}
            {page.clues.map((id) => <div key={id} class="stamp">→ {stampFor(s, store.content, { say: '', clue: id })}</div>)}
          </div>
        )}
        <div class="actions"><button class="btn" onClick={onDone}>Keep the page</button></div>
      </div>
    </div>
  );
}

/** One beat of a scene: said by the scene's person, by someone else or by the castaway, or thought. */
function BeatView({ b, personId }: { b: Beat; personId: string }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const stamp = stampFor(s, c, b);
  if (b.think) return <p class="b think">{b.think}</p>;
  const who = b.who && b.who !== personId ? b.who : null;
  return (
    <div class={`b ${who === 'me' ? 'me' : who ? 'other' : ''}`}>
      {who && <span class="who">{who === 'me' ? 'Me' : who === 'stranger' ? 'Someone' : c.people[who]?.name}</span>}
      <p>{b.say}</p>
      {stamp && <span class="stamp">→ {stamp}</span>}
    </div>
  );
}

/** A beat on the card: its place in the scene as it was written, for a question, and the answer picked. */
interface Shown {
  b: Beat;
  at: number;
  picked?: number;
}

/**
 * A scene: someone talking, a beat at a time. Tap the card for the next beat
 * and to close at the end; tap outside it to see the whole scene at once.
 * A question stops it until an answer is picked, and what is said to that comes next (decisions entry 196).
 */
export function SceneCard({ msg, onDone }: { msg: SceneMsg; onDone(): void }) {
  const { store, audio } = useGame();
  const p = store.content.people[msg.personId];
  const [beats, setBeats] = useState<Shown[]>(() => msg.beats.map((b, at) => ({ b, at })));
  const [shown, setShown] = useState(1);
  const last = beats[shown - 1];
  const asking = !!last?.b.ask && last.picked == null;
  const end = shown >= beats.length && !asking;
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = body.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [shown, asking]);
  const done = () => {
    // An errand that was the question is over once it has been answered: whoever asked has just heard.
    if (!msg.replay) store.run(afterAsk, msg.personId, msg.key);
    onDone();
  };
  const on = (all: boolean) => (e: Event) => {
    e.stopPropagation();
    if (asking) return;
    if (end) return done();
    const stop = beats.findIndex((x, i) => i >= shown && x.b.ask && x.picked == null);
    setShown(all ? (stop < 0 ? beats.length : stop + 1) : shown + 1);
  };
  const pick = (i: number) => (e: Event) => {
    e.stopPropagation();
    audio.play('tap');
    const next = store.act(answer, msg.personId, msg.key, last.at, i, msg.replay);
    setBeats([...beats.slice(0, shown - 1), { ...last, picked: i }, ...next.map((b) => ({ b, at: -1 })), ...beats.slice(shown)]);
    if (next.length || shown < beats.length) setShown(shown + 1);
  };
  return (
    <div class="talk-wrap" onClick={on(true)}>
      <div class={`talk ${msg.letter ? 'letter' : ''}`} onClick={on(false)}>
        <div class="talk-head">
          <Portrait id={msg.personId} size={msg.letter ? 52 : 84} />
          <div>
            {msg.letter && <span class="kicker">A letter</span>}
            <b>{msg.letter ? `From ${p?.name}` : p?.name}</b>
            {!msg.letter && <span class="muted">{p?.role}</span>}
          </div>
        </div>
        <div class="beats" ref={body}>
          {beats.slice(0, shown).map((x, i) => (
            <Fragment key={i}>
              <BeatView b={x.b} personId={msg.personId} />
              {x.picked != null && <div class="b me"><p>{x.b.ask!.answers[x.picked].text}</p></div>}
            </Fragment>
          ))}
        </div>
        {asking && (
          <div class="answers">
            {last.b.ask!.answers.map((a, i) => <button key={i} class="btn small" onClick={pick(i)}>{a.text}</button>)}
            {/* An errand keeps: its question can be left and asked for again. Anything else is said once. */}
            {(msg.replay || msg.key.startsWith('ask:')) && <button class="answer-later" onClick={(e) => { e.stopPropagation(); onDone(); }}>{msg.replay ? 'Close' : 'Not now'}</button>}
          </div>
        )}
        <div class="talk-tap">{asking ? 'Pick an answer' : end ? 'Tap to close' : 'Tap for more · outside for all'}</div>
      </div>
    </div>
  );
}

export interface ThoughtMsg {
  id: number;
  lines: string[];
  /** The next goal said out loud, rather than a story thought. */
  mind?: boolean;
}

/**
 * The castaway thinking: a few lines that drift in over the scene. Tap to
 * carry on. Taps in the first moment are ignored so a cast in progress does
 * not dismiss it unread.
 */
export function ThoughtCard({ msg, onDone }: { msg: ThoughtMsg; onDone(): void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setArmed(true), 500 + msg.lines.length * 250);
    return () => clearTimeout(id);
  }, [msg.id]);
  return (
    <div class={`thought-wrap ${msg.mind ? 'mind' : ''}`} onClick={() => armed && onDone()}>
      <div class="tcard">
        {msg.mind && <b class="thought-k">On my mind</b>}
        {msg.lines.map((l, i) => <p key={i} style={{ animationDelay: `${0.15 + i * 0.55}s` }}>{l}</p>)}
        <div class={`thought-tap ${armed ? 'on' : ''}`}>Tap to carry on</div>
      </div>
    </div>
  );
}

/** What was in the trap. */
export function HaulCard({ reveals, soakH, onDone }: { reveals: Reveal[]; soakH: number; onDone(): void }) {
  const { store } = useGame();
  return (
    <div class="card-wrap">
      <div class="card">
        <span class="banner new">Trap hauled</span>
        <h2>{reveals.length ? `${reveals.length} in the trap` : 'Empty'}</h2>
        <p class="muted">Soaked for {soakH < 1.5 ? 'about an hour' : `${Math.round(soakH)} hours`}.</p>
        {reveals.map((r, i) => {
          const sp = store.content.species[r.speciesId];
          return (
            <div class="item" key={i} style={{ textAlign: 'left' }}>
              <div class="ic" style={{ width: '70px' }}><FishArt speciesId={sp.id} width={64} /></div>
              <div class="grow">
                <div class="t">{sp.commonName} {r.isNew && <span class="pill large">New</span>}</div>
                <div class="d">{formatLength(r.lengthCm)} · {formatWeight(r.weightG)}{r.releaseOnly ? ' · released' : ''}</div>
              </div>
            </div>
          );
        })}
        {!reveals.length && <p class="quote">Nothing but a scrap of bait and a cross-looking hermit crab.</p>}
        <div class="actions"><button class="btn" onClick={onDone}>Good</button></div>
      </div>
    </div>
  );
}

export interface ToastMsg {
  id: number;
  text: string;
  glyph?: string;
  tone?: string;
}

export function Toasts({ toasts, gains }: { toasts: ToastMsg[]; gains: { id: number; itemId: string; qty: number }[] }) {
  const { store } = useGame();
  return (
    <>
      <div class="toasts">
        {toasts.map((t) => (
          <div key={t.id} class={`toast ${t.tone ?? ''}`}>
            {t.glyph && <span style={{ fontSize: '18px' }}>{t.glyph}</span>}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
      <div class="gains">
        {gains.map((g) => (
          <div key={g.id} class="gainchip">
            +{g.qty} <ItemIcon id={g.itemId} size={16} /> {store.content.items[g.itemId]?.name}
          </div>
        ))}
      </div>
    </>
  );
}

/** Leaving the island. */
export function EndingCard({ onDone, hasPort }: { onDone(): void; hasPort: boolean }) {
  const s = useGameState();
  const { store } = useGame();
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setStep(1), 600);
    return () => clearTimeout(id);
  }, []);
  const species = Object.entries(s.guide).filter(([id, e]) => e.state === 'caught' && store.content.species[id]?.kind !== 'sighting').length;
  const days = Math.max(1, Math.round((s.lastSeen - s.createdAt) / 86_400_000));
  return (
    <div class="card-wrap" style={{ background: 'rgba(4,12,18,.86)' }}>
      <div class="card" style={{ opacity: step ? 1 : 0, transition: 'opacity .8s' }}>
        <div style={{ fontSize: '54px' }}>⛵</div>
        <h2>The island falls astern</h2>
        <p class="quote" style={{ fontSize: '16px' }}>
          The sail fills. The raft creaks, and holds. Behind you a line of palms sinks into the sea, and with it the wreck, the tide pools,
          and a great silver fish you never turned.
        </p>
        <p class="quote" style={{ fontSize: '16px' }}>West-south-west. Two days, if the wind holds.</p>
        <hr />
        <div class="measure">
          <div>{days}<small>{days === 1 ? 'Day' : 'Days'} cast away</small></div>
          <div>{species}<small>Species caught</small></div>
          <div>{s.stats.catches}<small>Catches</small></div>
        </div>
        <div class="actions">
          <button class="btn" onClick={onDone}>{hasPort ? 'Sail on' : 'Keep fishing'}</button>
        </div>
      </div>
    </div>
  );
}

export interface LessonMsg {
  lessonId: string;
  seen: string;
}

/** A lesson learned: what just happened, the fishing idea behind it, and what it unlocks. */
export function LessonCard({ msg, onDone }: { msg: LessonMsg; onDone(): void }) {
  const { store } = useGame();
  const l = store.content.lessons.find((x) => x.id === msg.lessonId)!;
  return (
    <div class="card-wrap">
      <div class="card lessoncard">
        <span class="banner new">Learned something</span>
        <div class="lesson-glyph">{l.glyph}</div>
        <h2>{l.title}</h2>
        <p class="quote seen">{msg.seen}</p>
        <LessonNow lessonId={l.id} />
        <div class="actions"><button class="btn" onClick={onDone}>Got it</button></div>
      </div>
    </div>
  );
}
