import { expect, it } from 'vitest';
import { dailyQuestions, dayNumber } from './daily';
import { foundBySet, SETS } from './sets';

const ids = async (day: number) => (await dailyQuestions(day)).map((q) => q.card.id);

it('counts days by the calendar where the player is', () => {
  expect(dayNumber(new Date(2026, 11, 24, 0, 1))).toBe(1);
  expect(dayNumber(new Date(2026, 11, 24, 23, 59))).toBe(1);
  expect(dayNumber(new Date(2027, 0, 1))).toBe(9);
});

it('deals everyone the same ten cards, and new ones each day', async () => {
  // Written down on purpose: if this fails, players on different versions would get different cards.
  expect(await ids(1)).toMatchInlineSnapshot(`
    [
      "sm115-23",
      "xy8-15",
      "bw1-89",
      "sv3-101",
      "gym2-58",
      "hgss1-30",
      "ex16-3",
      "bw5-65",
      "sm7-17",
      "swshp-SWSH036",
    ]
  `);
  expect(await dailyQuestions(3)).toEqual(await dailyQuestions(3));
  const month = (await Promise.all(Array.from({ length: 200 }, (_, i) => ids(i + 1)))).flat();
  expect(new Set(month).size).toBe(2000);
  expect(await ids(1 + 204)).not.toEqual(await ids(1));
  for (const q of await dailyQuestions(300)) {
    expect(new Set(q.choices).size).toBe(4);
    expect(q.choices).toContain(q.card.name);
    expect(q.card.set).not.toBe('');
  }
});

it('sorts found cards into their sets', () => {
  const sets = foundBySet({ 25: ['base1-58', 'xy1-42'], 7: ['base1-63', 'me6-9|https://x/small'] });
  expect([...sets].map(([id, cards]) => [id, cards.size])).toEqual(expect.arrayContaining([['base1', 2], ['xy1', 1], ['me6', 1]]));
  expect(new Set(SETS.map((s) => s.id)).size).toBe(SETS.length);
});
