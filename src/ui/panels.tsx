import { useState } from 'preact/hooks';
import { assetUrl } from '../platform/assets';
import type { Item, Recipe, WaterLevel } from '../content/schema';
import { lockReason, locationOpen, lookOnly, onMap, reachFor, regionOpen, tideLines, waterNow, whyNoCast, zoneLock, zonesNow } from '../state/travel';
import { castRange, fishValue, formatLength, formatWeight, rigPower } from '../sim/catch';
import { craftCheck, pickProvisions, recipeView } from '../sim/world';
import { sourceOf } from '../state/sources';
import {
  RAFT_PARTS, addItem, cleanFish, craft, creelLimit, curable, equip, has, launchRaft, rackAdd, rackAt, rackCollect, rackHere, rackProgress, rackReady, raftStatus,
  releaseKept, rigOf, fishKinds, setMethod, sunAt, trapHaul, trapPeek, trapSet, travel,
} from '../state/actions';
import { curedWord } from '../state/port';
import { STAGE_NAMES, nextGoal, stage } from '../state/goals';
import { listLines } from '../state/legends';
import { canPreserve, preserveKept } from '../state/museum';
import { type GameState, decodeSave, encodeSave } from '../state/state';
import { FishArt, GRADE_LABEL, ItemIcon, Sheet, Switch, Tab, freshLabel } from './bits';
import { useGame, useGameState, useTick } from './hooks';

const KIND_ORDER: Item['kind'][] = ['bait', 'hook', 'lure', 'rod', 'line', 'reel', 'float', 'sinker', 'trap', 'tool', 'utility', 'station', 'material', 'goods', 'raft', 'boat', 'chart'];

// ---------- bag ----------

/**
 * The other castaway's list (improvement spec 13.1): a line in his hand for each fish, and beside it, in pencil,
 * what has become of that fish since the castaway took up the list.
 */
function TheList() {
  const { store } = useGame();
  const s = useGameState();
  const lines = listLines(s, store.content);
  const mark = (rec: ReturnType<typeof listLines>[number]['rec']) =>
    !rec ? null : rec.fate === 'kept' ? 'Landed. On the wall.' : rec.landed ? `Landed${rec.landed > 1 ? ` ${rec.landed} times` : ''}, and let go.` : rec.lost ? `Hooked and lost${rec.lost > 1 ? `, ${rec.lost} times` : ''}.` : null;
  return (
    <div class="pagecard list-card">
      <div class="page-sheet">
        <div class="page-kicker">Folded in the tin, in his hand</div>
        {lines.map(({ leg, line, rec }, i) => (
          <div key={leg.id}>
            {leg.list!.heard && !lines[i - 1]?.leg.list!.heard && <hr class="list-rule" />}
            <div class="list-line">
              <span class="n">{leg.list!.order}.</span>
              <span class="body">{line}</span>
              {mark(rec) && <span class="pencil">{mark(rec)}</span>}
            </div>
          </div>
        ))}
        {/* The lines for regions still to come are there, too faint to read yet (decisions entry 101). */}
        <div class="list-faint">More lines below, in pencil, too faint to read.</div>
      </div>
    </div>
  );
}

