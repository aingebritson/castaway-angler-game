/** What the sound trial's page plays, in order, with the numbers Andy marks them by. A number, once given, stays with its sound. */
import type { Sfx } from '../../platform/audio';
import type { EffectId } from '../../sound/bank';
import type { BackgroundId } from '../../sound/places';

interface Base { n: number; name: string }
/** One sound: what the game plays now, if anything, and the new one. */
export interface One extends Base { kind: 'one'; old?: Sfx; now: EffectId; fish?: true }
/** Held and slid, because the reel, the drag and a line under strain go on for as long as they are wanted. */
export interface Held extends Base { kind: 'held' }
/** A whole catch from cast to hand, or to the line breaking. */
export interface Whole extends Base { kind: 'whole'; lands: boolean }
/** A place's background. `surf` and `night` are what the game gives the old one there (`scene.surf`, and night or not). */
export interface Place extends Base { kind: 'place'; now: BackgroundId; at: string; surf: number; night: number }
export interface Music extends Base { kind: 'music' }
export type Item = One | Held | Whole | Place | Music;

export interface Section { title: string; about?: string; fish?: true; items: readonly Item[] }

export const SECTIONS: readonly Section[] = [
  {
    title: 'The catch',
    about: 'The new sounds change with the fish. Pick one:',
    fish: true,
    items: [
      { n: 1, kind: 'one', name: 'Cast', old: 'cast', now: 'cast' },
      { n: 2, kind: 'one', name: 'Lure lands', old: 'plop', now: 'plop' },
      { n: 3, kind: 'one', name: 'Nibble', old: 'nibble', now: 'nibble' },
      { n: 4, kind: 'one', name: 'Bite', old: 'bite', now: 'bite' },
      { n: 5, kind: 'one', name: 'Hook set', old: 'hook', now: 'hook' },
      { n: 6, kind: 'held', name: 'Reeling' },
      { n: 7, kind: 'one', name: 'Fish runs', now: 'run', fish: true },
      { n: 8, kind: 'one', name: 'Fish jumps', old: 'jump', now: 'jump', fish: true },
      { n: 9, kind: 'one', name: 'Splash', old: 'splash', now: 'splash', fish: true },
      { n: 10, kind: 'one', name: 'Landing it', now: 'landing', fish: true },
      { n: 11, kind: 'one', name: 'Line snaps', old: 'snap', now: 'snap' },
      { n: 12, kind: 'whole', name: 'A whole catch', lands: true },
      { n: 13, kind: 'whole', name: 'One that gets away', lands: false },
    ],
  },
  {
    title: 'Places',
    about: 'A place keeps playing while you try the other sounds.',
    items: [
      { n: 14, kind: 'place', name: 'Wreck Beach, day', now: 'beachDay', at: 'beach', surf: 1, night: 0 },
      { n: 15, kind: 'place', name: 'Wreck Beach, night', now: 'beachNight', at: 'beach', surf: 1, night: 1 },
      { n: 16, kind: 'place', name: 'Flooded Forest, day', now: 'forestDay', at: 'igapo', surf: 0.6, night: 0 },
      { n: 17, kind: 'place', name: 'Flooded Forest, night', now: 'forestNight', at: 'igapo', surf: 0.6, night: 1 },
    ],
  },
  {
    title: 'Tunes',
    about: 'Two of each: a plucked string and wooden bars.',
    items: [
      { n: 18, kind: 'one', name: 'Catch, string', old: 'catch', now: 'catchString' },
      { n: 19, kind: 'one', name: 'Catch, wood', old: 'catch', now: 'catchWood' },
      { n: 20, kind: 'one', name: 'New species, string', old: 'new', now: 'newString' },
      { n: 21, kind: 'one', name: 'New species, wood', old: 'new', now: 'newWood' },
    ],
  },
  {
    title: 'Menus',
    items: [
      { n: 22, kind: 'one', name: 'Tap', old: 'tap', now: 'tap' },
      { n: 23, kind: 'one', name: 'Coin', old: 'coin', now: 'coin' },
      { n: 24, kind: 'one', name: 'Craft', old: 'craft', now: 'craft' },
      { n: 25, kind: 'one', name: 'Page found', old: 'page', now: 'page' },
    ],
  },
  {
    title: 'Music',
    about: 'The game has none. Should it? This runs for a minute.',
    items: [{ n: 26, kind: 'music', name: 'Quiet music' }],
  },
];

export const FISH = [
  { name: 'Small', kg: 0.3 },
  { name: 'Middling', kg: 3 },
  { name: 'Very big', kg: 60 },
] as const;

export type Mark = 'good' | 'bad';

/** The marks as plain text, for pasting into a message. */
export function notes(marks: ReadonlyMap<number, Mark>, foot: string): string {
  const all = SECTIONS.flatMap((s) => s.items);
  const line = (word: string, of: Mark | undefined) => {
    const named = all.filter((i) => marks.get(i.n) === of).map((i) => `${i.n} ${i.name}`);
    return `${word}: ${named.length ? named.join('; ') : 'none'}`;
  };
  return ['Sound trial', line('Good', 'good'), line('Bad', 'bad'), line('Not marked', undefined), foot].join('\n');
}
