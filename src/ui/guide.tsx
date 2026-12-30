import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Content } from '../content/assemble';
import type { Phase, Species } from '../content/schema';
import { formatLength, formatWeight } from '../sim/catch';
import { runStage } from '../sim/runs';
import { MONTH_NAMES, MOON_NAMES, displayTz, formatClock, formatDate, localTime, moonIndex } from '../sim/time';
import { type Here, placeState, setNote, sunAt, togglePin } from '../state/actions';
import { nextGoal } from '../state/goals';
import { type Dim, type KnowFilter, type Known, type Part, whatDoIKnow } from '../state/known';
import { legendRec, legendStage } from '../state/legends';
import { ownLines } from '../state/lists';
import { closedSeason, closedSeasons } from '../state/seasons';
import type { GameState, GuideEntry, JournalKind } from '../state/state';
import { BAIT_LABEL, BAIT_ON, FishArt, Sheet, Tab } from './bits';
import { useGame, useGameState } from './hooks';
import { TheLists } from './lists';

const PHASES: Phase[] = ['dawn', 'day', 'dusk', 'night'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PHASE_AT: Record<Phase, string> = { dawn: 'at dawn', day: 'by day', dusk: 'at dusk', night: 'at night' };

/** Bait and lure types the player has had in hand, and any a fish is on record taking. */
function baitTypesKnown(s: GameState, c: Content, entries: GuideEntry[]): string[] {
  const types = new Set<string>();
  for (const id of Object.keys(s.everHeld)) {
    const it = c.items[id];
    if (it?.bait) types.add(it.bait.tags[0]);
    if (it?.lure) types.add(it.lure.type);
    if (it?.trap) types.add(it.trap.method);
  }
  for (const e of entries) for (const k of Object.keys(e.cells)) if (k.startsWith('bait:')) types.add(k.slice(5));
  return [...types];
}

/** Where the "What do I know?" view starts when opened from the water: that zone, this hour, the bait on the line. */
export interface KnowAsk {
  locationId: string;
  zoneId?: string;
  phase?: Phase | 'now';
  bait?: string;
}

interface KnowForm {
  locationId?: string;
  zoneId?: string;
  phase?: Phase | 'now';
  thisMonth?: boolean;
  bait?: string;
}

/** Species that occur at a location, in a stable order, so blank slots keep their numbers. */
function speciesAt(content: import('../content/assemble').Content, locationId: string): Species[] {
  const seen = new Set<string>();
  const out: Species[] = [];
  for (const o of content.occByLocation[locationId] ?? []) {
    if (seen.has(o.speciesId)) continue;
    seen.add(o.speciesId);
    out.push(content.species[o.speciesId]);
  }
  return out.sort((a, b) => a.family.localeCompare(b.family) || a.id.localeCompare(b.id));
}

export function GuidePanel({ onClose, ask }: { onClose(): void; ask?: KnowAsk }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const [open, setOpen] = useState<string | null>(null);
  const here = c.locations[s.locationId];
  const visitedRegions = [...new Set(Object.keys(s.visited).map((id) => c.locations[id]?.regionId).filter(Boolean))];
  const [regionId, setRegionId] = useState(ask ? c.locations[ask.locationId].regionId : here.regionId);
  const [mode, setMode] = useState<'all' | 'know'>(ask ? 'know' : 'all');
  const [form, setForm] = useState<KnowForm>(ask ? { locationId: ask.locationId, zoneId: ask.zoneId, phase: ask.phase, bait: ask.bait } : {});
  // A species page takes the list's place on the screen, so how far down the list was is kept here and put back
  // on return, before the screen is drawn. Another region or tab starts at the top.
  const body = useRef<HTMLDivElement>(null);
  const place = useRef(0);
  useLayoutEffect(() => {
    if (!open && body.current) body.current.scrollTop = place.current;
  }, [open, regionId, mode]);
  const openEntry = (id: string) => {
    place.current = body.current?.scrollTop ?? 0;
    setOpen(id);
  };
  const setTab = (m: 'all' | 'know') => {
    place.current = 0;
    setMode(m);
  };
  const setRegion = (r: string) => {
    place.current = 0;
    setRegionId(r);
    setForm({ ...form, locationId: undefined, zoneId: undefined });
  };
  const locs = Object.values(c.locations).filter((l) => l.regionId === regionId && (c.occByLocation[l.id]?.length ?? 0) > 0);
  const regionSpecies = new Set(locs.flatMap((l) => speciesAt(c, l.id).map((sp) => sp.id)));
  const got = [...regionSpecies].filter((id) => s.guide[id]?.state === 'caught').length;

  // Known animals with no place on record yet (a rumour that says only when, or a sighting from an old save).
  const placeless = [...regionSpecies].filter((id) => s.guide[id] && !locs.some((l) => placeState(s.guide[id], l.id))).map((id) => c.species[id]);

  if (open) return <EntryView speciesId={open} onBack={() => setOpen(null)} onClose={onClose} />;
  return (
    <Sheet
      title="Field guide" sub={`${c.regions[regionId].name}: ${got} of ${regionSpecies.size} recorded`} onClose={onClose} tall bodyRef={body}
      tabs={visitedRegions.length > 1 ? visitedRegions.map((r) => <Tab key={r} on={r === regionId} onClick={() => setRegion(r)}>{c.regions[r].name}</Tab>) : undefined}
    >
      <div class="seg" role="tablist">
        <button role="tab" class={mode === 'all' ? 'on' : ''} aria-selected={mode === 'all'} onClick={() => setTab('all')}>Every animal</button>
        <button role="tab" class={mode === 'know' ? 'on' : ''} aria-selected={mode === 'know'} onClick={() => setTab('know')}>What do I know?</button>
      </div>
      {mode === 'know' && <KnowView regionId={regionId} form={form} setForm={setForm} onOpen={openEntry} />}
      {mode === 'all' && locs.map((l) => {
        const list = speciesAt(c, l.id);
        const n = list.filter((sp) => placeState(s.guide[sp.id], l.id) === 'caught').length;
        const known = !!s.visited[l.id];
        return (
          <div key={l.id}>
            <h3>{known ? l.name : 'Somewhere not yet visited'} <small>{n} / {list.length}</small></h3>
            <div class="guide-grid">
              {list.map((sp, i) => {
                const e = s.guide[sp.id];
                const here = placeState(e, l.id);
                if (!e || !here) return <div key={sp.id} class="gcell unknown"><span class="no">{i + 1}</span>?</div>;
                return <GuideCell key={sp.id} sp={sp} e={e} here={here} no={i + 1} onOpen={() => openEntry(sp.id)} />;
              })}
            </div>
          </div>
        );
      })}
      {mode === 'all' && placeless.length > 0 && (
        <div>
          <h3>Place not yet known</h3>
          <div class="guide-grid">
            {placeless.map((sp) => <GuideCell key={sp.id} sp={sp} e={s.guide[sp.id]} here={s.guide[sp.id].state === 'caught' ? 'caught' : s.guide[sp.id].state === 'sighted' ? 'seen' : 'told'} onOpen={() => openEntry(sp.id)} />)}
          </div>
        </div>
      )}
      {mode === 'all' && <p class="muted" style={{ marginTop: '14px' }}>Each place lists only what you have caught, seen or been told of there. A fish caught at one place stays blank at another until it turns up there too.</p>}
    </Sheet>
  );
}

/** One row of filter chips, scrolled on opening so the chosen one shows. */
function ChipRow({ label, children }: { label: string; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const on = box?.querySelector<HTMLElement>('.on');
    if (!box || !on) return;
    const over = on.getBoundingClientRect().right - box.getBoundingClientRect().right;
    if (over > 0) box.scrollLeft += over + 24;
  }, []);
  return (
    <div class="kq-row">
      <span class="lab">{label}</span>
      <div class="chips" ref={ref}>{children}</div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick(): void; children: ComponentChildren }) {
  return <button class={`tab ${on ? 'on' : ''}`} aria-pressed={on} onClick={onClick}>{children}</button>;
}

