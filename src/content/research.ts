/**
 * Research and art-prompt fields the game never shows: the sources behind every species, occurrence, water event,
 * taker and run, the design notes on occurrences, and the notes the art prompts are written from. They were about
 * 45% of the content in the bundle. The build strips them (vite.config.ts); Node keeps them, for `npm run validate`,
 * the tests and the art scripts, and `assembleContent` requires them there.
 *
 * A species keeps its source titles: the field guide lists them under a caught fish.
 */

/** Keys dropped wherever they are. */
const DROP = new Set(['designNotes', 'visualNotes', 'handNotes']);

/** One content file, as the game needs it. `path` is its path under content/, such as "species/alaska.json". */
export function stripResearch(path: string, data: unknown): unknown {
  const species = path.startsWith('species/');
  const walk = (o: unknown, key: string): unknown => {
    if (Array.isArray(o)) return o.map((x) => walk(x, key));
    if (!o || typeof o !== 'object') return o;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) {
      if (DROP.has(k)) continue;
      // A place's own look, for its painting's prompt.
      if (k === 'look' && key === 'scene') continue;
      if (k === 'sources') {
        if (species && Array.isArray(v)) out[k] = v.map((x: { title?: string }) => ({ title: x.title }));
        continue;
      }
      out[k] = walk(v, k);
    }
    return out;
  };
  return walk(data, '');
}
