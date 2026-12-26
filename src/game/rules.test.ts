import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { askAbout, badgeFor, bestFor, emptySave, makeQuestion, MAX_PER_CARD, POINTS, RARE_BONUS, rareTier, reduce, slotsFor, type Action, type Card, type Save } from './rules';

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
  it('doubles points from 5 in a row and triples them from 10', () => {
    const score = (streak: number, ...g: number[]) => play(start({ streak }), ...g.map(guess)).run!.score;
    expect([3, 4, 8, 9, 30].map((streak) => score(streak, 1))).toEqual([50, 100, 100, 150, 150]);
    expect(score(9, 2, 1)).toBe(75);
  });
  it('pays extra for rare cards, but the same for everyone in a Daily', () => {
    const rare = (patch: object) => play(start({ ...patch, question: { ...question, card: card(1, 'Fire', { rarity: 'Rare Secret' }) } }), guess(1)).run;
    expect(rare({ streak: 9 })).toMatchObject({ score: 200, gained: 200 });
    expect(rare({ streak: 9 })!.score).toBe(MAX_PER_CARD);
    expect(rare({ streak: 9, day: 3, marks: [] })).toMatchObject({ score: POINTS.first, gained: POINTS.first });
    expect(readFileSync('firestore.rules', 'utf8')).toContain(`d.score <= d.cards * ${MAX_PER_CARD}`);
  });
  it('knows how special a rarity is', () => {
    const tiers = { '': 0, Common: 0, Rare: 0, Promo: 0, 'Rare Holo': 1, 'Double Rare': 1, 'Rare Holo EX': 1, 'Rare Ultra': 2, 'Illustration Rare': 2, 'Rare Holo VSTAR': 2, 'Shiny Rare': 2, 'Rare Holo Star': 3, 'Special Illustration Rare': 3, 'Hyper Rare': 3, 'Shiny Ultra Rare': 3, MEGA_ATTACK_RARE: 3 };
    expect(Object.fromEntries(Object.keys(tiers).map((r) => [r, rareTier(r)]))).toEqual(tiers);
    expect(RARE_BONUS).toHaveLength(4);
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
    expect([bestFor(kanto), bestFor(kanto, { region: 0 }), bestFor(kanto, { region: 1 })]).toEqual([30, 50, 0]);
    expect(play(start(), guess(1))).toMatchObject({ best: 50, regionBests: {} });
  });
});

describe('variety', () => {
  const many: Card[] = Array.from({ length: 60 }, (_, i) => ({ id: `v-${i}`, name: `Mon ${Math.floor(i / 2)}`, dex: Math.floor(i / 2) + 1, types: [`T${i % 5}`], stage: 'Basic', hp: '60', set: 'S', year: '2000', rarity: '', artist: '', flavor: '', image: 'x', imageLarge: 'x' }));
  it('leaves out species played lately while there are others', () => {
    const recent = Array.from({ length: 28 }, (_, i) => i + 1);
    for (let i = 0; i < 100; i++) expect(makeQuestion(many, new Set(), Math.random, undefined, recent)!.card.dex).toBeGreaterThan(28);
  });
  it('takes the one longest ago when all were played', () => {
    const recent = [7, ...Array.from({ length: 30 }, (_, i) => i + 1).filter((d) => d !== 7)];
    expect(makeQuestion(many, new Set(), Math.random, undefined, recent)!.card.dex).toBe(7);
  });
  it('does not repeat wrong answers while there are other names', () => {
    const shown = Array.from({ length: 15 }, (_, i) => i + 1);
    const lately = new Set(shown.map((d) => `Mon ${d - 1}`));
    for (let i = 0; i < 100; i++) {
      const q = makeQuestion(many, new Set(), Math.random, undefined, shown, shown)!;
      expect(q.choices.filter((n) => lately.has(n))).toEqual([]);
    }
  });
  it('still brings back a wanted species after a short rest', () => {
    const recent = [3, ...Array.from({ length: 15 }, (_, i) => i + 10)];
    const asked = Array.from({ length: 200 }, () => makeQuestion(many, new Set(), Math.random, (c) => c.dex === 3, recent)!.card.dex);
    expect(asked.filter((d) => d === 3).length).toBeGreaterThan(110);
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

describe('sets and the Daily', () => {
  it('keeps a best score per set', () => {
    const s = play(emptySave, { type: 'start', date, set: 'base1' }, { type: 'load', question }, guess(1), { type: 'start', date });
    expect(s).toMatchObject({ best: 0, setBests: { base1: 50 }, history: [{ set: 'base1' }] });
    expect(bestFor(s, { set: 'base1' })).toBe(50);
  });
  it('still asks when a set has only one type', () => {
    const q = askAbout(card(1), [2, 3, 4, 5].map((n) => card(n)))!;
    expect(new Set(q.choices).size).toBe(4);
    expect(askAbout(card(1), [card(2), card(3)])).toBeNull();
  });

  const right: Action[] = [{ type: 'load', question }, guess(1), { type: 'next' }];
  const missed: Action[] = [{ type: 'load', question }, guess(2), guess(3), { type: 'next' }];
  const tenWith = (first: Action[]) => [first, ...Array.from({ length: 9 }, () => right)].flat();
  it('plays ten cards without lives, once, and leaves the other run alone', () => {
    const paused = play(start(), guess(1));
    const s = play(paused, { type: 'daily', day: 5 }, ...tenWith(missed));
    expect(s.daily).toMatchObject({ over: true, score: 450, lives: 3, day: 5 });
    expect(s.daily!.marks).toEqual(['miss', ...Array(9).fill('first')]);
    expect(s.run).toEqual(paused.run);
    expect(s).toMatchObject({ best: paused.best, bestCards: paused.bestCards, history: [] });
    const again = play(s, { type: 'daily', day: 5 }, { type: 'load', question }, { type: 'next' });
    expect(again.daily).toEqual(s.daily);
    expect(play(s, { type: 'daily', day: 6 }).daily).toMatchObject({ score: 0, marks: [], over: false });
  });
  it('counts days in a row and starts again after a gap', () => {
    const on = (save: Save, day: number) => play(save, { type: 'daily', day }, ...tenWith(right));
    const three = [1, 2, 3].reduce(on, emptySave);
    expect(three.dailyRecord).toMatchObject({ last: 3, streak: 3, bestStreak: 3 });
    expect(on(three, 6).dailyRecord).toMatchObject({ last: 6, streak: 1, bestStreak: 3 });
  });
  it('can be paused for another run and picked up again', () => {
    const s = play(emptySave, { type: 'daily', day: 1 }, ...right, { type: 'start', date }, { type: 'load', question }, guess(1), { type: 'daily', day: 1 });
    expect(s.daily).toMatchObject({ marks: ['first'], score: 50 });
    expect(s.run).toMatchObject({ score: 50, result: 'right' });
  });
});

it('keeps up to five caught cards as starters', () => {
  const caught = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id }) as Save['caught'][number]);
  let save: Save = { ...emptySave, owner: 'u', caught };
  for (const id of ['z', 'a', 'b', 'c', 'd', 'e', 'f']) save = reduce(save, { type: 'favor', id });
  expect(save.team).toEqual(['a', 'b', 'c', 'd', 'e']);
  save = reduce(save, { type: 'favor', id: 'b' });
  save = reduce(save, { type: 'release', id: 'c' });
  expect(save.team).toEqual(['a', 'd', 'e']);
});