export function BagPanel({ onClose, initial = 'items' }: { onClose(): void; initial?: 'items' | 'catch' | 'larder' }) {
  const { store } = useGame();
  const s = useGameState();
  const [tab, setTab] = useState(initial);
  const [sel, setSel] = useState<string | null>(null);
  const items = Object.keys(s.inventory)
    .filter((id) => s.inventory[id] > 0 && store.content.items[id])
    .sort((a, b) => KIND_ORDER.indexOf(store.content.items[a].kind) - KIND_ORDER.indexOf(store.content.items[b].kind));
  const selItem = sel ? store.content.items[sel] : null;
  const knife = has(s, 'stone-knife') || has(s, 'fillet-knife');
  // Only what is actually on the end of the line: a lure in the box does nothing while fishing bait.
  const onRig = (id: string) => {
    const r = s.rig;
    const used = [r.rod, r.line, r.reel, ...(r.method === 'lure' ? [r.lure] : [r.hook, r.bait, r.float, r.sinker])];
    return used.includes(id);
  };
  return (
    <Sheet
      title="Bag" onClose={onClose} tall
      tabs={<>
        <Tab on={tab === 'items'} onClick={() => setTab('items')}>Things</Tab>
        <Tab on={tab === 'catch'} onClick={() => setTab('catch')}>Catch {s.creel.length}/{creelLimit(s, store.content)}</Tab>
        <Tab on={tab === 'larder'} onClick={() => setTab('larder')}>Larder {s.larder.length}</Tab>
      </>}
    >
      {tab === 'items' && (
        <>
          {!items.length && <p class="quote muted">Empty pockets. The beach is a good place to start filling them.</p>}
          <div class="grid">
            {items.map((id) => (
              <button key={id} class={`cell ${sel === id ? 'sel' : ''}`} onClick={() => setSel(sel === id ? null : id)}>
                <ItemIcon id={id} size={30} />
                {s.inventory[id] > 1 && <span class="q">{s.inventory[id]}</span>}
                {onRig(id) && <span class="tagrig">on rig</span>}
              </button>
            ))}
          </div>
          {selItem && (
            <div class="detail">
              <b>{selItem.name}</b> <span class="muted">×{s.inventory[selItem.id]}{onRig(selItem.id) ? ' · on the rig now' : ''}</span>
              <div>{selItem.desc}</div>
              {selItem.value != null && s.flags.launched && <div class="muted">Sells for about {selItem.value} coins.</div>}
              {selItem.reads === 'list' && <TheList />}
            </div>
          )}
        </>
      )}
      {tab === 'catch' && (
        <>
          {!s.creel.length && <p class="quote muted">Nothing in the basket. Keep a fish and it lands here.</p>}
          {s.creel.map((f) => {
            const sp = store.content.species[f.speciesId];
            return (
              <div class="item" key={f.uid}>
                <div class="ic" style={{ width: '66px' }}><FishArt speciesId={sp.id} width={60} /></div>
                <div class="grow">
                  <div class="t">{sp.commonName}</div>
                  <div class="d">{formatLength(f.lengthCm)} · {formatWeight(f.weightG)} · <span class={`pill ${f.grade}`}>{GRADE_LABEL[f.grade]}</span></div>
                  {s.flags.launched && <div class="d muted">{freshLabel(store.content, f, store.ctx().now, has(s, 'cooler'))}</div>}
                </div>
                {canPreserve(s, store.content, sp.id) && <button class="btn small gold" title="Preserve for the museum" onClick={() => store.run(preserveKept, f.uid)}>Preserve</button>}
                {sp.kind === 'fish' && <button class="btn small alt" disabled={!knife} onClick={() => store.run(cleanFish, f.uid)}>Clean</button>}
                <button class="btn small alt" onClick={() => store.run(releaseKept, f.uid)}>Release</button>
              </div>
            );
          })}
          {s.creel.length > 0 && <p class="muted">Cleaning a fish gives cut bait and a bone. {knife ? '' : 'It needs a knife. '}{s.flags.launched ? 'A fish sells for less once it is past fresh; a town’s smokehouse cures it to keep its price.' : 'Smoke fish on the rack at camp.'}{has(s, 'specimen-kit') ? ' Preserve one of a kind the museum still wants, and it is theirs at once.' : ''}</p>}
        </>
      )}
      {tab === 'larder' && (
        <>
          {!s.larder.length && <p class="quote muted">{s.flags.launched ? 'Nothing cured yet. A town’s smokehouse will fix that.' : 'No smoked fish yet. A drying rack over the campfire will fix that.'}</p>}
          {s.larder.map((f) => {
            const sp = store.content.species[f.speciesId];
            return (
              <div class="item" key={f.uid}>
                <div class="ic" style={{ width: '66px' }}><FishArt speciesId={sp.id} width={60} /></div>
                <div class="grow">
                  <div class="t">{curedWord(store.content, f)} {sp.commonName.toLowerCase()}</div>
                  <div class="d">{formatLength(f.lengthCm)}{s.flags.launched ? ` · worth ${fishValue(sp, f.grade, store.content.balance, true)}` : ''}</div>
                </div>
              </div>
            );
          })}
        </>
      )}
    </Sheet>
  );
}

// ---------- rig ----------

const SLOTS: { slot: 'rod' | 'line' | 'reel' | 'hook' | 'bait' | 'lure' | 'float' | 'sinker'; label: string; optional?: boolean }[] = [
  { slot: 'rod', label: 'Rod' }, { slot: 'line', label: 'Line' }, { slot: 'reel', label: 'Reel', optional: true },
  { slot: 'hook', label: 'Hook' }, { slot: 'bait', label: 'Bait' }, { slot: 'float', label: 'Float', optional: true },
  { slot: 'sinker', label: 'Sinker', optional: true }, { slot: 'lure', label: 'Lure' },
];

const SLOT_WHY: Record<string, string> = {
  rod: 'How far you can cast, and how hard you can pull back.',
  line: 'Usually the weakest link: it decides how strong a fish you can hold.',
  reel: 'Holds spare line, so a fish can run without breaking free.',
  hook: 'What holds the fish. Its size decides which fish can take it.',
  bait: 'What the fish smell and eat. Different fish want different bait.',
  float: 'Shows you the bite, and gives you longer to strike.',
  sinker: 'Carries the bait further and holds it near the bottom.',
  lure: 'A fake that moves. Reel it back at a speed the fish believe.',
};

