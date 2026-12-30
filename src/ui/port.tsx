/** Port screens: fish market, shops, the orders board and people. */
import { useEffect, useState } from 'preact/hooks';
import type { Hotspot, Run } from '../content/schema';
import { formatLength, formatWeight } from '../sim/catch';
import { countsFor, runStage } from '../sim/runs';
import { displayTz, formatDate } from '../sim/time';
import { has, sunAt } from '../state/actions';
import { legendsLanded } from '../state/legends';
import { KIT, badges, donatable, donate, exhibitsOnShow, trophyWall, wings } from '../state/museum';
import { acceptQuest, buy, currentQuest, curedWord, stockLocked, ensureOrders, fillOrder, fishPrice, goalCount, goalProgress, orderMatch, questReady, sellAllFish, sellFish, sellItem, sellable } from '../state/port';
import { tell, tellNow } from '../state/questions';
import { ask, hasNews, hearOffer, heardBeats, heardLabel, lineNow, newsFor, opening, parting, reportBack, topicsNow, whatsNew, whoIsAt } from '../state/talk';
import { FishArt, GRADE_LABEL, ItemIcon, LegendArt, Portrait, Sheet, Tab, freshLabel } from './bits';
import { Blackboard, BoardButton, OpenBoard } from './blackboard';
import { useGame, useGameState, useTick } from './hooks';

export type PortPanel = { kind: 'npc' | 'shop' | 'board' | 'market' | 'museum' | 'count'; ref: string };

export function portHotspot(h: Hotspot): PortPanel | null {
  if (h.kind === 'npc' || h.kind === 'shop' || h.kind === 'board' || h.kind === 'market' || h.kind === 'museum' || h.kind === 'count') return { kind: h.kind, ref: h.ref ?? '' };
  return null;
}

/**
 * A person at the top of their panel (decisions entry 135): their portrait and their line, then what they
 * have for you as buttons, each with a dot while it holds something not yet heard. Their errand ("Anything
 * I can do?", then taking it or reporting back), what they have noticed ("What's new?"), what you can ask
 * them about, and what they have said before. Nothing plays until it is chosen.
 */
