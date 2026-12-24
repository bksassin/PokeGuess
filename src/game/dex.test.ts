import { expect, it } from 'vitest';
import { addFound, countFound, pictures, REGIONS, regionOf, SPECIES } from './dex';
import { emptySave, reduce, type Card } from './rules';

it('lists every species once, in order, with regions that leave no gap', () => {
  expect(SPECIES).toHaveLength(1025);
  expect(new Set(SPECIES).size).toBe(1025);
  expect([1, 25, 151, 152, 386, 866, 1025].map((n) => SPECIES[n - 1])).toEqual(['Bulbasaur', 'Pikachu', 'Mew', 'Chikorita', 'Deoxys', 'Mr. Rime', 'Pecharunt']);
  REGIONS.forEach((r, i) => expect(r.from).toBe(i ? REGIONS[i - 1].to + 1 : 1));
  expect(REGIONS.at(-1)!.to).toBe(SPECIES.length);
  expect([151, 152, 906].map(regionOf)).toEqual([0, 1, 8]);
});

it('remembers each card once and can show its picture again', () => {
  const usual = { id: 'base1-58', dex: 25, image: 'https://images.pokemontcg.io/base1/58.png' };
  const other = { id: 'me6-1', dex: 214, image: 'https://images.scrydex.com/pokemon/me6-1/small' };
  const found = [usual, usual, other].reduce(addFound, {});
  expect(found[25]).toEqual(['base1-58']);
  expect(pictures(found[25][0])).toEqual({ id: 'base1-58', image: usual.image, imageLarge: 'https://images.pokemontcg.io/base1/58_hires.png' });
  expect(pictures(found[214][0])).toEqual({ id: 'me6-1', image: other.image, imageLarge: 'https://images.scrydex.com/pokemon/me6-1/large' });
  expect(countFound(found)).toBe(2);
  expect(countFound(found, 1, 151)).toBe(1);
});

it('finds a card only when it is named correctly, and says when the species is new', () => {
  const card = { id: 'a-1', name: 'Mew', dex: 151, image: 'x' } as Card;
  const play = (from: typeof emptySave, name: string) => (['start', 'load', 'answer'] as const).reduce((s, type) => reduce(s, { type, name, date: 'd', question: { card, choices: ['Mew', 'A', 'B', 'C'] } }), from);
  const first = play(emptySave, 'Mew');
  expect(first).toMatchObject({ found: { 151: ['a-1|x'] }, run: { fresh: true } });
  expect(play(first, 'Mew')).toMatchObject({ found: { 151: ['a-1|x'] }, run: { fresh: false } });
  expect(play(emptySave, 'A').found).toEqual({});
});