export function RigPanel({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const rig = rigOf(s, store.content);
  const loc = store.content.locations[s.locationId];
  const owned = (kind: string) => Object.keys(s.inventory).filter((id) => s.inventory[id] > 0 && store.content.items[id]?.kind === kind);
  const hasLure = owned('lure').length > 0;
  if (!rig) {
    return (
      <Sheet title="Rig" onClose={onClose}>
        <p class="quote">Nothing to fish with yet. There was something long and thin in the wrack on the beach.</p>
      </Sheet>
    );
  }
  const range = castRange(rig);
  const ctx = store.ctx();
  // The water that is here today, with why any of it is closed to this player.
  const zones = zonesNow(ctx, loc.id).filter((z) => z.cast).map((z) => ({ id: z.id, name: z.name, inReach: range >= reachFor(s, ctx, loc.id, z), why: zoneLock(s, ctx, loc.id, z) }));
  const dry = zones.length ? null : whyNoCast(s, ctx, loc.id);
  const visible = SLOTS.filter((x) => {
    if (x.slot === 'lure') return s.rig.method === 'lure';
    if (['hook', 'bait', 'float', 'sinker'].includes(x.slot)) return s.rig.method === 'bait';
    if (x.slot === 'reel') return owned('reel').length > 0;
    return true;
  });
  return (
    <Sheet title="Rig" sub="What is on the end of the line decides what bites." onClose={onClose} tall>
      {(hasLure || s.rig.method === 'lure') && (
        <div class="row" style={{ marginBottom: '10px' }}>
          <button class={`btn small ${s.rig.method === 'bait' ? '' : 'alt'} grow`} onClick={() => store.run(setMethod, 'bait')}>Bait and float</button>
          <button class={`btn small ${s.rig.method === 'lure' ? '' : 'alt'} grow`} onClick={() => store.run(setMethod, 'lure')}>Lure</button>
        </div>
      )}
      {visible.map(({ slot, label, optional }) => {
        const options = owned(slot);
        const cur = s.rig[slot];
        return (
          <div class="slot" key={slot}>
            <div class="name">{label}</div>
            {SLOT_WHY[slot] && <div class="why">{SLOT_WHY[slot]}</div>}
            <div class="opts">
              {options.map((id) => (
                <button key={id} class={`opt ${cur === id ? 'on' : ''}`} onClick={() => store.run(equip, slot, id)}>
                  <ItemIcon id={id} size={18} /> {store.content.items[id].name}
                  {s.inventory[id] > 1 && <span class="n">×{s.inventory[id]}</span>}
                </button>
              ))}
              {optional && options.length > 0 && <button class={`opt ${!cur ? 'on' : ''}`} onClick={() => store.run(equip, slot, null)}>None</button>}
              {!options.length && <span class="muted">{slot === 'bait' ? 'No bait. Dig sand fleas on the beach.' : slot === 'hook' ? 'No hooks. Two shells make one at the workbench.' : 'Nothing yet.'}</span>}
            </div>
            {cur && store.content.items[cur] && <div class="muted" style={{ marginTop: '6px' }}>{store.content.items[cur].desc}</div>}
          </div>
        );
      })}
      <h3>What this rig can do</h3>
      <div class="stat"><span>Cast range</span><div class="bar"><i style={{ width: `${Math.min(100, range * 100)}%` }} /></div><span>{Math.round(range * 100)}</span></div>
      <div class="stat"><span>Strength</span><div class="bar"><i style={{ width: `${Math.min(100, (rigPower(rig) / 14) * 100)}%`, background: 'var(--coral)' }} /></div><span>{rigPower(rig).toFixed(1)}</span></div>
      {s.rig.method === 'bait' && rig.hook?.hook && (
        <p class="muted">This hook holds fish from about {rig.hook.hook.minCm} to {rig.hook.hook.maxCm} cm. Smaller ones strip the bait; bigger ones straighten it.</p>
      )}
      {zones.length > 0 && (
        <div class="need" style={{ marginTop: '8px' }}>
          {zones.map((z) => (
            <span key={z.id} class={`chip ${z.inReach && !z.why ? 'ok' : 'no'}`}>{z.inReach && !z.why ? '✓' : '✕'} {z.name}</span>
          ))}
        </div>
      )}
      {zones.map((z) => z.why && <p key={z.id} class="muted">{z.why}</p>)}
      {dry && <p class="muted">{dry}</p>}
      <p class="muted">Strength is the weaker of rod and line. A fish that pulls harder than that cannot be stopped.</p>
    </Sheet>
  );
}

// ---------- crafting ----------

function RecipeRow({ r, s }: { r: Recipe; s: GameState }) {
  const { store } = useGame();
  const c = store.content;
  const out = c.items[r.output.item];
  if (recipeView(r, s.recipesKnown) === 'hidden') return null;
  let ok: boolean;
  if (r.special === 'provisions') ok = !!pickProvisions(s.larder, c.balance.provisions.fish, c.balance.provisions.species);
  else ok = craftCheck(r, s.inventory).ok;
  const single = ['tool', 'station', 'utility', 'raft', 'rod', 'line'].includes(out.kind);
  const owned = single && has(s, out.id);
  const where = (item: string) => {
    const src = sourceOf(store.ctx(), item, s);
    return src ? c.locations[src.locationId].name : null;
  };
  return (
    <div class={`item ${owned ? 'dim' : ''}`}>
      <div class="ic"><ItemIcon id={out.id} size={26} /></div>
      <div class="grow">
        <div class="t">{out.name}{r.output.qty > 1 ? ` ×${r.output.qty}` : ''} {owned && <span class="pill large">Made</span>}</div>
        <div class="d">{owned ? r.blurb : out.desc}</div>
        {!owned && (
          <div class="need">
            {r.special === 'provisions' && (
              <span class={`chip ${ok ? 'ok' : 'no'}`}>🍱 {s.larder.length}/{c.balance.provisions.fish} smoked fish, {new Set(s.larder.map((f) => f.speciesId)).size}/{c.balance.provisions.species} kinds</span>
            )}
            {r.inputs.map((i) => {
              const enough = (s.inventory[i.item] ?? 0) >= i.qty;
              const w = !enough ? where(i.item) : null;
              return (
                <span key={i.item} class={`chip ${enough ? 'ok' : 'no'}`}>
                  <ItemIcon id={i.item} size={14} /> {s.inventory[i.item] ?? 0}/{i.qty} {c.items[i.item].name}{w ? ` · ${w}` : ''}
                </span>
              );
            })}
            {[...r.tools, ...(r.station ? [r.station] : [])].map((t) => (
              <span key={t} class={`chip tool ${has(s, t) ? 'ok' : 'no'}`}><ItemIcon id={t} size={14} /> {c.items[t].name}</span>
            ))}
          </div>
        )}
      </div>
      {!owned && <button class="btn small" disabled={!ok} onClick={() => store.run(craft, r.id)}>Make</button>}
    </div>
  );
}

const TIER_NAMES = ['', 'Tools and tackle', 'Better tackle', 'The raft', 'Tackle bench'];

export function CraftPanel({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const all = Object.values(store.content.recipes);
  const made = (r: Recipe) => ['tool', 'station', 'utility', 'raft', 'rod', 'line'].includes(store.content.items[r.output.item].kind) && has(s, r.output.item);
  // Newest ideas first: the order they were learned, most recent at the top.
  const rank = (r: Recipe) => -s.recipesKnown.indexOf(r.id);
  return (
    <Sheet title="Workbench" sub={`${STAGE_NAMES[stage(s, store.content)]} · ${s.lessons.length} lesson${s.lessons.length === 1 ? '' : 's'} learned`} onClose={onClose} tall>
      {[1, 2, 3, 4].map((tier) => {
        const rows = all.filter((r) => r.tier === tier && recipeView(r, s.recipesKnown) !== 'hidden').sort((a, b) => Number(made(a)) - Number(made(b)) || rank(a) - rank(b));
        if (!rows.length) return null;
        return (
          <div key={tier}>
            <h3>{TIER_NAMES[tier]}</h3>
            {rows.map((r) => <RecipeRow key={r.id} r={r} s={s} />)}
          </div>
        );
      })}
      <p class="quote muted">Fishing teaches me what to make next. What I have learned so far is in the journal, under Know-how.</p>
    </Sheet>
  );
}

// ---------- fire and rack ----------

export function FirePanel({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  useTick(5000);
  const ctx = store.ctx();
  const c = store.content;
  if (!has(s, 'campfire')) {
    return (
      <Sheet title="Fire pit" onClose={onClose}>
        <p class="quote">A ring of blackened stones, long cold. Driftwood, more stones and something to strike them with would bring it back.</p>
        {c.recipes.campfire && <RecipeRow r={c.recipes.campfire} s={s} />}
      </Sheet>
    );
  }
  return (
    <Sheet title="Fire and rack" sub="Smoked fish keeps for a voyage." onClose={onClose} tall>
      {!has(s, 'drying-rack') ? (
        <>
          <p class="quote">The fire is lit and will not go out now. Rails over the smoke would cure fish.</p>
          {c.recipes['drying-rack'] && <RecipeRow r={c.recipes['drying-rack']} s={s} />}
          {c.recipes.torch && <RecipeRow r={c.recipes.torch} s={s} />}
        </>
      ) : (
        <>
          <RackList title="On the rack" empty="Empty. Hang a fish from the basket below." done="Smoked through." collect="Take down the smoked fish" verb="Smoke" none="Nothing to smoke. Keep some fish." />
          <p class="muted">Larder: {s.larder.length} smoked fish of {new Set(s.larder.map((f) => f.speciesId)).size} kinds. Provisions for the raft need {c.balance.provisions.fish} of at least {c.balance.provisions.species} kinds.</p>
        </>
      )}
    </Sheet>
  );
}

/** What hangs on the rack where the player stands, then the basket to fill it from. */
function RackList({ title, empty, done, collect, verb, none }: { title: string; empty: string; done: string; collect: string; verb: string; none: string }) {
  const { store } = useGame();
  const s = useGameState();
  const ctx = store.ctx();
  const c = store.content;
  const rack = rackAt(c, s.locationId);
  const here = rackHere(s);
  const slots = rack?.slots ?? 0;
  const fishOnly = s.creel.filter((f) => curable(c, f.speciesId));
  const cooler = has(s, 'cooler');
  return (
    <>
      <h3>{title} <small>{here.length}/{slots}</small></h3>
      {!here.length && <p class="muted">{empty}</p>}
      {here.map((slot) => {
        const sp = c.species[slot.fish.speciesId];
        const { k, minLeft } = rackProgress(slot, ctx);
        const left = minLeft >= 90 ? `About ${Math.round(minLeft / 60)} h to go.` : `About ${minLeft} min to go.`;
        return (
          <div class="item" key={slot.fish.uid}>
            <div class="ic" style={{ width: '66px' }}><FishArt speciesId={sp.id} width={60} /></div>
            <div class="grow">
              <div class="t">{sp.commonName}</div>
              <div class="bar" style={{ margin: '5px 0 3px' }}><i style={{ width: `${k * 100}%`, background: 'var(--gold)' }} /></div>
              <div class="d">{k >= 1 ? done : left}</div>
            </div>
          </div>
        );
      })}
      {here.some((r) => rackReady(r, ctx)) && <button class="btn gold" style={{ width: '100%' }} onClick={() => store.run(rackCollect)}>{collect}</button>}
      <h3>Catch basket</h3>
      {!fishOnly.length && <p class="muted">{none}</p>}
      {fishOnly.map((f) => {
        const sp = c.species[f.speciesId];
        return (
          <div class="item" key={f.uid}>
            <div class="ic" style={{ width: '66px' }}><FishArt speciesId={sp.id} width={60} /></div>
            <div class="grow">
              <div class="t">{sp.commonName}</div>
              <div class="d">{formatLength(f.lengthCm)} · {formatWeight(f.weightG)}</div>
              {s.flags.launched && <div class="d muted">{freshLabel(c, f, ctx.now, cooler)}</div>}
            </div>
            <button class="btn small" disabled={here.length >= slots} onClick={() => store.run(rackAdd, f.uid)}>{verb}</button>
          </div>
        );
      })}
    </>
  );
}

/**
 * A town's smokehouse (decisions entry 137): the island's rack, the way the town cures. Fish go in from the
 * basket, wait `balance.smokehouse.hours`, and come out preserved, at a price that never falls.
 */
export function CurePanel({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  useTick(5000);
  const c = store.content;
  const cure = c.locations[s.locationId]?.scene.hotspots.find((h) => h.cure)?.cure;
  if (!cure) return null;
  const h = c.balance.smokehouse.hours;
  const made = cure.made.toLowerCase();
  return (
    <Sheet title={cure.name} sub={`${c.balance.smokehouse.slots} fish at a time, ${h} hours each`} onClose={onClose} tall>
      <p class="quote">{cure.about}</p>
      <RackList title="Curing" empty="Nothing curing. Put a fish in from the basket below." done={`${cure.made} through.`} collect={`Take out the ${made} fish`} verb="Cure" none="Nothing to cure. Keep some fish." />
      <p class="muted">{cure.made} fish go to the larder and sell for more than fresh, whenever you sell them.</p>
    </Sheet>
  );
}

// ---------- raft ----------

export function RaftPanel({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const st = raftStatus(s);
  const caught = fishKinds(s, c);
  const anyKnown = RAFT_PARTS.some((id) => recipeView(c.recipes[id], s.recipesKnown) !== 'hidden');
  return (
    <Sheet title="The raft" sub="A way off the island." onClose={onClose} tall>
      {!anyKnown && !st.bearing && (
        <p class="quote">A flat place above the tide line where someone once dragged logs together. Whoever it was is long gone. I do not yet know how to build a thing that floats, or which way I would point it.</p>
      )}
      {RAFT_PARTS.map((id) => {
        const r = c.recipes[id];
        if (recipeView(r, s.recipesKnown) === 'hidden') {
          return (
            <div class="item dim" key={id}>
              <div class="ic">❔</div>
              <div class="grow"><div class="t">A part I have not worked out</div><div class="d">The earlier castaway built one. Their pages may say how.</div></div>
            </div>
          );
        }
        return <RecipeRow key={id} r={r} s={s} />;
      })}
      <div class={`item ${st.bearing ? 'dim' : ''}`}>
        <div class="ic">🧭</div>
        <div class="grow">
          <div class="t">A bearing {st.bearing && <span class="pill large">Found</span>}</div>
          <div class="d">
            {st.bearing
              ? 'West-south-west, two days. A port.'
              : caught < c.balance.bearing.speciesNeeded
                ? `No use leaving before I know these waters. ${caught} of ${c.balance.bearing.speciesNeeded} kinds caught.`
                : 'One of the bottles washing in must carry it. Keep fishing; check the wrack line each day.'}
          </div>
        </div>
      </div>
      <button class="btn warm" style={{ width: '100%', marginTop: '8px' }} disabled={!st.ready} onClick={() => { onClose(); store.run(launchRaft); }}>
        {st.ready ? 'Launch the raft' : 'Not ready to launch'}
      </button>
    </Sheet>
  );
}

// ---------- trap ----------

export function TrapPanel({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  useTick(10_000);
  const c = store.content;
  const peek = trapPeek(s, store.ctx());
  const traps = Object.keys(s.inventory).filter((id) => s.inventory[id] > 0 && c.items[id]?.trap);
  const baits = Object.keys(s.inventory).filter((id) => s.inventory[id] > 0 && c.items[id]?.kind === 'bait');
  const [bait, setBait] = useState<string | null>(baits.includes('cut-bait') ? 'cut-bait' : baits[0] ?? null);
  if (peek) {
    const h = Math.floor(peek.soakH);
    const m = Math.round((peek.soakH - h) * 60);
    return (
      <Sheet title="Trap" onClose={onClose}>
        <p class="quote">
          The {c.items[peek.trap.itemId].name.toLowerCase()} has been down {h ? `${h} h ` : ''}{m} min
          {peek.trap.baitId ? `, baited with ${c.items[peek.trap.baitId].name.toLowerCase()}` : ', unbaited'}.
        </p>
        <p class="muted">{peek.ready ? `It fills slowly and stops at ${peek.def.capacity}. Past ${peek.def.maxSoakH} hours there is nothing more to gain.` : `It wants at least ${peek.def.minSoakH} hour${peek.def.minSoakH > 1 ? 's' : ''} before it holds anything.`}</p>
        <button class="btn" style={{ width: '100%' }} onClick={() => { onClose(); store.run(trapHaul); }}>{peek.ready ? 'Haul it up' : 'Pull it early'}</button>
      </Sheet>
    );
  }
  return (
    <Sheet title="Trap" sub="Bait it, sink it, come back later." onClose={onClose}>
      {!traps.length ? (
        <p class="quote">A good place to sink a trap, if I had one.</p>
      ) : (
        <>
          <div class="slot">
            <div class="name">Bait</div>
            <div class="opts">
              {baits.map((id) => (
                <button key={id} class={`opt ${bait === id ? 'on' : ''}`} onClick={() => setBait(id)}><ItemIcon id={id} size={18} /> {c.items[id].name} <span class="n">×{s.inventory[id]}</span></button>
              ))}
              <button class={`opt ${!bait ? 'on' : ''}`} onClick={() => setBait(null)}>None</button>
            </div>
          </div>
          <p class="muted">What walks in depends on the bait and on the hours it soaks through. Night is busiest.</p>
          <button class="btn" style={{ width: '100%' }} onClick={() => { onClose(); store.run(trapSet, traps[0], bait); }}>Set the {c.items[traps[0]].name.toLowerCase()}</button>
        </>
      )}
    </Sheet>
  );
}

// ---------- map ----------

export function MapPanel({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  useTick(5000);
  const c = store.content;
  const ctx = store.ctx();
  const here = c.locations[s.locationId];
  const seenRegion = (id: string) => Object.keys(s.visited).some((l) => c.locations[l]?.regionId === id);
  const regions = Object.values(c.regions).filter((r) => seenRegion(r.id) || regionOpen(s, ctx, r.id)).sort((a, b) => a.order - b.order);
  const [regionId, setRegion] = useState(here.regionId);
  const region = c.regions[regionId];
  const locs = Object.values(c.locations).filter((l) => l.regionId === regionId && onMap(s, ctx, l.id));
  const goal = nextGoal(s, ctx);
  const away = here.regionId !== regionId;
  const crossing = away && !regionOpen(s, ctx, regionId);
  const water = waterNow(ctx, regionId);
  const tides = crossing ? [] : tideLines(ctx, locs.filter((l) => l.zones.length > 0).map((l) => l.id));
  const go = (id: string) => {
    if (away) {
      const first = !seenRegion(regionId);
      store.emit([{ type: 'toast', text: (first && region.voyage) || `The crossing to ${region.name} takes two days. You arrive with the tide.`, glyph: '⛵' }]);
    }
    store.run(travel, id);
    onClose();
  };
  // A legend's water is marked once the player knows where he lives (improvement spec 12.6), and not after he is kept.
  // Named fish are not marked: they are found from the story, not the map.
  const legendAt = (id: string) => Object.values(c.legendaries).find((l) => l.tier === 'legend' && l.spawn.locationId === id && s.clues.includes(`${l.id}:where`) && s.legends?.[l.id]?.fate !== 'kept');
  const lockedText = (id: string) => (crossing ? 'That is open sea. The raft will not make that crossing twice; a proper boat would.' : lockReason(s, ctx, id) ?? 'Out of reach for now.');
  return (
    <Sheet
      title={region.name} sub={region.blurb} onClose={onClose} tall
      tabs={regions.length > 1 ? regions.map((r) => <Tab key={r.id} on={r.id === regionId} onClick={() => setRegion(r.id)}>{r.name}</Tab>) : undefined}
    >
      {water && <p class="muted" data-water={water}>🌊 {WATER_LABEL[water]}{region.waterNotes?.[water] ? `. ${region.waterNotes[water]}` : '.'}</p>}
      {tides.map((t) => <p key={t.line} class="muted" data-tide={t.names.join()}>🌊 {t.names.length ? `${t.names.join(', ')}: ` : ''}{t.line}</p>)}
      <div class="map">
        <MapArt regionId={regionId} />
        {locs.map((l) => {
          const locked = crossing || !locationOpen(s, ctx, l.id);
          return (
            <button key={l.id} data-pin={l.id} class={`pin-btn ${l.id === s.locationId ? 'here' : ''} ${goal?.where === l.id ? 'goal' : ''} ${locked ? 'locked' : ''}`}
              style={{ left: `${l.map.x * 100}%`, top: `${l.map.y * 100}%` }}
              onClick={() => (locked ? store.emit([{ type: 'toast', text: lockedText(l.id), glyph: '🔒', tone: 'warn' }]) : go(l.id))}>
              <span class="d">{locked ? '🔒' : lookOnly(l) ? '👀' : PLACE_GLYPH[l.kind] ?? '📍'}{legendAt(l.id) && <i class="leg" title={legendAt(l.id)!.name}>✨</i>}</span>
              <span class="l">{l.name}</span>
            </button>
          );
        })}
      </div>
      <p class="quote">{!away ? `${here.name}. ${here.blurb}` : crossing ? 'Out of reach for now.' : 'Tap a place to go there.'}</p>
      {!away && locs.some((l) => !locationOpen(s, ctx, l.id)) && <p class="muted">{water ? 'Locked places need a better boat, or other water.' : 'Locked places need a better boat.'}</p>}
    </Sheet>
  );
}

const PLACE_GLYPH: Record<string, string> = { port: '⚓', spot: '🎣', camp: '⛺', gather: '🌴' };
const WATER_LABEL: Record<WaterLevel, string> = { low: 'Low water', rising: 'The river is rising', high: 'High water', falling: 'The river is falling' };

function MapArt({ regionId }: { regionId: string }) {
  const { store } = useGame();
  // A painted chart when there is one; the pins go on top either way.
  const painted = assetUrl(`map/${regionId}`);
  if (painted) return <img class="map-art" src={painted} alt="" />;
  // Until a region's map is painted: open water and its name, so the pins still have somewhere to sit.
  return (
    <svg viewBox="0 0 100 105" preserveAspectRatio="none">
      <rect width="100" height="105" fill="#2a84a2" />
      <text x="50" y="102" text-anchor="middle" font-size="4" fill="#dff" font-family="Georgia, serif" font-style="italic">{store.content.regions[regionId]?.name ?? ''}</text>
    </svg>
  );
}

// ---------- settings and debug ----------

export function SettingsPanel({ onClose, onDebug }: { onClose(): void; onDebug(): void }) {
  const game = useGame();
  const { store, audio } = game;
  const s = useGameState();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const set = (k: 'sound' | 'haptics', v: boolean) => {
    store.act((d) => {
      d.settings[k] = v;
    });
    if (k === 'sound') audio.setEnabled(v);
  };
  const exportCode = async () => {
    const text = encodeSave(store.state);
    setCode(text);
    try {
      await navigator.clipboard.writeText(text);
      setMsg('Save code copied. Keep it somewhere safe.');
    } catch {
      setMsg('Select the code below and copy it.');
    }
  };
  const importCode = () => {
    try {
      // The store's clock, which carries the debug clock: a new field defaults as though made now.
      const next = decodeSave(code, store.ctx().now);
      store.replace(next);
      game.flushSave();
      setMsg('Save loaded.');
      setTimeout(onClose, 600);
    } catch (e) {
      setMsg((e as Error).message || 'That code did not work.');
    }
  };
  return (
    <Sheet title="Settings" onClose={onClose} tall>
      <Switch label="Sound" on={s.settings.sound} onChange={(v) => set('sound', v)} />
      <Switch label="Vibration (where the phone allows)" on={s.settings.haptics} onChange={(v) => set('haptics', v)} />
      <hr />
      <h3>Save</h3>
      <p class="muted">The game saves to this device after every change. A save code moves it to another phone, or keeps it safe.</p>
      <div class="row">
        <button class="btn small grow" onClick={exportCode}>Copy save code</button>
        <button class="btn small alt grow" disabled={!code.trim()} onClick={importCode}>Load from code</button>
      </div>
      <textarea class="code" style={{ marginTop: '8px' }} placeholder="Paste a save code here to load it" value={code} onInput={(e) => setCode((e.target as HTMLTextAreaElement).value)} />
      {msg && <p class="muted">{msg}</p>}
      <hr />
      <div class="row">
        <button class="btn small alt grow" onClick={onDebug}>Debug panel</button>
        {!confirmReset ? (
          <button class="btn small alt grow" onClick={() => setConfirmReset(true)}>Start over…</button>
        ) : (
          <button class="btn small warm grow" onClick={() => { game.resetGame(); onClose(); }}>Erase everything</button>
        )}
      </div>
      <p class="muted" style={{ marginTop: '14px' }}>
        Castaway Angler v{__APP_VERSION__} · {STAGE_NAMES[stage(s, store.content)]} · {s.stats.casts} casts, {s.stats.catches} catches, {s.stats.lost} that got away.
        Species facts draw on FishBase and SeaLifeBase (CC BY-NC) and the IUCN Red List; see the field guide.
      </p>
    </Sheet>
  );
}

const HOUR = 3_600_000;

export function DebugPanel({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  useTick(1000);
  const c = store.content;
  const sun = sunAt(store.ctx(), s.locationId);
  const shift = (ms: number) => store.act((d) => { d.debug.timeOffsetMs += ms; });
  const toPhase = (phase: string) => {
    // step forward a few minutes at a time until the location is in that phase
    store.act((d, ctx) => {
      for (let i = 0; i < 24 * 12; i++) {
        if (sunAt({ ...ctx, now: ctx.now + i * 5 * 60_000 }, d.locationId).phase === phase) {
          d.debug.timeOffsetMs += i * 5 * 60_000;
          return;
        }
      }
    });
  };
  const give = (ids: string[], qty: number) => store.act((d) => { for (const id of ids) if (c.items[id]) addItem(d, id, qty); });
  const kinds = (ks: string[]) => Object.values(c.items).filter((i) => ks.includes(i.kind)).map((i) => i.id);
  return (
    <Sheet title="Debug" sub="Overrides for testing. None of this is saved as cheating; it is just saved." onClose={onClose} tall>
      <h3>Clock <small>{sun.local.dayKey} {String(sun.local.hour).padStart(2, '0')}:{String(sun.local.minute).padStart(2, '0')} · {sun.phase}</small></h3>
      <div class="row wrap">
        {['dawn', 'day', 'dusk', 'night'].map((p) => <button key={p} class="btn small alt" onClick={() => toPhase(p)}>→ {p}</button>)}
      </div>
      <div class="row wrap" style={{ marginTop: '8px' }}>
        <button class="btn small alt" onClick={() => shift(10 * 60_000)}>+10 min</button>
        <button class="btn small alt" onClick={() => shift(HOUR)}>+1 h</button>
        <button class="btn small alt" onClick={() => shift(8 * HOUR)}>+8 h</button>
        <button class="btn small alt" onClick={() => shift(24 * HOUR)}>+1 day</button>
        <button class="btn small alt" onClick={() => shift(30 * 24 * HOUR)}>+30 days</button>
        <button class="btn small warm" onClick={() => store.act((d) => { d.debug.timeOffsetMs = 0; })}>Real time</button>
      </div>
      <p class="muted">Offset: {(s.debug.timeOffsetMs / HOUR).toFixed(1)} h. Sunrise {Math.floor(sun.sunriseMin / 60)}:{String(sun.sunriseMin % 60).padStart(2, '0')}, sunset {Math.floor(sun.sunsetMin / 60)}:{String(sun.sunsetMin % 60).padStart(2, '0')}.</p>
      <h3>Inventory</h3>
      <div class="row wrap">
        <button class="btn small alt" onClick={() => give(kinds(['material']), 12)}>Materials ×12</button>
        <button class="btn small alt" onClick={() => give(kinds(['bait']), 15)}>Bait ×15</button>
        <button class="btn small alt" onClick={() => give(kinds(['hook', 'lure']), 5)}>Hooks and lures ×5</button>
        <button class="btn small alt" onClick={() => give(kinds(['tool', 'station', 'utility', 'rod', 'line', 'float', 'sinker', 'trap', 'reel']), 1)}>All gear</button>
        <button class="btn small alt" onClick={() => store.act((d) => { d.coins += 500; })}>+500 coins</button>
        <button class="btn small alt" onClick={() => store.act((d) => { d.flags.hasRod = true; d.flags.bearing = true; })}>Bearing</button>
        <button class="btn small alt" onClick={() => give(RAFT_PARTS, 1)}>Raft parts</button>
      </div>
      <h3>Go to</h3>
      <div class="row wrap">
        {Object.values(c.locations).map((l) => <button key={l.id} class={`btn small ${l.id === s.locationId ? '' : 'alt'}`} onClick={() => store.run(travel, l.id)}>{l.name}</button>)}
      </div>
      <h3>Random seed <small>{s.seed} · stream {s.rng}</small></h3>
      <div class="row wrap">
        <button class="btn small alt" onClick={() => store.act((d) => { d.rng = d.seed; })}>Rewind stream to seed</button>
        <button class="btn small alt" onClick={() => store.act((d) => { d.seed = (Math.random() * 2 ** 32) >>> 0; d.rng = d.seed; })}>New seed</button>
        <button class="btn small alt" onClick={() => store.act((d) => { d.nodes = {}; })}>Regrow everything</button>
        <button class="btn small alt" onClick={() => store.act((d) => {
          const l = store.content.lessons.find((x) => x.via && !d.lessons.includes(x.id));
          if (l) d.stage = { lesson: l.id, seen: l.triggers[0].seen };
        })}>Next cast: their next page</button>
      </div>
    </Sheet>
  );
}

declare const __APP_VERSION__: string;
