import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FRAMES, fetchArt, SKINS } from '../cosmetics/drawn';
import { GROUPS } from '../cosmetics/groups';
import { completeSave, mergeSaves, reconcile } from './accounts';
import { addXp, costOf, dailyReward, drawPack, ITEMS, itemById, levelOf, nextBigDay, nextPack, openPack, packsLeft, XP } from './rewards';
import { seeded } from './daily';
import { emptySave, reduce, streakBefore, type Card, type Save } from './rules';

const card = { id: 'c1', name: 'Mon 1', dex: 1, types: ['Fire'], rarity: '' } as unknown as Card;
const question = { card, choices: ['Mon 1', 'Mon 2', 'Mon 3', 'Mon 4'] };
const date = '2026-01-01';

describe('levels', () => {
  it('needs a bit more for every level', () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, need: 50 });
    expect(levelOf(49).level).toBe(1);
    expect(levelOf(50)).toEqual({ level: 2, into: 0, need: 75 });
    expect(levelOf(130)).toEqual({ level: 3, into: 5, need: 100 });
    expect(costOf(100)).toBe(500);
  });
  it('gives a pack at level 2 and then every third level', () => {
    expect(addXp(emptySave, 49).packs.earned).toBe(0);
    let s: Save = emptySave;
    const at: number[] = [];
    while (levelOf(s.xp).level < 12) {
      const { level, left } = nextPack(s.xp);
      const next = addXp(s, 5);
      if (next.packs.earned > s.packs.earned) { at.push(levelOf(next.xp).level); expect([level, left]).toEqual([at.at(-1), 5]); }
      s = next;
    }
    expect(at).toEqual([2, 5, 8, 11]);
    expect(addXp(emptySave, s.xp).packs.earned).toBe(4); // all at once is the same
  });
  it('moves only what is rare', () => {
    for (const i of ITEMS) if (i.kind === 'skin') expect(!!(i.fx || i.drawn)).toBe(i.tier > 1);
  });
  it('has a drawing for everything that is drawn, and allows it on a profile', async () => {
    const rules = readFileSync('firestore.rules', 'utf8'), drawn = ITEMS.filter((i) => i.drawn);
    for (const { ids } of GROUPS) await fetchArt(ids[0]);
    expect(GROUPS.flatMap((g) => g.ids).sort()).toEqual([...SKINS.keys(), ...FRAMES.keys()].sort());
    expect(drawn.map((i) => i.id).sort()).toEqual([...SKINS.keys(), ...FRAMES.keys()].sort());
    for (const i of drawn) {
      expect(i).toMatchObject({ name: (SKINS.get(i.id) ?? FRAMES.get(i.id))!.name, tier: (SKINS.get(i.id) ?? FRAMES.get(i.id))!.tier });
      if (i.kind === 'skin') expect([i.look, i.plate]).toEqual([SKINS.get(i.id)!.red, SKINS.get(i.id)!.plate]);
    }
    for (const i of ITEMS) if (i.kind !== 'avatar') expect(rules).toContain(`'${i.id}'`);
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    expect(new Set(ITEMS.filter((i) => i.kind === 'skin').map((i) => i.name)).size).toBe(ITEMS.filter((i) => i.kind === 'skin').length);
  });
  it('gives experience for every card, right or wrong', () => {
    const at = (names: string[]) => names.reduce<Save>((s, name) => reduce(s, { type: 'answer', name, date }), reduce(reduce(emptySave, { type: 'start', date }), { type: 'load', question })).xp;
    expect(at(['Mon 1'])).toBe(XP.first + XP.fresh);
    expect(at(['Mon 2', 'Mon 1'])).toBe(XP.second + XP.fresh);
    expect(at(['Mon 2'])).toBe(0);
    expect(at(['Mon 2', 'Mon 3'])).toBe(XP.miss);
  });
});

