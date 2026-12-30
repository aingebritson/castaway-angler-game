import { createContext } from 'preact';
import { useContext, useEffect } from 'preact/hooks';
import { formatLength } from '../sim/catch';
import { type ChalkLine, boardKeptBy, boardView, openBoard } from '../state/boards';
import { useGame, useGameState } from './hooks';

/** Opens a region's blackboard over the panel its keeper is in (PortPanels gives it). */
export const OpenBoard = createContext<(regionId: string) => void>(() => {});

/** The button to the board, for whoever keeps one. */
export function BoardButton({ personId }: { personId: string }) {
  const { store, audio } = useGame();
  useGameState();
  const open = useContext(OpenBoard);
  const kept = boardKeptBy(store.ctx(), personId);
  if (!kept) return null;
  return <button class="btn small alt" onClick={() => { audio.play('tap'); open(kept.regionId); }}>{kept.board.name}</button>;
}

/** One line in chalk: the kind, whose it is and how long. The player's own best goes beside a line that is not theirs. */
function Line({ l }: { l: ChalkLine }) {
  const { store } = useGame();
  const kind = store.content.species[l.speciesId].commonName;
  if (l.gone) return <div class="chalk-row rubbed" aria-label={`${kind}, rubbed out`}><span /><span /><span /></div>;
  return (
    <div class={`chalk-row ${l.mine ? 'held' : ''}`}>
      <span class="kind">{kind}{l.closed && <small>closed now</small>}</span>
      <span class="whose">{l.name}</span>
      <span class="long">{formatLength(l.cm)}</span>
      {l.bestCm != null && <span class="best">{l.back ? 'He has it back. ' : ''}My best {formatLength(l.bestCm)}</span>}
      {l.refused && <span class="kept">“{l.refused}”</span>}
    </div>
  );
}

/** The blackboard (decisions entry 196): the longest of each kind, and who holds it, chalk on black. */
export function Blackboard({ regionId, onClose }: { regionId: string; onClose(): void }) {
  const { store } = useGame();
  const s = useGameState();
  useEffect(() => { store.run(openBoard, regionId); }, [regionId]);
  const view = boardView(s, store.ctx(), regionId);
  const board = store.content.regions[regionId]?.blackboard;
  if (!view || !board) return null;
  const small = view.smallest;
  return (
    <div class="card-wrap" onClick={onClose}>
      <div class="chalkboard" onClick={(e) => e.stopPropagation()}>
        <div class="chalk-head">
          <h2>{board.name}</h2>
          <button class="chalk-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div class="chalk-lines">
          {view.lines.map((l) => <Line key={l.speciesId} l={l} />)}
          {small && (
            <div class="chalk-small">
              <div class={`chalk-row ${small.mine ? 'held' : ''}`}>
                <span class="kind">Smallest{small.mine && small.speciesId && <small>{store.content.species[small.speciesId].commonName.toLowerCase()}</small>}</span>
                <span class="whose">{small.name}</span>
                <span class="long">{formatLength(small.cm)}</span>
                {small.bestCm != null && <span class="best">My smallest {formatLength(small.bestCm)}</span>}
              </div>
            </div>
          )}
        </div>
        <div class="chalk-foot">{view.held ? `${view.held} ${view.held === 1 ? 'line' : 'lines'} mine` : 'None of them mine yet'}</div>
      </div>
    </div>
  );
}
