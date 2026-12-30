import { useState } from 'preact/hooks';
import { listLines } from '../state/legends';
import { listFaint, ownLines } from '../state/lists';
import { useGame, useGameState } from './hooks';

/**
 * The other castaway's list (improvement spec 13.1): a line in his hand for each fish, and beside it, in pencil,
 * what has become of that fish since the castaway took up the list.
 */
function HisPage() {
  const { store } = useGame();
  const s = useGameState();
  const lines = listLines(s, store.content);
  const mark = (rec: ReturnType<typeof listLines>[number]['rec']) =>
    !rec ? null : rec.fate === 'kept' ? 'Landed. On the wall.' : rec.landed ? `Landed${rec.landed > 1 ? ` ${rec.landed} times` : ''}, and let go.` : rec.lost ? `Hooked and lost${rec.lost > 1 ? `, ${rec.lost} times` : ''}.` : null;
  return (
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
      {/* The lines for regions still to come are there, too faint to read yet (decisions entry 101), until content says there are no more. */}
      {listFaint(s, store.ctx()) && <div class="list-faint">More lines below, in pencil, too faint to read.</div>}
    </div>
  );
}

/** The castaway's own page (decisions entry 196): what they want to do, some of it in other people's writing, with what became of each. */
function OwnPage() {
  const { store } = useGame();
  const s = useGameState();
  return (
    <div class="page-sheet own-page">
      <div class="page-kicker">{store.content.lists.own?.title}</div>
      {ownLines(s, store.content).map((l) => (
        <div key={l.id} class="own-line">
          <span class={`body ${l.hand ? `hand-${l.hand}` : ''}`}>{l.text}</span>
          {l.mark && <span class="pencil">{l.mark}</span>}
        </div>
      ))}
    </div>
  );
}

/** Both lists, a page each: the castaway's own on top once it has a line, and his behind it for as long as the game goes on, wherever the tin is. */
export function TheLists() {
  const { store } = useGame();
  const s = useGameState();
  const [turned, setTurned] = useState(false);
  const own = ownLines(s, store.content).length > 0;
  const his = !own || Object.values(store.content.items).some((i) => i.reads === 'list' && (s.everHeld[i.id] || s.inventory[i.id] > 0));
  return (
    <div class="pagecard list-card">
      {own && !turned ? <OwnPage /> : <HisPage />}
      {own && his && <button class="list-turn" onClick={() => setTurned(!turned)}>{turned ? '‹ Back to my list' : 'His list, behind it ›'}</button>}
    </div>
  );
}