describe('packs', () => {
  it('holds only real things, each with its own id and a picture of a card', () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const i of ITEMS) expect(i.look).toMatch(i.kind === 'avatar' ? /^https:\/\/images\.(pokemontcg\.io\/[A-Za-z0-9]+\/[A-Za-z0-9_!-]+\.png|scrydex\.com\/pokemon\/[A-Za-z0-9_-]+\/small)$/ : /^#[0-9a-f]{6}$/);
  });
  it('always has something new until everything is found, and never what can only be earned', () => {
    const rng = seeded(7);
    let owned: string[] = [], opened = 0;
    const total = ITEMS.filter((i) => !i.only).length;
    while (owned.length < total) {
      const got = drawPack(owned, rng);
      expect(new Set(got).size).toBe(3);
      expect(got.some((id) => itemById(id)!.only)).toBe(false);
      expect(owned).not.toContain(got[0]);
      owned = [...new Set([...owned, ...got])];
      opened++;
    }
    expect(opened).toBeLessThanOrEqual(total);
    expect(drawPack(owned, rng)).toHaveLength(3);
  });
  it('makes better things rarer', () => {
    const rng = seeded(3), seen = { 1: 0, 2: 0, 3: 0 };
    for (let i = 0; i < 3000; i++) for (const id of drawPack([], rng)) seen[itemById(id)!.tier]++;
    expect(seen[1]).toBeGreaterThan(seen[2] * 2);
    expect(seen[2]).toBeGreaterThan(seen[3] * 2);
    expect(seen[3] / 9000).toBeCloseTo(0.07, 1);
  });
  it('opens a pack only when there is one, and turns doubles into experience', () => {
    const got = ['skin:ocean', 'frame:leaf', 'frame:wave'];
    expect(openPack(emptySave, got)).toBe(emptySave);
    const one: Save = { ...emptySave, packs: { earned: 1, opened: 0 }, items: ['skin:ocean'] };
    const after = openPack(one, got);
    expect(after).toMatchObject({ items: ['skin:ocean', 'frame:leaf', 'frame:wave'], xp: XP.duplicate, packs: { opened: 1 } });
    expect(packsLeft(after)).toBe(0);
    expect(openPack(one, ['skin:ocean', 'made', 'up'])).toBe(one);
  });
  it('lets you wear only what you own', () => {
    const own: Save = { ...emptySave, items: ['skin:ocean'] };
    expect(reduce(own, { type: 'equip', what: 'skin', id: 'skin:ocean' }).skin).toBe('skin:ocean');
    expect(reduce(own, { type: 'equip', what: 'skin', id: 'skin:midnight' }).skin).toBeUndefined();
    expect(reduce(own, { type: 'equip', what: 'frame', id: 'skin:ocean' }).frame).toBeUndefined();
    expect(reduce({ ...own, skin: 'skin:ocean' }, { type: 'equip', what: 'skin', id: undefined }).skin).toBeUndefined();
  });
});

describe('Dailies in a row', () => {
  const finish = (record: Save['dailyRecord'], day: number) => {
    const run = { ...reduce(emptySave, { type: 'daily', day }).daily!, marks: Array(9).fill('first'), question };
    return reduce({ ...emptySave, inDaily: true, daily: run, dailyRecord: record }, { type: 'answer', name: 'Mon 1', date });
  };
  it('pays a pack a day, and more on the big days', () => {
    expect([1, 2, 3, 7, 14, 30].map((d) => dailyReward(d).packs)).toEqual([1, 1, 2, 3, 3, 4]);
    expect(nextBigDay(3)).toEqual({ day: 7, packs: 3, item: 'frame:ember' });
    expect(nextBigDay(28).item).toBe('skin:master');
    const s = finish({ last: 9, streak: 6, bestStreak: 6 }, 10);
    expect(s.items).toEqual(['frame:ember']);
    expect(s.packs.earned).toBe(3 + 1); // and a level
    expect(s.dailyRecord).toMatchObject({ streak: 7, saver: true });
  });
  it('forgives one missed day, and again after the next seventh', () => {
    expect(finish({ last: 8, streak: 4, bestStreak: 4 }, 10).dailyRecord).toEqual({ last: 10, streak: 5, bestStreak: 5, saver: false });
    expect(finish({ last: 8, streak: 4, bestStreak: 4, saver: false }, 10).dailyRecord.streak).toBe(1);
    expect(finish({ last: 7, streak: 4, bestStreak: 4 }, 10).dailyRecord).toEqual({ last: 10, streak: 1, bestStreak: 4, saver: true });
    expect(finish({ last: 0, streak: 0, bestStreak: 0 }, 2).dailyRecord).toMatchObject({ streak: 1, saver: true });
    expect(streakBefore({ last: 9, streak: 6, bestStreak: 6, saver: false }, 10)).toBe(6);
  });
});

describe('keeping rewards', () => {
  it('counts what was played before levels existed, once', () => {
    const old = completeSave({ correct: 30, answered: 40, found: {} }, null);
    expect(old).toMatchObject({ xp: 300, packs: { earned: 1, opened: 0 } });
    expect(completeSave(old, null)).toMatchObject({ xp: 300, packs: { earned: 1 } });
    expect(completeSave({ correct: 5000, found: {} }, null).packs.earned).toBe(5);
    expect(completeSave({}, null)).toMatchObject({ xp: 0, packs: { earned: 0 } });
  });
  it('moves a guest\'s rewards into an account and never doubles them between devices', () => {
    const a: Save = { ...emptySave, owner: 'u', xp: 100, packs: { earned: 3, opened: 2 }, items: ['skin:ocean'], skin: 'skin:ocean' };
    const g: Save = { ...emptySave, xp: 60, packs: { earned: 1, opened: 0 }, items: ['frame:leaf'], frame: 'frame:leaf', skin: 'skin:rose' };
    expect(mergeSaves(a, g)).toMatchObject({ xp: 160, packs: { earned: 4, opened: 2 }, items: ['skin:ocean', 'frame:leaf'], skin: 'skin:ocean', frame: 'frame:leaf' });
    const b: Save = { ...a, xp: 150, packs: { earned: 4, opened: 4 }, items: ['skin:ocean', 'frame:gold'] };
    for (const merged of [reconcile(a, b, true), reconcile(a, b, false), reconcile(b, a, true)]) {
      expect(merged).toMatchObject({ xp: 150, packs: { earned: 4, opened: 4 } });
      expect([...merged.items].sort()).toEqual(['frame:gold', 'skin:ocean']);
    }
  });
});
