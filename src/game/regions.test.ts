import { expect, test } from 'vitest';
import type { Found } from './dex';
import { duePrize, nearestPrize, regionPrizes } from './regions';
import { emptySave, reduce } from './rules';

const upTo = (n: number): Found => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, ['x-1']]));

test('pays once for half a region and once for all of it', () => {
  let save = { ...emptySave, found: upTo(75) };
  expect(duePrize(save)).toBeNull();
  expect(reduce(save, { type: 'region' })).toBe(save);
  expect(nearestPrize(save)).toMatchObject({ region: 0, what: 'half', need: 76, got: 75 });
  save = reduce({ ...save, found: upTo(76) }, { type: 'region' });
  expect(save.packs.earned).toBe(1);
  expect(reduce(save, { type: 'region' })).toBe(save);
  save = reduce({ ...save, found: upTo(151) }, { type: 'region' });
  expect(save.packs.earned).toBe(4);
  expect(regionPrizes(save, 0)).toEqual([]);
  expect(duePrize(save)).toBeNull();
});

test('catches up when a whole region arrives at once', () => {
  let save = { ...emptySave, found: upTo(151) };
  for (let i = 0; i < 5; i++) save = reduce(save, { type: 'region' });
  expect(save.packs.earned).toBe(4);
});
