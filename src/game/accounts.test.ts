import { expect, it } from 'vitest';
import { mergeSaves, nameProblem } from './accounts';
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
