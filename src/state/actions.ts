/**
 * Reducers. Each takes a draft GameState (already cloned by the store), a context carrying content and the
 * clock, and returns events for the UI. They live in four modules by what they touch (docs/ARCHITECTURE.md
 * section 3); this one gathers them, so the UI, the scenes and the other state modules import from one place.
 * No browser APIs in any of them: they run in Node for tests and the simulator.
 */
export * from './core';
export * from './catching';
export * from './camp';
export * from './errands';
export * from './conditions';
export type { KeptFish } from './state';
