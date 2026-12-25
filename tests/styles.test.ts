/**
 * One name, one meaning, in src/ui/styles.css. A class that only ever changes another (`.banner.new`) must not also
 * be a rule of its own (`.new`): the bare rule reaches every element that carries the name, which is how a 12-pixel
 * dot once swallowed the "New species" ribbon (decisions entry 146).
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('no class is both a rule of its own and a change to another', () => {
  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = [...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].split(',').map((x) => x.trim()));
  const bare = new Set(selectors.flatMap((x) => /^\.([\w-]+)$/.exec(x)?.[1] ?? []));
  const changes = selectors.flatMap((x) => x.match(/(?:\.[\w-]+){2,}/g) ?? []).map((x) => x.slice(1).split('.'));
  expect(bare.size).toBeGreaterThan(50);
  expect(changes.length).toBeGreaterThan(20);
  expect(changes.filter(([, ...mods]) => mods.some((m) => bare.has(m))).map((x) => x.join('.'))).toEqual([]);
});