function PersonBlock({ personId }: { personId: string }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const ctx = store.ctx();
  const p = c.people[personId];
  const cur = currentQuest(s, c, personId, ctx);
  const news = newsFor(s, ctx, personId);
  const { line, stamp } = lineNow(s, ctx, personId);
  const topics = topicsNow(s, ctx, personId);
  const heard = s.people[personId]?.heard ?? [];
  const said = heard.map((key) => ({ key, label: heardLabel(c, personId, key) })).filter((x) => x.label).reverse();
  const replay = (key: string) => {
    const beats = heardBeats(c, personId, key);
    if (beats) store.emit([{ type: 'scene', scene: { personId, key, beats, replay: true } }]);
  };
  let box = null;
  if (cur) {
    const { quest, save } = cur;
    const n = goalCount(quest);
    if (!save && heard.includes(`offer:${quest.id}`)) {
      box = (
        <div class="detail">
          <b>{quest.title}</b>
          <div class="muted">{quest.progressText}</div>
          <button class="btn small" style={{ marginTop: '8px' }} onClick={() => store.run(acceptQuest, quest.id)}>I will do it</button>
        </div>
      );
    } else if (save) {
      const ready = questReady(s, quest, ctx);
      // An errand that is a question: the answer is given here, whenever the player is ready with one.
      const telling = tellNow(s, ctx, personId);
      box = (
        <div class="detail">
          <b>{quest.title}</b>
          <div class="muted">{quest.progressText}{n > 1 && save.state === 'active' ? `: ${goalProgress(s, ctx, quest)} of ${n}` : ''}</div>
          {telling && <button class="btn small lit" style={{ marginTop: '8px' }} onClick={() => store.run(tell, personId)}>{telling.label}</button>}
          {/* Handing in plays the closing scene; the next errand waits to be asked for. */}
          {ready && <button class="btn small gold lit" style={{ marginTop: '8px' }} onClick={() => store.run(reportBack, personId)}>Report back</button>}
        </div>
      );
    }
  }
  const met = heard.includes('meet');
  return (
    <>
      <div class="item" style={{ alignItems: 'flex-start' }}>
        <div class="face"><Portrait id={personId} />{hasNews(s, ctx, personId) && <span class="unheard" />}</div>
        <div class="grow">
          <div class="t">{p.name} <span class="muted">· {p.role}</span></div>
          <div class="quote" style={{ fontSize: '15px', lineHeight: 1.4, marginTop: '3px' }}>“{line}”</div>
          {stamp && <span class="stamp">→ {stamp}</span>}
        </div>
      </div>
      {met && (
        <div class="talk-row">
          {news.offer && <button class="btn small lit" onClick={() => store.run(hearOffer, personId)}>Anything I can do?</button>}
          <button class={`btn small ${news.remark ? 'lit' : 'alt'}`} disabled={!news.remark} onClick={() => store.run(whatsNew, personId)}>What’s new?</button>
          <BoardButton personId={personId} />
        </div>
      )}
      {box}
      {topics.length > 0 && (
        <div class="ask">
          <span class="muted" style={{ alignSelf: 'center' }}>Ask about</span>
          {topics.map((t) => <button key={t.id} class={`tab ${heard.includes(`topic:${t.id}`) ? 'heard' : 'lit'}`} onClick={() => store.run(ask, personId, t.id)}>{t.label}</button>)}
        </div>
      )}
      {said.length > 0 && (
        <details class="said-before">
          <summary>Said before</summary>
          {said.map((x) => <button key={x.key} onClick={() => replay(x.key)}>{x.label}</button>)}
        </details>
      )}
    </>
  );
}

/** Hours as the market says them: "a day", "two days", "36 hours". */
const span = (h: number): string => (h === 24 ? 'a day' : h === 48 ? 'two days' : h === 72 ? 'three days' : `${h} hours`);

