import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { assetUrl } from '../platform/assets';
import type { Content } from '../content/assemble';
import { drawShape, shapeAspect } from '../scenes/silhouettes';
import { curedWord, freshness } from '../state/port';
import type { KeptFish } from '../state/state';
import { useGame } from './hooks';

/** Item art from the manifest, or its placeholder glyph. */
export function ItemIcon({ id, size = 28 }: { id: string; size?: number }) {
  const { store } = useGame();
  const item = store.content.items[id];
  const url = assetUrl(`item/${id}`);
  return (
    <span class="icon" style={{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.82}px`, lineHeight: 1 }} title={item?.name}>
      {url ? <img src={url} alt="" /> : item?.glyph ?? '❔'}
    </span>
  );
}

/** A person's portrait cropped to a circle around the face, or their placeholder glyph. */
export function Portrait({ id, size = 54 }: { id: string; size?: number }) {
  const { store } = useGame();
  const url = assetUrl(`portrait/${id}`);
  const box = { width: `${size}px`, height: `${size}px` };
  if (!url) return <div class="ic" style={{ ...box, fontSize: `${Math.round(size * 0.56)}px` }}>{store.content.people[id]?.glyph}</div>;
  // the portraits are head and shoulders; zoom in so the face fills the circle. The CSS shows the window
  // centred on (0.5, 0.43) of the painting; a person whose face sits elsewhere says where, and at 150%
  // a background position of p centres the window on (p + 1) / 3
  const focus = store.content.people[id]?.portraitFocus;
  const at = (f: number) => `${Math.round(Math.min(1, Math.max(0, 3 * f - 1)) * 100)}%`;
  const pos = focus ? { backgroundPosition: `${at(focus.x)} ${at(focus.y)}` } : {};
  return <div class="ic portrait" role="img" aria-label={store.content.people[id]?.name} style={{ ...box, ...pos, backgroundImage: `url("${url}")` }} />;
}

/**
 * Specimen art. Real art when the manifest has it; otherwise the species'
 * shape class drawn in its field colours. `ink` shows only the silhouette.
 */
export function FishArt({ speciesId, width = 220, ink = false }: { speciesId: string; width?: number; ink?: boolean }) {
  const { store } = useGame();
  const sp = store.content.species[speciesId];
  const ref = useRef<HTMLCanvasElement>(null);
  const aspect = Math.min(0.8, Math.max(0.36, shapeAspect(sp.silhouette)));
  const height = Math.round(width * aspect);
  const url = assetUrl(`specimen/${speciesId}`);
  useEffect(() => {
    const c = ref.current;
    if (!c || url) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    c.width = width * dpr;
    c.height = height * dpr;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);
    g.translate(width / 2, height / 2);
    const len = Math.min(width * 0.88, (height * 0.9) / shapeAspect(sp.silhouette));
    g.scale(len, len);
    if (ink) drawShape(g, sp.silhouette, { fill: '#3b372e', flat: true });
    else drawShape(g, sp.silhouette, { fill: sp.tint?.body ?? '#9fb0bb', accent: sp.tint?.accent });
  }, [speciesId, width, ink, url]);
  if (url) return <img src={url} alt={sp.commonName} style={{ width: `${width}px`, height: `${height}px`, objectFit: 'contain', filter: ink ? 'brightness(0) opacity(.75)' : undefined }} />;
  return <canvas ref={ref} style={{ width: `${width}px`, height: `${height}px`, display: 'block' }} />;
}

/**
 * A legend's own painting, framed (improvement spec 12.5): `legend/<id>` once it is made, and until then his
 * kind's specimen on a dark wash of his water, in the same frame. A named fish never has a portrait (decisions
 * entry 101): its kind's picture on pale paper, in a plain wooden frame.
 */
export function LegendArt({ legendId, width = 260 }: { legendId: string; width?: number }) {
  const { store } = useGame();
  const leg = store.content.legendaries[legendId];
  const url = assetUrl(`legend/${legendId}`);
  const height = Math.round(width * (2 / 3));
  // A named fish has no portrait: its kind's picture, in a plainer frame.
  const named = leg.tier === 'named';
  return (
    <div class={`legend-frame${named ? ' named' : ''}`} style={{ width: `${width}px` }}>
      {url && !named ? <img src={url} alt={leg.name} style={{ width: '100%', height: `${height - 16}px`, objectFit: 'cover', display: 'block' }} />
        : <div class="legend-wash" style={{ height: `${height - 16}px` }}><FishArt speciesId={leg.speciesId} width={Math.round(width * 0.84)} /></div>}
    </div>
  );
}

/** A panel that slides up over the scene. `bodyRef` is its scrolling box, for a panel that keeps its place. */
export function Sheet({ title, sub, onClose, children, tall, tabs, bodyRef }: { title: string; sub?: string; onClose(): void; children: ComponentChildren; tall?: boolean; tabs?: ComponentChildren; bodyRef?: RefObject<HTMLDivElement | null> }) {
  return (
    <>
      <div class="scrim" onClick={onClose} />
      <div class={`sheet ${tall ? 'tall' : ''}`}>
        <div class="sheet-head">
          <div>
            <h2>{title}</h2>
            {sub && <div class="sub">{sub}</div>}
          </div>
          <button class="x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {tabs && <div class="tabs">{tabs}</div>}
        <div class="sheet-body" ref={bodyRef}>{children}</div>
      </div>
    </>
  );
}

export function Tab({ on, onClick, children }: { on: boolean; onClick(): void; children: ComponentChildren }) {
  return <button class={`tab ${on ? 'on' : ''}`} onClick={onClick}>{children}</button>;
}

export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange(v: boolean): void }) {
  return (
    <button class={`switch ${on ? 'on' : ''}`} style={{ width: '100%' }} onClick={() => onChange(!on)}>
      <span>{label}</span>
      <i />
    </button>
  );
}

const ICONS: Record<string, string> = {
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14',
  bag: 'M6 9h12a2 2 0 0 1 2 2v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-7a2 2 0 0 1 2-2Zm3 0V6a3 3 0 0 1 6 0v3M9 14h6',
  rig: 'M14 5v9a5 5 0 0 1-10 0v-3m0 0-2 2.5M4 11l2 2.5M14 5a1.6 1.6 0 1 0 0-3.2A1.6 1.6 0 0 0 14 5Z',
  guide: 'M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5m0-13c2-1.5 5-2 8-1.5v13c-3-.5-6 0-8 1.5m0-13v13',
  journal: 'M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6V3Zm0 0v18M4 7h2M4 12h2M4 17h2M10 8h5M10 12h5',
  gear: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8-3.5-2.2-.8-.5-1.3 1-2.1-1.6-1.6-2.1 1-1.3-.5L12.5 4h-1l-.8 2.2-1.3.5-2.1-1-1.6 1.6 1 2.1-.5 1.3L4 11.5v1l2.2.8.5 1.3-1 2.1 1.6 1.6 2.1-1 1.3.5.8 2.2h1l.8-2.2 1.3-.5 2.1 1 1.6-1.6-1-2.1.5-1.3L20 13v-1Z',
};

export function Icon({ name }: { name: keyof typeof ICONS | string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

/**
 * How a kept fish stands at market, in a few words (decisions entry 137): fresh and for how long, past its best
 * or stale with the share it still fetches, or, once preserved, how it was cured.
 */
export function freshLabel(content: Content, f: KeptFish, now: number, cooler: boolean): string {
  const fr = freshness(content, f, now, cooler);
  if (!fr) return `${curedWord(content, f)}, keeps its price`;
  if (fr.step === 0) {
    const h = Math.floor(fr.leftMs / 3_600_000);
    return `Fresh for ${h >= 1 ? `${h} h` : `${Math.max(1, Math.ceil(fr.leftMs / 60_000))} min`} more`;
  }
  const last = fr.step >= content.balance.economy.freshness.stale.length;
  return `${last ? 'Stale' : 'Past its best'}, ${Math.round(fr.mult * 100)}% of fresh`;
}

export const GRADE_LABEL: Record<string, string> = { small: 'Small', average: 'Average', large: 'Large', trophy: 'Trophy', record: 'Record' };

export const BAIT_LABEL: Record<string, string> = {
  crustacean: 'Sand flea', crab: 'Crab', cutfish: 'Cut fish', fruit: 'Fruit', shrimp: 'Shrimp', squid: 'Squid', livefish: 'Live bait', worm: 'Worm', shellfish: 'Shellfish',
  feather: 'Feather', spoon: 'Spoon', jig: 'Jig', popper: 'Popper', plug: 'Plug', prop: 'Prop bait', fly: 'Fly', trap: 'Trap', hand: 'By hand', net: 'Net',
};

/** How a fish was taken, to finish a sentence: "Caught on a plug." */
export const BAIT_ON: Record<string, string> = {
  crustacean: 'on sand fleas', crab: 'on crab', cutfish: 'on cut fish', fruit: 'on fruit', shrimp: 'on shrimp', squid: 'on squid', livefish: 'on live bait', worm: 'on worms', shellfish: 'on shellfish',
  feather: 'on a feather', spoon: 'on a spoon', jig: 'on a jig', popper: 'on a popper', plug: 'on a plug', prop: 'on a prop bait', fly: 'on a fly', trap: 'in a trap', hand: 'by hand', net: 'in a net',
};
