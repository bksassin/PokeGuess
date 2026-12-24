import { describe, expect, it } from 'vitest';
import { badgeFor, bestFor, emptySave, makeQuestion, reduce, slotsFor, type Action, type Card, type Save } from './rules';

const card = (n: number, type = 'Fire', extra: Partial<Card> = {}): Card => ({
  id: `c${n}`, name: `Mon ${n}`, dex: n, types: [type], stage: 'Basic', hp: '50', set: 'Base', year: '1999',
  rarity: '', artist: '', flavor: '', image: '', imageLarge: '', ...extra,
});
const question = { card: card(1), choices: ['Mon 1', 'Mon 2', 'Mon 3', 'Mon 4'] };
const date = '2026-01-01';
const play = (save: Save, ...actions: Action[]) => actions.reduce(reduce, save);
const start = (patch = {}): Save => {
  const s = play(emptySave, { type: 'start', date }, { type: 'load', question });
  return { ...s, run: { ...s.run!, ...patch } };
};
const guess = (n: number): Action => ({ type: 'answer', name: `Mon ${n}`, date });

describe('scoring', () => {
  it('gives 50 for the first try and 25 for the second', () => {
    expect(play(start(), guess(1)).run).toMatchObject({ score: 50, cards: 1, streak: 1, result: 'right' });
    expect(play(start(), guess(2), guess(1)).run).toMatchObject({ score: 25, lives: 3, result: 'right' });
  });
  it('takes a life after two misses and ends the streak', () => {
    expect(play(start({ streak: 4 }), guess(2), guess(3)).run).toMatchObject({ lives: 2, streak: 0, result: 'wrong', over: false });
  });
  it('ignores repeated, unknown and late answers', () => {
    expect(play(start(), guess(2), guess(2)).run!.lives).toBe(3);
    expect(play(start(), guess(9)).run!.wrong).toEqual([]);
    expect(play(start(), guess(1), guess(1)).run!.score).toBe(50);
  });
  it('ends the run on the last life and records it once', () => {
    const s = play(start({ lives: 1, score: 75, cards: 6 }), guess(2), guess(3), { type: 'next' }, { type: 'start', date });
    expect(s.history).toEqual([{ score: 75, cards: 7, date }]);
    expect(s.run).toMatchObject({ score: 0, lives: 3, over: false });
  });
  it('records an unfinished run when a new one starts', () => {
    expect(play(start(), guess(1), { type: 'start', date }).history).toHaveLength(1);
  });
});

describe('power-ups', () => {
  it('charges for a hint once and only when affordable', () => {
    expect(play(start(), { type: 'hint' }).run!.hint).toBe(false);
    expect(play(start({ score: 50 }), { type: 'hint' }, { type: 'hint' }).run).toMatchObject({ hint: true, score: 30 });
  });
  it('charges 100 to skip and clears the card', () => {
    expect(play(start({ score: 99 }), { type: 'skip' }).run!.question).not.toBeNull();
    expect(play(start({ score: 130 }), { type: 'skip' }).run).toMatchObject({ score: 30, cards: 1, question: null });
  });
});

describe('catching', () => {
  const won = (bestCards: number, caught: Card[] = []) => ({ ...play(start(), guess(1)), owner: 'u', bestCards, caught });
  it('needs a badge', () => {
    expect(slotsFor(9)).toBe(0);
    expect(badgeFor(10)?.name).toBe('Fan');
    expect(play(won(9), { type: 'catch' }).caught).toHaveLength(0);
    expect(play(won(10), { type: 'catch' }, { type: 'catch' }).caught).toHaveLength(1);
  });
  it('needs an account', () => {
    expect(play({ ...won(10), owner: null }, { type: 'catch' }).caught).toHaveLength(0);
  });
  it('swaps when storage is full', () => {
    const full = won(10, [11, 12, 13, 14, 15].map((n) => card(n)));
    expect(play(full, { type: 'catch' }).caught.map((c) => c.id)).not.toContain('c1');
    const ids = play(full, { type: 'catch', release: 'c12' }).caught.map((c) => c.id);
    expect(ids).toEqual(['c11', 'c13', 'c14', 'c15', 'c1']);
  });
});

describe('modes', () => {
  it('keeps Classic and each region apart, and remembers where a run was played', () => {
    const kanto = play({ ...emptySave, best: 30 }, { type: 'start', date, region: 0 }, { type: 'load', question }, guess(1), { type: 'start', date });
    expect(kanto).toMatchObject({ best: 30, regionBests: { 0: 50 }, history: [{ score: 50, cards: 1, date, region: 0 }] });
    expect(kanto.run!.region).toBeUndefined();
    expect([bestFor(kanto), bestFor(kanto, 0), bestFor(kanto, 1)]).toEqual([30, 50, 0]);
    expect(play(start(), guess(1))).toMatchObject({ best: 50, regionBests: {} });
  });
});

describe('makeQuestion', () => {
  // Each species keeps one type here, so a name tells its type.
  const pool = Array.from({ length: 60 }, (_, i) => card(i % 20, (i % 20) % 3 ? 'Fire' : 'Water', { id: `x${i}` }));
  it('offers four different names, including the answer, with at most one other of its type', () => {
    for (let i = 0; i < 300; i++) {
      const q = makeQuestion(pool)!;
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices).toContain(q.card.name);
      const otherTypes = q.choices.map((name) => pool.find((c) => c.name === name && c.types[0] !== q.card.types[0]));
      expect(otherTypes.filter(Boolean).length).toBeGreaterThanOrEqual(2);
    }
  });
  it('mostly asks for wanted cards, but still works when there are none', () => {
    const asked = Array.from({ length: 400 }, () => makeQuestion(pool, new Set(), Math.random, (c) => c.dex === 5)!.card.dex);
    const share = asked.filter((d) => d === 5).length / 400;
    expect(share).toBeGreaterThan(0.65);
    expect(share).toBeLessThan(0.87);
    expect(makeQuestion(pool, new Set(), Math.random, () => false)).not.toBeNull();
  });
  it('gives up rather than repeat a card or run short', () => {
    expect(makeQuestion(pool, new Set(pool.map((c) => c.id)))).toBeNull();
    expect(makeQuestion(pool.slice(0, 2))).toBeNull();
  });
});
