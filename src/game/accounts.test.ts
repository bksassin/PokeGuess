import { expect, it } from 'vitest';
import { mergeSaves, nameProblem, upgrade } from './accounts';
import { emptySave, type Save } from './rules';

it('checks trainer names', () => {
  expect(nameProblem('Ash', [])).toBeNull();
  expect(nameProblem('Ash K', [])).toMatch(/spaces/);
  expect(nameProblem('A', [])).toMatch(/characters/);
  expect(nameProblem('ash', ['Ash'])).toMatch(/taken/);
});

it('moves guest progress into an account and keeps the best of both', () => {
  const h = (score: number) => ({ score, cards: 1, date: 'd' });
  const account: Save = { ...emptySave, owner: 'u', best: 300, bestCards: 4, answered: 10, correct: 5, history: [h(300)] };
  const guest: Save = { ...emptySave, best: 150, bestCards: 12, answered: 4, correct: 4, history: [h(150)] };
  expect(mergeSaves(account, guest)).toMatchObject({ owner: 'u', best: 300, bestCards: 12, answered: 14, correct: 9, history: [h(300), h(150)] });
});

it('adds up the Pokédex of both without counting a card twice', () => {
  const account: Save = { ...emptySave, owner: 'u', found: { 25: ['base1-58'], 4: ['base1-46'] } };
  const guest: Save = { ...emptySave, found: { 25: ['base1-58', 'xy1-42'], 7: ['me6-9|https://x/small'] } };
  expect(mergeSaves(account, guest).found).toEqual({ 25: ['base1-58', 'xy1-42'], 4: ['base1-46'], 7: ['me6-9|https://x/small'] });
});

it('puts cards caught before the Pokédex existed into it', () => {
  const caught = [{ id: 'base1-58', dex: 25, image: 'https://images.pokemontcg.io/base1/58.png' }] as Save['caught'];
  expect(upgrade({ ...emptySave, caught }, true).found).toEqual({ 25: ['base1-58'] });
  expect(upgrade({ ...emptySave, caught }, false).found).toEqual({});
});

it('gives an account one try at a Daily, even after playing it signed out', () => {
  const daily = (day: number, score: number) => ({ ...emptySave, daily: { day, score } as Save['daily'], inDaily: true });
  expect(mergeSaves(daily(4, 300), daily(4, 500))).toMatchObject({ daily: { score: 300 }, inDaily: false });
  expect(mergeSaves(daily(3, 300), daily(4, 500))).toMatchObject({ daily: { score: 500 }, inDaily: true });
});
