import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { mergeSaves, reconcile } from './accounts';
import { emptySave, reduce, type Card, type Save } from './rules';
import { setIdOf } from './sets';
import { daysLeft, stillWanted, wantedIn, weekOf } from './wanted';

it('changes the Wanted cards on Mondays', () => {
  // Day 3 of the Daily was a Saturday.
  expect([3, 4, 5, 11, 12].map(weekOf)).toEqual([0, 0, 1, 1, 2]);
  expect([3, 4, 5, 11].map(daysLeft)).toEqual([2, 1, 7, 1]);
});

it('has three different cards every week, all of which the game can deal', () => {
  const known = new Map<string, Set<string>>();
  const ids = Array.from({ length: 104 }, (_, w) => wantedIn(w)).flat();
  expect(new Set(ids).size).toBe(312);
  expect(wantedIn(104)).toEqual(wantedIn(0));
  for (const id of ids) {
    const set = setIdOf(id);
    if (!known.has(set)) known.set(set, new Set((JSON.parse(readFileSync(`public/cards/${set}.json`, 'utf8')) as string[][]).map((r) => r[0])));
    expect(known.get(set)!.has(id), id).toBe(true);
  }
});

const DATE = '2026-12-30T12:00:00', DAY = 7;
const name = (save: Save, id: string) => {
  const card = { id, name: 'Right', dex: 1, types: ['Fire'], rarity: '' } as Card;
  let s = reduce(save, { type: 'start', date: DATE });
  s = reduce(s, { type: 'load', question: { card, choices: ['Right', 'A', 'B', 'C'] } });
  return reduce(s, { type: 'answer', name: 'Right', date: DATE });
};

it('pays for each Wanted card once, and a pack for the last', () => {
  const [a, b, c] = wantedIn(weekOf(DAY));
  const start: Save = { ...emptySave, xp: 5000 };
  const usual = name(start, 'base1-1').xp - start.xp;
  let save = name(start, a);
  expect(save.xp - start.xp).toBe(usual + 25);
  expect(stillWanted(save, DAY)).toEqual([b, c]);
  save = name(name(save, a), b);
  expect(save.packs.earned).toBe(0);
  save = name(save, c);
  expect(save.packs.earned).toBe(1);
  expect(name(name(save, a), c).packs.earned).toBe(1);
  // Next week starts from nothing.
  expect(stillWanted(save, DAY + 7)).toHaveLength(3);
});

it('puts Wanted cards from two devices together, for one pack', () => {
  const [a, b, c] = wantedIn(1);
  const has = (got: string[], earned = 0): Save => ({ ...emptySave, owner: 'u', wanted: { week: 1, got }, packs: { earned, opened: 0 } });
  const halves = reconcile(has([a, b]), has([c]), false);
  expect(halves).toMatchObject({ wanted: { week: 1, got: [a, b, c] }, packs: { earned: 1 } });
  expect(reconcile(halves, has([c]), false).packs.earned).toBe(1);
  expect(reconcile(halves, halves, true).packs.earned).toBe(1);
  expect(mergeSaves(has([a, b, c], 1), has([a, b, c], 1)).packs.earned).toBe(1);
  expect(mergeSaves(has([a]), { ...emptySave, wanted: { week: 2, got: ['x'] } }).wanted).toEqual({ week: 2, got: ['x'] });
});
