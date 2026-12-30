/** Types and constants the fishing scene's parts share. */
import type { Legendary, Sign, WaterEvent } from '../../content/schema';
import type { GameAudio } from '../../platform/audio';
import type { Cruiser } from '../../sim/catch';
import type { Reveal } from '../../state/actions';
import type { Store } from '../../state/store';

export type G = CanvasRenderingContext2D;

export type FishPhase = 'idle' | 'aiming' | 'flying' | 'waiting' | 'bite' | 'fight' | 'retrieve' | 'landing' | 'reelin' | 'reveal';

/** What a scene needs of the game's store: something to read and run reducers on. A toy hands in its own, which saves nothing. */
export type SceneStore = Pick<Store, 'state' | 'content' | 'ctx' | 'act' | 'run' | 'subscribe'>;

export interface FishingHost {
  store: SceneStore;
  audio: GameAudio;
  onPhase(phase: FishPhase): void;
  showReveal(reveal: Reveal): void;
  /** Say something short over the water. The game's returns how long it stays up, in milliseconds. */
  toast(text: string, glyph?: string, tone?: 'good' | 'warn' | 'info'): number | void;
  /** Say why nothing can be cast here: the engine's, which does not say the same words twice while they are still up. Else a toast. */
  explain?(why: string): void;
  /** Open the field guide on what is known of one zone of this water, now, with the bait on the line. */
  askGuide?(zoneId: string): void;
  /** Screen boxes, in canvas pixels, that buttons over the scene take up: zone tags keep out of them. */
  blocked?(): { l: number; t: number; r: number; b: number }[];
  /** A companion says something, in a bubble at the bottom that never blocks a tap. */
  companionSay?(personId: string, text: string): void;
}

/** What the fish finder shows under one zone: the counts, and the big mark when a legend could take there now. */
export interface FinderLine {
  text: string;
  big: boolean;
}

/** A water event on show: where it is, and how long it has been there. */
export interface ShownEvent {
  def: WaterEvent;
  x: number;
  /** Cast distance of its centre, 0..1. */
  d: number;
  age: number;
  life: number;
  seed: number;
}

/** A sign of a legend on show across the water: a shadow, a jump, a swirl, or small fish scattering from him (improvement spec 12.2). */
export interface ShownSign {
  leg: Legendary;
  sign: Sign;
  x: number;
  d: number;
  age: number;
  life: number;
  dir: number;
  /** Witnessed: counted, and the castaway has had their thought about it. */
  seen: boolean;
}

/** Seconds each sign stays on the water. */
export const SIGN_LIFE: Record<string, number> = { shadow: 5.5, jump: 1.5, swirl: 2.6, scatter: 2.4 };

export interface Swimmer extends Cruiser {
  x: number;
  y: number;
  /** Heading in radians, screen space. */
  dir: number;
  speed: number;
  state: 'cruise' | 'approach' | 'flee';
  t: number;
  noticed: boolean;
  /** Coming to the bait: seconds before it gives up, and the closest it has come, in screen widths. */
  chase?: number;
  closest?: number;
  /** Tapped on already: one appearance is one sighting, however often it is tapped. */
  looked?: boolean;
  /** Which way it is drawn facing, -1 to 1, eased so a turn reads as a turn and not a flip. */
  face?: number;
  sightingOnly: boolean;
  /** It keeps to water closed to fishing (`Zone.noFishing`): there to see, and it comes to no bait. */
  closed: boolean;
  shape: string;
  zoneId: string;
  wander: number;
}

export interface Ripple {
  x: number;
  y: number;
  age: number;
  life: number;
  size: number;
}

export interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

export const K = 1.6; // perspective strength
export const Y_NEAR = 0.895;
export const HANDS = { x: 0.5, y: 0.93 };