/** "What do I know?": everything on record for one place, time, month and bait, together or not. */
function KnowView({ regionId, form, setForm, onOpen }: { regionId: string; form: KnowForm; setForm(f: KnowForm): void; onOpen(id: string): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const set = (patch: Partial<KnowForm>) => setForm({ ...form, ...patch });
  const locs = Object.values(c.locations).filter((l) => l.regionId === regionId && s.visited[l.id] && l.zones.length > 0 && (c.occByLocation[l.id]?.length ?? 0) > 0);
  const loc = form.locationId ? c.locations[form.locationId] : undefined;
  // Water the player has fished, or been told of.
  const zones = loc ? loc.zones.filter((z) => s.zonesSeen[`${loc.id}/${z.id}`] || Object.values(s.guide).some((e) => e.cells[`zone:${loc.id}/${z.id}`])) : [];
  // "Now" and "this month" read the clock where the player would be fishing.
  const clockAt = loc ?? (c.locations[s.locationId].regionId === regionId ? c.locations[s.locationId] : locs[0]);
  const sun = clockAt ? sunAt(store.ctx(), clockAt.id) : null;
  const phase = form.phase === 'now' ? sun?.phase : form.phase;
  const month = form.thisMonth ? sun?.local.month : undefined;
  const baits = baitTypesKnown(s, c, Object.values(s.guide));
  const f: KnowFilter = { regionId, locationId: loc?.id, zoneId: form.zoneId, phase, month, bait: form.bait };
  const r = whatDoIKnow(s, c, f);
  const none = !r.together.length && !r.apart.length;
  return (
    <>
      <div class="kq">
        <ChipRow label="Where">
          <Chip on={!loc} onClick={() => set({ locationId: undefined, zoneId: undefined })}>Anywhere</Chip>
          {locs.map((l) => <Chip key={l.id} on={l.id === loc?.id} onClick={() => set({ locationId: l.id, zoneId: undefined })}>{l.name}</Chip>)}
        </ChipRow>
        {loc && zones.length > 0 && (
          <ChipRow label="Water">
            <Chip on={!form.zoneId} onClick={() => set({ zoneId: undefined })}>All of it</Chip>
            {zones.map((z) => <Chip key={z.id} on={z.id === form.zoneId} onClick={() => set({ zoneId: z.id })}>{z.name}</Chip>)}
          </ChipRow>
        )}
        <ChipRow label="Time">
          <Chip on={!form.phase} onClick={() => set({ phase: undefined })}>Any</Chip>
          {sun && <Chip on={form.phase === 'now'} onClick={() => set({ phase: 'now' })}>Now ({sun.phase})</Chip>}
          {PHASES.map((p) => <Chip key={p} on={form.phase === p} onClick={() => set({ phase: p })}>{p[0].toUpperCase() + p.slice(1)}</Chip>)}
        </ChipRow>
        <ChipRow label="Month">
          <Chip on={!form.thisMonth} onClick={() => set({ thisMonth: false })}>Any</Chip>
          {sun && <Chip on={!!form.thisMonth} onClick={() => set({ thisMonth: true })}>This month ({MONTHS_LONG[sun.local.month]})</Chip>}
        </ChipRow>
        <ChipRow label="Bait">
          <Chip on={!form.bait} onClick={() => set({ bait: undefined })}>Any</Chip>
          {baits.map((t) => <Chip key={t} on={form.bait === t} onClick={() => set({ bait: t })}>{BAIT_LABEL[t] ?? t}</Chip>)}
        </ChipRow>
      </div>

      {r.together.length > 0 && <h3>On record together <small>{r.together.length}</small></h3>}
      {r.together.map((k) => <KnownRow key={k.speciesId} k={k} f={f} onOpen={onOpen} />)}
      {r.apart.length > 0 && (
        <>
          <h3>On record, not together <small>{r.apart.length}</small></h3>
          <p class="muted" style={{ marginTop: '-4px' }}>Something of each is on record, but no one catch or sighting matches all you chose.</p>
        </>
      )}
      {r.apart.map((k) => <KnownRow key={k.speciesId} k={k} f={f} onOpen={onOpen} />)}
      {none && <p class="quote muted">Nothing on record for that. Blank is not a no: it may be there all the same.</p>}
    </>
  );
}

/** One animal in the "What do I know?" list, and how it is known. */
function KnownRow({ k, f, onOpen }: { k: Known; f: KnowFilter; onOpen(id: string): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const sp = c.species[k.speciesId];
  const named = s.guide[k.speciesId]?.state === 'caught';
  const name = named ? sp.commonName : k.kind === 'seen' ? 'Seen, not caught' : 'Rumoured';
  const shut = closedSeason(store.ctx(), f.regionId, k.speciesId);
  return (
    <button class={`krow ${k.kind}`} onClick={() => onOpen(k.speciesId)}>
      <div class="art">
        {k.kind === 'caught' ? <FishArt speciesId={sp.id} width={64} /> : k.kind === 'seen' || named ? <FishArt speciesId={sp.id} width={64} ink /> : <span style={{ fontSize: '24px' }}>💬</span>}
      </div>
      <div class="tx">
        <b>{name}</b>
        <span>{k.parts.length ? apartText(c, k, f) : togetherText(c, k, sp)}</span>
        {shut?.now && <span>{shut.text}</span>}
      </div>
    </button>
  );
}

const sources = (c: Content, ids: string[]) => [...new Set(ids.map((id) => c.rumours[id]?.source).filter(Boolean))].join('; ');

/** How an animal on record together is known: caught (how often, how big), seen, or told and by whom. */
function togetherText(c: Content, k: Known, sp: Species): string {
  if (k.kind === 'caught') {
    const n = k.count === 1 ? 'Caught once' : k.count > 1 ? `Caught ${k.count} times` : 'Caught';
    return k.bestCm && sp.lengthWeight ? `${n} · best ${formatLength(k.bestCm)}` : n;
  }
  if (k.kind === 'seen') return k.took ? `Hooked ${BAIT_ON[k.took] ?? `on ${k.took}`}, not landed` : k.count > 1 ? `Seen ${k.count} times, not landed` : 'Seen, not landed';
  return `Told: ${sources(c, k.told)}`;
}

function partWords(dim: Dim, f: KnowFilter): string {
  if (dim === 'place') return 'here';
  if (dim === 'phase') return PHASE_AT[f.phase!];
  if (dim === 'month') return `in ${MONTHS_LONG[f.month!]}`;
  return BAIT_ON[f.bait!] ?? `on ${f.bait}`;
}

/** Each part of the filter and how it is on record: "Caught here. Caught at night. Not both at once, yet." */
function apartText(c: Content, k: Known, f: KnowFilter): string {
  // The region is the page itself: say nothing of it.
  const parts = k.parts.filter((p) => p.dim !== 'place' || f.locationId);
  const words = (p: Part) => partWords(p.dim, f);
  if (k.baitOpen) {
    // One sighting or rumour that says nothing of bait.
    const said = parts.map(words).join(', ');
    return k.kind === 'told' ? `Told of ${said} (${sources(c, k.told)}): bait not said.` : `Seen ${said}: bait not known.`;
  }
  const lines = parts.map((p) => {
    const w = words(p);
    if (p.kind === 'caught') return `Caught ${w}.`;
    if (p.kind === 'seen') return p.dim === 'bait' ? `Hooked ${w}, not landed.` : `Seen ${w}.`;
    return `Told of ${w}${p.rumourId ? ` (${sources(c, [p.rumourId])})` : ''}.`;
  });
  return [...lines, parts.length > 2 ? 'Not all at once, yet.' : 'Not both at once, yet.'].join(' ');
}

function GuideCell({ sp, e, here, no, onOpen }: { sp: Species; e: GuideEntry; here: Here; no?: number; onOpen(): void }) {
  // Known by name from somewhere else, but only seen or heard of here.
  const named = e.state === 'caught';
  const cls = here === 'caught' ? 'caught' : here === 'seen' ? 'sighted' : 'rumoured';
  return (
    <button class={`gcell ${cls}`} onClick={onOpen}>
      {no !== undefined && <span class="no">{no}</span>}
      {here === 'caught' && <FishArt speciesId={sp.id} width={84} />}
      {here === 'seen' && <FishArt speciesId={sp.id} width={84} ink />}
      {here === 'told' && (named ? <FishArt speciesId={sp.id} width={84} ink /> : <span style={{ fontSize: '26px' }}>💬</span>)}
      <span class="nm">
        {here === 'caught' ? sp.commonName : here === 'seen' ? (named ? `${sp.commonName}, seen` : 'Seen, not caught') : named ? `${sp.commonName}, told` : 'Rumoured'}
      </span>
      {e.rumours.length > 0 && here !== 'told' && <span class="badge">💬</span>}
    </button>
  );
}

function cellClass(e: GuideEntry, key: string): string {
  return e.cells[key] === 'c' ? 'oc c' : e.cells[key] === 'r' ? 'oc r' : 'oc';
}

function EntryView({ speciesId, onBack, onClose }: { speciesId: string; onBack(): void; onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const sp = c.species[speciesId];
  const e = s.guide[speciesId];
  const caught = e.state === 'caught';
  const zoneKeys = [...new Set([...Object.keys(s.zonesSeen), ...Object.keys(e.cells).filter((k) => k.startsWith('zone:')).map((k) => k.slice(5))])]
    .filter((k) => c.locations[k.split('/')[0]]?.regionId && c.locations[k.split('/')[0]].zones.some((z) => z.id === k.split('/')[1]));
  const heldTypes = new Set([...baitTypesKnown(s, c, []), 'hand', ...baitTypesKnown(s, c, [e])]);
  const zoneName = (k: string) => {
    const [l, z] = k.split('/');
    return `${c.locations[l].zones.find((x) => x.id === z)?.name} · ${c.locations[l].name}`;
  };
  const tz = displayTz(c.locations[e.pb?.locationId ?? s.locationId], store.ctx().deviceTz);
  const isSighting = sp.kind === 'sighting';
  // Alaska's runs: where this fish is running now, in the region the player is in.
  const here = sunAt(store.ctx(), s.locationId).local;
  const running = (c.regions[c.locations[s.locationId].regionId]?.runs ?? [])
    .filter((r) => r.speciesId === speciesId && r.fishable)
    .map((r) => ({ r, stage: runStage(r, here.year, here.dayOfYear) }))
    .filter((x) => x.stage);
  const shut = closedSeasons(s, store.ctx(), speciesId);
  return (
    <Sheet title={caught ? sp.commonName : e.state === 'sighted' ? 'Unknown animal' : 'A rumour'} sub={caught ? sp.scientificName : undefined} onClose={onClose} tall
      tabs={<Tab on={false} onClick={onBack}>‹ All entries</Tab>}>
      <div class={`entry-art ${caught ? '' : 'ink'}`}>
        {e.state === 'rumoured' ? <span style={{ fontSize: '60px', padding: '20px' }}>💬</span> : <FishArt speciesId={sp.id} width={270} ink={!caught} />}
      </div>
      {caught ? (
        <>
          <div class="row wrap">
            <span class="pill">{sp.family}</span>
            <span class={`pill ${['VU', 'EN', 'CR', 'NT'].includes(sp.conservation.iucn) ? 'warn' : ''}`}>IUCN {sp.conservation.iucn}</span>
            {sp.conservation.releaseOnly && !isSighting && <span class="pill warn">Release only</span>}
            {running.map(({ r, stage }) => <span key={r.id} class="pill large">Running now: {c.locations[r.locationId]?.name}, {stage === 'peak' ? 'at its peak' : stage}</span>)}
          </div>
          <p class="quote" style={{ fontSize: '16px' }}>{sp.description}</p>
          <ul class="facts">{sp.facts.map((f, i) => <li key={i}>{f}</li>)}</ul>
          {sp.conservation.note && <p class="muted">{sp.conservation.note}</p>}
          <dl class="kv">
            <dt>{isSighting ? 'Seen' : 'Caught'}</dt><dd>{e.count}{e.released ? ` (${e.released} released)` : ''}</dd>
            {e.firstAt && <><dt>First</dt><dd>{formatDate(e.firstAt, tz)}</dd></>}
            {e.pb && sp.lengthWeight && <><dt>Personal best</dt><dd>{formatLength(e.pb.lengthCm)}, {formatWeight(e.pb.weightG)}<br /><span class="muted">{c.locations[e.pb.locationId]?.name}, {formatDate(e.pb.at, tz)} · {e.pb.rig}</span></dd></>}
            <dt>Grows to</dt><dd>{formatLength(sp.lengthCm.max)} ({sp.lengthCm.measure}){sp.recordNote ? <><br /><span class="muted">{sp.recordNote}</span></> : null}</dd>
          </dl>
        </>
      ) : e.state === 'sighted' ? (
        <p class="quote" style={{ fontSize: '16px' }}>A shape in the water, sketched from memory. No name for it until one is in hand.</p>
      ) : (
        <p class="quote" style={{ fontSize: '16px' }}>Something I have only been told about.</p>
      )}
      {shut.map((x) => <p key={x.regionId} class={x.now ? '' : 'muted'} data-closed={x.now ? 'now' : 'later'}>{x.now ? '🚫 ' : ''}{c.regions[x.regionId].name}: {x.text[0].toLowerCase() + x.text.slice(1)}</p>)}

      {Object.values(c.legendaries).filter((l) => l.speciesId === sp.id).map((l) => <LegendBlock key={l.id} legendId={l.id} />)}

      {e.rumours.length > 0 && (
        <>
          <h3>What I have been told</h3>
          {e.rumours.map((id) => (
            <p key={id} class="quote" style={{ borderLeft: '3px solid var(--gold)', paddingLeft: '10px' }}>
              “{c.rumours[id].text}”<br /><span class="muted" style={{ fontStyle: 'normal' }}>{c.rumours[id].source}</span>
            </p>
          ))}
        </>
      )}

      {!isSighting && (
        <>
          <h3>Observed <small>filled = caught · dashed = told</small></h3>
          <div class="strip">
            <div class="lab">Time of day</div>
            <div class="cells">{PHASES.map((p) => <span key={p} class={cellClass(e, `phase:${p}`)}>{p}</span>)}</div>
          </div>
          <div class="strip">
            <div class="lab">Month</div>
            <div class="cells">{MONTH_NAMES.map((m, i) => <span key={m} class={cellClass(e, `month:${i}`)} style={{ minWidth: 0 }}>{m}</span>)}</div>
          </div>
          <div class="strip">
            <div class="lab">Water</div>
            <div class="cells">{zoneKeys.length ? zoneKeys.map((k) => <span key={k} class={cellClass(e, `zone:${k}`)}>{zoneName(k)}</span>) : <span class="muted">No water fished yet.</span>}</div>
          </div>
          <div class="strip">
            <div class="lab">Taken on</div>
            <div class="cells">{[...heldTypes].map((t) => <span key={t} class={cellClass(e, `bait:${t}`)}>{BAIT_LABEL[t] ?? t}</span>)}</div>
          </div>
          <p class="muted">The guide only records where and when a fish has turned up: caught, seen or told of. An empty cell is not a “no”, only nothing on record. You can never be sure a fish is not there.</p>
        </>
      )}
      {caught && (
        <p class="muted" style={{ fontSize: '11px' }}>
          Sources: {sp.sources.map((x, i) => <span key={i}>{i ? '; ' : ''}{x.title}</span>)}.
        </p>
      )}
    </Sheet>
  );
}

const KIND_LABEL: Record<JournalKind, string> = {
  story: 'Journal', catch: 'First catch', pb: 'Personal best', away: 'One that got away', rumour: 'Rumour', page: 'Their journal', craft: 'Made',
  trap: 'Trap', quest: 'Errand', sighting: 'Sighting', travel: 'New place', clue: 'Legend', lesson: 'Learned', thought: 'Thought', letter: 'Letter',
};

// Legends live in the field guide, under their kind (improvement spec 12.6).
const FILTERS: { id: string; label: string; test(k: JournalKind, pinned: boolean): boolean }[] = [
  { id: 'all', label: 'Everything', test: () => true },
  { id: 'pinned', label: '📌 Pinned', test: (_k, p) => p },
  { id: 'catch', label: 'Catches', test: (k) => k === 'catch' || k === 'pb' || k === 'trap' || k === 'away' },
  { id: 'stories', label: 'Stories', test: (k) => k === 'thought' || k === 'story' || k === 'page' || k === 'quest' || k === 'letter' },
  { id: 'rumour', label: 'Rumours', test: (k) => k === 'rumour' || k === 'clue' || k === 'sighting' },
  { id: 'know', label: '🎣 Know-how', test: () => false },
  { id: 'list', label: '✏️ My list', test: () => false },
];

export function JournalPanel({ onClose }: { onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const [filter, setFilter] = useState('all');
  const [hereOnly, setHereOnly] = useState(false);
  const f = FILTERS.find((x) => x.id === filter)!;
  const loc = c.locations[s.locationId];
  const deviceTz = store.ctx().deviceTz;
  const goal = nextGoal(s, store.ctx());
  const entries = filter === 'know' || filter === 'list' ? [] : [...s.journal].reverse().filter((e) => f.test(e.kind, !!e.pinned) && (!hereOnly || e.locationId === s.locationId));
  const shown = FILTERS.filter((x) => (x.id !== 'know' || s.lessons.length > 0) && (x.id !== 'list' || ownLines(s, c).length > 0));
  return (
    <Sheet title={s.flags.launched ? 'Captain’s log' : 'Journal'} sub="It writes itself. Pin what matters." onClose={onClose} tall
      tabs={<>{shown.map((x) => <Tab key={x.id} on={x.id === filter} onClick={() => setFilter(x.id)}>{x.label}</Tab>)}</>}>
      {filter === 'know' && <KnowHow />}
      {filter === 'list' && <TheLists />}
      {filter !== 'know' && filter !== 'list' && <>
      {goal && <div class="onmind"><b>On my mind</b>{goal.text}</div>}
      <div class="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: '4px 0' }}>Notes on {loc.name}</h3>
        <button class={`tab ${hereOnly ? 'on' : ''}`} onClick={() => setHereOnly(!hereOnly)}>Only here</button>
      </div>
      <textarea class="note" placeholder="Your own notes for this place…" value={s.notes[loc.id] ?? ''} onChange={(e) => store.run(setNote, loc.id, (e.target as HTMLTextAreaElement).value)} />
      {!entries.length && <p class="quote muted">Nothing written here yet.</p>}
      </>}
      {entries.map((e) => {
        const tz = displayTz(c.locations[e.locationId ?? s.locationId] ?? loc, deviceTz);
        return (
          <div key={e.id} class={`jr ${e.kind}`}>
            <div class="when">{formatDate(e.at, tz)}<br />{formatClock(localTime(e.at, tz))}</div>
            <div class="tx"><span class="k">{KIND_LABEL[e.kind]}</span>{e.text}</div>
            <button class={`pin ${e.pinned ? 'on' : ''}`} onClick={() => store.run(togglePin, e.id)} aria-label="Pin">📌</button>
          </div>
        );
      })}
    </Sheet>
  );
}

const DIMENSIONS: { id: string; label: string }[] = [
  { id: 'where', label: 'Where' }, { id: 'when', label: 'Time of day' }, { id: 'season', label: 'Best season' }, { id: 'moon', label: 'Moon and tide' }, { id: 'tide', label: 'Best tide' }, { id: 'bait', label: 'Bait' },
];

function KnowHow() {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const learned = s.lessons.map((id) => c.lessons.find((l) => l.id === id)).filter((l): l is NonNullable<typeof l> => !!l);
  return (
    <>
      <p class="muted">Everything I have worked out about fishing, in the order I worked it out.</p>
      {learned.map((l) => (
        <div class="know" key={l.id}>
          <h4>{l.glyph} {l.title}</h4>
          <p>{l.lesson}</p>
          <p class="muted">{l.effect}</p>
        </div>
      ))}
    </>
  );
}

const STAGE_LABEL = { heard: 'Heard of', seen: 'Seen', known: 'Known', hooked: 'Hooked', landed: 'Landed' } as const;

/**
 * A legend, under his kind in the field guide (improvement spec 12.6): how far the player has come with him, his
 * lore, and the checklist of what is known. Nothing until his name is known.
 */
function LegendBlock({ legendId }: { legendId: string }) {
  const { store } = useGame();
  const s = useGameState();
  const c = store.content;
  const l = c.legendaries[legendId];
  const stage = legendStage(s, c, legendId);
  if (!stage) return null;
  const r = legendRec(s, legendId);
  const moon = moonIndex(store.ctx().now);
  const spring = [7, 0, 1, 3, 4, 5].includes(moon);
  const dims = DIMENSIONS.filter((d) => l.clues.some((x) => x.dimension === d.id));
  const got = dims.filter((d) => s.clues.includes(`${l.id}:${d.id}`)).length;
  const seen = Object.values(r.signs).reduce((a, n) => a + n, 0);
  // What only betters his chance: his season or his tide, and his moon where he does not need it.
  const best = [dims.some((d) => d.id === 'season') ? 'in his best season' : dims.some((d) => d.id === 'tide') ? 'on his best tide' : '', l.spawn.moonBest ? 'on his best moon' : ''].filter(Boolean).join(' and ');
  const label = r.fate === 'kept' ? 'On the wall' : r.fate === 'released' ? 'Landed, and let go' : STAGE_LABEL[stage];
  const tally = [seen && `seen ${seen === 1 ? 'once' : `${seen} times`}`, r.hooked && `hooked ${r.hooked === 1 ? 'once' : `${r.hooked} times`}`, r.lost && `lost ${r.lost === 1 ? 'once' : `${r.lost} times`}`, r.landed && `landed ${r.landed === 1 ? 'once' : `${r.landed} times`}`].filter(Boolean);
  return (
    <div class="detail legend-plaque" style={{ marginTop: '10px' }}>
      <div class="row" style={{ justifyContent: 'space-between' }}>
        <b>{l.tier === 'named' ? l.name : `✨ ${l.name}`}</b>
        <span class={`pill ${r.landed ? 'record' : ''}`}>{label}</span>
      </div>
      {l.tier === 'named' && <div class="muted" style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase' }}>A named fish</div>}
      <p class="quote" style={{ fontSize: '14.5px' }}>{l.lore}</p>
      {tally.length > 0 && <p class="muted" style={{ margin: '4px 0' }}>{tally.join(' · ').replace(/^./, (x) => x.toUpperCase())}.</p>}
      <div class="muted" style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', marginTop: '8px' }}>{got} of {dims.length} known</div>
      {dims.map((d) => {
        const clue = l.clues.find((x) => x.dimension === d.id)!;
        const has = s.clues.includes(`${l.id}:${d.id}`);
        return (
          <div key={d.id} class="row" style={{ alignItems: 'flex-start', margin: '6px 0' }}>
            <span style={{ width: '18px', flex: 'none' }}>{has ? '✔︎' : '◻︎'}</span>
            <div class="grow">
              <div class="muted" style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase' }}>{d.id === 'moon' && l.spawn.moonBest ? 'Best moon' : d.label}</div>
              <div class={has ? 'quote' : 'muted'} style={{ fontSize: '14px' }}>{has ? clue.text : 'Not yet known. Somebody may tell me, or the water may show me.'}</div>
            </div>
          </div>
        );
      })}
      {dims.some((d) => d.id === 'moon') && <p class="muted">Tonight: {MOON_NAMES[moon].toLowerCase()}, {spring ? 'big spring tides' : 'small neap tides'}.</p>}
      {got === dims.length && !r.landed && <p class="muted">Everything there is to know. When {l.spawn.moonBest ? 'the rest of it' : 'it all'} holds at once, each cast has a chance{best ? `, and ${best} the best chance` : ''}. You will need gear that can hold him.</p>}
    </div>
  );
}

export function unreadCount(_s: GameState): number {
  return 0;
}
