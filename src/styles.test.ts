import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('gives every animation its own name, as a second one with that name replaces the first', () => {
  const names = [...readFileSync('src/styles.css', 'utf8').matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]);
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});