function Market({ personId, onClose }: { personId: string; onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const [tab, setTab] = useState<'fish' | 'goods'>('fish');
  useTick(30_000);
  const now = store.ctx().now;
  const cooler = has(s, 'cooler');
  const fish = [...s.creel, ...s.larder];
  const total = fish.reduce((t, f) => t + fishPrice(c, f, now, cooler), 0);
  const fr = c.balance.economy.freshness;
  const goods = sellable(s, c);
  const keeper = personId ? c.people[personId]?.name : undefined;
  return (
    <Sheet title="Fish market" sub={`◉ ${s.coins} coins`} onClose={onClose} tall
      tabs={<><Tab on={tab === 'fish'} onClick={() => setTab('fish')}>Fish {fish.length}</Tab><Tab on={tab === 'goods'} onClick={() => setTab('goods')}>Goods {goods.length}</Tab></>}>
      {personId && <PersonBlock personId={personId} />}
      {tab === 'fish' && (
        <>
          {fish.length > 0 && <button class="btn gold" style={{ width: '100%', margin: '10px 0' }} onClick={() => store.run(sellAllFish)}>Sell everything for ◉ {total}</button>}
          {!fish.length && <p class="quote muted">Nothing to sell. The pier is free to fish.</p>}
          {fish.map((f) => {
            const sp = c.species[f.speciesId];
            return (
              <div class="item" key={f.uid}>
                <div class="ic" style={{ width: '66px' }}><FishArt speciesId={sp.id} width={60} /></div>
                <div class="grow">
                  <div class="t">{f.smoked ? `${curedWord(c, f)} ${sp.commonName.toLowerCase()}` : sp.commonName}</div>
                  <div class="d">{formatLength(f.lengthCm)} · <span class={`pill ${f.grade}`}>{GRADE_LABEL[f.grade]}</span></div>
                  <div class="d muted">{freshLabel(c, f, now, cooler)}</div>
                </div>
                <button class="btn small" onClick={() => store.run(sellFish, f.uid)}>◉ {fishPrice(c, f, now, cooler)}</button>
              </div>
            );
          })}
          <p class="muted">Bigger fish of a kind pay more; a trophy pays four times. A fish pays in full for {span(fr.freshHours)} after it is caught{cooler ? `, ${span(fr.freshHours + fr.coolerHours)} in the cooler,` : ''} and less after that; salted, dried and smoked fish keep their price. Selling never costs field guide progress.</p>
        </>
      )}
      {tab === 'goods' && (
        <>
          {/* Each market names its own keeper; a market can stand with none. */}
          {!goods.length && <p class="quote muted">{keeper ? `Nothing ${keeper} wants.` : 'Nothing anyone here wants.'}</p>}
          {goods.map((id) => {
            const it = c.items[id];
            return (
              <div class="item" key={id}>
                <div class="ic"><ItemIcon id={id} size={26} /></div>
                <div class="grow"><div class="t">{it.name} <span class="muted">×{s.inventory[id]}</span></div><div class="d">◉ {it.value} each</div></div>
                <button class="btn small alt" onClick={() => store.run(sellItem, id, 1)}>Sell 1</button>
                {s.inventory[id] > 1 && <button class="btn small" onClick={() => store.run(sellItem, id, s.inventory[id])}>All</button>}
              </div>
            );
          })}
        </>
      )}
    </Sheet>
  );
}

function Shop({ shopId, onClose }: { shopId: string; onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const shop = c.shops[shopId];
  const shown = shop.stock.filter((e) => !e.requiresFlag || s.flags[e.requiresFlag]);
  // Gear on show but held back: the keeper says why, once, above the list.
  const note = shown.find((e) => e.lockedNote && stockLocked(s, e) && !(e.once && has(s, e.item)))?.lockedNote;
  return (
    <Sheet title={shop.name} sub={`◉ ${s.coins} coins`} onClose={onClose} tall>
      {shop.keeper && <PersonBlock personId={shop.keeper} />}
      <h3>For sale</h3>
      {note && shop.keeper && (
        <div class="detail"><b>{c.people[shop.keeper].name}</b><div class="quote" style={{ fontSize: '14.5px', marginTop: '3px' }}>“{note}”</div></div>
      )}
      {shown.map((e) => {
        const it = c.items[e.item];
        const owned = !!e.once && has(s, e.item);
        const locked = !owned && stockLocked(s, e);
        const afford = s.coins >= e.price;
        const stat = it.rod ? `Range ${Math.round(it.rod.range * 100)} · strength ${it.rod.power}` : it.line ? `Strength ${it.line.strength}` : it.hook ? `Holds ${it.hook.minCm}–${it.hook.maxCm} cm` : null;
        return (
          <div class={`item ${owned || locked ? 'dim' : ''}`} key={e.item}>
            <div class="ic"><ItemIcon id={e.item} size={26} /></div>
            <div class="grow">
              <div class="t">{it.name} {!e.once && (s.inventory[e.item] ?? 0) > 0 && <span class="muted">· have {s.inventory[e.item]}</span>}</div>
              <div class="d">{it.desc}{stat ? ` ${stat}.` : ''}</div>
              {locked && e.requiresItem && !has(s, e.requiresItem) && <div class="d muted">Needs the {c.items[e.requiresItem].name.toLowerCase()} first.</div>}
              {locked && !e.requiresItem && <div class="d muted">Not for sale.</div>}
            </div>
            {owned ? <span class="pill large">Owned</span> : locked ? <button class="btn small alt" disabled>◉ {e.price}</button> : (
              <div class="row">
                {!e.once && <button class="btn small alt" disabled={s.coins < e.price * 5} onClick={() => store.run(buy, shopId, e.item, 5)}>×5</button>}
                <button class={`btn small ${afford ? '' : 'alt'}`} disabled={!afford} onClick={() => store.run(buy, shopId, e.item, 1)}>◉ {e.price}</button>
              </div>
            )}
          </div>
        );
      })}
    </Sheet>
  );
}

function Board({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  // generating today's orders is a state change, so do it once when the board is opened
  useState(() => store.act((d, ctx) => { ensureOrders(d, ctx, d.locationId); }));
  const list = s.orders?.list ?? [];
  return (
    <Sheet title="Orders board" sub="Kitchens along the coast, paying over the odds. New orders each morning." onClose={onClose}>
      {list.map((o) => {
        const sp = c.species[o.speciesId];
        const match = orderMatch(s, o);
        const known = s.guide[sp.id]?.state === 'caught';
        return (
          <div class={`item ${o.filled ? 'dim' : ''}`} key={o.id}>
            <div class="ic" style={{ width: '66px' }}><FishArt speciesId={sp.id} width={60} ink={!known} /></div>
            <div class="grow">
              <div class="t">{sp.commonName}</div>
              <div class="d">At least {o.minCm} cm, fresh.</div>
            </div>
            {o.filled ? <span class="pill large">Filled</span> : <button class={`btn small ${match ? 'gold' : 'alt'}`} disabled={!match} onClick={() => store.run(fillOrder, o.id)}>◉ {o.pay}</button>}
          </div>
        );
      })}
      {!list.length && <p class="quote muted">The board is bare today.</p>}
      <p class="muted">Keep the fish in your basket and bring it here. An order pays two to three times the market.</p>
    </Sheet>
  );
}

const STAGE = { building: 'building', peak: 'at its peak', fading: 'fading' } as const;

/**
 * The count board (Alaska's runs): yesterday's sonar figures, the way the
 * fish-and-game office posts them each morning, and every run in now.
 */
function CountBoard({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const loc = c.locations[s.locationId];
  const { year, dayOfYear } = sunAt(store.ctx(), s.locationId).local;
  const [y, d] = dayOfYear > 1 ? [year, dayOfYear - 1] : [year - 1, 365];
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const stageOf = (run: Run) => runStage(run, year, dayOfYear);
  // The counted runs that are in, or were yesterday; then every other run in now.
  const counted = countsFor(c, loc.regionId, y, d).filter((x) => x.count > 0 || stageOf(x.run));
  const running = (c.regions[loc.regionId]?.runs ?? []).filter((run) => !run.count && stageOf(run));
  return (
    <Sheet title="The count" sub="Yesterday's sonar figures, posted every morning." onClose={onClose}>
      {counted.map(({ run, count }) => {
        const stage = stageOf(run);
        return (
          <div class="item" key={run.id}>
            <div class="grow">
              <div class="t">{cap(run.name)}</div>
              <div class="d">{c.locations[run.locationId]?.name} sonar, {run.count?.label}. {stage ? `The run is ${STAGE[stage]}.` : 'The run is over.'}</div>
            </div>
            <span class="pill large">{count ? count.toLocaleString('en-US') : '–'}</span>
          </div>
        );
      })}
      {!counted.length && <p class="quote muted">Nothing on the sonar. The counters go back in the river for the kings in May.</p>}
      {running.length > 0 && <p class="muted">Also running, not counted:</p>}
      {running.map((run) => {
        const stage = stageOf(run);
        return (
          <div class="item" key={run.id}>
            <div class="grow">
              <div class="t">{cap(run.name)}</div>
              <div class="d">{c.locations[run.locationId]?.name}, {stage && STAGE[stage]}.</div>
            </div>
          </div>
        );
      })}
    </Sheet>
  );
}

function Museum({ personId, onClose }: { personId: string; onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const [tab, setTab] = useState<'wings' | 'trophies' | 'badges'>('wings');
  const ws = wings(s, c).filter((w) => w.species.some((id) => s.guide[id]) || w.regionId === c.locations[s.locationId].regionId);
  const ctx = store.ctx();
  const wall = trophyWall(s, c);
  const bs = badges(s, c);
  // Legends landed: a plaque under their wing either way, and a frame on the wall for the one kept (improvement spec 12.5).
  // A named fish kept goes on the wall too, without a plaque (decisions entry 101).
  const landed = legendsLanded(s, c);
  const plaques = landed.filter((x) => x.leg.tier === 'legend');
  const mounted = landed.filter((x) => x.rec.fate === 'kept');
  const when = (at: number, locationId: string) => formatDate(at, displayTz(c.locations[locationId] ?? c.locations[s.locationId], store.ctx().deviceTz));
  return (
    <Sheet title="Museum" sub="Natural history of the coast, one specimen at a time." onClose={onClose} tall
      tabs={<>
        <Tab on={tab === 'wings'} onClick={() => setTab('wings')}>Wings</Tab>
        <Tab on={tab === 'trophies'} onClick={() => setTab('trophies')}>Trophy wall</Tab>
        <Tab on={tab === 'badges'} onClick={() => setTab('badges')}>Badges {bs.filter((b) => b.got).length}/{bs.length}</Tab>
      </>}>
      {tab === 'wings' && (
        <>
          <PersonBlock personId={personId} />
          {ws.map((w) => (
            <div key={w.regionId}>
              <h3>{c.regions[w.regionId].name} wing <small>{w.donated} / {w.species.length}{w.complete ? ' · complete' : ''}</small></h3>
              <div class="bar" style={{ marginBottom: '8px' }}><i style={{ width: `${(100 * w.donated) / Math.max(1, w.species.length)}%`, background: 'var(--gold)' }} /></div>
              <div class="guide-grid">
                {w.species.map((id) => {
                  const e = s.guide[id];
                  const sp = c.species[id];
                  const spec = !e?.donated && donatable(s, id);
                  return (
                    <div key={id} class={`gcell ${e?.donated ? 'caught' : e?.state === 'caught' ? 'rumoured' : 'unknown'}`} style={{ cursor: 'default' }}>
                      {e?.donated || e?.state === 'caught' ? <FishArt speciesId={id} width={80} ink={!e?.donated} /> : '?'}
                      {(e?.donated || e?.state === 'caught') && <span class="nm">{sp.commonName}</span>}
                      {e?.donated && <span class="badge">🏛️</span>}
                      {spec && <button class="btn small gold" style={{ marginTop: '4px', minHeight: '28px', padding: '0 10px' }} onClick={() => store.run(donate, id)}>Donate</button>}
                    </div>
                  );
                })}
              </div>
              {/* Things on show besides the jars, such as the schooner's bell (decisions entry 139). */}
              {exhibitsOnShow(s, ctx, w.regionId).map((x) => (
                <div key={x.item} class="item exhibit">
                  <div class="ic"><ItemIcon id={x.item} size={44} /></div>
                  <div class="grow">
                    <div class="t">{c.items[x.item].name}</div>
                    <div class="d">{x.about}</div>
                  </div>
                </div>
              ))}
              {plaques.filter((x) => c.locations[x.leg.spawn.locationId]?.regionId === w.regionId).map(({ leg, rec }) => (
                <div key={leg.id} class="legend-plaque">
                  <div class="t">✨ {leg.name}</div>
                  {rec.first && <div class="d">{c.species[leg.speciesId].commonName}, {formatLength(rec.first.lengthCm)}, {formatWeight(rec.first.weightG)}. Landed at {c.locations[rec.first.locationId]?.name}, {when(rec.first.at, rec.first.locationId)}.</div>}
                  <div class="muted">{rec.fate === 'kept' ? 'Mounted on the trophy wall.' : rec.fate === 'released' ? `Released alive${rec.landed > 1 ? `, and landed again ${rec.landed === 2 ? 'once' : `${rec.landed - 1} times`} since` : ''}. He is still out there.` : ''}</div>
                </div>
              ))}
            </div>
          ))}
          <p class="muted">{has(s, KIT) ? 'Bring a fresh one in your catch basket, or preserve one where you catch it with the specimen kit.' : 'Bring a fresh one in your catch basket to donate it.'} Protected animals and bait are not collected. A finished wing pays, and people talk.</p>
        </>
      )}
      {tab === 'trophies' && (
        <>
          {!wall.length && !mounted.length && <p class="quote muted">An empty wall, waiting.</p>}
          {mounted.map(({ leg, rec }) => (
            <div key={leg.id} class="legend-plaque" style={{ textAlign: 'center' }}>
              <LegendArt legendId={leg.id} width={leg.tier === 'named' ? 200 : 240} />
              <div class="t" style={{ marginTop: '8px' }}>{leg.tier === 'named' ? leg.name : `✨ ${leg.name}`}</div>
              {rec.first && <div class="d muted">{formatLength(rec.first.lengthCm)} · {c.locations[rec.first.locationId]?.name} · {when(rec.first.at, rec.first.locationId)}</div>}
            </div>
          ))}
          {wall.map((t) => (
            <div class="item" key={t.speciesId}>
              <div class="ic" style={{ width: '66px' }}><FishArt speciesId={t.speciesId} width={60} /></div>
              <div class="grow">
                <div class="t">{c.species[t.speciesId].commonName} <span class={`pill ${t.grade}`}>{GRADE_LABEL[t.grade]}</span></div>
                <div class="d">{formatLength(t.lengthCm)} · bigger than {Math.min(99.9, Math.round(t.percentile * 1000) / 10)}% of its kind · {c.locations[t.locationId]?.name}</div>
              </div>
            </div>
          ))}
        </>
      )}
      {tab === 'badges' && (
        <div class="guide-grid">
          {bs.map((b) => (
            <div key={b.id} class={`gcell ${b.got ? 'caught' : 'unknown'}`} style={{ fontFamily: 'var(--sans)', fontSize: '13px' }}>
              <span style={{ fontSize: '30px', filter: b.got ? 'none' : 'grayscale(1) opacity(.4)' }}>{b.glyph}</span>
              <span class="nm">{b.name}</span>
              <span class="muted" style={{ fontSize: '10.5px', lineHeight: 1.2, marginTop: '2px' }}>{b.desc}</span>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}

export function PortPanels({ panel, onClose }: { panel: PortPanel; onClose(): void }) {
  const { store } = useGame();
  // A first meeting plays as the door opens, and the errand after it; nothing else plays by itself.
  // Closing them ends the talk, if anything was heard.
  const who = whoIsAt(store.content, panel);
  useEffect(() => {
    if (!who) return;
    const openedAt = store.ctx().now;
    store.run(opening, who);
    return () => store.act(parting, who, openedAt);
  }, []);
  const [chalk, setChalk] = useState<string | null>(null);
  return (
    <OpenBoard.Provider value={setChalk}>
      <PanelFor panel={panel} onClose={onClose} />
      {chalk && <Blackboard regionId={chalk} onClose={() => setChalk(null)} />}
    </OpenBoard.Provider>
  );
}

function PanelFor({ panel, onClose }: { panel: PortPanel; onClose(): void }) {
  const { store } = useGame();
  if (panel.kind === 'museum') return <Museum personId={panel.ref} onClose={onClose} />;
  if (panel.kind === 'market') return <Market personId={panel.ref} onClose={onClose} />;
  if (panel.kind === 'shop') return <Shop shopId={panel.ref} onClose={onClose} />;
  if (panel.kind === 'board') return <Board onClose={onClose} />;
  if (panel.kind === 'count') return <CountBoard onClose={onClose} />;
  const p = store.content.people[panel.ref];
  return (
    <Sheet title={p.name} sub={p.role} onClose={onClose}>
      <PersonBlock personId={panel.ref} />
    </Sheet>
  );
}
