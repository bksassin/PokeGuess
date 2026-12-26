import { expect, it } from 'vitest';
import { cardIdOf, mergeSaves, nameProblem, profileOf, reconcile, upgrade } from './accounts';
import { emptySave, type Save } from './rules';

it('checks trainer names', () => {
  expect(nameProblem('Ash')).toBeNull();
  expect(nameProblem('Ash K')).toMatch(/spaces/);
  expect(nameProblem('A')).toMatch(/characters/);
  expect(nameProblem('-ash')).toMatch(/starting/);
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

it('puts two devices together without losing or doubling anything', () => {
  const h = (score: number, date: string) => ({ score, cards: 1, date });
  const run = (score: number) => ({ score }) as Save['run'];
  const card = (id: string) => ({ id }) as Save['caught'][number];
  const phone: Save = { ...emptySave, owner: 'u', run: run(1), best: 300, answered: 12, correct: 9, caught: [card('a')], found: { 25: ['base1-58'] }, history: [h(300, 'x'), h(50, 'y')], musicOff: true };
  const laptop: Save = { ...emptySave, owner: 'u', run: run(2), best: 100, answered: 10, correct: 8, caught: [card('a'), card('b')], found: { 4: ['base1-46'] }, history: [h(300, 'x'), h(100, 'z')] };
  expect(reconcile(phone, laptop, false)).toMatchObject({
    run: { score: 1 }, best: 300, answered: 12, correct: 9, caught: [{ id: 'a' }],
    found: { 25: ['base1-58'], 4: ['base1-46'] }, history: [h(300, 'x'), h(100, 'z'), h(50, 'y')], musicOff: true,
  });
  // The newer copy decides what is being played and which cards are kept; settings stay with the device.
  expect(reconcile(phone, laptop, true)).toMatchObject({ run: { score: 2 }, best: 300, caught: [{ id: 'a' }, { id: 'b' }], musicOff: true });
});

it('keeps whichever copy got furthest in the Daily', () => {
  const at = (day: number, marks: number, streak: number): Save => ({ ...emptySave, owner: 'u', inDaily: true, daily: { day, marks: Array(marks).fill('first'), score: marks * 50 } as unknown as Save['daily'], dailyRecord: { last: day, streak, bestStreak: streak } });
  expect(reconcile(at(4, 3, 1), at(4, 10, 2), false)).toMatchObject({ daily: { score: 500 }, inDaily: false, dailyRecord: { last: 4, streak: 2 } });
  expect(reconcile(at(5, 1, 3), at(4, 10, 2), true)).toMatchObject({ daily: { day: 5 }, dailyRecord: { last: 5, streak: 3 } });
});

it('shows others only what belongs on a player card, and nothing the database would refuse', () => {
  const card = (id: string, image: string) => ({ id, image }) as Save['caught'][number];
  const caught = [card('base1-58', 'https://images.pokemontcg.io/base1/58.png'), card('me6-1', 'https://images.scrydex.com/pokemon/me6-1/small'), card('x-1', 'https://evil.example/x.png')];
  const shown = profileOf({ ...emptySave, best: 900, bestCards: 12, xp: 60, caught, team: ['me6-1', 'x-1', 'gone-1', 'base1-58'], skin: 'skin:galaxy', frame: 'skin:galaxy', found: { 25: ['base1-58'], 4: ['base1-4'] } });
  expect(shown).toEqual({ score: 900, cards: 12, skin: 'skin:galaxy', team: [caught[1].image, caught[0].image], level: 2, found: 2 });
  expect(shown.team!.map(cardIdOf)).toEqual(['me6-1', 'base1-58']);
});
